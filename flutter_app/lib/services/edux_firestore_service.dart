import 'dart:async';
import 'dart:math';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../data/legal_policy.dart';
import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../utils/presence.dart';
import '../utils/validation.dart';

class EduxFirestoreService {
  static final FirebaseFirestore _db = FirebaseFirestore.instance;
  static final Timestamp _communityEpoch =
      Timestamp.fromDate(DateTime.utc(2020, 1, 1));
  static int _serverClockOffsetMs = 0;
  static int _lastPresenceWriteLocalMs = 0;

  static final RegExp _resourceMarkerRegex = RegExp(
    r'\n?\[r2-file:(study-resources/[a-zA-Z0-9_-]{1,128}/[a-zA-Z0-9._-]{1,140})\]\s*$',
  );

  static String? extractResourceAttachmentKey(String content) {
    final match = _resourceMarkerRegex.firstMatch(content);
    return match?.group(1);
  }

  static String stripResourceAttachmentMarker(String content) {
    return content.replaceFirst(_resourceMarkerRegex, '').trimRight();
  }

  static String attachResourceMarker(String content, String? fileKey) {
    final clean = stripResourceAttachmentMarker(content).trim();
    if (fileKey == null || fileKey.trim().isEmpty) return clean;
    return clean.isNotEmpty
        ? '$clean\n\n[r2-file:${fileKey.trim()}]'
        : '[r2-file:${fileKey.trim()}]';
  }

  static int getServerAdjustedNowMs() =>
      DateTime.now().millisecondsSinceEpoch + _serverClockOffsetMs;

  static String? _toNullableIsoString(dynamic val) {
    if (val is Timestamp) return val.toDate().toIso8601String();
    if (val is DateTime) return val.toIso8601String();
    if (val is String && val.isNotEmpty) return val;
    return null;
  }

  static void _maybeCalibrateServerClock(
    bool hasPendingWrites,
    dynamic serverUpdatedAt,
  ) {
    if (hasPendingWrites) return;
    final now = DateTime.now().millisecondsSinceEpoch;
    if (now - _lastPresenceWriteLocalMs > 15000) return;
    final iso = _toNullableIsoString(serverUpdatedAt);
    final serverMs = parsePresenceTimestampMs(iso);
    if (serverMs != null) {
      _serverClockOffsetMs = serverMs - now;
    }
  }

  static String _toIsoString(dynamic val) {
    return _toNullableIsoString(val) ?? DateTime.now().toIso8601String();
  }

  static String _makeDocId(String prefix) {
    final rng = Random().nextInt(999999).toString().padLeft(6, '0');
    return '${prefix}_${DateTime.now().millisecondsSinceEpoch}_$rng';
  }

  static Future<void> testConnection() async {
    try {
      await _db.collection('test').doc('connection').get();
    } catch (_) {
      // Non-critical diagnostic ping
    }
  }

  static Future<void> ensureUserWorkspace(User firebaseUser) async {
    final uid = firebaseUser.uid;
    if (!isValidBlueprintId(uid)) {
      throw Exception('Invalid authenticated user identifier.');
    }

    final userRef = _db.collection('users').doc(uid);
    final publicRef = _db.collection('publicProfiles').doc(uid);

    final displayName = sanitizeBoundedText(
      firebaseUser.displayName ??
          firebaseUser.email?.split('@').first ??
          'Do at it Scholar',
      BlueprintLimits.maxDisplayNameLength,
    );
    final email = sanitizeBoundedText(
      firebaseUser.email ?? '',
      BlueprintLimits.maxEmailLength,
    );
    final photoURL = sanitizePhotoUrl(firebaseUser.photoURL);

    final snap = await userRef.get();
    final pubSnap = await publicRef.get();
    final batch = _db.batch();

    if (!snap.exists) {
      batch.set(userRef, {
        'uid': uid,
        'displayName': displayName.isNotEmpty ? displayName : 'Do at it Scholar',
        'email': email,
        'photoURL': photoURL,
        'studyLevel': 'al',
        'selectedSubjects': <String>[],
        'onboardingCompleted': false,
        'termsAccepted': false,
        'stream': seedUserProfile.stream,
        'bio': seedUserProfile.bio,
        'totalStudyMinutes': 0,
        'sessionsCompleted': 0,
        'streakDays': 1,
        'following': <String>[],
        'gallery': <Map<String, dynamic>>[],
        'timetable': seedTimetable.map((k, v) => MapEntry(k, v.toMap())),
        'bookmarks': seedBookmarks.map((b) => b.toMap()).toList(),
        'settings': defaultAppSettings.toMap(),
        'createdAt': FieldValue.serverTimestamp(),
        'updatedAt': FieldValue.serverTimestamp(),
      });

      // New scholar starts with a clean, personal checklist without hardcoded dummy items

      batch.set(publicRef, {
        'uid': uid,
        'displayName': displayName.isNotEmpty ? displayName : 'Do at it Scholar',
        'photoURL': photoURL,
        'stream': seedUserProfile.stream,
        'bio': seedUserProfile.bio,
        'totalStudyMinutes': 0,
        'sessionsCompleted': 0,
        'followersCount': 0,
        'isOnline': true,
        'publicProfile': true,
        'updatedAt': FieldValue.serverTimestamp(),
      });
    } else {
      final data = snap.data() ?? <String, dynamic>{};
      final currentName = data['displayName']?.toString();
      final resolvedName = sanitizeBoundedText(
        (currentName != null && currentName.isNotEmpty) ? currentName : displayName,
        BlueprintLimits.maxDisplayNameLength,
      );
      final resolvedPhoto =
          photoURL.isNotEmpty ? photoURL : sanitizePhotoUrl(data['photoURL']?.toString());

      batch.update(userRef, {
        'displayName': resolvedName,
        'photoURL': resolvedPhoto,
        'updatedAt': FieldValue.serverTimestamp(),
      });

      final settingsMap = data['settings'] is Map
          ? Map<String, dynamic>.from(data['settings'] as Map)
          : <String, dynamic>{};
      final isPublic = settingsMap['publicProfile'] != false;
      final showOnline = settingsMap['showOnlineStatus'] != false;

      if (!pubSnap.exists) {
        batch.set(publicRef, {
          'uid': uid,
          'displayName': resolvedName,
          'photoURL': resolvedPhoto,
          'stream': sanitizeBoundedText(
            data['stream']?.toString() ?? 'A/L Physical Science',
            BlueprintLimits.maxStreamLength,
          ),
          'bio': sanitizeBoundedText(
            data['bio']?.toString() ?? '',
            BlueprintLimits.maxBioLength,
          ),
          'totalStudyMinutes': (data['totalStudyMinutes'] is num)
              ? (data['totalStudyMinutes'] as num).toInt()
              : 0,
          'sessionsCompleted': (data['sessionsCompleted'] is num)
              ? (data['sessionsCompleted'] as num).toInt()
              : 0,
          'followersCount': 0,
          'isOnline': isPublic && showOnline,
          'publicProfile': isPublic,
          'updatedAt': FieldValue.serverTimestamp(),
        });
      } else {
        batch.update(publicRef, {
          'isOnline': isPublic && showOnline,
          'publicProfile': isPublic,
          'photoURL': resolvedPhoto,
          'updatedAt': FieldValue.serverTimestamp(),
        });
      }
    }

    _lastPresenceWriteLocalMs = DateTime.now().millisecondsSinceEpoch;
    await batch.commit();
  }

  static Future<void> setScholarPresenceInDb(String uid, bool online) async {
    if (!isValidBlueprintId(uid)) return;
    _lastPresenceWriteLocalMs = DateTime.now().millisecondsSinceEpoch;
    try {
      await _db.collection('publicProfiles').doc(uid).update({
        'isOnline': online,
        'updatedAt': FieldValue.serverTimestamp(),
      });
    } catch (_) {
      // Ignore on transient offline or teardown
    }
  }

  static Future<void> setScholarOffline(String uid) async {
    return setScholarPresenceInDb(uid, false);
  }

  static Stream<LiveWorkspaceData> subscribeUserWorkspace(String uid) {
    return _db
        .collection('users')
        .doc(uid)
        .snapshots()
        .where((snap) => snap.exists && snap.data() != null)
        .map((snap) {
      final d = snap.data()!;
      _maybeCalibrateServerClock(snap.metadata.hasPendingWrites, d['updatedAt']);
      final rawSettings = d['settings'] is Map
          ? Map<String, dynamic>.from(d['settings'] as Map)
          : null;
      final settings = AppSettings.fromMap(rawSettings, defaultAppSettings);

      final rawTimetable = d['timetable'] is Map
          ? Map<String, dynamic>.from(d['timetable'] as Map)
          : <String, dynamic>{};
      final timetable = <String, TimetableSlot>{};
      rawTimetable.forEach((key, value) {
        if (value is Map) {
          timetable[key] = TimetableSlot.fromMap(Map<String, dynamic>.from(value));
        }
      });

      final rawBookmarks = d['bookmarks'] is List ? d['bookmarks'] as List : [];
      final bookmarks = rawBookmarks.whereType<Map>().map((bm) {
        final m = Map<String, dynamic>.from(bm);
        final plat = m['platform']?.toString() ?? 'Other';
        const allowedPlat = {'YouTube', 'Drive PDF', 'Article', 'Other'};
        return StudyBookmark(
          id: m['id']?.toString() ?? '',
          title: m['title']?.toString() ?? '',
          url: sanitizeSafeHttpUrl(m['url']?.toString()) ?? 'https://www.doenets.lk',
          subject: m['subject']?.toString() ?? 'General',
          platform: allowedPlat.contains(plat) ? plat : 'Other',
          createdAt: m['createdAt']?.toString() ?? DateTime.now().toIso8601String(),
        );
      }).toList();

      final rawGallery = d['gallery'] is List ? d['gallery'] as List : [];
      final gallery = rawGallery.whereType<Map>().map((item) {
        final m = Map<String, dynamic>.from(item);
        return GalleryItem(
          id: m['id']?.toString() ?? '',
          title: m['title']?.toString() ?? '',
          caption: m['caption']?.toString() ?? '',
          likes: m['likes'] is List
              ? (m['likes'] as List).map((e) => e.toString()).toList()
              : [],
          dataUrl: sanitizeImageDataUrl(m['dataUrl']?.toString()),
        );
      }).toList();

      return LiveWorkspaceData(
        profile: UserProfile(
          uid: d['uid']?.toString() ?? uid,
          displayName: d['displayName']?.toString() ?? 'Do at it Scholar',
          email: d['email']?.toString() ?? '',
          photoURL: sanitizePhotoUrl(d['photoURL']?.toString()),
          age: sanitizeAge(d['age']),
          studyLevel: d['studyLevel'] == 'ol'
              ? StudyLevel.ol
              : d['studyLevel'] == 'al'
                  ? StudyLevel.al
                  : null,
          selectedSubjects: sanitizeSelectedSubjects(d['selectedSubjects']),
          onboardingCompleted: d['onboardingCompleted'] == true,
          termsAccepted: d['termsAccepted'] == true,
          termsAcceptedAt: _toNullableIsoString(d['termsAcceptedAt']),
          termsVersion: sanitizeTermsVersion(d['termsVersion']),
          stream: d['stream']?.toString() ?? 'A/L Physical Science',
          bio: d['bio']?.toString() ?? '',
          totalStudyMinutes: (d['totalStudyMinutes'] is num)
              ? (d['totalStudyMinutes'] as num).toInt()
              : 0,
          sessionsCompleted: (d['sessionsCompleted'] is num)
              ? (d['sessionsCompleted'] as num).toInt()
              : 0,
          streakDays: (d['streakDays'] is num) ? (d['streakDays'] as num).toInt() : 1,
          followers: const [],
          following: d['following'] is List
              ? (d['following'] as List).map((e) => e.toString()).toList()
              : const [],
          gallery: gallery,
          approxLat: sanitizeCoordinate(d['approxLat'], min: -90, max: 90),
          approxLng: sanitizeCoordinate(d['approxLng'], min: -180, max: 180),
          locationLabel: sanitizeLocationLabel(d['locationLabel']?.toString()),
        ),
        timetable: timetable,
        bookmarks: bookmarks,
        settings: settings,
      );
    });
  }

  static Stream<List<PeerScholar>> subscribePublicProfiles(String currentUid) {
    return _db
        .collection('publicProfiles')
        .where('publicProfile', isEqualTo: true)
        .limit(100)
        .snapshots()
        .map((snap) {
      final adjustedNowMs = getServerAdjustedNowMs();
      final list = <PeerScholar>[];
      for (final docSnap in snap.docs) {
        final d = docSnap.data();
        final peerUid = d['uid']?.toString() ?? docSnap.id;
        if (peerUid == currentUid) {
          _maybeCalibrateServerClock(
            docSnap.metadata.hasPendingWrites,
            d['updatedAt'],
          );
          continue;
        }
        final rawOnline = d['isOnline'] == true;
        final lastSeenAt = _toNullableIsoString(d['updatedAt']) ??
            (docSnap.metadata.hasPendingWrites
                ? DateTime.fromMillisecondsSinceEpoch(adjustedNowMs)
                    .toIso8601String()
                : null);
        final effectiveOnline = isScholarEffectivelyOnline(
          isOnlineFlag: rawOnline,
          lastSeenAt: lastSeenAt,
          nowMs: adjustedNowMs,
        );
        list.add(PeerScholar(
          uid: peerUid,
          displayName: d['displayName']?.toString() ?? 'Scholar',
          photoURL: sanitizePhotoUrl(d['photoURL']?.toString()),
          stream: d['stream']?.toString() ?? 'G.C.E. Scholar',
          bio: d['bio']?.toString() ?? '',
          totalStudyMinutes: (d['totalStudyMinutes'] is num)
              ? (d['totalStudyMinutes'] as num).toInt()
              : 0,
          sessionsCompleted: (d['sessionsCompleted'] is num)
              ? (d['sessionsCompleted'] as num).toInt()
              : 0,
          isOnline: effectiveOnline,
          rawIsOnline: rawOnline,
          lastSeenAt: lastSeenAt,
          followersCount:
              (d['followersCount'] is num) ? (d['followersCount'] as num).toInt() : 0,
          mutualCount: 0,
          approxLat: sanitizeCoordinate(d['approxLat'], min: -90, max: 90),
          approxLng: sanitizeCoordinate(d['approxLng'], min: -180, max: 180),
          locationLabel: sanitizeLocationLabel(d['locationLabel']?.toString()),
        ));
      }
      list.sort((a, b) => b.totalStudyMinutes.compareTo(a.totalStudyMinutes));
      return list;
    });
  }

  static Stream<List<StudyTask>> subscribeTasks(String uid) {
    return _db
        .collection('tasks')
        .where('uid', isEqualTo: uid)
        .limit(50)
        .snapshots()
        .map((snap) {
      final items = snap.docs.map((docSnap) {
        final d = docSnap.data();
        return StudyTask(
          id: docSnap.id,
          text: d['text']?.toString() ?? '',
          subject: d['subject']?.toString() ?? 'General',
          priority: normalizePriority(d['priority']?.toString()),
          completed: d['completed'] == true,
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
      items.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return items;
    });
  }

  static Stream<List<StudyResource>> subscribeResources() {
    return _db
        .collection('resources')
        .where('level', whereIn: ['ol', 'al'])
        .limit(100)
        .snapshots()
        .map((snap) {
      final items = snap.docs.map((docSnap) {
        final d = docSnap.data();
        return StudyResource(
          id: docSnap.id,
          level: d['level'] == 'ol' ? StudyLevel.ol : StudyLevel.al,
          subjectId: d['subjectId']?.toString() ?? 'al_physics',
          subjectName: d['subjectName']?.toString() ?? 'Physics',
          category: d['category'] == 'papers'
              ? ResourceCategory.papers
              : ResourceCategory.notes,
          title: d['title']?.toString() ?? '',
          summary: d['summary']?.toString() ?? '',
          content: d['content']?.toString() ?? '',
          uploadedBy: d['uploadedBy']?.toString() ?? 'Do at it Scholar',
          ownerId: d['ownerId']?.toString() ?? '',
          createdAt: _toIsoString(d['createdAt']),
          fileType: d['fileType']?.toString() ?? 'PDF Note',
          fileName: d['fileName']?.toString(),
          fileDataUrl: d['fileDataUrl']?.toString(),
          grade: sanitizeGrade(d['grade']),
          term: sanitizeTerm(d['term']),
        );
      }).toList();
      items.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return items;
    });
  }

  static Stream<List<SocialPost>> subscribePosts() {
    return _db
        .collection('posts')
        .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
        .orderBy('createdAt', descending: true)
        .limit(25)
        .snapshots()
        .map((snap) {
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        return SocialPost(
          id: docSnap.id,
          userId: d['userId']?.toString() ?? '',
          userName: d['userName']?.toString() ?? 'Scholar',
          userStream: d['userStream']?.toString() ?? 'G.C.E. Scholar',
          subjectTag: d['subjectTag']?.toString() ?? 'General',
          text: d['text']?.toString() ?? '',
          imageDataUrl: sanitizeImageDataUrl(d['imageDataUrl']?.toString()),
          likes: d['likes'] is List
              ? (d['likes'] as List).map((e) => e.toString()).toList()
              : const [],
          bookmarkedBy: d['bookmarkedBy'] is List
              ? (d['bookmarkedBy'] as List).map((e) => e.toString()).toList()
              : const [],
          comments: const [],
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
    });
  }

  static Stream<List<PostComment>> subscribePostComments(String postId) {
    return _db
        .collection('posts')
        .doc(postId)
        .collection('comments')
        .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
        .orderBy('createdAt', descending: false)
        .limit(40)
        .snapshots()
        .map((snap) {
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        return PostComment(
          id: docSnap.id,
          userId: d['userId']?.toString() ?? '',
          userName: d['userName']?.toString() ?? 'Scholar',
          text: d['text']?.toString() ?? '',
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
    });
  }

  static Stream<List<StoryItem>> subscribeStories() {
    final cutoffDate = DateTime.now().toUtc().subtract(const Duration(hours: 24));
    final recentCutoff = Timestamp.fromDate(cutoffDate);
    final effectiveCutoff =
        recentCutoff.millisecondsSinceEpoch > _communityEpoch.millisecondsSinceEpoch
            ? recentCutoff
            : _communityEpoch;

    return _db
        .collection('stories')
        .where('createdAt', isGreaterThanOrEqualTo: effectiveCutoff)
        .orderBy('createdAt', descending: true)
        .limit(25)
        .snapshots()
        .map((snap) {
      final minCreated = DateTime.now().subtract(const Duration(hours: 24));
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        return StoryItem(
          id: docSnap.id,
          userId: d['userId']?.toString() ?? '',
          userName: d['userName']?.toString() ?? 'Scholar',
          userStream: d['userStream']?.toString() ?? 'G.C.E. Scholar',
          title: d['title']?.toString() ?? '',
          caption: d['caption']?.toString() ?? '',
          accent: d['accent']?.toString() ?? 'sky',
          viewers: d['viewers'] is List
              ? (d['viewers'] as List).map((e) => e.toString()).toList()
              : const [],
          createdAt: _toIsoString(d['createdAt']),
        );
      }).where((s) {
        final parsed = DateTime.tryParse(s.createdAt);
        return parsed == null || parsed.isAfter(minCreated);
      }).toList();
    });
  }

  static Stream<List<ChatThread>> subscribeDirectChats(String uid) {
    return _db
        .collection('chats')
        .where('participants', arrayContains: uid)
        .limit(25)
        .snapshots()
        .map((snap) {
      final threads = snap.docs.map((docSnap) {
        final d = docSnap.data();
        final participants = d['participants'] is List
            ? (d['participants'] as List).map((e) => e.toString()).toList()
            : <String>[];
        final peerId = participants.firstWhere((id) => id != uid, orElse: () => uid);
        final names = d['participantNames'] is Map
            ? Map<String, dynamic>.from(d['participantNames'] as Map)
            : <String, dynamic>{};
        final streams = d['participantStreams'] is Map
            ? Map<String, dynamic>.from(d['participantStreams'] as Map)
            : <String, dynamic>{};
        final lastText = d['lastMessageText']?.toString() ?? '';
        final updatedAt = _toIsoString(d['updatedAt']);
        return ChatThread(
          id: docSnap.id,
          peerId: peerId,
          peerName: names[peerId]?.toString() ?? 'Scholar',
          peerStream: streams[peerId]?.toString() ?? 'Study Peer',
          lastMessageAt: updatedAt,
          isOnline: false,
          messages: lastText.isNotEmpty
              ? [
                  ChatMessage(
                    id: 'preview',
                    senderId: peerId,
                    senderName: names[peerId]?.toString() ?? 'Scholar',
                    text: lastText,
                    createdAt: updatedAt,
                  ),
                ]
              : const [],
        );
      }).toList();
      threads.sort((a, b) => (b.lastMessageAt ?? '').compareTo(a.lastMessageAt ?? ''));
      return threads;
    });
  }

  static Stream<List<ChatMessage>> subscribeChatMessages(String chatId) {
    return _db
        .collection('chats')
        .doc(chatId)
        .collection('messages')
        .orderBy('createdAt', descending: false)
        .limit(60)
        .snapshots()
        .map((snap) {
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        return ChatMessage(
          id: docSnap.id,
          senderId: d['senderId']?.toString() ?? '',
          senderName: d['senderName']?.toString() ?? 'Scholar',
          text: d['text']?.toString() ?? '',
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
    });
  }

  static Stream<List<StudyGroup>> subscribeGroups(String uid) {
    return _db
        .collection('groups')
        .where('memberIds', arrayContains: uid)
        .limit(25)
        .snapshots()
        .map((snap) {
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        final rawMembers = d['members'] is List ? d['members'] as List : [];
        final members = rawMembers.whereType<Map>().map((m) {
          final map = Map<String, dynamic>.from(m);
          return StudyGroupMember(
            uid: map['uid']?.toString() ?? '',
            name: map['name']?.toString() ?? 'Scholar',
            role: map['role']?.toString() ?? 'Member',
          );
        }).toList();
        return StudyGroup(
          id: docSnap.id,
          displayId: d['displayId']?.toString() ?? docSnap.id,
          name: d['name']?.toString() ?? 'Study Group',
          subject: d['subject']?.toString() ?? 'General',
          ownerId: d['ownerId']?.toString() ?? '',
          admins: d['admins'] is List
              ? (d['admins'] as List).map((e) => e.toString()).toList()
              : const [],
          members: members,
          messages: const [],
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
    });
  }

  static Stream<List<StudyGroup>> subscribeAllGroupsForAdmin() {
    return _db.collection('groups').limit(50).snapshots().map((snap) {
      final groups = snap.docs.map((docSnap) {
        final d = docSnap.data();
        final rawMembers = d['members'] is List ? d['members'] as List : [];
        final members = rawMembers.whereType<Map>().map((m) {
          final map = Map<String, dynamic>.from(m);
          return StudyGroupMember(
            uid: map['uid']?.toString() ?? '',
            name: map['name']?.toString() ?? 'Scholar',
            role: map['role']?.toString() ?? 'Member',
          );
        }).toList();
        return StudyGroup(
          id: docSnap.id,
          displayId: d['displayId']?.toString() ?? docSnap.id,
          name: d['name']?.toString() ?? 'Study Group',
          subject: d['subject']?.toString() ?? 'General',
          ownerId: d['ownerId']?.toString() ?? '',
          admins: d['admins'] is List
              ? (d['admins'] as List).map((e) => e.toString()).toList()
              : const [],
          members: members,
          messages: const [],
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
      groups.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      return groups;
    });
  }

  static Stream<List<ChatMessage>> subscribeGroupMessages(String groupId) {
    return _db
        .collection('groups')
        .doc(groupId)
        .collection('messages')
        .orderBy('createdAt', descending: false)
        .limit(60)
        .snapshots()
        .map((snap) {
      return snap.docs.map((docSnap) {
        final d = docSnap.data();
        return ChatMessage(
          id: docSnap.id,
          senderId: d['senderId']?.toString() ?? '',
          senderName: d['senderName']?.toString() ?? 'Scholar',
          text: d['text']?.toString() ?? '',
          createdAt: _toIsoString(d['createdAt']),
        );
      }).toList();
    });
  }

  // --- Mutations ---

  static Future<void> createTaskInDb(
    String uid, {
    required String text,
    required String subject,
    required TaskPriority priority,
  }) async {
    final id = _makeDocId('task');
    await _db.collection('tasks').doc(id).set({
      'uid': uid,
      'text': sanitizeBoundedText(text, BlueprintLimits.maxTaskTextLength),
      'subject': sanitizeBoundedText(
        subject.isNotEmpty ? subject : 'General',
        BlueprintLimits.maxSubjectLength,
      ),
      'priority': priority.name,
      'completed': false,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> toggleTaskInDb(String taskId, bool nextCompleted) async {
    await _db.collection('tasks').doc(taskId).update({
      'completed': nextCompleted,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> updateTaskInDb(
    String taskId, {
    String? text,
    String? subject,
    TaskPriority? priority,
  }) async {
    final patch = <String, dynamic>{'updatedAt': FieldValue.serverTimestamp()};
    if (text != null) {
      final clean = sanitizeBoundedText(text, BlueprintLimits.maxTaskTextLength);
      if (clean.isNotEmpty) patch['text'] = clean;
    }
    if (subject != null) {
      final cleanSub = sanitizeBoundedText(
        subject.isNotEmpty ? subject : 'General',
        BlueprintLimits.maxSubjectLength,
      );
      patch['subject'] = cleanSub;
    }
    if (priority != null) {
      patch['priority'] = priority.name;
    }
    if (patch.length > 1) {
      await _db.collection('tasks').doc(taskId).update(patch);
    }
  }

  static Future<void> deleteTaskInDb(String taskId) async {
    await _db.collection('tasks').doc(taskId).delete();
  }

  static Future<void> clearCompletedTasksInDb(List<String> taskIds) async {
    if (taskIds.isEmpty) return;
    final batch = _db.batch();
    for (final id in taskIds) {
      batch.delete(_db.collection('tasks').doc(id));
    }
    await batch.commit();
  }

  static Future<void> saveTimetableMapInDb(
    String uid,
    Map<String, TimetableSlot> timetable,
  ) async {
    await _db.collection('users').doc(uid).update({
      'timetable': timetable.map((k, v) => MapEntry(k, v.toMap())),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> createResourceInDb(
    String uid,
    StudyResource resource,
  ) async {
    final id = _makeDocId('res');
    final cleanGrade = sanitizeGrade(resource.grade);
    final cleanTerm = sanitizeTerm(resource.term);
    final payload = <String, dynamic>{
      'level': resource.level == StudyLevel.ol ? 'ol' : 'al',
      'subjectId':
          sanitizeBoundedText(resource.subjectId, BlueprintLimits.maxSubjectIdLength),
      'subjectName':
          sanitizeBoundedText(resource.subjectName, BlueprintLimits.maxSubjectLength),
      'category': resource.category == ResourceCategory.papers ? 'papers' : 'notes',
      'title': sanitizeBoundedText(resource.title, BlueprintLimits.maxResourceTitleLength),
      'summary': sanitizeBoundedText(
          resource.summary, BlueprintLimits.maxResourceSummaryLength),
      'content': sanitizeBoundedText(
          resource.content, BlueprintLimits.maxResourceContentLength),
      'uploadedBy': 'Do at it Community',
      'ownerId': uid,
      'fileType': resource.fileType,
      if (cleanGrade != null) 'grade': cleanGrade,
      if (cleanTerm != null) 'term': cleanTerm,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    };
    if (resource.fileName != null && resource.fileName!.isNotEmpty) {
      payload['fileName'] =
          sanitizeBoundedText(resource.fileName!, BlueprintLimits.maxFileNameLength);
    }
    if (resource.fileDataUrl != null && resource.fileDataUrl!.isNotEmpty) {
      payload['fileDataUrl'] = resource.fileDataUrl;
    }
    await _db.collection('resources').doc(id).set(payload);
  }

  static Future<void> deleteResourceInDb(String resourceId) async {
    await _db.collection('resources').doc(resourceId).delete();
  }

  static Future<void> logStudyMinutesInDb(
    String uid,
    int addedMinutes,
    bool completeSession,
  ) async {
    final safeMins = addedMinutes.clamp(0, 360);
    final sessionInc = completeSession ? 1 : 0;
    final batch = _db.batch();
    batch.update(_db.collection('users').doc(uid), {
      'totalStudyMinutes': FieldValue.increment(safeMins),
      'sessionsCompleted': FieldValue.increment(sessionInc),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    batch.update(_db.collection('publicProfiles').doc(uid), {
      'totalStudyMinutes': FieldValue.increment(safeMins),
      'sessionsCompleted': FieldValue.increment(sessionInc),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await batch.commit();
  }

  static Future<void> updateProfileInDb(
    String uid, {
    String? displayName,
    String? stream,
    String? bio,
    int? age,
    StudyLevel? studyLevel,
    List<String>? selectedSubjects,
    bool? onboardingCompleted,
    bool? termsAccepted,
    String? termsVersion,
  }) async {
    final userPatch = <String, dynamic>{'updatedAt': FieldValue.serverTimestamp()};
    final pubPatch = <String, dynamic>{'updatedAt': FieldValue.serverTimestamp()};

    if (displayName != null) {
      final clean =
          sanitizeBoundedText(displayName, BlueprintLimits.maxDisplayNameLength);
      if (clean.isNotEmpty) {
        userPatch['displayName'] = clean;
        pubPatch['displayName'] = clean;
      }
    }
    if (stream != null) {
      final clean = sanitizeBoundedText(stream, BlueprintLimits.maxStreamLength);
      if (clean.isNotEmpty) {
        userPatch['stream'] = clean;
        pubPatch['stream'] = clean;
      }
    }
    if (bio != null) {
      final clean = sanitizeBoundedText(bio, BlueprintLimits.maxBioLength);
      userPatch['bio'] = clean;
      pubPatch['bio'] = clean;
    }
    if (age != null) {
      final cleanAge = sanitizeAge(age);
      if (cleanAge != null) {
        userPatch['age'] = cleanAge;
      }
    }
    if (studyLevel != null) {
      userPatch['studyLevel'] = sanitizeStudyLevel(studyLevel).name;
    }
    if (selectedSubjects != null) {
      userPatch['selectedSubjects'] = sanitizeSelectedSubjects(selectedSubjects);
    }
    if (onboardingCompleted != null) {
      userPatch['onboardingCompleted'] = onboardingCompleted;
    }
    if (termsAccepted == true) {
      userPatch['termsAccepted'] = true;
      userPatch['termsAcceptedAt'] = FieldValue.serverTimestamp();
      userPatch['termsVersion'] =
          sanitizeTermsVersion(termsVersion) ?? currentTermsVersion;
    }

    final batch = _db.batch();
    batch.update(_db.collection('users').doc(uid), userPatch);
    if (pubPatch.length > 1) {
      batch.update(_db.collection('publicProfiles').doc(uid), pubPatch);
    }
    await batch.commit();
  }

  static Future<void> updateUserLocationInDb(
    String uid, {
    double? approxLat,
    double? approxLng,
    String? locationLabel,
  }) async {
    final cleanLat = approxLat != null
        ? sanitizeCoordinate(approxLat, min: -90, max: 90)
        : null;
    final cleanLng = approxLng != null
        ? sanitizeCoordinate(approxLng, min: -180, max: 180)
        : null;
    final cleanLabel = sanitizeLocationLabel(locationLabel);

    final userPatch = <String, dynamic>{'updatedAt': FieldValue.serverTimestamp()};
    final pubPatch = <String, dynamic>{'updatedAt': FieldValue.serverTimestamp()};

    if (cleanLat != null && cleanLng != null) {
      userPatch['approxLat'] = cleanLat;
      userPatch['approxLng'] = cleanLng;
      pubPatch['approxLat'] = cleanLat;
      pubPatch['approxLng'] = cleanLng;
    } else {
      userPatch['approxLat'] = FieldValue.delete();
      userPatch['approxLng'] = FieldValue.delete();
      pubPatch['approxLat'] = FieldValue.delete();
      pubPatch['approxLng'] = FieldValue.delete();
    }

    if (cleanLabel != null) {
      userPatch['locationLabel'] = cleanLabel;
      pubPatch['locationLabel'] = cleanLabel;
    } else {
      userPatch['locationLabel'] = FieldValue.delete();
      pubPatch['locationLabel'] = FieldValue.delete();
    }

    final batch = _db.batch();
    batch.update(_db.collection('users').doc(uid), userPatch);
    batch.update(_db.collection('publicProfiles').doc(uid), pubPatch);
    await batch.commit();
  }

  static Future<void> addGalleryItemInDb(
    String uid,
    List<GalleryItem> currentGallery,
    String title,
    String caption,
  ) async {
    final nextItem = GalleryItem(
      id: _makeDocId('gal'),
      title: sanitizeBoundedText(title, 80),
      caption: sanitizeBoundedText(caption, 200),
      likes: const [],
    );
    final nextGallery = [nextItem, ...currentGallery]
        .take(BlueprintLimits.maxGallery)
        .map((e) => e.toMap())
        .toList();
    await _db.collection('users').doc(uid).update({
      'gallery': nextGallery,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> updateSettingsInDb(String uid, AppSettings nextSettings) async {
    final batch = _db.batch();
    batch.update(_db.collection('users').doc(uid), {
      'settings': nextSettings.toMap(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    batch.update(_db.collection('publicProfiles').doc(uid), {
      'publicProfile': nextSettings.publicProfile,
      'isOnline': nextSettings.publicProfile && nextSettings.showOnlineStatus,
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await batch.commit();
  }

  static Future<void> saveBookmarksInDb(
    String uid,
    List<StudyBookmark> bookmarks,
  ) async {
    final sanitized = bookmarks.take(BlueprintLimits.maxBookmarks).map((bm) {
      return StudyBookmark(
        id: bm.id,
        title: sanitizeBoundedText(bm.title, 120),
        url: sanitizeSafeHttpUrl(bm.url) ?? 'https://www.doenets.lk',
        subject: bm.subject,
        platform: bm.platform,
        createdAt: bm.createdAt,
      ).toMap();
    }).toList();
    await _db.collection('users').doc(uid).update({
      'bookmarks': sanitized,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> createPostInDb(
    String uid,
    UserProfile profile, {
    required String text,
    required String subjectTag,
    String? imageDataUrl,
  }) async {
    final id = _makeDocId('post');
    final cleanImage = sanitizeImageDataUrl(imageDataUrl);
    final payload = <String, dynamic>{
      'userId': uid,
      'userName':
          sanitizeBoundedText(profile.displayName, BlueprintLimits.maxDisplayNameLength),
      'userStream': sanitizeBoundedText(profile.stream, BlueprintLimits.maxStreamLength),
      'subjectTag': sanitizeBoundedText(
        subjectTag.isNotEmpty ? subjectTag : 'General',
        BlueprintLimits.maxSubjectLength,
      ),
      'text': sanitizeBoundedText(text, BlueprintLimits.maxPostTextLength),
      'likes': <String>[],
      'bookmarkedBy': <String>[],
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    };
    if (cleanImage != null) {
      payload['imageDataUrl'] = cleanImage;
    }
    await _db.collection('posts').doc(id).set(payload);
  }

  static Future<void> togglePostLikeInDb(
    String postId,
    String uid,
    bool currentlyLiked,
  ) async {
    await _db.collection('posts').doc(postId).update({
      'likes': currentlyLiked ? FieldValue.arrayRemove([uid]) : FieldValue.arrayUnion([uid]),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> togglePostBookmarkInDb(
    String postId,
    String uid,
    bool currentlyBookmarked,
  ) async {
    await _db.collection('posts').doc(postId).update({
      'bookmarkedBy': currentlyBookmarked
          ? FieldValue.arrayRemove([uid])
          : FieldValue.arrayUnion([uid]),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> deletePostInDb(String postId) async {
    final commentsSnap = await _db
        .collection('posts')
        .doc(postId)
        .collection('comments')
        .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
        .get();
    await _commitOpsInChunks(
      commentsSnap.docs
          .map((cDoc) => (WriteBatch batch) => batch.delete(cDoc.reference))
          .toList(),
    );
    await _db.collection('posts').doc(postId).delete();
  }

  static Future<void> deleteCommentInDb(String postId, String commentId) async {
    await _db
        .collection('posts')
        .doc(postId)
        .collection('comments')
        .doc(commentId)
        .delete();
  }

  static Future<void> addCommentInDb(
    String postId,
    String uid,
    String userName,
    String text,
  ) async {
    final commentId = _makeDocId('cmt');
    await _db
        .collection('posts')
        .doc(postId)
        .collection('comments')
        .doc(commentId)
        .set({
      'userId': uid,
      'userName': sanitizeBoundedText(userName, BlueprintLimits.maxDisplayNameLength),
      'text': sanitizeBoundedText(text, BlueprintLimits.maxCommentTextLength),
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> createStoryInDb(
    String uid,
    UserProfile profile, {
    required String title,
    required String caption,
    required String accent,
  }) async {
    final id = _makeDocId('story');
    const allowedAccent = {'sky', 'indigo', 'emerald', 'amber'};
    await _db.collection('stories').doc(id).set({
      'userId': uid,
      'userName':
          sanitizeBoundedText(profile.displayName, BlueprintLimits.maxDisplayNameLength),
      'userStream': sanitizeBoundedText(profile.stream, BlueprintLimits.maxStreamLength),
      'title': sanitizeBoundedText(title, BlueprintLimits.maxStoryTitleLength),
      'caption': sanitizeBoundedText(caption, BlueprintLimits.maxStoryCaptionLength),
      'accent': allowedAccent.contains(accent) ? accent : 'sky',
      'viewers': <String>[],
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> markStoryViewedInDb(String storyId, String uid) async {
    try {
      await _db.collection('stories').doc(storyId).update({
        'viewers': FieldValue.arrayUnion([uid]),
      });
    } catch (_) {
      // Non-critical
    }
  }

  static Future<void> deleteStoryInDb(String storyId) async {
    await _db.collection('stories').doc(storyId).delete();
  }

  static Future<void> toggleFollowPeerInDb(
    String currentUid,
    String peerUid,
    bool currentlyFollowing,
  ) async {
    if (!isValidBlueprintId(peerUid) || currentUid == peerUid) return;
    final batch = _db.batch();
    batch.update(_db.collection('users').doc(currentUid), {
      'following': currentlyFollowing
          ? FieldValue.arrayRemove([peerUid])
          : FieldValue.arrayUnion([peerUid]),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    batch.update(_db.collection('publicProfiles').doc(peerUid), {
      'followersCount': FieldValue.increment(currentlyFollowing ? -1 : 1),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await batch.commit();
  }

  static Future<String> ensureDirectChatInDb(
    UserProfile currentUser,
    PeerScholar peer,
  ) async {
    final chatId = buildDeterministicChatId(currentUser.uid, peer.uid);
    final chatRef = _db.collection('chats').doc(chatId);
    final snap = await chatRef.get();
    if (!snap.exists) {
      final participants = [currentUser.uid, peer.uid]..sort();
      await chatRef.set({
        'participants': participants,
        'participantNames': {
          currentUser.uid: sanitizeBoundedText(
              currentUser.displayName, BlueprintLimits.maxDisplayNameLength),
          peer.uid: sanitizeBoundedText(
              peer.displayName, BlueprintLimits.maxDisplayNameLength),
        },
        'participantStreams': {
          currentUser.uid:
              sanitizeBoundedText(currentUser.stream, BlueprintLimits.maxStreamLength),
          peer.uid: sanitizeBoundedText(peer.stream, BlueprintLimits.maxStreamLength),
        },
        'lastMessageText': '',
        'createdAt': FieldValue.serverTimestamp(),
        'updatedAt': FieldValue.serverTimestamp(),
      });
    }
    return chatId;
  }

  static Future<void> sendDirectMessageInDb(
    String chatId,
    String senderId,
    String senderName,
    String text,
  ) async {
    final cleanText = sanitizeBoundedText(text, BlueprintLimits.maxChatMessageLength);
    if (cleanText.isEmpty) return;
    final msgId = _makeDocId('msg');
    final batch = _db.batch();
    batch.set(
      _db.collection('chats').doc(chatId).collection('messages').doc(msgId),
      {
        'senderId': senderId,
        'senderName':
            sanitizeBoundedText(senderName, BlueprintLimits.maxDisplayNameLength),
        'text': cleanText,
        'createdAt': FieldValue.serverTimestamp(),
      },
    );
    batch.update(_db.collection('chats').doc(chatId), {
      'lastMessageText':
          cleanText.length <= 120 ? cleanText : cleanText.substring(0, 120),
      'updatedAt': FieldValue.serverTimestamp(),
    });
    await batch.commit();
  }

  static Future<StudyGroup> createGroupInDb(
    UserProfile owner,
    String name,
    String subject,
  ) async {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    final rng = Random();
    String genCode() =>
        List.generate(6, (_) => chars[rng.nextInt(chars.length)]).join();

    var displayId = genCode();
    for (var attempt = 0; attempt < 5; attempt++) {
      try {
        final existing = await _db.collection('groups').doc(displayId).get();
        if (!existing.exists) break;
        displayId = genCode();
      } catch (_) {
        break;
      }
    }

    final cleanName = sanitizeBoundedText(name, BlueprintLimits.maxGroupNameLength);
    final cleanSubject = sanitizeBoundedText(
      subject.isNotEmpty ? subject : 'General',
      BlueprintLimits.maxSubjectLength,
    );
    final ownerName = sanitizeBoundedText(
        owner.displayName, BlueprintLimits.maxDisplayNameLength);
    final members = [StudyGroupMember(uid: owner.uid, name: ownerName, role: 'Owner')];

    await _db.collection('groups').doc(displayId).set({
      'displayId': displayId,
      'name': cleanName,
      'subject': cleanSubject,
      'ownerId': owner.uid,
      'admins': [owner.uid],
      'memberIds': [owner.uid],
      'members': members.map((m) => m.toMap()).toList(),
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    });

    return StudyGroup(
      id: displayId,
      displayId: displayId,
      name: cleanName,
      subject: cleanSubject,
      ownerId: owner.uid,
      admins: [owner.uid],
      members: members,
      messages: const [],
      createdAt: DateTime.now().toIso8601String(),
    );
  }

  static Future<bool> joinGroupByCodeInDb(String code, UserProfile user) async {
    final cleanCode = code.trim().toUpperCase();
    if (!BlueprintLimits.groupCodePattern.hasMatch(cleanCode) ||
        cleanCode.length < 4 ||
        cleanCode.length > 12) {
      return false;
    }

    final groupRef = _db.collection('groups').doc(cleanCode);
    final snap = await groupRef.get();
    if (!snap.exists) return false;

    final d = snap.data() ?? <String, dynamic>{};
    final existingIds = d['memberIds'] is List
        ? (d['memberIds'] as List).map((e) => e.toString()).toList()
        : <String>[];
    if (existingIds.contains(user.uid)) return true;

    final existingMembers = d['members'] is List
        ? List<Map<String, dynamic>>.from(
            (d['members'] as List).whereType<Map>().map((e) => Map<String, dynamic>.from(e)),
          )
        : <Map<String, dynamic>>[];

    await groupRef.update({
      'memberIds': FieldValue.arrayUnion([user.uid]),
      'members': [
        ...existingMembers,
        {
          'uid': user.uid,
          'name': sanitizeBoundedText(
              user.displayName, BlueprintLimits.maxDisplayNameLength),
          'role': 'Member',
        },
      ],
      'updatedAt': FieldValue.serverTimestamp(),
    });
    return true;
  }

  static Future<void> renameGroupInDb(String groupId, String newName) async {
    final clean = sanitizeBoundedText(newName, BlueprintLimits.maxGroupNameLength);
    if (clean.isEmpty) return;
    await _db.collection('groups').doc(groupId).update({
      'name': clean,
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> toggleGroupAdminInDb(
    String groupId,
    StudyGroup group,
    String memberUid,
  ) async {
    final isAdmin = group.admins.contains(memberUid);
    final nextAdmins = isAdmin
        ? group.admins.where((id) => id != memberUid).toList()
        : [...group.admins, memberUid];
    final nextMembers = group.members.map((m) {
      if (m.uid == memberUid) {
        return StudyGroupMember(
          uid: m.uid,
          name: m.name,
          role: isAdmin ? 'Member' : 'Admin',
        );
      }
      return m;
    }).toList();

    await _db.collection('groups').doc(groupId).update({
      'admins': nextAdmins,
      'members': nextMembers.map((m) => m.toMap()).toList(),
      'updatedAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> sendGroupMessageInDb(
    String groupId,
    String senderId,
    String senderName,
    String text,
  ) async {
    final cleanText = sanitizeBoundedText(text, BlueprintLimits.maxChatMessageLength);
    if (cleanText.isEmpty) return;
    final msgId = _makeDocId('gmsg');
    await _db
        .collection('groups')
        .doc(groupId)
        .collection('messages')
        .doc(msgId)
        .set({
      'senderId': senderId,
      'senderName':
          sanitizeBoundedText(senderName, BlueprintLimits.maxDisplayNameLength),
      'text': cleanText,
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  static Future<void> _commitOpsInChunks(
    List<void Function(WriteBatch)> ops, {
    int chunkSize = 400,
  }) async {
    for (var i = 0; i < ops.length; i += chunkSize) {
      final end = (i + chunkSize) > ops.length ? ops.length : (i + chunkSize);
      final chunk = ops.sublist(i, end);
      if (chunk.isEmpty) continue;
      final batch = _db.batch();
      for (final op in chunk) {
        op(batch);
      }
      await batch.commit();
    }
  }

  static Future<void> deleteDirectMessageInDb(
    String chatId,
    String messageId,
  ) async {
    await _db
        .collection('chats')
        .doc(chatId)
        .collection('messages')
        .doc(messageId)
        .delete();
  }

  static Future<void> deleteDirectChatInDb(String chatId) async {
    final msgsSnap = await _db
        .collection('chats')
        .doc(chatId)
        .collection('messages')
        .get();
    await _commitOpsInChunks(
      msgsSnap.docs
          .map((mDoc) => (WriteBatch batch) => batch.delete(mDoc.reference))
          .toList(),
    );
    await _db.collection('chats').doc(chatId).delete();
  }

  static Future<void> deleteGroupMessageInDb(
    String groupId,
    String messageId,
  ) async {
    await _db
        .collection('groups')
        .doc(groupId)
        .collection('messages')
        .doc(messageId)
        .delete();
  }

  static Future<void> deleteGroupInDb(String groupId) async {
    final msgsSnap = await _db
        .collection('groups')
        .doc(groupId)
        .collection('messages')
        .get();
    await _commitOpsInChunks(
      msgsSnap.docs
          .map((mDoc) => (WriteBatch batch) => batch.delete(mDoc.reference))
          .toList(),
    );
    await _db.collection('groups').doc(groupId).delete();
  }

  static Future<void> _cascadeDeleteUserFirestoreData(
    String targetUid, {
    required bool deleteUploadedResources,
    Future<void> Function(String fileKey)? onDeleteR2File,
  }) async {
    if (!isValidBlueprintId(targetUid)) {
      throw Exception('Invalid user identifier.');
    }

    final subcollectionOps = <void Function(WriteBatch)>[];
    final rootOps = <void Function(WriteBatch)>[];
    final r2KeysToDelete = <String>[];

    final results = await Future.wait<QuerySnapshot<Map<String, dynamic>>>([
      _db.collection('tasks').where('uid', isEqualTo: targetUid).get(),
      _db
          .collection('posts')
          .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
          .get(),
      _db
          .collection('stories')
          .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
          .get(),
      _db.collection('chats').where('participants', arrayContains: targetUid).get(),
      _db.collection('groups').where('memberIds', arrayContains: targetUid).get(),
      _db.collection('resources').where('level', whereIn: ['ol', 'al']).get(),
    ]);

    final tasksSnap = results[0];
    final postsSnap = results[1];
    final storiesSnap = results[2];
    final chatsSnap = results[3];
    final groupsSnap = results[4];
    final resourcesSnap = results[5];

    for (final d in tasksSnap.docs) {
      rootOps.add((batch) => batch.delete(d.reference));
    }

    final userPosts =
        postsSnap.docs.where((d) => d.data()['userId'] == targetUid).toList();
    await Future.wait(
      userPosts.map((pDoc) async {
        final commentsSnap = await _db
            .collection('posts')
            .doc(pDoc.id)
            .collection('comments')
            .where('createdAt', isGreaterThanOrEqualTo: _communityEpoch)
            .get();
        for (final cDoc in commentsSnap.docs) {
          subcollectionOps.add((batch) => batch.delete(cDoc.reference));
        }
        rootOps.add((batch) => batch.delete(pDoc.reference));
      }),
    );

    for (final d in storiesSnap.docs) {
      if (d.data()['userId'] == targetUid) {
        rootOps.add((batch) => batch.delete(d.reference));
      }
    }

    await Future.wait(
      chatsSnap.docs.map((cDoc) async {
        final msgsSnap = await _db
            .collection('chats')
            .doc(cDoc.id)
            .collection('messages')
            .get();
        for (final mDoc in msgsSnap.docs) {
          subcollectionOps.add((batch) => batch.delete(mDoc.reference));
        }
        rootOps.add((batch) => batch.delete(cDoc.reference));
      }),
    );

    await Future.wait(
      groupsSnap.docs.map((gDoc) async {
        final d = gDoc.data();
        final ownerId = d['ownerId']?.toString() ?? '';
        if (ownerId == targetUid) {
          final msgsSnap = await _db
              .collection('groups')
              .doc(gDoc.id)
              .collection('messages')
              .get();
          for (final mDoc in msgsSnap.docs) {
            subcollectionOps.add((batch) => batch.delete(mDoc.reference));
          }
          rootOps.add((batch) => batch.delete(gDoc.reference));
        } else {
          final existingMemberIds = d['memberIds'] is List
              ? (d['memberIds'] as List).map((e) => e.toString()).toList()
              : <String>[];
          final existingAdmins = d['admins'] is List
              ? (d['admins'] as List).map((e) => e.toString()).toList()
              : <String>[];
          final existingMembers = d['members'] is List
              ? (d['members'] as List)
                  .whereType<Map>()
                  .map((e) => Map<String, dynamic>.from(e))
                  .toList()
              : <Map<String, dynamic>>[];

          final nextMemberIds =
              existingMemberIds.where((id) => id != targetUid).toList();
          final nextAdmins =
              existingAdmins.where((id) => id != targetUid).toList();
          final nextMembers = existingMembers
              .where((m) => m['uid']?.toString() != targetUid)
              .toList();

          if (nextMemberIds.length == existingMemberIds.length - 1 &&
              nextMembers.length == existingMembers.length - 1 &&
              nextMemberIds.isNotEmpty) {
            rootOps.add((batch) => batch.update(gDoc.reference, {
                  'memberIds': nextMemberIds,
                  'admins': nextAdmins.isNotEmpty
                      ? nextAdmins
                      : (ownerId.isNotEmpty ? [ownerId] : nextMemberIds.take(1).toList()),
                  'members': nextMembers,
                  'updatedAt': FieldValue.serverTimestamp(),
                }));
          }
        }
      }),
    );

    for (final rDoc in resourcesSnap.docs) {
      final d = rDoc.data();
      if (d['ownerId'] != targetUid) continue;
      if (deleteUploadedResources) {
        final content = d['content']?.toString() ?? '';
        final fileKey = extractResourceAttachmentKey(content);
        if (fileKey != null && fileKey.isNotEmpty) {
          r2KeysToDelete.add(fileKey);
        }
        rootOps.add((batch) => batch.delete(rDoc.reference));
      } else {
        rootOps.add((batch) => batch.update(rDoc.reference, {
              'ownerId': 'community',
              'uploadedBy': 'Do at it Community',
              'updatedAt': FieldValue.serverTimestamp(),
            }));
      }
    }

    if (onDeleteR2File != null && r2KeysToDelete.isNotEmpty) {
      await Future.wait(
        r2KeysToDelete.map((key) => onDeleteR2File(key).catchError((_) {})),
      );
    }

    // Phase 1: Delete subcollections first while parent docs still exist for rules `get(...)`
    await _commitOpsInChunks(subcollectionOps);

    // Phase 2: Delete parent documents + user profile docs
    rootOps.add((batch) => batch.delete(_db.collection('publicProfiles').doc(targetUid)));
    rootOps.add((batch) => batch.delete(_db.collection('users').doc(targetUid)));
    await _commitOpsInChunks(rootOps);
  }

  static Future<void> adminDeleteScholarDataInDb(
    String targetUid, {
    bool deleteUploadedResources = false,
    Future<void> Function(String fileKey)? onDeleteR2File,
  }) async {
    await _cascadeDeleteUserFirestoreData(
      targetUid,
      deleteUploadedResources: deleteUploadedResources,
      onDeleteR2File: onDeleteR2File,
    );
  }

  static Future<void> deleteOwnAccountDataInDb(
    String uid, {
    required bool deleteUploadedResources,
    Future<void> Function(String fileKey)? onDeleteR2File,
  }) async {
    await _cascadeDeleteUserFirestoreData(
      uid,
      deleteUploadedResources: deleteUploadedResources,
      onDeleteR2File: onDeleteR2File,
    );
  }
}
