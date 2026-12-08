import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canEnterQueue,
  calculateMatchScore,
  findBestMatch,
  type QueueCandidate,
} from './matchmaking';

function makeCandidate(overrides: Partial<QueueCandidate> = {}): QueueCandidate {
  return {
    uid: 'user_a',
    displayName: 'User A',
    avatarUrl: '',
    language: 'English',
    interests: ['Language Practice', 'Film & Photography'],
    blockedIds: [],
    status: 'active',
    ageVerified: true,
    acceptedRules: true,
    dailyMinutesUsed: 5,
    dailyMinutesLimit: 30,
    coins: 20,
    joinedAt: 1000,
    ...overrides,
  };
}

test('canEnterQueue enforces 18+, accepted rules, active status, and quota', () => {
  assert.equal(canEnterQueue(makeCandidate()).allowed, true);
  assert.equal(canEnterQueue(makeCandidate({ ageVerified: false })).allowed, false);
  assert.equal(canEnterQueue(makeCandidate({ acceptedRules: false })).allowed, false);
  assert.equal(canEnterQueue(makeCandidate({ status: 'banned' })).allowed, false);
  assert.equal(canEnterQueue(makeCandidate({ interests: [] })).allowed, false);
  assert.equal(
    canEnterQueue(makeCandidate({ dailyMinutesUsed: 30, dailyMinutesLimit: 30, coins: 0 })).allowed,
    false,
  );
  assert.equal(
    canEnterQueue(makeCandidate({ dailyMinutesUsed: 30, dailyMinutesLimit: 30, coins: 10 })).allowed,
    true,
  );
});

test('calculateMatchScore excludes self, banned users, and mutual blocklists', () => {
  const a = makeCandidate({ uid: 'alice', blockedIds: ['charlie'] });
  const b = makeCandidate({ uid: 'bob', language: 'English', interests: ['Language Practice'] });
  const c = makeCandidate({ uid: 'charlie' });
  const d = makeCandidate({ uid: 'dave', blockedIds: ['alice'] });

  assert.equal(calculateMatchScore(a, a), -1);
  assert.equal(calculateMatchScore(a, c), -1);
  assert.equal(calculateMatchScore(a, d), -1);
  assert.equal(calculateMatchScore(a, makeCandidate({ uid: 'eve', status: 'banned' })), -1);
  assert.ok(calculateMatchScore(a, b, 1000) >= 15);
});

test('findBestMatch prioritizes shared interests and language', () => {
  const alice = makeCandidate({
    uid: 'alice',
    language: 'Bengali',
    interests: ['Software & Design', 'Language Practice'],
  });
  const lowMatch = makeCandidate({
    uid: 'low',
    language: 'French',
    interests: ['Chess & Strategy'],
  });
  const highMatch = makeCandidate({
    uid: 'high',
    language: 'Bengali',
    interests: ['Software & Design', 'Language Practice'],
  });

  const match = findBestMatch(alice, [lowMatch, highMatch], 5000);
  assert.ok(match);
  assert.equal(match.peer.uid, 'high');
  assert.deepEqual(match.sharedInterests, ['Software & Design', 'Language Practice']);
});
