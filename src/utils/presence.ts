import type { PeerScholar } from '../types/edux';

export const PRESENCE_HEARTBEAT_MS = 35_000;
export const PRESENCE_STALE_TTL_MS = 95_000;
export const PRESENCE_REFRESH_TICK_MS = 15_000;
export const PRESENCE_FUTURE_SKEW_GUARD_MS = 120_000;

export interface PresenceCheckInput {
  isOnlineFlag: boolean;
  lastSeenAt?: string | number | null;
  nowMs?: number;
  ttlMs?: number;
}

export function parsePresenceTimestampMs(val: string | number | null | undefined): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

/**
 * Evaluates whether a peer is genuinely online right now.
 * Prevents "ghost online" states when tabs crash or mobile connections drop silently.
 */
export function isScholarEffectivelyOnline({
  isOnlineFlag,
  lastSeenAt,
  nowMs = Date.now(),
  ttlMs = PRESENCE_STALE_TTL_MS,
}: PresenceCheckInput): boolean {
  if (!isOnlineFlag) return false;
  const tsMs = parsePresenceTimestampMs(lastSeenAt);
  if (tsMs === null) return false;
  const ageMs = nowMs - tsMs;
  if (ageMs < -PRESENCE_FUTURE_SKEW_GUARD_MS) {
    // Severely skewed future timestamp still indicates an active fresh update
    return true;
  }
  return ageMs <= ttlMs;
}

/**
 * Resolves effective online state for every peer using their raw flag + lastSeenAt timestamp.
 */
export function resolveEffectivePeers(
  peers: PeerScholar[],
  nowMs: number = Date.now(),
  ttlMs: number = PRESENCE_STALE_TTL_MS
): PeerScholar[] {
  return peers.map((peer) => {
    const rawFlag = peer.rawIsOnline ?? peer.isOnline;
    const effectiveOnline =
      peer.lastSeenAt !== undefined
        ? isScholarEffectivelyOnline({
            isOnlineFlag: rawFlag,
            lastSeenAt: peer.lastSeenAt,
            nowMs,
            ttlMs,
          })
        : Boolean(rawFlag);
    if (peer.isOnline === effectiveOnline && peer.rawIsOnline === rawFlag) {
      return peer;
    }
    return {
      ...peer,
      rawIsOnline: rawFlag,
      isOnline: effectiveOnline,
    };
  });
}

export function canBroadcastOnlineStatus(options: {
  isSignedIn: boolean;
  workspaceSynced: boolean;
  publicProfile: boolean;
  showOnlineStatus: boolean;
  isPageVisible: boolean;
  isNetworkOnline: boolean;
}): boolean {
  return (
    options.isSignedIn &&
    options.workspaceSynced &&
    options.publicProfile &&
    options.showOnlineStatus &&
    options.isPageVisible &&
    options.isNetworkOnline
  );
}
