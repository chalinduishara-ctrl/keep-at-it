import test from 'node:test';
import assert from 'node:assert/strict';
import type { PeerScholar } from '../types/edux';
import {
  canBroadcastOnlineStatus,
  isScholarEffectivelyOnline,
  PRESENCE_STALE_TTL_MS,
  resolveEffectivePeers,
} from './presence.ts';

function makePeer(overrides: Partial<PeerScholar> = {}): PeerScholar {
  return {
    uid: 'peer_1',
    displayName: 'Kavindi Perera',
    stream: 'A/L Physical Science',
    bio: '',
    totalStudyMinutes: 120,
    isOnline: true,
    rawIsOnline: true,
    followersCount: 4,
    mutualCount: 0,
    ...overrides,
  };
}

test('marks scholar online when isOnline flag is true and heartbeat is fresh', () => {
  const now = 1_750_000_000_000;
  const freshTs = new Date(now - 25_000).toISOString();
  assert.equal(
    isScholarEffectivelyOnline({
      isOnlineFlag: true,
      lastSeenAt: freshTs,
      nowMs: now,
    }),
    true
  );
});

test('marks scholar offline when heartbeat exceeds stale TTL even if Firestore flag is true', () => {
  const now = 1_750_000_000_000;
  const staleTs = new Date(now - PRESENCE_STALE_TTL_MS - 5_000).toISOString();
  assert.equal(
    isScholarEffectivelyOnline({
      isOnlineFlag: true,
      lastSeenAt: staleTs,
      nowMs: now,
    }),
    false
  );
});

test('marks scholar offline immediately when explicit flag is false even with recent timestamp', () => {
  const now = 1_750_000_000_000;
  const justNow = new Date(now - 1_000).toISOString();
  assert.equal(
    isScholarEffectivelyOnline({
      isOnlineFlag: false,
      lastSeenAt: justNow,
      nowMs: now,
    }),
    false
  );
});

test('marks scholar offline when timestamp is missing', () => {
  assert.equal(
    isScholarEffectivelyOnline({
      isOnlineFlag: true,
      lastSeenAt: undefined,
      nowMs: 1_750_000_000_000,
    }),
    false
  );
});

test('flips peer from online to offline automatically as client clock advances past TTL', () => {
  const start = 1_750_000_000_000;
  const peers: PeerScholar[] = [
    makePeer({
      uid: 'active',
      isOnline: true,
      rawIsOnline: true,
      lastSeenAt: new Date(start - 15_000).toISOString(),
    }),
    makePeer({
      uid: 'crashed',
      isOnline: true,
      rawIsOnline: true,
      lastSeenAt: new Date(start - 80_000).toISOString(),
    }),
    makePeer({
      uid: 'signed_out',
      isOnline: false,
      rawIsOnline: false,
      lastSeenAt: new Date(start - 5_000).toISOString(),
    }),
  ];

  const initialResolved = resolveEffectivePeers(peers, start);
  assert.equal(initialResolved.find((p) => p.uid === 'active')?.isOnline, true);
  assert.equal(initialResolved.find((p) => p.uid === 'crashed')?.isOnline, true);
  assert.equal(initialResolved.find((p) => p.uid === 'signed_out')?.isOnline, false);

  const laterResolved = resolveEffectivePeers(initialResolved, start + 25_000);
  assert.equal(laterResolved.find((p) => p.uid === 'active')?.isOnline, true);
  assert.equal(laterResolved.find((p) => p.uid === 'crashed')?.isOnline, false);
  assert.equal(laterResolved.find((p) => p.uid === 'signed_out')?.isOnline, false);
});

test('gates online broadcast strictly by privacy, visibility, and network state', () => {
  const base = {
    isSignedIn: true,
    workspaceSynced: true,
    publicProfile: true,
    showOnlineStatus: true,
    isPageVisible: true,
    isNetworkOnline: true,
  };
  assert.equal(canBroadcastOnlineStatus(base), true);
  assert.equal(canBroadcastOnlineStatus({ ...base, showOnlineStatus: false }), false);
  assert.equal(canBroadcastOnlineStatus({ ...base, publicProfile: false }), false);
  assert.equal(canBroadcastOnlineStatus({ ...base, isPageVisible: false }), false);
  assert.equal(canBroadcastOnlineStatus({ ...base, isNetworkOnline: false }), false);
  assert.equal(canBroadcastOnlineStatus({ ...base, workspaceSynced: false }), false);
});
