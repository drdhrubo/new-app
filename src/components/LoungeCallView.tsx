import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Coins,
  Flag,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  ShieldCheck,
  SkipForward,
  Video,
} from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { INTEREST_TAGS, LANGUAGES, REPORT_REASONS } from '../lib/constants';
import { calculateRemainingMinutes, formatCallDuration } from '../lib/safety';
import type { ChatMessage, LiveStats, MatchPeer, UserProfile } from '../types';

type CallPhase = 'idle' | 'searching' | 'in_call';

interface LoungeCallViewProps {
  profile: UserProfile;
  blockedIds: string[];
  stats: LiveStats;
  onUpdatePreferences: (
    updates: Partial<
      Pick<UserProfile, 'displayName' | 'language' | 'interests' | 'dailyMinutesUsed' | 'coins'>
    >,
  ) => Promise<void>;
  onBlockPeer: (blockedUid: string, reason: string) => Promise<void>;
  onAccountBanned: () => void;
  onStatsUpdate: (stats: LiveStats) => void;
  onOpenModeration: () => void;
}

export function LoungeCallView({
  profile,
  blockedIds,
  stats,
  onUpdatePreferences,
  onBlockPeer,
  onAccountBanned,
  onStatsUpdate,
  onOpenModeration,
}: LoungeCallViewProps) {
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [wsConnected, setWsConnected] = useState(false);
  const [queueWaitSeconds, setQueueWaitSeconds] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [matchedPeer, setMatchedPeer] = useState<MatchPeer | null>(null);
  const [sharedInterests, setSharedInterests] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [moderationWarning, setModerationWarning] = useState<string | null>(null);
  const [frameCheckStatus, setFrameCheckStatus] = useState<string | null>(null);
  const [frameChecking, setFrameChecking] = useState(false);

  // Media controls
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [usingCanvasFallback, setUsingCanvasFallback] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const cleanupPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    setHasRemoteVideo(false);
  }, []);

  // Initialize local camera or graceful canvas studio stream
  useEffect(() => {
    let cancelled = false;
    let drawTimer: ReturnType<typeof setInterval> | null = null;

    async function initMedia() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setUsingCanvasFallback(false);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        // Headless or no camera hardware: render live Studio Feed via canvas.captureStream
        if (cancelled) return;
        const canvas = fallbackCanvasRef.current || document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        fallbackCanvasRef.current = canvas;
        const ctx = canvas.getContext('2d');
        const img = new Image();
        img.crossOrigin = 'anonymous';

        const drawFrame = () => {
          if (cancelled || !ctx) return;
          ctx.fillStyle = '#181A1F';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          if (img.complete && img.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(320, 200, 88, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(img, 232, 112, 176, 176);
            ctx.restore();
          }

          ctx.fillStyle = '#F8FAFC';
          ctx.font = '600 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(profileRef.current.displayName, 320, 336);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '400 15px sans-serif';
          ctx.fillText(`${profileRef.current.language} · Studio Feed`, 320, 366);
        };

        img.onload = drawFrame;
        img.src = profileRef.current.avatarUrl;
        drawFrame();
        drawTimer = setInterval(drawFrame, 250);

        const stream = canvas.captureStream(12);
        localStreamRef.current = stream;
        setUsingCanvasFallback(true);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      }
    }

    initMedia();

    return () => {
      cancelled = true;
      if (drawTimer) clearInterval(drawTimer);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, []);

  // Keep localVideoRef attached across phase transitions
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [phase]);

  const createPeerConnection = useCallback(
    (activeRoomId: string, isInitiator: boolean) => {
      cleanupPeerConnection();
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (stream && remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              event: 'webrtc:signal',
              payload: {
                roomId: activeRoomId,
                signalType: 'ice-candidate',
                data: event.candidate,
              },
            }),
          );
        }
      };

      if (isInitiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(
                JSON.stringify({
                  event: 'webrtc:signal',
                  payload: {
                    roomId: activeRoomId,
                    signalType: 'offer',
                    data: offer,
                  },
                }),
              );
            }
          })
          .catch(() => undefined);
      }

      return pc;
    },
    [cleanupPeerConnection],
  );

  // Connect real WebSocket to /ws
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          event: 'auth:hello',
          payload: { uid: profile.uid },
        }),
      );
    };

    ws.onmessage = async (event) => {
      try {
        const { event: evt, payload } = JSON.parse(event.data);

        if (evt === 'stats:update' && payload) {
          onStatsUpdate(payload);
          return;
        }

        if (evt === 'account:banned') {
          cleanupPeerConnection();
          setPhase('idle');
          setStatusNotice(`Account suspended: ${payload?.reason || 'Safety violation.'}`);
          onAccountBanned();
          return;
        }

        if (evt === 'queue:waiting') {
          setPhase('searching');
          setStatusNotice(null);
          return;
        }

        if (evt === 'queue:rejected') {
          setPhase('idle');
          setStatusNotice(payload?.reason || 'Unable to enter matchmaking queue.');
          return;
        }

        if (evt === 'queue:left') {
          setPhase('idle');
          return;
        }

        if (evt === 'match:found') {
          const newRoomId = String(payload.roomId);
          roomIdRef.current = newRoomId;
          setRoomId(newRoomId);
          setMatchedPeer(payload.peer);
          setSharedInterests(Array.isArray(payload.sharedInterests) ? payload.sharedInterests : []);
          setMessages([]);
          setCallSeconds(0);
          setModerationWarning(null);
          setFrameCheckStatus(null);
          setStatusNotice(null);
          setPhase('in_call');
          createPeerConnection(newRoomId, Boolean(payload.initiator));
          return;
        }

        if (evt === 'webrtc:signal') {
          const pc = pcRef.current;
          if (!pc || payload.roomId !== roomIdRef.current) return;
          if (payload.signalType === 'offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(
              JSON.stringify({
                event: 'webrtc:signal',
                payload: {
                  roomId: payload.roomId,
                  signalType: 'answer',
                  data: answer,
                },
              }),
            );
          } else if (payload.signalType === 'answer') {
            await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
          } else if (payload.signalType === 'ice-candidate') {
            await pc.addIceCandidate(new RTCIceCandidate(payload.data)).catch(() => undefined);
          }
          return;
        }

        if (evt === 'chat:message') {
          if (payload?.message) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === payload.message.id)) return prev;
              return [...prev, payload.message];
            });
          }
          return;
        }

        if (evt === 'moderation:warning') {
          setModerationWarning(payload?.reason || 'Message blocked by safety filter.');
          return;
        }

        if (evt === 'call:peer_left' || evt === 'call:ended_by_report') {
          cleanupPeerConnection();
          roomIdRef.current = null;
          setRoomId(null);
          setMatchedPeer(null);
          setPhase('idle');
          setStatusNotice(payload?.reason || 'Conversation ended.');
          return;
        }

        if (evt === 'report:submitted') {
          setStatusNotice('Report submitted to Trust & Safety. User blocked from future matches.');
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    return () => {
      cleanupPeerConnection();
      ws.close();
    };
  }, [cleanupPeerConnection, createPeerConnection, onAccountBanned, onStatsUpdate, profile.uid]);

  // Timers for queue wait and live call duration + daily minute tracking
  useEffect(() => {
    if (phase === 'searching') {
      setQueueWaitSeconds(0);
      const timer = setInterval(() => setQueueWaitSeconds((s) => s + 1), 1000);
      return () => clearInterval(timer);
    }
    if (phase === 'in_call') {
      let elapsed = 0;
      const timer = setInterval(() => {
        elapsed += 1;
        setCallSeconds(elapsed);
        if (elapsed % 30 === 0) {
          onUpdatePreferences({
            dailyMinutesUsed: Math.round((profileRef.current.dailyMinutesUsed + 0.5) * 10) / 10,
          }).catch(() => undefined);
        }
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, onUpdatePreferences]);

  const sendJoinQueue = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setStatusNotice('Reconnecting to matchmaking server...');
      return;
    }
    setStatusNotice(null);
    wsRef.current.send(
      JSON.stringify({
        event: 'queue:join',
        payload: {
          uid: profile.uid,
          displayName: profile.displayName,
          avatarUrl: profile.avatarUrl,
          language: profile.language,
          interests: profile.interests,
          blockedIds,
          status: profile.status,
          ageVerified: profile.ageVerified,
          acceptedRules: profile.acceptedRules,
          dailyMinutesUsed: profile.dailyMinutesUsed,
          dailyMinutesLimit: profile.dailyMinutesLimit,
          coins: profile.coins,
        },
      }),
    );
  }, [blockedIds, profile]);

  const handleCancelSearch = () => {
    wsRef.current?.send(JSON.stringify({ event: 'queue:leave', payload: {} }));
    setPhase('idle');
  };

  const handleNextMatch = () => {
    cleanupPeerConnection();
    wsRef.current?.send(JSON.stringify({ event: 'call:next', payload: {} }));
    roomIdRef.current = null;
    setRoomId(null);
    setMatchedPeer(null);
    sendJoinQueue();
  };

  const handleEndCall = () => {
    cleanupPeerConnection();
    wsRef.current?.send(JSON.stringify({ event: 'call:next', payload: {} }));
    roomIdRef.current = null;
    setRoomId(null);
    setMatchedPeer(null);
    setPhase('idle');
  };

  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleToggleCam = () => {
    const next = !camEnabled;
    setCamEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const handleSendChat = (e: FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !roomId) return;
    setModerationWarning(null);
    wsRef.current?.send(
      JSON.stringify({
        event: 'chat:send',
        payload: { roomId, text: chatInput },
      }),
    );
    setChatInput('');
  };

  const handleRunFrameCheck = async () => {
    if (!matchedPeer || !roomId) return;
    setFrameChecking(true);
    try {
      let imageBase64 = '';
      const targetVideo = remoteVideoRef.current || localVideoRef.current;
      if (targetVideo && targetVideo.videoWidth > 0) {
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = 320;
        snapCanvas.height = 240;
        const ctx = snapCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(targetVideo, 0, 0, 320, 240);
          imageBase64 = snapCanvas.toDataURL('image/jpeg', 0.7);
        }
      }

      const res = await fetch('/api/moderate-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          reportedUid: matchedPeer.uid,
          reportedName: matchedPeer.displayName,
          reporterUid: profile.uid,
          imageBase64,
        }),
      });
      const data = await res.json();
      setFrameCheckStatus(
        data.safe
          ? `Frame check passed (${data.category || 'Clear'})`
          : `Flagged (${data.severity}): ${data.summary}`,
      );
    } catch {
      setFrameCheckStatus('Frame safety check unavailable right now.');
    } finally {
      setFrameChecking(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!matchedPeer) return;
    setSubmittingReport(true);
    try {
      await onBlockPeer(matchedPeer.uid, reportReason);
      wsRef.current?.send(
        JSON.stringify({
          event: 'call:report',
          payload: {
            roomId: roomId || 'direct',
            reportedUid: matchedPeer.uid,
            reportedName: matchedPeer.displayName,
            reason: reportReason,
            details: reportDetails,
          },
        }),
      );

      // Persist in Firestore if Firebase-authenticated
      if (profile.authMode === 'firebase') {
        addDoc(collection(db, 'reports'), {
          reportId: `rep_${Date.now()}`,
          reporterUid: profile.uid,
          reportedUid: matchedPeer.uid,
          reportedName: matchedPeer.displayName,
          callRoomId: roomId || 'direct',
          reason: reportReason,
          details: reportDetails.slice(0, 500),
          autoFlagSeverity: 'low',
          status: 'pending',
          moderatorNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      cleanupPeerConnection();
      setReportOpen(false);
      setReportDetails('');
      roomIdRef.current = null;
      setRoomId(null);
      setMatchedPeer(null);
      setPhase('idle');
    } finally {
      setSubmittingReport(false);
    }
  };

  const toggleInterest = (tag: string) => {
    const exists = profile.interests.includes(tag);
    let next: string[];
    if (exists) {
      if (profile.interests.length <= 1) return;
      next = profile.interests.filter((t) => t !== tag);
    } else {
      next = profile.interests.length >= 3 ? [...profile.interests.slice(1), tag] : [...profile.interests, tag];
    }
    onUpdatePreferences({ interests: next }).catch(() => undefined);
  };

  const handleClaimSafetyPass = () => {
    onUpdatePreferences({
      coins: profile.coins + 15,
    }).catch(() => undefined);
    setStatusNotice('+15 Gademeet Coins added for completing a community safety check-in.');
  };

  const remainingMinutes = calculateRemainingMinutes(
    profile.dailyMinutesUsed,
    profile.dailyMinutesLimit,
  );

  if (profile.status === 'banned') {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-xl border border-[#DC2626]/30 bg-white p-8 space-y-4">
          <div className="flex items-center gap-2 text-[#DC2626]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold">Account Suspended</h1>
          </div>
          <p className="text-sm leading-relaxed text-neutral-600">
            This account has been blocked from live video matchmaking due to a safety or Community
            Rules violation. If you believe this was an error, contact safety@gademeet.com or
            review the Moderation Console.
          </p>
          <button
            type="button"
            onClick={onOpenModeration}
            className="rounded-lg bg-[#111315] px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer"
          >
            Open Moderation Console
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Center Main Stage */}
        <section className="lg:col-span-8 space-y-4">
          {/* Video Stage */}
          <div className="relative overflow-hidden rounded-xl border border-neutral-200 bg-[#111315] aspect-video">
            {phase === 'in_call' && matchedPeer ? (
              <>
                {/* Studio backdrop while/if remote WebRTC stream negotiates */}
                {!hasRemoteVideo && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
                    <img
                      src={matchedPeer.avatarUrl}
                      alt={matchedPeer.displayName}
                      referrerPolicy="no-referrer"
                      className="h-28 w-28 rounded-full border-2 border-white/20 object-cover"
                    />
                    <h2 className="mt-4 font-display text-2xl font-bold">
                      {matchedPeer.displayName}
                    </h2>
                    <p className="mt-1 text-sm text-neutral-300">
                      {matchedPeer.language} · {sharedInterests.join(' · ')}
                    </p>
                    <p className="mt-2 text-xs text-neutral-400">
                      Live audio/video WebRTC peer session connected
                    </p>
                  </div>
                )}

                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  onPlaying={(e) => {
                    if (e.currentTarget.videoWidth > 0) {
                      setHasRemoteVideo(true);
                    }
                  }}
                  className={`h-full w-full object-cover ${hasRemoteVideo ? 'opacity-100' : 'opacity-0'}`}
                />

                {/* Top Call Info Bar with Measured Scrim */}
                <div className="absolute top-0 left-0 right-0 flex items-center justify-between bg-gradient-to-b from-black/80 via-black/40 to-transparent p-4 text-white">
                  <div>
                    <p className="font-display text-sm font-semibold">{matchedPeer.displayName}</p>
                    <p className="text-xs text-neutral-200">
                      {matchedPeer.language} · {sharedInterests.join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-white tabular-nums">
                      {formatCallDuration(callSeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={handleRunFrameCheck}
                      disabled={frameChecking}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm hover:bg-white/25 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{frameChecking ? 'Scanning...' : 'Frame Safety Check'}</span>
                    </button>
                  </div>
                </div>

                {/* Local PiP Camera Preview */}
                <div className="absolute bottom-4 right-4 w-36 sm:w-44 aspect-video overflow-hidden rounded-lg border border-white/20 bg-neutral-900 shadow-lg">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`h-full w-full object-cover ${camEnabled ? 'opacity-100' : 'opacity-20'}`}
                  />
                  <span className="absolute bottom-1.5 left-2 text-[11px] font-medium text-white drop-shadow">
                    You
                  </span>
                </div>
              </>
            ) : (
              <>
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${camEnabled ? 'opacity-100' : 'opacity-20'}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 flex flex-col gap-3 p-6 text-white sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-xs text-neutral-300">
                      {usingCanvasFallback
                        ? 'Studio Canvas Feed Active (No Hardware Camera Detected)'
                        : 'Local Camera Ready'}
                      {' · '}
                      {wsConnected ? 'Match Server Connected' : 'Connecting...'}
                    </p>
                    <h1 className="mt-1 font-display text-2xl font-bold">
                      {phase === 'searching'
                        ? `Searching ${profile.language} matches (${formatCallDuration(queueWaitSeconds)})`
                        : `${profile.displayName} · Ready to match`}
                    </h1>
                    <p className="mt-1 text-xs text-neutral-300">
                      Interests: {profile.interests.join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {phase === 'searching' ? (
                      <button
                        type="button"
                        onClick={handleCancelSearch}
                        className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#111315] hover:bg-neutral-100 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Cancel Search</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={sendJoinQueue}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Video className="h-4 w-4" aria-hidden="true" />
                        <span>Find Interest Match</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Call & Device Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  micEnabled
                    ? 'border-neutral-200 bg-white text-[#111315] hover:bg-neutral-50'
                    : 'border-[#DC2626]/30 bg-red-50 text-[#DC2626]'
                }`}
              >
                {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                <span>{micEnabled ? 'Mic On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleCam}
                aria-label={camEnabled ? 'Turn camera off' : 'Turn camera on'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  camEnabled
                    ? 'border-neutral-200 bg-white text-[#111315] hover:bg-neutral-50'
                    : 'border-[#DC2626]/30 bg-red-50 text-[#DC2626]'
                }`}
              >
                {camEnabled ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
                <span>{camEnabled ? 'Camera On' : 'Camera Off'}</span>
              </button>
            </div>

            {phase === 'in_call' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleEndCall}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:bg-neutral-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneOff className="h-4 w-4" aria-hidden="true" />
                  <span>Leave Call</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextMatch}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                  <span>Next Match</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  <span>Report & Block</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-neutral-500 tabular-nums">
                Queue: {stats.waitingInQueue} waiting · {stats.activeCalls} active calls ·{' '}
                {stats.onlineUsers} online
              </p>
            )}
          </div>

          {frameCheckStatus && (
            <div className="rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-xs text-neutral-700">
              {frameCheckStatus}
            </div>
          )}

          {statusNotice && (
            <div className="rounded-lg border border-[#1D4ED8]/25 bg-blue-50 px-4 py-3 text-sm text-[#1E3A8A]">
              {statusNotice}
            </div>
          )}

          {/* Interest & Language Match Selector (Idle state) */}
          {phase !== 'in_call' && (
            <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#111315]">
                    Match criteria
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Pick 1 to 3 interests and your primary conversation language
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="lounge-lang" className="text-xs font-medium text-neutral-600">
                    Language
                  </label>
                  <select
                    id="lounge-lang"
                    value={profile.language}
                    onChange={(e) =>
                      onUpdatePreferences({ language: e.target.value }).catch(() => undefined)
                    }
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-[#111315]"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {INTEREST_TAGS.map((tag) => {
                  const selected = profile.interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleInterest(tag)}
                      aria-pressed={selected}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-300'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Minute Cap / Coins + Live In-Call Text Chat */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500">Daily free video allowance</span>
              <span className="font-mono text-xs font-medium text-[#111315] tabular-nums">
                {remainingMinutes} / {profile.dailyMinutesLimit} min left
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full bg-[#1D4ED8] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(5, (remainingMinutes / profile.dailyMinutesLimit) * 100),
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111315] tabular-nums">
                <Coins className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                <span>{profile.coins} Coins</span>
              </span>
              <button
                type="button"
                onClick={handleClaimSafetyPass}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Earn +15 Coins
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col rounded-xl border border-neutral-200 bg-white overflow-hidden min-h-[380px]">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
              <h2 className="font-display text-sm font-semibold text-[#111315]">In-call text chat</h2>
              <span className="text-xs text-neutral-500">Auto-moderated</span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
              {phase !== 'in_call' ? (
                <div className="flex h-full flex-col items-center justify-center text-center px-4 py-8">
                  <p className="text-sm font-medium text-neutral-700">No active conversation</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Start a match to exchange live messages with your language partner.
                  </p>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500">
                  Connected with {matchedPeer?.displayName}. Say hello to begin practicing.
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderUid === profile.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[11px] text-neutral-400 mb-0.5">
                        {isMine ? 'You' : msg.senderName}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                          isMine
                            ? 'bg-[#1D4ED8] text-white'
                            : 'bg-neutral-100 text-[#111315]'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {moderationWarning && (
              <div className="border-t border-[#DC2626]/20 bg-red-50 px-4 py-2 text-xs text-[#DC2626]">
                {moderationWarning}
              </div>
            )}

            <form
              onSubmit={handleSendChat}
              className="flex items-center gap-2 border-t border-neutral-200 p-3"
            >
              <label htmlFor="in-call-chat-input" className="sr-only">
                Send message
              </label>
              <input
                id="in-call-chat-input"
                type="text"
                disabled={phase !== 'in_call'}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  phase === 'in_call' ? 'Type a message...' : 'Match to enable chat...'
                }
                maxLength={500}
                className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-[#111315] disabled:bg-neutral-50 focus:border-[#1D4ED8] focus:outline-none"
              />
              <button
                type="submit"
                disabled={phase !== 'in_call' || !chatInput.trim()}
                aria-label="Send chat message"
                className="rounded-lg bg-[#111315] p-2 text-white hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Report & Block Modal */}
      {reportOpen && matchedPeer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xl">
            <h2 id="report-modal-title" className="font-display text-xl font-bold text-[#111315]">
              Report & block {matchedPeer.displayName}
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Submitting ends the call immediately, prevents future rematching, and routes this case
              to Trust & Safety within 15 minutes.
            </p>

            <form onSubmit={handleSubmitReport} className="mt-4 space-y-4">
              <div>
                <label htmlFor="report-reason" className="block text-xs font-medium text-[#111315]">
                  Reason
                </label>
                <select
                  id="report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315]"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="report-details" className="block text-xs font-medium text-[#111315]">
                  Incident details (optional)
                </label>
                <textarea
                  id="report-details"
                  rows={3}
                  maxLength={500}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe what happened..."
                  className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[#111315]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-[#111315] hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report & End Call'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
