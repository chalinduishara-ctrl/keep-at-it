import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/legal_policy.dart';
import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../services/api_client.dart';
import '../services/edux_firestore_service.dart';
import '../utils/presence.dart';
import '../utils/validation.dart';

class EduxController extends ChangeNotifier with WidgetsBindingObserver {
  static const String _preAuthThemeKey = 'edux_theme_mode';

  final FirebaseAuth _auth = FirebaseAuth.instance;
  final GoogleSignIn _googleSignIn = GoogleSignIn();

  User? _authUser;
  bool _authReady = false;
  bool _workspaceReady = false;
  bool _workspaceSynced = false;
  EduxThemeMode _preAuthTheme = EduxThemeMode.light;

  LiveWorkspaceData _userWorkspace = const LiveWorkspaceData(
    profile: seedUserProfile,
    timetable: seedTimetable,
    bookmarks: seedBookmarks,
    settings: defaultAppSettings,
  );

  List<StudyTask> _tasks = const [];
  List<StudyResource> _liveResources = const [];
  List<SocialPost> _posts = const [];
  List<StoryItem> _stories = const [];
  List<PeerScholar> _peers = const [];
  List<ChatThread> _chats = const [];
  List<StudyGroup> _groups = const [];
  List<StudyGroup> _adminGroups = const [];
  bool _isDeletingAccount = false;

  String? _activeChatId;
  String? _pendingChatId;
  List<ChatMessage> _activeChatMessages = const [];
  String? _activeGroupId;
  List<ChatMessage> _activeGroupMessages = const [];
  final Set<String> _expandedPostIds = {};
  final Map<String, List<PostComment>> _postCommentsMap = {};

  NavTab _activeTab = NavTab.edux;
  StudyLevel _studiesInitialLevel = StudyLevel.al;
  String? _studiesInitialSubjectId;
  String? _actionError;

  StreamSubscription<User?>? _authSub;
  final List<StreamSubscription<dynamic>> _workspaceSubs = [];
  StreamSubscription<List<ChatMessage>>? _chatMsgSub;
  StreamSubscription<List<ChatMessage>>? _groupMsgSub;
  final Map<String, StreamSubscription<List<PostComment>>> _commentSubs = {};
  Timer? _presenceHeartbeatTimer;
  Timer? _presenceRefreshTimer;
  bool _isAppForeground = true;
  bool? _lastSentOnline;
  int _presenceNowMs = DateTime.now().millisecondsSinceEpoch;

  EduxController() {
    _init();
  }

  User? get authUser => _authUser;
  bool get authReady => _authReady;
  bool get workspaceReady => _workspaceReady;
  bool get workspaceSynced => _workspaceSynced;
  EduxThemeMode get preAuthTheme => _preAuthTheme;
  EduxThemeMode get effectiveThemeMode =>
      _authUser != null ? _userWorkspace.settings.themeMode : _preAuthTheme;

  LiveWorkspaceData get userWorkspace => _userWorkspace;
  UserProfile get profile => _userWorkspace.profile;
  AppSettings get settings => _userWorkspace.settings;
  Map<String, TimetableSlot> get timetable => _userWorkspace.timetable;
  List<StudyBookmark> get bookmarks => _userWorkspace.bookmarks;

  List<StudyTask> get tasks => _tasks;
  List<SocialPost> get posts => _posts;
  List<StoryItem> get stories => _stories;
  List<PeerScholar> get peers =>
      resolveEffectivePeers(_peers, nowMs: _presenceNowMs);
  List<StudyGroup> get groups => _groups;
  List<StudyGroup> get adminGroups => _adminGroups;
  List<ChatMessage> get activeChatMessages => _activeChatMessages;
  List<ChatMessage> get activeGroupMessages => _activeGroupMessages;
  Map<String, List<PostComment>> get postCommentsMap => _postCommentsMap;

  NavTab get activeTab => _activeTab;
  StudyLevel get studiesInitialLevel => _studiesInitialLevel;
  String? get studiesInitialSubjectId => _studiesInitialSubjectId;
  String? get pendingChatId => _pendingChatId;
  String? get actionError => _actionError;

  bool get isAdmin => isAdminEmail(
        profile.email.isNotEmpty ? profile.email : _authUser?.email,
      );

  List<StudyResource> get mergedResources {
    final byId = <String, StudyResource>{};
    for (final r in seedResources) {
      if (r.id.isNotEmpty) byId[r.id] = r;
    }
    for (final r in _liveResources) {
      if (r.id.isNotEmpty) byId[r.id] = r;
    }
    final merged = byId.values.toList();
    merged.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return merged;
  }

  List<ChatThread> get enrichedChats {
    final peerById = {for (final p in peers) p.uid: p};
    return _chats.map((c) {
      final peer = peerById[c.peerId];
      return c.copyWith(
        isOnline: peer?.isOnline ?? false,
        peerLocationLabel: peer?.locationLabel,
      );
    }).toList();
  }

  Future<void> _init() async {
    WidgetsBinding.instance.addObserver(this);
    final initialLifecycle = WidgetsBinding.instance.lifecycleState;
    if (initialLifecycle == AppLifecycleState.paused ||
        initialLifecycle == AppLifecycleState.hidden ||
        initialLifecycle == AppLifecycleState.detached) {
      _isAppForeground = false;
    }

    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_preAuthThemeKey);
      _preAuthTheme = saved == 'dark' ? EduxThemeMode.dark : EduxThemeMode.light;
      _userWorkspace = _userWorkspace.copyWith(
        settings: _userWorkspace.settings.copyWith(themeMode: _preAuthTheme),
      );
    } catch (_) {}

    _authSub = _auth.authStateChanges().listen(_onAuthStateChanged);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _isAppForeground = true;
      _presenceNowMs = EduxFirestoreService.getServerAdjustedNowMs();
      _syncPresence(force: true);
      _startPresenceTimers();
      notifyListeners();
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.hidden ||
        state == AppLifecycleState.detached) {
      _isAppForeground = false;
      _syncPresence(force: true, explicitOnline: false);
      _stopPresenceTimers();
    }
  }

  bool _canBroadcastOnline() => canBroadcastOnlineStatus(
        isSignedIn: _authUser != null,
        workspaceSynced: _workspaceSynced,
        publicProfile: _userWorkspace.settings.publicProfile,
        showOnlineStatus: _userWorkspace.settings.showOnlineStatus,
        isAppForeground: _isAppForeground,
      );

  void _syncPresence({bool force = false, bool? explicitOnline}) {
    final uid = _authUser?.uid;
    if (uid == null || !_workspaceSynced || _isDeletingAccount) return;
    final targetOnline = explicitOnline ?? _canBroadcastOnline();
    if (!force && _lastSentOnline == targetOnline) return;
    _lastSentOnline = targetOnline;
    unawaited(EduxFirestoreService.setScholarPresenceInDb(uid, targetOnline));
  }

  void _startPresenceTimers() {
    if (_authUser == null || !_workspaceSynced || !_isAppForeground) return;
    _presenceHeartbeatTimer ??= Timer.periodic(presenceHeartbeatInterval, (_) {
      if (_canBroadcastOnline()) {
        _syncPresence(force: true, explicitOnline: true);
      } else if (_lastSentOnline != false) {
        _syncPresence(force: true, explicitOnline: false);
      }
    });
    _presenceRefreshTimer ??= Timer.periodic(presenceRefreshTickInterval, (_) {
      if (!_isAppForeground || _authUser == null) return;
      _presenceNowMs = EduxFirestoreService.getServerAdjustedNowMs();
      notifyListeners();
    });
  }

  void _stopPresenceTimers() {
    _presenceHeartbeatTimer?.cancel();
    _presenceHeartbeatTimer = null;
    _presenceRefreshTimer?.cancel();
    _presenceRefreshTimer = null;
  }

  Future<void> _onAuthStateChanged(User? user) async {
    _cancelWorkspaceSubs();
    _stopPresenceTimers();
    _lastSentOnline = null;
    _authUser = user;
    _authReady = true;

    if (user == null) {
      _workspaceReady = false;
      _workspaceSynced = false;
      _actionError = null;
      _tasks = const [];
      _liveResources = const [];
      _posts = const [];
      _stories = const [];
      _peers = const [];
      _chats = const [];
      _groups = const [];
      _adminGroups = const [];
      _expandedPostIds.clear();
      _postCommentsMap.clear();
      _activeChatId = null;
      _pendingChatId = null;
      _activeGroupId = null;
      notifyListeners();
      return;
    }

    _userWorkspace = _buildAuthFallbackWorkspace(user, effectiveThemeMode);
    notifyListeners();

    await _startSync(user);
  }

  LiveWorkspaceData _buildAuthFallbackWorkspace(User user, EduxThemeMode mode) {
    final displayName = sanitizeBoundedText(
      user.displayName ?? user.email?.split('@').first ?? 'Do at it Scholar',
      BlueprintLimits.maxDisplayNameLength,
    );
    return LiveWorkspaceData(
      profile: UserProfile(
        uid: user.uid,
        displayName: displayName.isNotEmpty ? displayName : 'Do at it Scholar',
        email: sanitizeBoundedText(user.email ?? '', BlueprintLimits.maxEmailLength),
        photoURL: sanitizePhotoUrl(user.photoURL),
        studyLevel: StudyLevel.al,
        selectedSubjects: const [],
        onboardingCompleted: false,
        stream: seedUserProfile.stream,
        bio: seedUserProfile.bio,
        totalStudyMinutes: 0,
        sessionsCompleted: 0,
        streakDays: 1,
        followers: const [],
        following: const [],
        gallery: const [],
      ),
      timetable: const {},
      bookmarks: const [],
      settings: defaultAppSettings.copyWith(themeMode: mode),
    );
  }

  Future<void> _startSync(User user) async {
    final uid = user.uid;
    try {
      unawaited(EduxFirestoreService.testConnection());
      unawaited(EduxApiClient.warmBackendConnection());
      unawaited(EduxApiClient.verifyBackendSession().catchError((_) => <String, dynamic>{}));
      unawaited(EduxApiClient.fetchBackendCatalog().catchError((_) => <String, dynamic>{}));
      unawaited(EduxApiClient.fetchBackendAffirmations().catchError((_) => <String, dynamic>{}));

      await EduxFirestoreService.ensureUserWorkspace(user);
      if (_authUser?.uid != uid) return;

      _workspaceSubs.addAll([
        EduxFirestoreService.subscribeUserWorkspace(uid).listen(
          (data) {
            final firstSync = !_workspaceSynced;
            _userWorkspace = data;
            _workspaceSynced = true;
            _workspaceReady = true;
            _persistTheme(data.settings.themeMode);
            if (firstSync) {
              _presenceNowMs = EduxFirestoreService.getServerAdjustedNowMs();
              _syncPresence(force: true);
              _startPresenceTimers();
            } else {
              _syncPresence();
            }
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Workspace sync error.'),
        ),
        EduxFirestoreService.subscribePublicProfiles(uid).listen(
          (list) {
            _peers = list;
            _presenceNowMs = EduxFirestoreService.getServerAdjustedNowMs();
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load public scholars.'),
        ),
        EduxFirestoreService.subscribeTasks(uid).listen(
          (list) {
            _tasks = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load tasks.'),
        ),
        EduxFirestoreService.subscribeResources().listen(
          (list) {
            _liveResources = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load library resources.'),
        ),
        EduxFirestoreService.subscribePosts().listen(
          (list) {
            _posts = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load community posts.'),
        ),
        EduxFirestoreService.subscribeStories().listen(
          (list) {
            _stories = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load stories.'),
        ),
        EduxFirestoreService.subscribeDirectChats(uid).listen(
          (list) {
            _chats = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load direct chats.'),
        ),
        EduxFirestoreService.subscribeGroups(uid).listen(
          (list) {
            _groups = list;
            notifyListeners();
          },
          onError: (err) => _showCleanError(err, 'Unable to load study groups.'),
        ),
        if (isAdminEmail(user.email))
          EduxFirestoreService.subscribeAllGroupsForAdmin().listen(
            (list) {
              _adminGroups = list;
              notifyListeners();
            },
            onError: (_) {},
          ),
      ]);
    } catch (err) {
      _workspaceSynced = false;
      _showCleanError(err, 'Unable to initialize your cloud workspace.');
      _workspaceReady = true;
      notifyListeners();
    }
  }

  void _cancelWorkspaceSubs() {
    for (final sub in _workspaceSubs) {
      sub.cancel();
    }
    _workspaceSubs.clear();
    _chatMsgSub?.cancel();
    _chatMsgSub = null;
    _groupMsgSub?.cancel();
    _groupMsgSub = null;
    for (final sub in _commentSubs.values) {
      sub.cancel();
    }
    _commentSubs.clear();
  }

  Future<void> _persistTheme(EduxThemeMode mode) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_preAuthThemeKey, mode.name);
    } catch (_) {}
  }

  void _showCleanError(Object err, String fallback) {
    if (_isDeletingAccount) return;
    final raw = err.toString();
    if (raw.toLowerCase().contains('permission-denied') ||
        raw.toLowerCase().contains('missing or insufficient permissions')) {
      _actionError =
          'Missing or insufficient permissions. Publish firestore.rules to keep-atit and use a verified Google account.';
    } else {
      _actionError = raw.isNotEmpty ? raw : fallback;
    }
    notifyListeners();
  }

  void clearActionError() {
    _actionError = null;
    notifyListeners();
  }

  Future<void> _runDbAction(
    Future<void> Function() task, {
    String fallbackMsg = 'Could not save change to cloud workspace.',
  }) async {
    try {
      _actionError = null;
      await task();
    } catch (err) {
      _showCleanError(err, fallbackMsg);
    }
  }

  Future<void> signInWithGoogle() async {
    if (kIsWeb) {
      final provider = GoogleAuthProvider()
        ..setCustomParameters({'prompt': 'select_account'});
      await _auth.signInWithPopup(provider);
      return;
    }

    final googleUser = await _googleSignIn.signIn();
    if (googleUser == null) {
      throw FirebaseAuthException(
        code: 'popup-closed-by-user',
        message: 'Sign-in was cancelled before completing.',
      );
    }
    final googleAuth = await googleUser.authentication;
    final credential = GoogleAuthProvider.credential(
      accessToken: googleAuth.accessToken,
      idToken: googleAuth.idToken,
    );
    await _auth.signInWithCredential(credential);
  }

  bool _isRecentLoginFresh(User user) {
    final lastSignIn = user.metadata.lastSignInTime;
    if (lastSignIn == null) return false;
    return DateTime.now().difference(lastSignIn).inMilliseconds < 4 * 60 * 1000;
  }

  Future<User> _reauthenticateWithGoogle(User user) async {
    if (kIsWeb) {
      final provider = GoogleAuthProvider()
        ..setCustomParameters({'prompt': 'select_account'});
      final cred = await user.reauthenticateWithPopup(provider);
      return cred.user ?? _auth.currentUser ?? user;
    }

    final googleUser = await _googleSignIn.signIn();
    if (googleUser == null) {
      throw FirebaseAuthException(
        code: 'popup-closed-by-user',
        message: 'Verification was cancelled before completing.',
      );
    }
    final googleAuth = await googleUser.authentication;
    final credential = GoogleAuthProvider.credential(
      accessToken: googleAuth.accessToken,
      idToken: googleAuth.idToken,
    );
    final result = await user.reauthenticateWithCredential(credential);
    return result.user ?? _auth.currentUser ?? user;
  }

  Future<void> signOut() async {
    _stopPresenceTimers();
    _lastSentOnline = false;
    final uid = _authUser?.uid;
    if (uid != null) {
      await EduxFirestoreService.setScholarPresenceInDb(uid, false);
    }
    try {
      await _googleSignIn.signOut();
    } catch (_) {}
    await _auth.signOut();
    _activeTab = NavTab.edux;
    notifyListeners();
  }

  Future<void> deleteMyAccount({required bool deleteUploadedResources}) async {
    var user = _auth.currentUser;
    if (user == null) {
      throw Exception('You must be signed in to delete your account.');
    }

    if (!_isRecentLoginFresh(user)) {
      user = await _reauthenticateWithGoogle(user);
    }

    _isDeletingAccount = true;
    _actionError = null;
    _stopPresenceTimers();
    _lastSentOnline = false;
    _cancelWorkspaceSubs();
    notifyListeners();

    try {
      await EduxFirestoreService.deleteOwnAccountDataInDb(
        user.uid,
        deleteUploadedResources: deleteUploadedResources,
        onDeleteR2File: EduxApiClient.deleteResourceFile,
      );

      try {
        await user.delete();
      } on FirebaseAuthException catch (e) {
        if (e.code == 'requires-recent-login') {
          final refreshedUser = await _reauthenticateWithGoogle(user);
          await refreshedUser.delete();
        } else {
          rethrow;
        }
      }

      try {
        await _googleSignIn.signOut();
      } catch (_) {}

      _authUser = null;
      _workspaceReady = false;
      _workspaceSynced = false;
      _tasks = const [];
      _liveResources = const [];
      _posts = const [];
      _stories = const [];
      _peers = const [];
      _chats = const [];
      _groups = const [];
      _adminGroups = const [];
      _expandedPostIds.clear();
      _postCommentsMap.clear();
      _activeChatId = null;
      _pendingChatId = null;
      _activeGroupId = null;
      _activeTab = NavTab.edux;
      notifyListeners();
    } finally {
      _isDeletingAccount = false;
    }
  }

  void toggleTheme() {
    final nextTheme = effectiveThemeMode == EduxThemeMode.dark
        ? EduxThemeMode.light
        : EduxThemeMode.dark;
    _preAuthTheme = nextTheme;
    unawaited(_persistTheme(nextTheme));

    if (_authUser != null) {
      final nextSettings = _userWorkspace.settings.copyWith(themeMode: nextTheme);
      _userWorkspace = _userWorkspace.copyWith(settings: nextSettings);
      notifyListeners();
      unawaited(_runDbAction(
        () => EduxFirestoreService.updateSettingsInDb(_authUser!.uid, nextSettings),
      ));
    } else {
      notifyListeners();
    }
  }

  void navigate(NavTab tab) {
    if (tab == NavTab.admin && !isAdmin) return;
    if (tab == NavTab.studies) {
      _studiesInitialLevel = profile.studyLevel ?? StudyLevel.al;
      _studiesInitialSubjectId = null;
    }
    _activeTab = tab;
    notifyListeners();
  }

  void quickOpenStudies(StudyLevel level, [String? subjectId]) {
    _studiesInitialLevel = level;
    _studiesInitialSubjectId = subjectId;
    _activeTab = NavTab.studies;
    notifyListeners();
  }

  // On-demand subcollections
  void selectChat(String? chatId) {
    if (_activeChatId == chatId) return;
    _activeChatId = chatId;
    _chatMsgSub?.cancel();
    _activeChatMessages = const [];
    if (_authUser != null && chatId != null) {
      _chatMsgSub = EduxFirestoreService.subscribeChatMessages(chatId).listen((msgs) {
        _activeChatMessages = msgs;
        notifyListeners();
      });
    }
    notifyListeners();
  }

  void selectGroup(String? groupId) {
    if (_activeGroupId == groupId) return;
    _activeGroupId = groupId;
    _groupMsgSub?.cancel();
    _activeGroupMessages = const [];
    if (_authUser != null && groupId != null) {
      _groupMsgSub =
          EduxFirestoreService.subscribeGroupMessages(groupId).listen((msgs) {
        _activeGroupMessages = msgs;
        notifyListeners();
      });
    }
    notifyListeners();
  }

  void subscribePostComments(String postId) {
    if (_authUser == null || _expandedPostIds.contains(postId)) return;
    _expandedPostIds.add(postId);
    _commentSubs[postId] =
        EduxFirestoreService.subscribePostComments(postId).listen((comments) {
      _postCommentsMap[postId] = comments;
      notifyListeners();
    });
  }

  // Tasks
  void addTask({
    required String text,
    required String subject,
    required TaskPriority priority,
  }) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.createTaskInDb(
          user.uid,
          text: text,
          subject: subject,
          priority: priority,
        )));
  }

  void toggleTask(String id) {
    final idx = _tasks.indexWhere((t) => t.id == id);
    if (idx < 0) return;
    unawaited(_runDbAction(
      () => EduxFirestoreService.toggleTaskInDb(id, !_tasks[idx].completed),
    ));
  }

  void deleteTask(String id) {
    unawaited(_runDbAction(() => EduxFirestoreService.deleteTaskInDb(id)));
  }

  void updateTask(
    String id, {
    required String text,
    required String subject,
    required TaskPriority priority,
  }) {
    unawaited(_runDbAction(() => EduxFirestoreService.updateTaskInDb(
          id,
          text: text,
          subject: subject,
          priority: priority,
        )));
  }

  void clearCompletedTasks() {
    final completedIds = _tasks.where((t) => t.completed).map((t) => t.id).toList();
    if (completedIds.isEmpty) return;
    unawaited(_runDbAction(
      () => EduxFirestoreService.clearCompletedTasksInDb(completedIds),
    ));
  }

  // Timetable
  void saveTimetableSlot(TimetableSlot slot) {
    final user = _authUser;
    if (user == null) return;
    final nextMap = {..._userWorkspace.timetable, slot.id: slot};
    unawaited(_runDbAction(
      () => EduxFirestoreService.saveTimetableMapInDb(user.uid, nextMap),
    ));
  }

  void deleteTimetableSlot(String slotId) {
    final user = _authUser;
    if (user == null) return;
    final nextMap = {..._userWorkspace.timetable}..remove(slotId);
    unawaited(_runDbAction(
      () => EduxFirestoreService.saveTimetableMapInDb(user.uid, nextMap),
    ));
  }

  void replaceTimetable(Map<String, TimetableSlot> nextMap) {
    final user = _authUser;
    if (user == null) return;
    final capped = Map<String, TimetableSlot>.fromEntries(nextMap.entries.take(100));
    unawaited(_runDbAction(
      () => EduxFirestoreService.saveTimetableMapInDb(user.uid, capped),
    ));
  }

  // Resources & Bookmarks
  Future<void> addResource(StudyResource resource) async {
    final user = _authUser;
    if (user == null) {
      throw Exception('Please sign in with a verified Google account first.');
    }
    try {
      _actionError = null;
      await EduxFirestoreService.createResourceInDb(user.uid, resource);
    } catch (err) {
      _showCleanError(err, 'Could not save study material to cloud workspace.');
      rethrow;
    }
  }

  void deleteResource(String id) {
    if (id.startsWith('res-')) return;
    final existing = _liveResources.where((r) => r.id == id).firstOrNull;
    final fileKey = existing != null
        ? EduxFirestoreService.extractResourceAttachmentKey(existing.content)
        : null;
    unawaited(_runDbAction(() async {
      if (fileKey != null && fileKey.isNotEmpty) {
        await EduxApiClient.deleteResourceFile(fileKey).catchError((_) {});
      }
      await EduxFirestoreService.deleteResourceInDb(id);
    }));
  }

  void addBookmark(StudyBookmark bm) {
    final user = _authUser;
    if (user == null) return;
    final next = [bm, ..._userWorkspace.bookmarks];
    unawaited(_runDbAction(
      () => EduxFirestoreService.saveBookmarksInDb(user.uid, next),
    ));
  }

  void deleteBookmark(String id) {
    final user = _authUser;
    if (user == null) return;
    final next = _userWorkspace.bookmarks.where((b) => b.id != id).toList();
    unawaited(_runDbAction(
      () => EduxFirestoreService.saveBookmarksInDb(user.uid, next),
    ));
  }

  // Focus timer progress
  void logStudyMinutes(int minutes, {bool completeSession = false}) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() async {
      try {
        final validated = await EduxApiClient.validateFocusSessionOnBackend(
          minutes,
          completeSession,
        );
        await EduxFirestoreService.logStudyMinutesInDb(
          user.uid,
          validated.acceptedMinutes,
          validated.completeSession,
        );
      } on BackendValidationError {
        rethrow;
      } catch (_) {
        final safeMinutes = minutes.clamp(0, 180);
        if (safeMinutes > 0 || completeSession) {
          await EduxFirestoreService.logStudyMinutesInDb(
            user.uid,
            safeMinutes,
            completeSession,
          );
        }
      }
    }));
  }

  // Community
  void createPost({
    required String text,
    required String subjectTag,
    String? imageDataUrl,
  }) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.createPostInDb(
          user.uid,
          profile,
          text: text,
          subjectTag: subjectTag,
          imageDataUrl: imageDataUrl,
        )));
  }

  void deletePost(String postId) {
    if (postId.startsWith('post-')) return;
    unawaited(_runDbAction(() => EduxFirestoreService.deletePostInDb(postId)));
  }

  void toggleLike(String postId) {
    if (postId.startsWith('post-')) return;
    final user = _authUser;
    if (user == null) return;
    final post = _posts.where((p) => p.id == postId).firstOrNull;
    if (post == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.togglePostLikeInDb(
          postId,
          user.uid,
          post.likes.contains(user.uid),
        )));
  }

  void toggleBookmarkPost(String postId) {
    if (postId.startsWith('post-')) return;
    final user = _authUser;
    if (user == null) return;
    final post = _posts.where((p) => p.id == postId).firstOrNull;
    if (post == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.togglePostBookmarkInDb(
          postId,
          user.uid,
          post.bookmarkedBy.contains(user.uid),
        )));
  }

  void addComment(String postId, String text) {
    if (postId.startsWith('post-')) return;
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.addCommentInDb(
          postId,
          user.uid,
          profile.displayName,
          text,
        )));
  }

  void deleteComment(String postId, String commentId) {
    if (postId.startsWith('post-') || commentId.startsWith('c-')) return;
    unawaited(
      _runDbAction(() => EduxFirestoreService.deleteCommentInDb(postId, commentId)),
    );
  }

  void createStory({
    required String title,
    required String caption,
    String accent = 'sky',
  }) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.createStoryInDb(
          user.uid,
          profile,
          title: title,
          caption: caption,
          accent: accent,
        )));
  }

  void markStoryViewed(String storyId) {
    final user = _authUser;
    if (user == null) return;
    unawaited(EduxFirestoreService.markStoryViewedInDb(storyId, user.uid));
  }

  void deleteStory(String storyId) {
    if (storyId.startsWith('story-')) return;
    unawaited(_runDbAction(() => EduxFirestoreService.deleteStoryInDb(storyId)));
  }

  void toggleFollow(String peerId) {
    final user = _authUser;
    if (user == null) return;
    final following = profile.following.contains(peerId);
    unawaited(_runDbAction(() => EduxFirestoreService.toggleFollowPeerInDb(
          user.uid,
          peerId,
          following,
        )));
  }

  // Messaging & Groups
  Future<String> startDirectChat(PeerScholar peer) =>
      EduxFirestoreService.ensureDirectChatInDb(profile, peer);

  Future<void> openDirectChatFromCommunity(PeerScholar peer) async {
    final id = await startDirectChat(peer);
    _pendingChatId = id;
    _activeTab = NavTab.messages;
    notifyListeners();
  }

  void clearPendingChat() {
    if (_pendingChatId == null) return;
    _pendingChatId = null;
    notifyListeners();
  }

  void sendDirectMessage(String chatId, String text) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.sendDirectMessageInDb(
          chatId,
          user.uid,
          profile.displayName,
          text,
        )));
  }

  void sendGroupMessage(String groupId, String text) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.sendGroupMessageInDb(
          groupId,
          user.uid,
          profile.displayName,
          text,
        )));
  }

  Future<StudyGroup> createGroup(String name, String subject) =>
      EduxFirestoreService.createGroupInDb(profile, name, subject);

  Future<bool> joinGroupByCode(String code) =>
      EduxFirestoreService.joinGroupByCodeInDb(code, profile);

  void renameGroup(String groupId, String name) {
    unawaited(_runDbAction(() => EduxFirestoreService.renameGroupInDb(groupId, name)));
  }

  void toggleGroupAdmin(String groupId, String memberUid) {
    final group = _groups.where((g) => g.id == groupId).firstOrNull;
    if (group == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.toggleGroupAdminInDb(
          groupId,
          group,
          memberUid,
        )));
  }

  void deleteGroup(String groupId) {
    if (groupId.startsWith('grp-')) return;
    unawaited(_runDbAction(() async {
      await EduxFirestoreService.deleteGroupInDb(groupId);
      if (_activeGroupId == groupId) {
        selectGroup(null);
      }
    }));
  }

  void deleteDirectChat(String chatId) {
    if (chatId.startsWith('chat-')) return;
    unawaited(_runDbAction(() async {
      await EduxFirestoreService.deleteDirectChatInDb(chatId);
      if (_activeChatId == chatId) {
        selectChat(null);
      }
    }));
  }

  void deleteMessage({
    required bool isGroup,
    required String parentId,
    required String messageId,
  }) {
    if (parentId.startsWith('chat-') ||
        parentId.startsWith('grp-') ||
        messageId == 'preview') {
      return;
    }
    unawaited(_runDbAction(() => isGroup
        ? EduxFirestoreService.deleteGroupMessageInDb(parentId, messageId)
        : EduxFirestoreService.deleteDirectMessageInDb(parentId, messageId)));
  }

  Future<void> adminDeleteScholarData(String targetUid) async {
    if (!isAdmin) return;
    await _runDbAction(
      () => EduxFirestoreService.adminDeleteScholarDataInDb(
        targetUid,
        deleteUploadedResources: false,
        onDeleteR2File: EduxApiClient.deleteResourceFile,
      ),
      fallbackMsg: 'Could not delete scholar records.',
    );
  }

  // Profile & Settings
  void updateProfile({
    String? displayName,
    String? stream,
    String? bio,
    int? age,
    StudyLevel? studyLevel,
    List<String>? selectedSubjects,
    bool? onboardingCompleted,
  }) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.updateProfileInDb(
          user.uid,
          displayName: displayName,
          stream: stream,
          bio: bio,
          age: age,
          studyLevel: studyLevel,
          selectedSubjects: selectedSubjects,
          onboardingCompleted: onboardingCompleted,
        )));
  }

  void updateUserLocation({
    double? approxLat,
    double? approxLng,
    String? locationLabel,
  }) {
    final user = _authUser;
    if (user == null) return;
    final clear = approxLat == null || approxLng == null;
    _userWorkspace = _userWorkspace.copyWith(
      profile: clear
          ? profile.copyWith(clearLocation: true)
          : profile.copyWith(
              approxLat: approxLat,
              approxLng: approxLng,
              locationLabel: locationLabel,
            ),
    );
    notifyListeners();
    unawaited(_runDbAction(() => EduxFirestoreService.updateUserLocationInDb(
          user.uid,
          approxLat: approxLat,
          approxLng: approxLng,
          locationLabel: locationLabel,
        )));
  }

  void addGalleryItem(String title, String caption) {
    final user = _authUser;
    if (user == null) return;
    unawaited(_runDbAction(() => EduxFirestoreService.addGalleryItemInDb(
          user.uid,
          profile.gallery,
          title,
          caption,
        )));
  }

  void updateSettings(AppSettings nextSettings) {
    _userWorkspace = _userWorkspace.copyWith(settings: nextSettings);
    _preAuthTheme = nextSettings.themeMode;
    unawaited(_persistTheme(nextSettings.themeMode));
    _syncPresence(force: true);
    notifyListeners();

    final user = _authUser;
    if (user != null) {
      unawaited(_runDbAction(
        () => EduxFirestoreService.updateSettingsInDb(user.uid, nextSettings),
      ));
    }
  }

  void resetSettings() {
    updateSettings(defaultAppSettings);
  }

  Future<void> completeOnboarding({
    required int age,
    required StudyLevel studyLevel,
    required String stream,
    required List<String> selectedSubjects,
    required bool termsAccepted,
  }) async {
    final user = _authUser;
    if (user == null) return;
    await EduxFirestoreService.updateProfileInDb(
      user.uid,
      age: age,
      studyLevel: studyLevel,
      stream: stream,
      selectedSubjects: selectedSubjects,
      onboardingCompleted: true,
      termsAccepted: termsAccepted,
      termsVersion: currentTermsVersion,
    );
    _studiesInitialLevel = studyLevel;
    _userWorkspace = _userWorkspace.copyWith(
      profile: profile.copyWith(
        age: age,
        studyLevel: studyLevel,
        stream: stream,
        selectedSubjects: selectedSubjects,
        onboardingCompleted: true,
        termsAccepted: termsAccepted,
        termsVersion: currentTermsVersion,
      ),
    );
    notifyListeners();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _stopPresenceTimers();
    final uid = _authUser?.uid;
    if (uid != null) {
      unawaited(EduxFirestoreService.setScholarPresenceInDb(uid, false));
    }
    _authSub?.cancel();
    _cancelWorkspaceSubs();
    super.dispose();
  }
}
