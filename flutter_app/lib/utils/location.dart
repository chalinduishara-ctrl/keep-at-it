import 'dart:math' as math;

import '../models/edux_models.dart';

class StudyHubLocation {
  final String label;
  final double lat;
  final double lng;

  const StudyHubLocation({
    required this.label,
    required this.lat,
    required this.lng,
  });
}

const List<StudyHubLocation> sriLankaStudyHubs = [
  StudyHubLocation(label: 'Colombo', lat: 6.9, lng: 79.85),
  StudyHubLocation(label: 'Gampaha', lat: 7.1, lng: 80.0),
  StudyHubLocation(label: 'Kalutara', lat: 6.6, lng: 79.95),
  StudyHubLocation(label: 'Kandy', lat: 7.3, lng: 80.65),
  StudyHubLocation(label: 'Galle', lat: 6.05, lng: 80.2),
  StudyHubLocation(label: 'Matara', lat: 5.95, lng: 80.55),
  StudyHubLocation(label: 'Kurunegala', lat: 7.5, lng: 80.35),
  StudyHubLocation(label: 'Negombo', lat: 7.2, lng: 79.85),
  StudyHubLocation(label: 'Ratnapura', lat: 6.7, lng: 80.4),
  StudyHubLocation(label: 'Kegalle', lat: 7.25, lng: 80.35),
  StudyHubLocation(label: 'Anuradhapura', lat: 8.3, lng: 80.4),
  StudyHubLocation(label: 'Polonnaruwa', lat: 7.95, lng: 81.0),
  StudyHubLocation(label: 'Badulla', lat: 7.0, lng: 81.05),
  StudyHubLocation(label: 'Jaffna', lat: 9.65, lng: 80.0),
  StudyHubLocation(label: 'Batticaloa', lat: 7.7, lng: 81.7),
  StudyHubLocation(label: 'Trincomalee', lat: 8.6, lng: 81.2),
  StudyHubLocation(label: 'Matale', lat: 7.45, lng: 80.6),
  StudyHubLocation(label: 'Nuwara Eliya', lat: 6.95, lng: 80.8),
  StudyHubLocation(label: 'Hambantota', lat: 6.15, lng: 81.1),
  StudyHubLocation(label: 'Chilaw', lat: 7.55, lng: 79.8),
];

const double nearbyRadiusKm = 35.0;

/// Rounds GPS coordinates to a coarse ~5 km privacy grid (0.05 degrees)
/// so exact home/school positions are never stored or shared publicly.
double coarsenCoordinate(double coord) {
  if (!coord.isFinite) return 0.0;
  return (coord * 20).roundToDouble() / 20.0;
}

/// Computes great-circle Haversine distance in kilometers, rounded to 1 decimal place.
double calculateDistanceKm(
  double lat1,
  double lng1,
  double lat2,
  double lng2,
) {
  double toRad(double deg) => (deg * math.pi) / 180.0;
  const earthRadiusKm = 6371.0;
  final dLat = toRad(lat2 - lat1);
  final dLng = toRad(lng2 - lng1);
  final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
      math.cos(toRad(lat1)) *
          math.cos(toRad(lat2)) *
          math.sin(dLng / 2) *
          math.sin(dLng / 2);
  final c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
  return ((earthRadiusKm * c) * 10).roundToDouble() / 10.0;
}

StudyHubLocation? findNearestStudyHub(double lat, double lng) {
  if (!lat.isFinite || !lng.isFinite) return null;
  StudyHubLocation? best;
  var bestDist = double.infinity;
  for (final hub in sriLankaStudyHubs) {
    final dist = calculateDistanceKm(lat, lng, hub.lat, hub.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = hub;
    }
  }
  return (best != null && bestDist <= 60) ? best : null;
}

class RankedPeer {
  final PeerScholar peer;
  final double? distanceKm;
  final bool isNearby;

  const RankedPeer({
    required this.peer,
    this.distanceKm,
    required this.isNearby,
  });
}

String formatDistanceLabel(double? distanceKm, String? locationLabel) {
  if (distanceKm != null) {
    if (distanceKm < 2) {
      return (locationLabel != null && locationLabel.isNotEmpty)
          ? '$locationLabel · < 2 km'
          : 'Very close (< 2 km)';
    }
    final rounded = distanceKm.round();
    return (locationLabel != null && locationLabel.isNotEmpty)
        ? '$locationLabel · ~$rounded km'
        : '~$rounded km away';
  }
  return locationLabel ?? '';
}

/// Filters signed-in scholars by query (name, stream, or location label) and ranks
/// nearby scholars at the top of the list (shortest distance first, online first on ties).
List<RankedPeer> rankPeersForChat(
  List<PeerScholar> peers,
  UserProfile currentUser,
  String query,
) {
  final q = query.trim().toLowerCase();
  final hasUserCoords = currentUser.approxLat != null &&
      currentUser.approxLng != null &&
      currentUser.approxLat!.isFinite &&
      currentUser.approxLng!.isFinite;
  final normalizedUserLabel = (currentUser.locationLabel ?? '').trim().toLowerCase();

  final filtered = peers.where((peer) {
    if (q.isEmpty) return true;
    return peer.displayName.toLowerCase().includes(q) ||
        peer.stream.toLowerCase().includes(q) ||
        (peer.locationLabel ?? '').toLowerCase().includes(q);
  }).toList();

  final ranked = filtered.map((peer) {
    final hasPeerCoords = peer.approxLat != null &&
        peer.approxLng != null &&
        peer.approxLat!.isFinite &&
        peer.approxLng!.isFinite;

    double? distanceKm;
    if (hasUserCoords && hasPeerCoords) {
      distanceKm = calculateDistanceKm(
        currentUser.approxLat!,
        currentUser.approxLng!,
        peer.approxLat!,
        peer.approxLng!,
      );
    }

    final sameAreaLabel = normalizedUserLabel.isNotEmpty &&
        (peer.locationLabel ?? '').trim().toLowerCase() == normalizedUserLabel;

    final isNearby =
        (distanceKm != null && distanceKm <= nearbyRadiusKm) || sameAreaLabel;

    return RankedPeer(
      peer: peer,
      distanceKm: distanceKm,
      isNearby: isNearby,
    );
  }).toList();

  ranked.sort((a, b) {
    if (a.isNearby != b.isNearby) return a.isNearby ? -1 : 1;
    if (a.distanceKm != null && b.distanceKm != null) {
      if ((a.distanceKm! - b.distanceKm!).abs() >= 1) {
        return a.distanceKm!.compareTo(b.distanceKm!);
      }
    } else if (a.distanceKm != null) {
      return -1;
    } else if (b.distanceKm != null) {
      return 1;
    }
    if (a.peer.isOnline != b.peer.isOnline) return a.peer.isOnline ? -1 : 1;
    return b.peer.totalStudyMinutes.compareTo(a.peer.totalStudyMinutes);
  });

  return ranked;
}

extension on String {
  bool includes(String needle) => contains(needle);
}
