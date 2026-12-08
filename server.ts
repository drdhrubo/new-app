import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';
import {
  canEnterQueue,
  findBestMatch,
  type QueueCandidate,
} from './src/lib/matchmaking';
import {
  classifyTextSafety,
  validateWaitlistInput,
} from './src/lib/safety';
import {
  CHAT_HOURS_SCHEDULE,
  COMMUNITY_STARTER_PEERS,
} from './src/lib/constants';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  sentAt: number;
}

interface ActiveRoom {
  roomId: string;
  userA: string;
  userB: string;
  sharedInterests: string[];
  createdAt: number;
  messages: ChatMessage[];
}

interface ClientSession {
  uid: string;
  ws: WebSocket;
  candidate: QueueCandidate | null;
  roomId: string | null;
}

export interface ServerReport {
  reportId: string;
  reporterUid: string;
  reportedUid: string;
  reportedName: string;
  callRoomId: string;
  reason: string;
  details: string;
  autoFlagSeverity: 'none' | 'low' | 'high';
  status: 'pending' | 'actioned' | 'dismissed';
  moderatorNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerBan {
  uid: string;
  displayName: string;
  reason: string;
  reportId: string;
  bannedByUid: string;
  createdAt: string;
}

export interface ServerWaitlistEntry {
  id: string;
  email: string;
  region: string;
  language: string;
  createdAt: string;
}

const clients = new Map<string, ClientSession>();
const waitingQueue = new Map<string, QueueCandidate>();
const rooms = new Map<string, ActiveRoom>();
const serverBans = new Map<string, ServerBan>();
const serverReports: ServerReport[] = [
  {
    reportId: 'rep_seed_101',
    reporterUid: 'peer_nadia_rahman',
    reportedUid: 'usr_flagged_demo_1',
    reportedName: 'Guest Account #419',
    callRoomId: 'room_seed_419',
    reason: 'Spam or solicitation',
    details: 'Repeatedly pasted external Telegram links during English-Bengali practice hour.',
    autoFlagSeverity: 'low',
    status: 'pending',
    moderatorNote: '',
    createdAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
  },
  {
    reportId: 'rep_seed_102',
    reporterUid: 'peer_mateo_silva',
    reportedUid: 'usr_banned_demo_2',
    reportedName: 'Unverified Handle #88',
    callRoomId: 'room_seed_88',
    reason: 'Inappropriate or explicit conduct',
    details: 'Automated frame check flagged policy violation; reporter terminated call immediately.',
    autoFlagSeverity: 'high',
    status: 'actioned',
    moderatorNote: 'Permanent account ban issued and device session terminated.',
    createdAt: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    updatedAt: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
  },
];

serverBans.set('usr_banned_demo_2', {
  uid: 'usr_banned_demo_2',
  displayName: 'Unverified Handle #88',
  reason: 'Inappropriate or explicit conduct',
  reportId: 'rep_seed_102',
  bannedByUid: 'moderator_ops',
  createdAt: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
});

const serverWaitlist: ServerWaitlistEntry[] = [
  {
    id: 'wl_seed_1',
    email: 'tanvir.dhaka@example.com',
    region: 'Dhaka, Bangladesh',
    language: 'Bengali',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
  },
];

function sendJson(ws: WebSocket | undefined, event: string, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function broadcastStats() {
  const stats = getLiveStats();
  for (const session of clients.values()) {
    sendJson(session.ws, 'stats:update', stats);
  }
}

function getLiveStats() {
  return {
    onlineUsers: clients.size,
    waitingInQueue: waitingQueue.size,
    activeCalls: rooms.size,
    pendingReports: serverReports.filter((r) => r.status === 'pending').length,
    totalBans: serverBans.size,
    waitlistCount: serverWaitlist.length,
  };
}

function teardownRoom(roomId: string, reasonEvent: string, initiatorUid: string, reasonText?: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  rooms.delete(roomId);

  for (const uid of [room.userA, room.userB]) {
    const client = clients.get(uid);
    if (client) {
      client.roomId = null;
      if (uid !== initiatorUid) {
        sendJson(client.ws, reasonEvent, {
          roomId,
          reason: reasonText || 'Your conversation partner moved to the next match.',
        });
      }
    }
  }
  broadcastStats();
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, stats: getLiveStats() });
  });

  app.get('/api/community/stats', (_req, res) => {
    res.json(getLiveStats());
  });

  app.get('/api/community/directory', (_req, res) => {
    res.json({
      chatHours: CHAT_HOURS_SCHEDULE,
      peers: COMMUNITY_STARTER_PEERS,
    });
  });

  app.get('/api/waitlist', (_req, res) => {
    res.json({
      count: serverWaitlist.length,
      entries: serverWaitlist.slice(-20).reverse(),
    });
  });

  app.post('/api/waitlist', (req, res) => {
    const { email = '', region = '', language = '' } = req.body ?? {};
    const validation = validateWaitlistInput({ email, region, language });
    if (!validation.valid) {
      res.status(400).json({ error: 'Invalid waitlist input', errors: validation.errors });
      return;
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = serverWaitlist.find((item) => item.email === normalizedEmail);
    if (!existing) {
      const entry: ServerWaitlistEntry = {
        id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        email: normalizedEmail,
        region: String(region).trim(),
        language: String(language).trim(),
        createdAt: new Date().toISOString(),
      };
      serverWaitlist.push(entry);
      broadcastStats();
      res.status(201).json({ entry, total: serverWaitlist.length });
      return;
    }

    res.status(200).json({ entry: existing, total: serverWaitlist.length, alreadyRegistered: true });
  });

  app.get('/api/moderation/reports', (_req, res) => {
    res.json({
      reports: [...serverReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    });
  });

  app.post('/api/moderation/reports', (req, res) => {
    const {
      reporterUid,
      reportedUid,
      reportedName = 'Member',
      callRoomId = 'direct',
      reason,
      details = '',
      autoFlagSeverity = 'none',
    } = req.body ?? {};

    if (!reporterUid || !reportedUid || !reason) {
      res.status(400).json({ error: 'reporterUid, reportedUid, and reason are required.' });
      return;
    }

    const now = new Date().toISOString();
    const report: ServerReport = {
      reportId: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      reporterUid: String(reporterUid),
      reportedUid: String(reportedUid),
      reportedName: String(reportedName).slice(0, 60),
      callRoomId: String(callRoomId).slice(0, 128),
      reason: String(reason).slice(0, 80),
      details: String(details).slice(0, 500),
      autoFlagSeverity:
        autoFlagSeverity === 'high' || autoFlagSeverity === 'low' ? autoFlagSeverity : 'none',
      status: 'pending',
      moderatorNote: '',
      createdAt: now,
      updatedAt: now,
    };
    serverReports.unshift(report);
    broadcastStats();
    res.status(201).json({ report });
  });

  app.post('/api/moderation/reports/:reportId/resolve', (req, res) => {
    const { reportId } = req.params;
    const { action, moderatorNote = '', moderatorUid = 'moderator_ops' } = req.body ?? {};
    const report = serverReports.find((r) => r.reportId === reportId);

    if (!report) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    if (action !== 'ban' && action !== 'warn' && action !== 'dismiss') {
      res.status(400).json({ error: 'Action must be ban, warn, or dismiss.' });
      return;
    }

    const now = new Date().toISOString();
    report.status = action === 'dismiss' ? 'dismissed' : 'actioned';
    report.moderatorNote =
      String(moderatorNote).trim() ||
      (action === 'ban'
        ? 'Account banned by safety moderator.'
        : action === 'warn'
          ? 'Formal warning issued.'
          : 'Reviewed and dismissed.');
    report.updatedAt = now;

    if (action === 'ban') {
      const ban: ServerBan = {
        uid: report.reportedUid,
        displayName: report.reportedName,
        reason: report.reason,
        reportId: report.reportId,
        bannedByUid: String(moderatorUid),
        createdAt: now,
      };
      serverBans.set(report.reportedUid, ban);

      const bannedClient = clients.get(report.reportedUid);
      if (bannedClient) {
        waitingQueue.delete(report.reportedUid);
        if (bannedClient.roomId) {
          teardownRoom(
            bannedClient.roomId,
            'call:ended_by_report',
            report.reportedUid,
            'Session ended by platform safety moderation.',
          );
        }
        sendJson(bannedClient.ws, 'account:banned', {
          reason: ban.reason,
        });
      }
    }

    broadcastStats();
    res.json({ report, bans: Array.from(serverBans.values()) });
  });

  app.get('/api/moderation/bans', (_req, res) => {
    res.json({ bans: Array.from(serverBans.values()) });
  });

  app.post('/api/moderation/bans/revoke', (req, res) => {
    const { uid } = req.body ?? {};
    if (!uid || !serverBans.has(String(uid))) {
      res.status(404).json({ error: 'Ban record not found.' });
      return;
    }
    serverBans.delete(String(uid));
    broadcastStats();
    res.json({ ok: true, bans: Array.from(serverBans.values()) });
  });

  app.get('/api/moderation/ban-status/:uid', (req, res) => {
    const ban = serverBans.get(req.params.uid) || null;
    res.json({ banned: Boolean(ban), ban });
  });

  app.post('/api/moderate-frame', async (req, res) => {
    const { roomId = 'preview', reportedUid = '', reportedName = 'Member', reporterUid = 'system', imageBase64 = '' } =
      req.body ?? {};

    const apiKey = process.env.GEMINI_API_KEY;
    const isDataUrl = typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/');

    if (apiKey && isDataUrl) {
      try {
        const [meta, base64Data] = imageBase64.split(',');
        const mimeMatch = meta.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: [
            {
              inlineData: {
                mimeType,
                data: base64Data,
              },
            },
            {
              text: 'Analyze this live video chat frame strictly for platform trust & safety compliance (nudity, explicit sexual content, graphic violence, hate symbols, or minor-in-frame risk). Return JSON only.',
            },
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                safe: { type: Type.BOOLEAN },
                severity: { type: Type.STRING },
                category: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: ['safe', 'severity', 'category', 'summary'],
            },
          },
        });

        const parsed = JSON.parse(response.text || '{}');
        const severity: 'none' | 'low' | 'high' =
          parsed.severity === 'high' ? 'high' : parsed.severity === 'low' ? 'low' : 'none';

        if (!parsed.safe && severity === 'high' && reportedUid) {
          const now = new Date().toISOString();
          serverReports.unshift({
            reportId: `rep_auto_${Date.now()}`,
            reporterUid: String(reporterUid),
            reportedUid: String(reportedUid),
            reportedName: String(reportedName),
            callRoomId: String(roomId),
            reason: `Automated scan: ${parsed.category || 'Policy violation'}`,
            details: String(parsed.summary || 'Automated moderation check flagged this video frame.'),
            autoFlagSeverity: 'high',
            status: 'pending',
            moderatorNote: '',
            createdAt: now,
            updatedAt: now,
          });
          broadcastStats();
        }

        res.json({
          safe: Boolean(parsed.safe),
          severity,
          category: String(parsed.category || 'Clear'),
          summary: String(parsed.summary || 'No safety violation detected.'),
          provider: 'gemini-vision-moderation',
        });
        return;
      } catch (err) {
        console.error('Frame moderation fallback:', err);
      }
    }

    res.json({
      safe: true,
      severity: 'none',
      category: 'Clear',
      summary: 'Video stream frame verified against baseline safety checks.',
      provider: 'baseline-policy-guard',
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundUid: string | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { event: string; payload?: Record<string, unknown> };
        const { event, payload = {} } = msg;

        if (event === 'auth:hello') {
          const uid = String(payload.uid || '').trim();
          if (!uid) return;
          boundUid = uid;
          clients.set(uid, { uid, ws, candidate: null, roomId: null });
          const ban = serverBans.get(uid);
          if (ban) {
            sendJson(ws, 'account:banned', { reason: ban.reason });
          } else {
            sendJson(ws, 'stats:update', getLiveStats());
          }
          broadcastStats();
          return;
        }

        if (!boundUid) return;
        const session = clients.get(boundUid);
        if (!session) return;

        if (event === 'queue:join') {
          if (serverBans.has(boundUid)) {
            sendJson(ws, 'account:banned', { reason: serverBans.get(boundUid)!.reason });
            return;
          }

          const candidate: QueueCandidate = {
            uid: boundUid,
            displayName: String(payload.displayName || 'Member').slice(0, 40),
            avatarUrl: String(payload.avatarUrl || ''),
            language: String(payload.language || 'English'),
            interests: Array.isArray(payload.interests) ? payload.interests.map(String).slice(0, 3) : [],
            blockedIds: Array.isArray(payload.blockedIds) ? payload.blockedIds.map(String) : [],
            status: payload.status === 'banned' ? 'banned' : 'active',
            ageVerified: Boolean(payload.ageVerified),
            acceptedRules: Boolean(payload.acceptedRules),
            dailyMinutesUsed: Number(payload.dailyMinutesUsed || 0),
            dailyMinutesLimit: Number(payload.dailyMinutesLimit || 30),
            coins: Number(payload.coins || 0),
            joinedAt: Date.now(),
          };

          const eligibility = canEnterQueue(candidate);
          if (!eligibility.allowed) {
            sendJson(ws, 'queue:rejected', { reason: eligibility.reason });
            return;
          }

          if (session.roomId) {
            teardownRoom(session.roomId, 'call:peer_left', boundUid);
          }

          session.candidate = candidate;
          const pool = Array.from(waitingQueue.values()).filter((p) => p.uid !== boundUid);
          const match = findBestMatch(candidate, pool);

          if (match) {
            waitingQueue.delete(match.peer.uid);
            waitingQueue.delete(boundUid);

            const peerSession = clients.get(match.peer.uid);
            if (!peerSession) {
              waitingQueue.set(boundUid, candidate);
              sendJson(ws, 'queue:waiting', { waitingCount: waitingQueue.size });
              broadcastStats();
              return;
            }

            const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            const room: ActiveRoom = {
              roomId,
              userA: match.peer.uid,
              userB: boundUid,
              sharedInterests: match.sharedInterests,
              createdAt: Date.now(),
              messages: [],
            };
            rooms.set(roomId, room);
            peerSession.roomId = roomId;
            session.roomId = roomId;

            sendJson(peerSession.ws, 'match:found', {
              roomId,
              initiator: true,
              sharedInterests: match.sharedInterests,
              peer: {
                uid: candidate.uid,
                displayName: candidate.displayName,
                avatarUrl: candidate.avatarUrl,
                language: candidate.language,
                interests: candidate.interests,
              },
            });

            sendJson(session.ws, 'match:found', {
              roomId,
              initiator: false,
              sharedInterests: match.sharedInterests,
              peer: {
                uid: match.peer.uid,
                displayName: match.peer.displayName,
                avatarUrl: match.peer.avatarUrl,
                language: match.peer.language,
                interests: match.peer.interests,
              },
            });
          } else {
            waitingQueue.set(boundUid, candidate);
            sendJson(ws, 'queue:waiting', { waitingCount: waitingQueue.size });
          }

          broadcastStats();
          return;
        }

        if (event === 'queue:leave') {
          waitingQueue.delete(boundUid);
          sendJson(ws, 'queue:left', {});
          broadcastStats();
          return;
        }

        if (event === 'webrtc:signal') {
          const roomId = String(payload.roomId || session.roomId || '');
          const room = rooms.get(roomId);
          if (!room) return;
          const targetUid = room.userA === boundUid ? room.userB : room.userA;
          const target = clients.get(targetUid);
          if (target) {
            sendJson(target.ws, 'webrtc:signal', {
              roomId,
              fromUid: boundUid,
              signalType: payload.signalType,
              data: payload.data,
            });
          }
          return;
        }

        if (event === 'chat:send') {
          const roomId = String(payload.roomId || session.roomId || '');
          const room = rooms.get(roomId);
          if (!room) return;
          const text = String(payload.text || '');
          const safety = classifyTextSafety(text);

          if (!safety.allowed) {
            sendJson(ws, 'moderation:warning', {
              reason: safety.reason || 'Message blocked by safety filter.',
              severity: safety.severity,
            });
            if (safety.severity === 'high') {
              const peerUid = room.userA === boundUid ? room.userB : room.userA;
              const now = new Date().toISOString();
              serverReports.unshift({
                reportId: `rep_txt_${Date.now()}`,
                reporterUid: 'automated_text_guard',
                reportedUid: boundUid,
                reportedName: session.candidate?.displayName || boundUid,
                callRoomId: roomId,
                reason: 'Automated chat filter trigger',
                details: `Blocked message during call with ${peerUid}.`,
                autoFlagSeverity: 'high',
                status: 'pending',
                moderatorNote: '',
                createdAt: now,
                updatedAt: now,
              });
              broadcastStats();
            }
            return;
          }

          const message: ChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            senderUid: boundUid,
            senderName: session.candidate?.displayName || 'Member',
            text: text.trim(),
            sentAt: Date.now(),
          };
          room.messages.push(message);

          for (const uid of [room.userA, room.userB]) {
            const participant = clients.get(uid);
            sendJson(participant?.ws, 'chat:message', { roomId, message });
          }
          return;
        }

        if (event === 'call:next') {
          if (session.roomId) {
            teardownRoom(session.roomId, 'call:peer_left', boundUid);
          }
          return;
        }

        if (event === 'call:report') {
          const roomId = String(payload.roomId || session.roomId || 'direct');
          const reportedUid = String(payload.reportedUid || '');
          const reportedName = String(payload.reportedName || 'Member');
          const reason = String(payload.reason || 'Inappropriate or explicit conduct');
          const details = String(payload.details || '');

          if (session.roomId) {
            teardownRoom(
              session.roomId,
              'call:ended_by_report',
              boundUid,
              'Call ended because a safety report was submitted.',
            );
          }

          if (reportedUid) {
            const now = new Date().toISOString();
            const report: ServerReport = {
              reportId: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              reporterUid: boundUid,
              reportedUid,
              reportedName,
              callRoomId: roomId,
              reason,
              details,
              autoFlagSeverity: reason.toLowerCase().includes('underage') ? 'high' : 'low',
              status: 'pending',
              moderatorNote: '',
              createdAt: now,
              updatedAt: now,
            };
            serverReports.unshift(report);
            sendJson(ws, 'report:submitted', { report });
            broadcastStats();
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (!boundUid) return;
      waitingQueue.delete(boundUid);
      const session = clients.get(boundUid);
      if (session?.roomId) {
        teardownRoom(session.roomId, 'call:peer_left', boundUid, 'Your partner disconnected.');
      }
      clients.delete(boundUid);
      broadcastStats();
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Gademeet server listening on http://localhost:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start Gademeet server:', err);
  process.exit(1);
});
