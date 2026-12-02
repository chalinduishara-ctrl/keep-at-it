import type { PeerScholar, UserProfile } from '../types/edux';

export interface StudyHubLocation {
  label: string;
  lat: number;
  lng: number;
}

export const SRI_LANKA_STUDY_HUBS: StudyHubLocation[] = [
  { label: 'Colombo', lat: 6.9, lng: 79.85 },
  { label: 'Gampaha', lat: 7.1, lng: 80.0 },
  { label: 'Kalutara', lat: 6.6, lng: 79.95 },
  { label: 'Kandy', lat: 7.3, lng: 80.65 },
  { label: 'Galle', lat: 6.05, lng: 80.2 },
  { label: 'Matara', lat: 5.95, lng: 80.55 },
  { label: 'Kurunegala', lat: 7.5, lng: 80.35 },
  { label: 'Negombo', lat: 7.2, lng: 79.85 },
  { label: 'Ratnapura', lat: 6.7, lng: 80.4 },
  { label: 'Kegalle', lat: 7.25, lng: 80.35 },
  { label: 'Anuradhapura', lat: 8.3, lng: 80.4 },
  { label: 'Polonnaruwa', lat: 7.95, lng: 81.0 },
  { label: 'Badulla', lat: 7.0, lng: 81.05 },
  { label: 'Jaffna', lat: 9.65, lng: 80.0 },
  { label: 'Batticaloa', lat: 7.7, lng: 81.7 },
  { label: 'Trincomalee', lat: 8.6, lng: 81.2 },
  { label: 'Matale', lat: 7.45, lng: 80.6 },
  { label: 'Nuwara Eliya', lat: 6.95, lng: 80.8 },
  { label: 'Hambantota', lat: 6.15, lng: 81.1 },
  { label: 'Chilaw', lat: 7.55, lng: 79.8 },
];

export const NEARBY_RADIUS_KM = 35;

/**
 * Rounds GPS coordinates to a coarse ~5 km privacy grid (0.05 degrees)
 * so exact home/school positions are never stored or shared publicly.
 */
export function coarsenCoordinate(coord: number): number {
  if (!Number.isFinite(coord)) return 0;
  return Math.round(coord * 20) / 20;
}

/**
 * Computes great-circle Haversine distance in kilometers, rounded to 1 decimal place.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function findNearestStudyHub(lat: number, lng: number): StudyHubLocation | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best: StudyHubLocation | null = null;
  let bestDist = Infinity;
  for (const hub of SRI_LANKA_STUDY_HUBS) {
    const dist = calculateDistanceKm(lat, lng, hub.lat, hub.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = hub;
    }
  }
  return best && bestDist <= 60 ? best : null;
}

export interface RankedPeer {
  peer: PeerScholar;
  distanceKm?: number;
  isNearby: boolean;
}

export function formatDistanceLabel(distanceKm?: number, locationLabel?: string): string {
  if (distanceKm !== undefined) {
    if (distanceKm < 2) return locationLabel ? `${locationLabel} · < 2 km` : 'Very close (< 2 km)';
    const rounded = Math.round(distanceKm);
    return locationLabel ? `${locationLabel} · ~${rounded} km` : `~${rounded} km away`;
  }
  return locationLabel ?? '';
}

/**
 * Filters signed-in scholars by query (name, stream, or location label) and ranks
 * nearby scholars at the top of the list (shortest distance first, online first on ties).
 */
export function rankPeersForChat(
  peers: PeerScholar[],
  currentUser: Pick<UserProfile, 'approxLat' | 'approxLng' | 'locationLabel'>,
  query: string
): RankedPeer[] {
  const q = query.trim().toLowerCase();
  const hasUserCoords =
    typeof currentUser.approxLat === 'number' &&
    typeof currentUser.approxLng === 'number' &&
    Number.isFinite(currentUser.approxLat) &&
    Number.isFinite(currentUser.approxLng);
  const normalizedUserLabel = currentUser.locationLabel?.trim().toLowerCase() ?? '';

  const filtered = peers.filter((peer) => {
    if (!q) return true;
    return (
      peer.displayName.toLowerCase().includes(q) ||
      peer.stream.toLowerCase().includes(q) ||
      (peer.locationLabel ?? '').toLowerCase().includes(q)
    );
  });

  const ranked: RankedPeer[] = filtered.map((peer) => {
    const hasPeerCoords =
      typeof peer.approxLat === 'number' &&
      typeof peer.approxLng === 'number' &&
      Number.isFinite(peer.approxLat) &&
      Number.isFinite(peer.approxLng);

    let distanceKm: number | undefined;
    if (hasUserCoords && hasPeerCoords) {
      distanceKm = calculateDistanceKm(
        currentUser.approxLat!,
        currentUser.approxLng!,
        peer.approxLat!,
        peer.approxLng!
      );
    }

    const sameAreaLabel =
      normalizedUserLabel.length > 0 &&
      (peer.locationLabel ?? '').trim().toLowerCase() === normalizedUserLabel;

    const isNearby =
      (distanceKm !== undefined && distanceKm <= NEARBY_RADIUS_KM) || sameAreaLabel;

    return {
      peer,
      distanceKm,
      isNearby,
    };
  });

  ranked.sort((a, b) => {
    if (a.isNearby !== b.isNearby) return a.isNearby ? -1 : 1;
    if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
      if (Math.abs(a.distanceKm - b.distanceKm) >= 1) {
        return a.distanceKm - b.distanceKm;
      }
    } else if (a.distanceKm !== undefined) {
      return -1;
    } else if (b.distanceKm !== undefined) {
      return 1;
    }
    if (a.peer.isOnline !== b.peer.isOnline) return a.peer.isOnline ? -1 : 1;
    return b.peer.totalStudyMinutes - a.peer.totalStudyMinutes;
  });

  return ranked;
}
