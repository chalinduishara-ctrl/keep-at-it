import '../models/edux_models.dart';

const Duration presenceHeartbeatInterval = Duration(seconds: 35);
const Duration presenceRefreshTickInterval = Duration(seconds: 15);
const int presenceStaleTtlMs = 95000;
const int presenceFutureSkewGuardMs = 120000;

int? parsePresenceTimestampMs(String? iso) {
  if (iso == null || iso.trim().isEmpty) return null;
  final dt = DateTime.tryParse(iso);
  return dt?.millisecondsSinceEpoch;
}

bool isScholarEffectivelyOnline({
  required bool isOnlineFlag,
  String? lastSeenAt,
  int? nowMs,
  int ttlMs = presenceStaleTtlMs,
}) {
  if (!isOnlineFlag) return false;
  final tsMs = parsePresenceTimestampMs(lastSeenAt);
  if (tsMs == null) return false;
  final currentMs = nowMs ?? DateTime.now().millisecondsSinceEpoch;
  final ageMs = currentMs - tsMs;
  if (ageMs < -presenceFutureSkewGuardMs) {
    return true;
  }
  return ageMs <= ttlMs;
}

List<PeerScholar> resolveEffectivePeers(
  List<PeerScholar> peers, {
  int? nowMs,
  int ttlMs = presenceStaleTtlMs,
}) {
  final currentMs = nowMs ?? DateTime.now().millisecondsSinceEpoch;
  return peers.map((peer) {
    final rawFlag = peer.rawIsOnline ?? peer.isOnline;
    final effectiveOnline = peer.lastSeenAt != null
        ? isScholarEffectivelyOnline(
            isOnlineFlag: rawFlag,
            lastSeenAt: peer.lastSeenAt,
            nowMs: currentMs,
            ttlMs: ttlMs,
          )
        : rawFlag;
    if (peer.isOnline == effectiveOnline && peer.rawIsOnline == rawFlag) {
      return peer;
    }
    return peer.copyWith(
      isOnline: effectiveOnline,
      rawIsOnline: rawFlag,
    );
  }).toList(growable: false);
}

bool canBroadcastOnlineStatus({
  required bool isSignedIn,
  required bool workspaceSynced,
  required bool publicProfile,
  required bool showOnlineStatus,
  required bool isAppForeground,
}) {
  return isSignedIn &&
      workspaceSynced &&
      publicProfile &&
      showOnlineStatus &&
      isAppForeground;
}
