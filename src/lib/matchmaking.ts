export interface QueueCandidate {
  uid: string;
  displayName: string;
  avatarUrl: string;
  language: string;
  interests: string[];
  blockedIds: string[];
  status: 'active' | 'banned';
  ageVerified: boolean;
  acceptedRules: boolean;
  dailyMinutesUsed: number;
  dailyMinutesLimit: number;
  coins: number;
  joinedAt: number;
}

export interface MatchEligibilityResult {
  allowed: boolean;
  reason?: string;
}

export function canEnterQueue(candidate: QueueCandidate): MatchEligibilityResult {
  if (candidate.status === 'banned') {
    return { allowed: false, reason: 'Account suspended for community safety violations.' };
  }
  if (!candidate.ageVerified) {
    return { allowed: false, reason: '18+ age verification is required before matching.' };
  }
  if (!candidate.acceptedRules) {
    return { allowed: false, reason: 'You must accept the Community Rules before entering a call.' };
  }
  if (!candidate.interests || candidate.interests.length < 1 || candidate.interests.length > 3) {
    return { allowed: false, reason: 'Select between 1 and 3 interest tags to match.' };
  }
  if (candidate.dailyMinutesUsed >= candidate.dailyMinutesLimit && candidate.coins < 10) {
    return {
      allowed: false,
      reason: 'Daily free video allowance reached. Watch a brief safety pass or unlock extra minutes.',
    };
  }
  return { allowed: true };
}

export function calculateMatchScore(a: QueueCandidate, b: QueueCandidate, now = Date.now()): number {
  if (a.uid === b.uid) return -1;
  if (a.status === 'banned' || b.status === 'banned') return -1;
  if (a.blockedIds.includes(b.uid) || b.blockedIds.includes(a.uid)) return -1;

  const sharedInterests = a.interests.filter((tag) => b.interests.includes(tag)).length;
  const sameLanguage = a.language.toLowerCase() === b.language.toLowerCase() ? 1 : 0;
  const waitSeconds = Math.max(0, (now - b.joinedAt) / 1000);
  const waitBonus = Math.min(3, Math.floor(waitSeconds / 10));

  return sharedInterests * 10 + sameLanguage * 5 + waitBonus;
}

export function findBestMatch(
  candidate: QueueCandidate,
  queue: QueueCandidate[],
  now = Date.now(),
): { peer: QueueCandidate; sharedInterests: string[]; score: number } | null {
  let bestPeer: QueueCandidate | null = null;
  let bestScore = -1;

  for (const peer of queue) {
    const score = calculateMatchScore(candidate, peer, now);
    if (score > bestScore) {
      bestScore = score;
      bestPeer = peer;
    }
  }

  if (!bestPeer || bestScore < 0) return null;

  const sharedInterests = candidate.interests.filter((tag) => bestPeer!.interests.includes(tag));
  return {
    peer: bestPeer,
    sharedInterests: sharedInterests.length > 0 ? sharedInterests : [bestPeer.interests[0] || candidate.interests[0]],
    score: bestScore,
  };
}
