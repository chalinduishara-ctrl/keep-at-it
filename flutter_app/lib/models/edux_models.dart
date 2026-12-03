enum StudyLevel { ol, al }

enum ResourceCategory { notes, papers }

enum TaskPriority { low, medium, high }

enum AccentTheme { sky, indigo, emerald, rose }

enum EduxThemeMode { light, dark }

enum NavTab {
  edux,
  studies,
  tasks,
  timetable,
  timer,
  calculator,
  community,
  messages,
  profile,
  settings,
  admin,
}

class GalleryItem {
  final String id;
  final String title;
  final String caption;
  final String? dataUrl;
  final List<String> likes;

  const GalleryItem({
    required this.id,
    required this.title,
    required this.caption,
    this.dataUrl,
    required this.likes,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'title': title,
        'caption': caption,
        'likes': likes,
        if (dataUrl != null) 'dataUrl': dataUrl,
      };
}

class UserProfile {
  final String uid;
  final String displayName;
  final String email;
  final String? photoURL;
  final int? age;
  final StudyLevel? studyLevel;
  final List<String> selectedSubjects;
  final bool onboardingCompleted;
  final bool termsAccepted;
  final String? termsAcceptedAt;
  final String? termsVersion;
  final String stream;
  final String bio;
  final int totalStudyMinutes;
  final int sessionsCompleted;
  final int streakDays;
  final List<String> followers;
  final List<String> following;
  final List<GalleryItem> gallery;
  final double? approxLat;
  final double? approxLng;
  final String? locationLabel;

  const UserProfile({
    required this.uid,
    required this.displayName,
    required this.email,
    this.photoURL,
    this.age,
    this.studyLevel,
    this.selectedSubjects = const [],
    this.onboardingCompleted = false,
    this.termsAccepted = false,
    this.termsAcceptedAt,
    this.termsVersion,
    required this.stream,
    required this.bio,
    required this.totalStudyMinutes,
    required this.sessionsCompleted,
    required this.streakDays,
    required this.followers,
    required this.following,
    required this.gallery,
    this.approxLat,
    this.approxLng,
    this.locationLabel,
  });

  UserProfile copyWith({
    String? uid,
    String? displayName,
    String? email,
    String? photoURL,
    int? age,
    StudyLevel? studyLevel,
    List<String>? selectedSubjects,
    bool? onboardingCompleted,
    bool? termsAccepted,
    String? termsAcceptedAt,
    String? termsVersion,
    String? stream,
    String? bio,
    int? totalStudyMinutes,
    int? sessionsCompleted,
    int? streakDays,
    List<String>? followers,
    List<String>? following,
    List<GalleryItem>? gallery,
    double? approxLat,
    double? approxLng,
    String? locationLabel,
    bool clearLocation = false,
  }) {
    return UserProfile(
      uid: uid ?? this.uid,
      displayName: displayName ?? this.displayName,
      email: email ?? this.email,
      photoURL: photoURL ?? this.photoURL,
      age: age ?? this.age,
      studyLevel: studyLevel ?? this.studyLevel,
      selectedSubjects: selectedSubjects ?? this.selectedSubjects,
      onboardingCompleted: onboardingCompleted ?? this.onboardingCompleted,
      termsAccepted: termsAccepted ?? this.termsAccepted,
      termsAcceptedAt: termsAcceptedAt ?? this.termsAcceptedAt,
      termsVersion: termsVersion ?? this.termsVersion,
      stream: stream ?? this.stream,
      bio: bio ?? this.bio,
      totalStudyMinutes: totalStudyMinutes ?? this.totalStudyMinutes,
      sessionsCompleted: sessionsCompleted ?? this.sessionsCompleted,
      streakDays: streakDays ?? this.streakDays,
      followers: followers ?? this.followers,
      following: following ?? this.following,
      gallery: gallery ?? this.gallery,
      approxLat: clearLocation ? null : (approxLat ?? this.approxLat),
      approxLng: clearLocation ? null : (approxLng ?? this.approxLng),
      locationLabel: clearLocation ? null : (locationLabel ?? this.locationLabel),
    );
  }
}

class StudyTask {
  final String id;
  final String text;
  final String subject;
  final TaskPriority priority;
  final bool completed;
  final String createdAt;

  const StudyTask({
    required this.id,
    required this.text,
    required this.subject,
    required this.priority,
    required this.completed,
    required this.createdAt,
  });
}

class TimetableSlot {
  final String id;
  final String day;
  final int hour;
  final String subject;
  final String room;
  final String timeLabel;
  final String color; // 'sky' | 'indigo' | 'emerald' | 'amber' | 'rose'

  const TimetableSlot({
    required this.id,
    required this.day,
    required this.hour,
    required this.subject,
    required this.room,
    required this.timeLabel,
    required this.color,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'day': day,
        'hour': hour,
        'subject': subject,
        'room': room,
        'timeLabel': timeLabel,
        'color': color,
      };

  factory TimetableSlot.fromMap(Map<String, dynamic> map) {
    final rawColor = map['color']?.toString() ?? 'sky';
    const allowed = {'sky', 'indigo', 'emerald', 'amber', 'rose'};
    return TimetableSlot(
      id: map['id']?.toString() ?? '',
      day: map['day']?.toString() ?? 'MON',
      hour: (map['hour'] is num) ? (map['hour'] as num).toInt() : 8,
      subject: map['subject']?.toString() ?? '',
      room: map['room']?.toString() ?? '',
      timeLabel: map['timeLabel']?.toString() ?? '08:00',
      color: allowed.contains(rawColor) ? rawColor : 'sky',
    );
  }
}

class StudyResource {
  final String id;
  final StudyLevel level;
  final String subjectId;
  final String subjectName;
  final ResourceCategory category;
  final String title;
  final String summary;
  final String content;
  final String uploadedBy;
  final String ownerId;
  final String createdAt;
  final String fileType; // 'PDF Note' | 'Past Paper' | 'Term Test' | 'Formula Sheet' | 'Uploaded File'
  final String? fileName;
  final String? fileDataUrl;
  final int? grade; // 6–13 for Term Tests
  final int? term; // 1–3 for Term Tests

  const StudyResource({
    required this.id,
    required this.level,
    required this.subjectId,
    required this.subjectName,
    required this.category,
    required this.title,
    required this.summary,
    required this.content,
    required this.uploadedBy,
    required this.ownerId,
    required this.createdAt,
    required this.fileType,
    this.fileName,
    this.fileDataUrl,
    this.grade,
    this.term,
  });
}

class PostComment {
  final String id;
  final String userId;
  final String userName;
  final String text;
  final String createdAt;

  const PostComment({
    required this.id,
    required this.userId,
    required this.userName,
    required this.text,
    required this.createdAt,
  });
}

class SocialPost {
  final String id;
  final String userId;
  final String userName;
  final String userStream;
  final String text;
  final String subjectTag;
  final String? imageDataUrl;
  final List<String> likes;
  final List<String> bookmarkedBy;
  final List<PostComment> comments;
  final String createdAt;

  const SocialPost({
    required this.id,
    required this.userId,
    required this.userName,
    required this.userStream,
    required this.text,
    required this.subjectTag,
    this.imageDataUrl,
    required this.likes,
    required this.bookmarkedBy,
    required this.comments,
    required this.createdAt,
  });
}

class StoryItem {
  final String id;
  final String userId;
  final String userName;
  final String userStream;
  final String title;
  final String caption;
  final String accent; // 'sky' | 'indigo' | 'emerald' | 'amber'
  final String? imageDataUrl;
  final List<String> viewers;
  final String createdAt;

  const StoryItem({
    required this.id,
    required this.userId,
    required this.userName,
    required this.userStream,
    required this.title,
    required this.caption,
    required this.accent,
    this.imageDataUrl,
    required this.viewers,
    required this.createdAt,
  });
}

class PeerScholar {
  final String uid;
  final String displayName;
  final String? photoURL;
  final String stream;
  final String bio;
  final int totalStudyMinutes;
  final int sessionsCompleted;
  final bool isOnline;
  final bool? rawIsOnline;
  final String? lastSeenAt;
  final int followersCount;
  final int mutualCount;
  final double? approxLat;
  final double? approxLng;
  final String? locationLabel;

  const PeerScholar({
    required this.uid,
    required this.displayName,
    this.photoURL,
    required this.stream,
    required this.bio,
    required this.totalStudyMinutes,
    this.sessionsCompleted = 0,
    required this.isOnline,
    this.rawIsOnline,
    this.lastSeenAt,
    required this.followersCount,
    required this.mutualCount,
    this.approxLat,
    this.approxLng,
    this.locationLabel,
  });

  PeerScholar copyWith({
    bool? isOnline,
    bool? rawIsOnline,
    String? lastSeenAt,
  }) =>
      PeerScholar(
        uid: uid,
        displayName: displayName,
        photoURL: photoURL,
        stream: stream,
        bio: bio,
        totalStudyMinutes: totalStudyMinutes,
        sessionsCompleted: sessionsCompleted,
        isOnline: isOnline ?? this.isOnline,
        rawIsOnline: rawIsOnline ?? this.rawIsOnline,
        lastSeenAt: lastSeenAt ?? this.lastSeenAt,
        followersCount: followersCount,
        mutualCount: mutualCount,
        approxLat: approxLat,
        approxLng: approxLng,
        locationLabel: locationLabel,
      );
}

class ChatMessage {
  final String id;
  final String senderId;
  final String senderName;
  final String text;
  final String createdAt;
  final String? attachmentName;

  const ChatMessage({
    required this.id,
    required this.senderId,
    required this.senderName,
    required this.text,
    required this.createdAt,
    this.attachmentName,
  });
}

class ChatThread {
  final String id;
  final String peerId;
  final String peerName;
  final String peerStream;
  final String? peerLocationLabel;
  final String? lastMessageAt;
  final bool isOnline;
  final List<ChatMessage> messages;

  const ChatThread({
    required this.id,
    required this.peerId,
    required this.peerName,
    required this.peerStream,
    this.peerLocationLabel,
    this.lastMessageAt,
    required this.isOnline,
    required this.messages,
  });

  ChatThread copyWith({
    bool? isOnline,
    String? peerLocationLabel,
    String? lastMessageAt,
  }) =>
      ChatThread(
        id: id,
        peerId: peerId,
        peerName: peerName,
        peerStream: peerStream,
        peerLocationLabel: peerLocationLabel ?? this.peerLocationLabel,
        lastMessageAt: lastMessageAt ?? this.lastMessageAt,
        isOnline: isOnline ?? this.isOnline,
        messages: messages,
      );
}

class StudyGroupMember {
  final String uid;
  final String name;
  final String role; // 'Owner' | 'Admin' | 'Member'

  const StudyGroupMember({
    required this.uid,
    required this.name,
    required this.role,
  });

  Map<String, dynamic> toMap() => {'uid': uid, 'name': name, 'role': role};
}

class StudyGroup {
  final String id;
  final String displayId;
  final String name;
  final String subject;
  final String ownerId;
  final List<String> admins;
  final List<StudyGroupMember> members;
  final List<ChatMessage> messages;
  final String createdAt;

  const StudyGroup({
    required this.id,
    required this.displayId,
    required this.name,
    required this.subject,
    required this.ownerId,
    required this.admins,
    required this.members,
    required this.messages,
    required this.createdAt,
  });
}

class StudyBookmark {
  final String id;
  final String title;
  final String url;
  final String subject;
  final String platform; // 'YouTube' | 'Drive PDF' | 'Article' | 'Other'
  final String createdAt;

  const StudyBookmark({
    required this.id,
    required this.title,
    required this.url,
    required this.subject,
    required this.platform,
    required this.createdAt,
  });

  Map<String, dynamic> toMap() => {
        'id': id,
        'title': title,
        'url': url,
        'subject': subject,
        'platform': platform,
        'createdAt': createdAt,
      };
}

class AppSettings {
  final bool compactMode;
  final bool soundEffects;
  final bool publicProfile;
  final bool showOnlineStatus;
  final bool autoSave;
  final AccentTheme accentColor;
  final EduxThemeMode themeMode;

  const AppSettings({
    required this.compactMode,
    required this.soundEffects,
    required this.publicProfile,
    required this.showOnlineStatus,
    required this.autoSave,
    required this.accentColor,
    required this.themeMode,
  });

  AppSettings copyWith({
    bool? compactMode,
    bool? soundEffects,
    bool? publicProfile,
    bool? showOnlineStatus,
    bool? autoSave,
    AccentTheme? accentColor,
    EduxThemeMode? themeMode,
  }) {
    return AppSettings(
      compactMode: compactMode ?? this.compactMode,
      soundEffects: soundEffects ?? this.soundEffects,
      publicProfile: publicProfile ?? this.publicProfile,
      showOnlineStatus: showOnlineStatus ?? this.showOnlineStatus,
      autoSave: autoSave ?? this.autoSave,
      accentColor: accentColor ?? this.accentColor,
      themeMode: themeMode ?? this.themeMode,
    );
  }

  Map<String, dynamic> toMap() => {
        'compactMode': compactMode,
        'soundEffects': soundEffects,
        'publicProfile': publicProfile,
        'showOnlineStatus': showOnlineStatus,
        'autoSave': autoSave,
        'accentColor': accentColor.name,
        'themeMode': themeMode.name,
      };

  factory AppSettings.fromMap(Map<String, dynamic>? map, AppSettings fallback) {
    if (map == null) return fallback;
    final accentRaw = map['accentColor']?.toString();
    final themeRaw = map['themeMode']?.toString();
    return AppSettings(
      compactMode: map['compactMode'] is bool ? map['compactMode'] as bool : fallback.compactMode,
      soundEffects: map['soundEffects'] is bool ? map['soundEffects'] as bool : fallback.soundEffects,
      publicProfile: map['publicProfile'] is bool ? map['publicProfile'] as bool : fallback.publicProfile,
      showOnlineStatus: map['showOnlineStatus'] is bool ? map['showOnlineStatus'] as bool : fallback.showOnlineStatus,
      autoSave: map['autoSave'] is bool ? map['autoSave'] as bool : fallback.autoSave,
      accentColor: AccentTheme.values.firstWhere(
        (e) => e.name == accentRaw,
        orElse: () => fallback.accentColor,
      ),
      themeMode: themeRaw == 'dark' ? EduxThemeMode.dark : EduxThemeMode.light,
    );
  }
}

class LiveWorkspaceData {
  final UserProfile profile;
  final Map<String, TimetableSlot> timetable;
  final List<StudyBookmark> bookmarks;
  final AppSettings settings;

  const LiveWorkspaceData({
    required this.profile,
    required this.timetable,
    required this.bookmarks,
    required this.settings,
  });

  LiveWorkspaceData copyWith({
    UserProfile? profile,
    Map<String, TimetableSlot>? timetable,
    List<StudyBookmark>? bookmarks,
    AppSettings? settings,
  }) {
    return LiveWorkspaceData(
      profile: profile ?? this.profile,
      timetable: timetable ?? this.timetable,
      bookmarks: bookmarks ?? this.bookmarks,
      settings: settings ?? this.settings,
    );
  }
}
