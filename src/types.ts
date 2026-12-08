export type AppView = 'landing' | 'lounge' | 'hours' | 'moderation' | 'legal';

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarUrl: string;
  language: string;
  interests: string[];
  ageVerified: boolean;
  acceptedRules: boolean;
  dailyMinutesUsed: number;
  dailyMinutesLimit: number;
  coins: number;
  status: 'active' | 'banned';
  birthYear?: number;
  email?: string;
  authMode: 'firebase' | 'preview';
}

export interface MatchPeer {
  uid: string;
  displayName: string;
  avatarUrl: string;
  language: string;
  interests: string[];
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  sentAt: number;
}

export interface SafetyReport {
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

export interface BanRecord {
  uid: string;
  displayName?: string;
  reason: string;
  reportId: string;
  bannedByUid: string;
  createdAt: string;
}

export interface LiveStats {
  onlineUsers: number;
  waitingInQueue: number;
  activeCalls: number;
  pendingReports: number;
  totalBans: number;
  waitlistCount: number;
}
