import test from 'node:test';
import assert from 'node:assert/strict';
import type { PeerScholar } from '../types/edux';
import {
  calculateDistanceKm,
  coarsenCoordinate,
  findNearestStudyHub,
  rankPeersForChat,
} from './location.ts';

function makePeer(overrides: Partial<PeerScholar>): PeerScholar {
  return {
    uid: 'peer_1',
    displayName: 'Scholar One',
    stream: 'A/L Physical Science',
    bio: '',
    totalStudyMinutes: 120,
    isOnline: false,
    followersCount: 0,
    mutualCount: 0,
    ...overrides,
  };
}

test('coarsenCoordinate rounds to 0.05 degree privacy grid (~5 km)', () => {
  assert.equal(coarsenCoordinate(6.9271), 6.95);
  assert.equal(coarsenCoordinate(79.8612), 79.85);
});

test('calculateDistanceKm computes accurate city-to-city distance', () => {
  const colomboToKandy = calculateDistanceKm(6.9, 79.85, 7.3, 80.65);
  assert.ok(colomboToKandy > 90 && colomboToKandy < 110);
  assert.equal(calculateDistanceKm(6.9, 79.85, 6.9, 79.85), 0);
});

test('findNearestStudyHub resolves Sri Lankan study district from GPS', () => {
  const hub = findNearestStudyHub(7.29, 80.64);
  assert.equal(hub?.label, 'Kandy');
});

test('rankPeersForChat places nearby peers first and supports name/town search', () => {
  const peers: PeerScholar[] = [
    makePeer({
      uid: 'jaffna',
      displayName: 'Nila Jaffna',
      locationLabel: 'Jaffna',
      approxLat: 9.65,
      approxLng: 80.0,
      isOnline: true,
      totalStudyMinutes: 900,
    }),
    makePeer({
      uid: 'gampaha',
      displayName: 'Kasun Gampaha',
      locationLabel: 'Gampaha',
      approxLat: 7.1,
      approxLng: 80.0,
      isOnline: false,
      totalStudyMinutes: 50,
    }),
    makePeer({
      uid: 'colombo',
      displayName: 'Amaya Colombo',
      locationLabel: 'Colombo',
      approxLat: 6.9,
      approxLng: 79.85,
      isOnline: true,
      totalStudyMinutes: 200,
    }),
    makePeer({
      uid: 'noloc',
      displayName: 'Sahan Online',
      isOnline: true,
      totalStudyMinutes: 500,
    }),
  ];

  const ranked = rankPeersForChat(
    peers,
    { approxLat: 6.9, approxLng: 79.85, locationLabel: 'Colombo' },
    ''
  );

  assert.equal(ranked[0].peer.uid, 'colombo');
  assert.equal(ranked[0].isNearby, true);
  assert.equal(ranked[1].peer.uid, 'gampaha');
  assert.equal(ranked[1].isNearby, true);
  assert.equal(ranked[2].peer.uid, 'jaffna');
  assert.equal(ranked[2].isNearby, false);
  assert.equal(ranked[3].peer.uid, 'noloc');

  const townFiltered = rankPeersForChat(
    peers,
    { approxLat: 6.9, approxLng: 79.85, locationLabel: 'Colombo' },
    'jaffna'
  );
  assert.equal(townFiltered.length, 1);
  assert.equal(townFiltered[0].peer.uid, 'jaffna');
});
