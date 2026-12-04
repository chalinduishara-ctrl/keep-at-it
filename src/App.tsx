import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  BookOpen,
  Calculator as CalcIcon,
  Calendar,
  CheckSquare,
  Clock,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { INITIAL_WORKSPACE_STATE } from './data/seedData';
import { CURRENT_TERMS_VERSION } from './data/legalPolicy';
import {
  auth,
  deleteCurrentAuthUserWithReauth,
  isRecentLoginFresh,
  reauthenticateWithGoogle,
  signInWithGoogle,
  signOutFirebase,
  testConnection,
} from './lib/firebase';
import {
  BackendValidationError,
  deleteResourceFile,
  fetchBackendAffirmations,
  fetchBackendCatalog,
  validateFocusSessionOnBackend,
  verifyBackendSession,
  warmBackendConnection,
} from './lib/apiClient';
import {
  clearCryptoVault,
  extractResourceAttachmentKey,
  initCryptoVaultForUser,
} from './lib/cryptoVault';
import {
  addCommentInDb,
  addGalleryItemInDb,
  adminDeleteScholarDataInDb,
  clearCompletedTasksInDb,
  createGroupInDb,
  createPostInDb,
  createResourceInDb,
  createStoryInDb,
  createTaskInDb,
  deleteCommentInDb,
  deleteDirectChatInDb,
  deleteDirectMessageInDb,
  deleteGroupInDb,
  deleteGroupMessageInDb,
  deleteOwnAccountDataInDb,
  deletePostInDb,
  deleteResourceInDb,
  deleteStoryInDb,
  deleteTaskInDb,
  ensureDirectChatInDb,
  ensureUserWorkspace,
  getServerAdjustedNowMs,
  joinGroupByCodeInDb,
  logStudyMinutesInDb,
  markStoryViewedInDb,
  renameGroupInDb,
  saveBookmarksInDb,
  saveTimetableMapInDb,
  sendDirectMessageInDb,
  sendGroupMessageInDb,
  setScholarPresenceInDb,
  subscribeAllGroupsForAdmin,
  subscribeChatMessages,
  subscribeDirectChats,
  subscribeGroupMessages,
  subscribeGroups,
  subscribePostComments,
  subscribePosts,
  subscribePublicProfiles,
  subscribeResources,
  subscribeStories,
  subscribeTasks,
  subscribeUserWorkspace,
  toggleFollowPeerInDb,
  toggleGroupAdminInDb,
  togglePostBookmarkInDb,
  togglePostLikeInDb,
  toggleTaskInDb,
  updateProfileInDb,
  updateSettingsInDb,
  updateTaskInDb,
  updateUserLocationInDb,
  type LiveWorkspaceData,
} from './lib/eduxFirestore';
import { mergeStudyResources } from './utils/resourceMerge';
import {
  canBroadcastOnlineStatus,
  PRESENCE_HEARTBEAT_MS,
  PRESENCE_REFRESH_TICK_MS,
  resolveEffectivePeers,
} from './utils/presence';
import { BLUEPRINT_LIMITS, isAdminEmail, sanitizeBoundedText, sanitizePhotoUrl } from './lib/validation';
import type {
  AppSettings,
  ChatMessage,
  ChatThread,
  NavTab,
  PeerScholar,
  PostComment,
  SocialPost,
  StoryItem,
  StudyBookmark,
  StudyGroup,
  StudyLevel,
  StudyResource,
  StudyTask,
  ThemeMode,
  TimetableSlot,
  UserProfile,
} from './types/edux';
import { applyThemeClass, normalizeThemeMode, toggleThemeMode } from './utils/theme';
import { LiveAnimatedBook } from './components/LiveAnimatedBook';
import { BookAssemblyAnimation } from './components/BookAssemblyAnimation';
import { LoginView } from './components/LoginView';
import { WorkspaceHome } from './components/WorkspaceHome';
import { AcademicLibrary } from './components/AcademicLibrary';
import { TodoList } from './components/TodoList';
import { Timetable } from './components/Timetable';
import { FocusTimer } from './components/FocusTimer';
import { Calculator } from './components/Calculator';
import { SocialCommunity } from './components/SocialCommunity';
import { MessagesHub } from './components/MessagesHub';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { AdminOverview } from './components/AdminOverview';
import { DownloadAppView } from './components/DownloadAppView';
import { QuickToolsDrawer, type DrawerToolGroup } from './components/QuickToolsDrawer';
import { StudentOnboardingModal } from './components/StudentOnboardingModal';

const PRE_AUTH_THEME_KEY = 'edux_theme_mode';

function loadSavedTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return normalizeThemeMode(window.localStorage.getItem(PRE_AUTH_THEME_KEY));
  } catch {
    return 'light';
  }
}

function buildAuthFallbackWorkspace(user: User, themeMode: ThemeMode): LiveWorkspaceData {
  const displayName = sanitizeBoundedText(
    user.displayName || user.email?.split('@')[0] || 'Do at it Scholar',
    BLUEPRINT_LIMITS.maxDisplayNameLength
  );
  return {
    profile: {
      uid: user.uid,
      displayName: displayName || 'Do at it Scholar',
      email: sanitizeBoundedText(user.email || '', BLUEPRINT_LIMITS.maxEmailLength),
      photoURL: sanitizePhotoUrl(user.photoURL),
      studyLevel: 'al',
      selectedSubjects: [],
      onboardingCompleted: false,
      termsAccepted: false,
      stream: INITIAL_WORKSPACE_STATE.profile.stream,
      bio: INITIAL_WORKSPACE_STATE.profile.bio,
      totalStudyMinutes: 0,
      sessionsCompleted: 0,
      streakDays: 1,
      followers: [],
      following: [],
      gallery: [],
    },
    timetable: {},
    bookmarks: [],
    settings: {
      ...INITIAL_WORKSPACE_STATE.settings,
      themeMode,
    },
  };
}

interface SidebarItem {
  id: NavTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BASE_SIDEBAR_GROUPS: Array<{ title: string; items: SidebarItem[] }> = [
  {
    title: 'Study & Library',
    items: [
      { id: 'edux', label: 'Workspace', description: 'Dashboard & daily overview', icon: LayoutGrid },
      { id: 'studies', label: 'O/L & A/L Library', description: 'Notes, past papers & syllabus', icon: BookOpen },
    ],
  },
  {
    title: 'Planner & Tools',
    items: [
      { id: 'tasks', label: 'Study Tasks', description: 'Daily goals & priorities', icon: CheckSquare },
      { id: 'timetable', label: 'Timetable', description: 'Weekly study schedule', icon: Calendar },
      { id: 'timer', label: 'Focus Timer', description: 'Pomodoro & deep focus', icon: Clock },
      { id: 'calculator', label: 'Calculator', description: 'Scientific & trig solver', icon: CalcIcon },
    ],
  },
  {
    title: 'Connect & Account',
    items: [
      { id: 'community', label: 'Community', description: 'Posts, stories & peers', icon: Users },
      { id: 'messages', label: 'Messages', description: 'Direct chats & study groups', icon: MessageSquare },
      { id: 'download', label: 'Download App', description: 'Android APK & updates', icon: Smartphone },
      { id: 'profile', label: 'Profile & Ranks', description: 'Leaderboard & account', icon: UserIcon },
      { id: 'settings', label: 'Settings', description: 'Themes & preferences', icon: Settings },
    ],
  },
];

const SECONDARY_TABS = new Set<NavTab>([
  'timetable',
  'timer',
  'calculator',
  'community',
  'download',
  'profile',
  'settings',
  'admin',
]);

const MOBILE_PRIMARY_NAV: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'edux', label: 'Home', icon: LayoutGrid },
  { id: 'studies', label: 'Studies', icon: BookOpen },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'messages', label: 'Chat', icon: MessageSquare },
];

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [workspaceSynced, setWorkspaceSynced] = useState(false);
  const [preAuthTheme, setPreAuthTheme] = useState<ThemeMode>(() => loadSavedTheme());

  const [userWorkspace, setUserWorkspace] = useState<LiveWorkspaceData>({
    profile: INITIAL_WORKSPACE_STATE.profile,
    timetable: INITIAL_WORKSPACE_STATE.timetable,
    bookmarks: INITIAL_WORKSPACE_STATE.bookmarks,
    settings: {
      ...INITIAL_WORKSPACE_STATE.settings,
      themeMode: loadSavedTheme(),
    },
  });
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [liveResources, setLiveResources] = useState<StudyResource[]>([]);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [peers, setPeers] = useState<PeerScholar[]>([]);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [adminGroups, setAdminGroups] = useState<StudyGroup[]>([]);
  const isDeletingAccountRef = useRef(false);

  // On-demand subcollection states (keeps Firestore read usage tiny under high traffic)
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeChatPeerId, setActiveChatPeerId] = useState<string | null>(null);
  const [activeChatMessages, setActiveChatMessages] = useState<ChatMessage[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeGroupMessages, setActiveGroupMessages] = useState<ChatMessage[]>([]);
  const [expandedPostIds, setExpandedPostIds] = useState<string[]>([]);
  const [postCommentsMap, setPostCommentsMap] = useState<Record<string, PostComment[]>>({});

  const [activeTab, setActiveTab] = useState<NavTab>('edux');
  const [studiesInitialLevel, setStudiesInitialLevel] = useState<StudyLevel>('al');
  const [studiesInitialSubjectId, setStudiesInitialSubjectId] = useState<string | null>(null);
  const [pendingChatId, setPendingChatId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('doatit_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('doatit_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }, []);

  const mainContentRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDrawerOpen((prev) => !prev);
        return;
      }
      // Block F12, Ctrl+Shift+I / J / C, and Ctrl+U (inspect / devtools shortcuts)
      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase())) ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u')
      ) {
        e.preventDefault();
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!mainContentRef.current) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      // If event happened inside a modal dialog, drawer, or specific scrollable element, don't redirect
      const scrollable = target.closest('[role="dialog"], textarea, input, select, aside nav');
      if (scrollable) return;

      // If user scrolls mouse wheel over header or outer container, scroll main content
      if (!mainContentRef.current.contains(target)) {
        mainContentRef.current.scrollTop += e.deltaY;
      }
    };

    window.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => {
      window.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const effectiveThemeMode: ThemeMode = authUser ? userWorkspace.settings.themeMode : preAuthTheme;

  useEffect(() => {
    applyThemeClass(effectiveThemeMode);
    try {
      window.localStorage.setItem(PRE_AUTH_THEME_KEY, effectiveThemeMode);
    } catch {
      // Ignore storage error
    }
  }, [effectiveThemeMode]);

  const showCleanError = useCallback((err: unknown, fallback: string) => {
    if (isDeletingAccountRef.current) return;
    const formatMsg = (raw?: string): string => {
      if (!raw) return fallback;
      if (raw.toLowerCase().includes('missing or insufficient permissions')) {
        return 'Missing or insufficient permissions. Publish firestore.rules to your Firebase project (keep-atit) and use a verified Google account.';
      }
      return raw;
    };
    if (err instanceof Error) {
      try {
        const parsed = JSON.parse(err.message) as { error?: string };
        setActionError(formatMsg(parsed.error));
        return;
      } catch {
        setActionError(formatMsg(err.message));
        return;
      }
    }
    setActionError(fallback);
  }, []);

  const runDbAction = useCallback(
    async (task: () => Promise<void>, fallbackMsg = 'Could not save change to cloud workspace.') => {
      try {
        setActionError(null);
        await task();
      } catch (err) {
        showCleanError(err, fallbackMsg);
      }
    },
    [showCleanError]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        setUserWorkspace((prev) =>
          buildAuthFallbackWorkspace(user, prev.settings.themeMode || loadSavedTheme())
        );
      } else {
        clearCryptoVault();
        setWorkspaceReady(false);
        setWorkspaceSynced(false);
        setActionError(null);
        setTasks([]);
        setLiveResources([]);
        setPosts([]);
        setStories([]);
        setPeers([]);
        setChats([]);
        setGroups([]);
        setAdminGroups([]);
        setExpandedPostIds([]);
        setPostCommentsMap({});
        setActiveChatId(null);
        setActiveChatPeerId(null);
        setActiveGroupId(null);
      }
    });
    return () => unsubAuth();
  }, []);

  // Bootstrap & bounded real-time Firestore listeners once signed in
  useEffect(() => {
    if (!authUser) return;
    const uid = authUser.uid;
    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const startSync = async () => {
      try {
        void testConnection();
        void warmBackendConnection();
        void verifyBackendSession().catch(() => {});
        void fetchBackendCatalog().catch(() => {});
        void fetchBackendAffirmations().catch(() => {});
        await initCryptoVaultForUser().catch(() => false);
        if (cancelled) return;
        await ensureUserWorkspace(authUser);
        if (cancelled) return;

        unsubs.push(
          subscribeUserWorkspace(uid, (data) => {
            setUserWorkspace(data);
            setWorkspaceSynced(true);
            setWorkspaceReady(true);
          }),
          subscribePublicProfiles(uid, setPeers),
          subscribeTasks(uid, setTasks),
          subscribeResources(setLiveResources),
          subscribePosts(setPosts),
          subscribeStories(setStories),
          subscribeDirectChats(uid, setChats),
          subscribeGroups(uid, setGroups)
        );
      } catch (err) {
        if (!cancelled) {
          setWorkspaceSynced(false);
          showCleanError(err, 'Unable to initialize your cloud workspace.');
          setWorkspaceReady(true);
        }
      }
    };

    void startSync();

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [authUser, showCleanError]);

  // Real-time online/offline presence heartbeat + browser lifecycle/network listeners
  useEffect(() => {
    if (!authUser || !workspaceSynced) return;
    const uid = authUser.uid;
    const isPublic = userWorkspace.settings.publicProfile;
    const showOnline = userWorkspace.settings.showOnlineStatus;
    let lastSentOnline: boolean | null = null;

    const computeOnline = () =>
      canBroadcastOnlineStatus({
        isSignedIn: true,
        workspaceSynced: true,
        publicProfile: isPublic,
        showOnlineStatus: showOnline,
        isPageVisible: document.visibilityState === 'visible',
        isNetworkOnline: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
      });

    const pushPresence = (force = false, explicitOnline?: boolean) => {
      if (isDeletingAccountRef.current) return;
      const targetOnline = explicitOnline ?? computeOnline();
      if (!force && lastSentOnline === targetOnline) return;
      lastSentOnline = targetOnline;
      void setScholarPresenceInDb(uid, targetOnline);
    };

    // Immediately announce accurate online/offline state on sync or privacy toggle
    pushPresence(true);

    const handleVisibilityOrNetwork = () => {
      pushPresence(false);
    };

    const handleOfflineNetwork = () => {
      pushPresence(true, false);
    };

    const handlePageHide = () => {
      pushPresence(true, false);
    };

    const heartbeatId = window.setInterval(() => {
      if (computeOnline()) {
        pushPresence(true, true);
      } else if (lastSentOnline !== false) {
        pushPresence(true, false);
      }
    }, PRESENCE_HEARTBEAT_MS);

    const refreshTickId = window.setInterval(() => {
      setPresenceNowMs(getServerAdjustedNowMs());
    }, PRESENCE_REFRESH_TICK_MS);

    document.addEventListener('visibilitychange', handleVisibilityOrNetwork);
    window.addEventListener('online', handleVisibilityOrNetwork);
    window.addEventListener('offline', handleOfflineNetwork);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      window.clearInterval(heartbeatId);
      window.clearInterval(refreshTickId);
      document.removeEventListener('visibilitychange', handleVisibilityOrNetwork);
      window.removeEventListener('online', handleVisibilityOrNetwork);
      window.removeEventListener('offline', handleOfflineNetwork);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [
    authUser,
    workspaceSynced,
    userWorkspace.settings.publicProfile,
    userWorkspace.settings.showOnlineStatus,
  ]);

  const resolvedActiveChatPeerId = useMemo(() => {
    if (!authUser || !activeChatId) return '';
    const thread = chats.find((c) => c.id === activeChatId);
    if (thread?.peerId) return thread.peerId;
    if (activeChatPeerId && activeChatPeerId !== authUser.uid) return activeChatPeerId;
    const parts = activeChatId.split('_');
    if (parts.length === 2) {
      return parts.find((p) => p !== authUser.uid) ?? '';
    }
    return '';
  }, [authUser, activeChatId, activeChatPeerId, chats]);

  // On-demand listener for active 1:1 chat messages
  useEffect(() => {
    if (!authUser || !activeChatId) {
      setActiveChatMessages([]);
      return;
    }
    return subscribeChatMessages(activeChatId, resolvedActiveChatPeerId, setActiveChatMessages);
  }, [authUser, activeChatId, resolvedActiveChatPeerId]);

  // On-demand listener for active Study Group messages
  useEffect(() => {
    if (!authUser || !activeGroupId) {
      setActiveGroupMessages([]);
      return;
    }
    return subscribeGroupMessages(activeGroupId, setActiveGroupMessages);
  }, [authUser, activeGroupId]);

  // On-demand listeners for expanded post comment drawers
  useEffect(() => {
    if (!authUser || expandedPostIds.length === 0) return;
    const unsubs = expandedPostIds.map((postId) =>
      subscribePostComments(postId, (comments) => {
        setPostCommentsMap((prev) => ({ ...prev, [postId]: comments }));
      })
    );
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authUser, expandedPostIds]);

  const mergedResources = useMemo(
    () => mergeStudyResources(liveResources, INITIAL_WORKSPACE_STATE.resources),
    [liveResources]
  );

  const effectivePeers = useMemo(() => {
    void presenceNowMs;
    return resolveEffectivePeers(peers, getServerAdjustedNowMs());
  }, [peers, presenceNowMs]);

  const enrichedChats = useMemo(() => {
    const peerById = new Map(effectivePeers.map((p) => [p.uid, p]));
    return chats.map((chat) => {
      const peer = peerById.get(chat.peerId);
      return {
        ...chat,
        isOnline: peer?.isOnline ?? false,
        peerLocationLabel: peer?.locationLabel,
      };
    });
  }, [chats, effectivePeers]);

  const isAdmin = isAdminEmail(userWorkspace.profile.email || authUser?.email);

  useEffect(() => {
    if (!authUser || !isAdmin) {
      setAdminGroups([]);
      return;
    }
    return subscribeAllGroupsForAdmin(setAdminGroups);
  }, [authUser, isAdmin]);

  const sidebarGroups = useMemo(() => {
    if (!isAdmin) return BASE_SIDEBAR_GROUPS;
    return [
      ...BASE_SIDEBAR_GROUPS.slice(0, 2),
      {
        ...BASE_SIDEBAR_GROUPS[2],
        items: [
          ...BASE_SIDEBAR_GROUPS[2].items,
          {
            id: 'admin' as NavTab,
            label: 'Admin Console',
            description: 'Moderation & workspace stats',
            icon: Shield,
          },
        ],
      },
    ];
  }, [isAdmin]);

  const handleToggleTheme = () => {
    const nextTheme = toggleThemeMode(effectiveThemeMode);
    setPreAuthTheme(nextTheme);
    if (authUser) {
      const nextSettings: AppSettings = { ...userWorkspace.settings, themeMode: nextTheme };
      setUserWorkspace((prev) => ({ ...prev, settings: nextSettings }));
      void runDbAction(() => updateSettingsInDb(authUser.uid, nextSettings));
    }
  };

  const handleSignOut = async () => {
    if (authUser) {
      await setScholarPresenceInDb(authUser.uid, false);
    }
    clearCryptoVault();
    await signOutFirebase();
    setActiveTab('edux');
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'admin' && !isAdmin) return;
    if (tab === 'studies') {
      setStudiesInitialLevel(userWorkspace.profile.studyLevel ?? 'al');
      setStudiesInitialSubjectId(null);
    }
    setActiveTab(tab);
    mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickOpenStudies = (level: StudyLevel, subjectId: string | null = null) => {
    setStudiesInitialLevel(level);
    setStudiesInitialSubjectId(subjectId);
    setActiveTab('studies');
    mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Tasks handlers
  const handleAddTask = (task: StudyTask) => {
    if (!authUser) return;
    void runDbAction(() => createTaskInDb(authUser.uid, task));
  };

  const handleToggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    void runDbAction(() => toggleTaskInDb(id, !target.completed));
  };

  const handleUpdateTask = (
    id: string,
    patch: Partial<Pick<StudyTask, 'text' | 'subject' | 'priority'>>
  ) => {
    void runDbAction(() => updateTaskInDb(id, patch));
  };

  const handleDeleteTask = (id: string) => {
    void runDbAction(() => deleteTaskInDb(id));
  };

  const handleClearCompletedTasks = (completedIds: string[]) => {
    void runDbAction(() => clearCompletedTasksInDb(completedIds));
  };

  // Timetable handlers
  const handleSaveSlot = (slot: TimetableSlot) => {
    if (!authUser) return;
    const nextTimetable = { ...userWorkspace.timetable, [slot.id]: slot };
    void runDbAction(() => saveTimetableMapInDb(authUser.uid, nextTimetable));
  };

  const handleDeleteSlot = (slotId: string) => {
    if (!authUser) return;
    const nextTimetable = { ...userWorkspace.timetable };
    delete nextTimetable[slotId];
    void runDbAction(() => saveTimetableMapInDb(authUser.uid, nextTimetable));
  };

  const handleReplaceTimetable = (nextTimetable: Record<string, TimetableSlot>) => {
    if (!authUser) return;
    // Enforce Firestore's 105-entry timetable map ceiling safely
    const entries = Object.entries(nextTimetable).slice(0, 100);
    const capped = Object.fromEntries(entries);
    void runDbAction(() => saveTimetableMapInDb(authUser.uid, capped));
  };

  // Academic Library handlers
  const handleAddResource = async (resource: StudyResource): Promise<void> => {
    if (!authUser) {
      throw new Error('Please sign in with a verified Google account first.');
    }
    try {
      setActionError(null);
      await createResourceInDb(authUser.uid, resource);
    } catch (err) {
      showCleanError(err, 'Could not save study material to cloud workspace.');
      throw err;
    }
  };

  const handleDeleteResource = (id: string) => {
    if (id.startsWith('res-')) return;
    const target = liveResources.find((r) => r.id === id);
    const fileKey = target ? extractResourceAttachmentKey(target.content) : null;
    void runDbAction(async () => {
      await deleteResourceInDb(id);
      if (fileKey) {
        void deleteResourceFile(fileKey).catch(() => undefined);
      }
    });
  };

  // Focus timer progress sync (validated by backend API bounds & rate limiter, resilient to cold starts)
  const handleLogStudyMinutes = (minutes: number, completeSession = false) => {
    if (!authUser) return;
    void runDbAction(async () => {
      try {
        const validated = await validateFocusSessionOnBackend(minutes, completeSession);
        await logStudyMinutesInDb(
          authUser.uid,
          validated.acceptedMinutes,
          validated.completeSession
        );
      } catch (err) {
        if (err instanceof BackendValidationError) {
          throw err;
        }
        // Transient network / cold-start timeout: preserve student progress with safe local bounds
        const safeMinutes = Math.max(0, Math.min(180, Math.round(minutes)));
        if (safeMinutes > 0 || completeSession) {
          await logStudyMinutesInDb(authUser.uid, safeMinutes, completeSession);
        }
      }
    });
  };

  // Community handlers
  const handleSelectPostComments = useCallback((postId: string) => {
    setExpandedPostIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
  }, []);

  const handleCreatePost = (post: SocialPost) => {
    if (!authUser) return;
    void runDbAction(() =>
      createPostInDb(authUser.uid, userWorkspace.profile, {
        text: post.text,
        subjectTag: post.subjectTag,
        imageDataUrl: post.imageDataUrl,
      })
    );
  };

  const handleDeletePost = (postId: string) => {
    if (!postId || postId.startsWith('post-')) return;
    void runDbAction(() => deletePostInDb(postId));
  };

  const handleDeleteComment = (postId: string, commentId: string) => {
    if (!postId || postId.startsWith('post-') || !commentId || commentId.startsWith('c-')) return;
    void runDbAction(() => deleteCommentInDb(postId, commentId));
  };

  const handleToggleLike = (postId: string) => {
    if (!authUser || !postId || postId.startsWith('post-')) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    void runDbAction(() =>
      togglePostLikeInDb(postId, authUser.uid, post.likes.includes(authUser.uid))
    );
  };

  const handleToggleBookmarkPost = (postId: string) => {
    if (!authUser || !postId || postId.startsWith('post-')) return;
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    void runDbAction(() =>
      togglePostBookmarkInDb(postId, authUser.uid, post.bookmarkedBy.includes(authUser.uid))
    );
  };

  const handleAddComment = (postId: string, text: string) => {
    if (!authUser || !postId || postId.startsWith('post-')) return;
    void runDbAction(() =>
      addCommentInDb(postId, authUser.uid, userWorkspace.profile.displayName, text)
    );
  };

  const handleCreateStory = (story: StoryItem) => {
    if (!authUser) return;
    void runDbAction(() => createStoryInDb(authUser.uid, userWorkspace.profile, story));
  };

  const handleDeleteStory = (storyId: string) => {
    if (!storyId || storyId.startsWith('story-')) return;
    void runDbAction(() => deleteStoryInDb(storyId));
  };

  const handleMarkStoryViewed = (storyId: string) => {
    if (!authUser) return;
    void markStoryViewedInDb(storyId, authUser.uid);
  };

  const handleToggleFollow = (peerId: string) => {
    if (!authUser) return;
    const currentlyFollowing = userWorkspace.profile.following.includes(peerId);
    void runDbAction(() => toggleFollowPeerInDb(authUser.uid, peerId, currentlyFollowing));
  };

  // Messages & Study Groups handlers
  const handleStartDirectChat = async (peer: PeerScholar): Promise<string> => {
    setActiveChatPeerId(peer.uid);
    return ensureDirectChatInDb(userWorkspace.profile, peer);
  };

  const handleOpenMessageFromCommunity = (peer: PeerScholar) => {
    void runDbAction(async () => {
      setActiveChatPeerId(peer.uid);
      const chatId = await ensureDirectChatInDb(userWorkspace.profile, peer);
      setPendingChatId(chatId);
      setActiveChatId(chatId);
      setActiveTab('messages');
    });
  };

  const handleSendDirectMessage = (chatId: string, text: string) => {
    if (!authUser) return;
    const thread = chats.find((c) => c.id === chatId);
    const peerId =
      thread?.peerId ||
      (activeChatPeerId && activeChatPeerId !== authUser.uid ? activeChatPeerId : '') ||
      chatId.split('_').find((p) => p !== authUser.uid) ||
      '';
    void runDbAction(() =>
      sendDirectMessageInDb(chatId, peerId, authUser.uid, userWorkspace.profile.displayName, text)
    );
  };

  const handleSendGroupMessage = (groupId: string, text: string) => {
    if (!authUser) return;
    void runDbAction(() =>
      sendGroupMessageInDb(groupId, authUser.uid, userWorkspace.profile.displayName, text)
    );
  };

  const handleCreateGroup = async (name: string, subject: string): Promise<StudyGroup> => {
    return createGroupInDb(userWorkspace.profile, name, subject);
  };

  const handleJoinGroupByCode = async (code: string): Promise<boolean> => {
    return joinGroupByCodeInDb(code, userWorkspace.profile);
  };

  const handleUpdateGroupName = (groupId: string, name: string) => {
    void runDbAction(() => renameGroupInDb(groupId, name));
  };

  const handleToggleGroupAdmin = (groupId: string, memberUid: string) => {
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;
    void runDbAction(() => toggleGroupAdminInDb(groupId, group, memberUid));
  };

  const handleDeleteGroup = (groupId: string) => {
    if (!groupId || groupId.startsWith('grp-')) return;
    void runDbAction(async () => {
      if (activeGroupId === groupId) {
        setActiveGroupId(null);
      }
      await deleteGroupInDb(groupId);
    });
  };

  const handleDeleteDirectChat = (chatId: string) => {
    if (!chatId || chatId.startsWith('chat-')) return;
    void runDbAction(async () => {
      if (activeChatId === chatId) {
        setActiveChatId(null);
      }
      await deleteDirectChatInDb(chatId);
    });
  };

  const handleDeleteMessage = (
    kind: 'direct' | 'group',
    parentId: string,
    messageId: string
  ) => {
    if (!parentId || !messageId || messageId === 'preview') return;
    void runDbAction(() =>
      kind === 'direct'
        ? deleteDirectMessageInDb(parentId, messageId)
        : deleteGroupMessageInDb(parentId, messageId)
    );
  };

  const handleAdminDeleteScholar = async (targetUid: string): Promise<void> => {
    if (!isAdmin || !targetUid || targetUid === authUser?.uid) return;
    await runDbAction(
      () =>
        adminDeleteScholarDataInDb(targetUid, {
          deleteUploadedResources: false,
          onDeleteR2File: async (fileKey) => {
            await deleteResourceFile(fileKey);
          },
        }),
      'Could not remove scholar cloud data.'
    );
  };

  const handleDeleteMyAccount = async (options: {
    deleteUploadedResources: boolean;
  }): Promise<void> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('No signed-in account found.');
    }

    let targetUser = currentUser;
    if (!isRecentLoginFresh(currentUser)) {
      try {
        targetUser = await reauthenticateWithGoogle(currentUser);
      } catch {
        throw new Error('Google re-authentication is required before deleting your account.');
      }
    }

    isDeletingAccountRef.current = true;
    try {
      setActionError(null);
      await deleteOwnAccountDataInDb(targetUser.uid, {
        deleteUploadedResources: options.deleteUploadedResources,
        onDeleteR2File: async (fileKey) => {
          await deleteResourceFile(fileKey);
        },
      });
      clearCryptoVault();
      await deleteCurrentAuthUserWithReauth(targetUser);
      setActiveTab('edux');
    } catch (err) {
      showCleanError(err, 'Unable to delete account right now.');
      throw err instanceof Error
        ? err
        : new Error('Unable to delete account right now.');
    } finally {
      isDeletingAccountRef.current = false;
    }
  };

  // Profile, Backups & Settings handlers
  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    if (!authUser) return;
    void runDbAction(() => updateProfileInDb(authUser.uid, patch));
  };

  const handleUpdateLocation = (
    location: { approxLat?: number; approxLng?: number; locationLabel?: string } | null
  ) => {
    if (!authUser) return;
    void runDbAction(() => updateUserLocationInDb(authUser.uid, location));
  };

  const handleAddGalleryItem = (title: string, caption: string) => {
    if (!authUser) return;
    void runDbAction(() =>
      addGalleryItemInDb(authUser.uid, userWorkspace.profile.gallery, title, caption)
    );
  };

  const handleAddBookmark = (bm: StudyBookmark) => {
    if (!authUser) return;
    const nextBookmarks = [bm, ...userWorkspace.bookmarks];
    void runDbAction(() => saveBookmarksInDb(authUser.uid, nextBookmarks));
  };

  const handleDeleteBookmark = (id: string) => {
    if (!authUser) return;
    const nextBookmarks = userWorkspace.bookmarks.filter((b) => b.id !== id);
    void runDbAction(() => saveBookmarksInDb(authUser.uid, nextBookmarks));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    const nextSettings: AppSettings = { ...userWorkspace.settings, ...patch };
    setUserWorkspace((prev) => ({ ...prev, settings: nextSettings }));
    if (patch.themeMode) {
      setPreAuthTheme(patch.themeMode);
    }
    if (authUser) {
      void runDbAction(() => updateSettingsInDb(authUser.uid, nextSettings));
    }
  };

  const handleResetSettings = () => {
    const defaults = INITIAL_WORKSPACE_STATE.settings;
    setUserWorkspace((prev) => ({ ...prev, settings: defaults }));
    setPreAuthTheme(defaults.themeMode);
    if (authUser) {
      void runDbAction(() => updateSettingsInDb(authUser.uid, defaults));
    }
  };

  const handleCompleteOnboarding = async (payload: {
    age: number;
    studyLevel: StudyLevel;
    stream: string;
    selectedSubjects: string[];
    termsAccepted: boolean;
  }) => {
    if (!authUser) return;
    await updateProfileInDb(authUser.uid, {
      age: payload.age,
      studyLevel: payload.studyLevel,
      stream: payload.stream,
      selectedSubjects: payload.selectedSubjects,
      onboardingCompleted: true,
      termsAccepted: payload.termsAccepted,
      termsVersion: CURRENT_TERMS_VERSION,
    });
    setStudiesInitialLevel(payload.studyLevel);
    setUserWorkspace((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        age: payload.age,
        studyLevel: payload.studyLevel,
        stream: payload.stream,
        selectedSubjects: payload.selectedSubjects,
        onboardingCompleted: true,
        termsAccepted: payload.termsAccepted,
        termsVersion: CURRENT_TERMS_VERSION,
      },
    }));
  };

  if (!authReady) {
    const isDark = effectiveThemeMode === 'dark';
    return (
      <div
        className="h-full w-full overflow-y-auto relative flex items-center justify-center p-4 sm:p-6 text-slate-900 dark:text-slate-100"
        style={{
          background: isDark
            ? 'linear-gradient(155deg, #040914 0%, #071225 52%, #0b1b35 100%)'
            : '#ffffff',
        }}
      >
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: isDark ? 0.24 : 0.45,
            backgroundImage: isDark
              ? 'radial-gradient(#38bdf8 1.05px, transparent 1.05px)'
              : 'radial-gradient(#38bdf8 1.35px, transparent 1.35px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 glass-surface-strong rounded-3xl p-6 sm:p-10 shadow-2xl max-w-lg w-full">
          <BookAssemblyAnimation
            variant="loader"
            themeMode={effectiveThemeMode}
            title="Preparing Do at it Workspace..."
            subtitle="Assembling syllabus pages, timetable, and study notes"
          />
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginView
        themeMode={preAuthTheme}
        onToggleTheme={handleToggleTheme}
        onGoogleLogin={async () => {
          await signInWithGoogle();
        }}
      />
    );
  }

  if (!workspaceReady) {
    const isDark = effectiveThemeMode === 'dark';
    return (
      <div
        className="h-full w-full overflow-y-auto relative flex items-center justify-center p-4 sm:p-6 text-slate-900 dark:text-slate-100"
        style={{
          background: isDark
            ? 'linear-gradient(155deg, #040914 0%, #071225 52%, #0b1b35 100%)'
            : '#ffffff',
        }}
      >
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: isDark ? 0.24 : 0.45,
            backgroundImage: isDark
              ? 'radial-gradient(#38bdf8 1.05px, transparent 1.05px)'
              : 'radial-gradient(#38bdf8 1.35px, transparent 1.35px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="relative z-10 glass-surface-strong rounded-3xl p-4 sm:p-10 shadow-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto custom-scrollbar">
          <BookAssemblyAnimation
            variant="loader"
            themeMode={effectiveThemeMode}
            title="Syncing Cloud Study Workspace..."
            subtitle="Binding your notes, tasks, and scholar squads"
          />
        </div>
      </div>
    );
  }

  // Remove unused snapshot object (backups removed); keep counts clean

  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const scheduledSlotsCount = Object.keys(userWorkspace.timetable).length;
  const totalThreadsCount = chats.length + groups.length;

  const getItemCount = (id: NavTab): number | undefined => {
    if (id === 'studies') return mergedResources.length;
    if (id === 'tasks') return pendingTasksCount > 0 ? pendingTasksCount : undefined;
    if (id === 'timetable') return scheduledSlotsCount > 0 ? scheduledSlotsCount : undefined;
    if (id === 'messages') return totalThreadsCount > 0 ? totalThreadsCount : undefined;
    return undefined;
  };

  const drawerGroups: DrawerToolGroup[] = sidebarGroups.map((group) => ({
    title: group.title,
    items: group.items.map((item) => ({
      ...item,
      count: getItemCount(item.id),
    })),
  }));

  const isDark = effectiveThemeMode === 'dark';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="h-screen h-[100dvh] max-h-[100dvh] w-full max-w-full overflow-hidden flex flex-col relative text-slate-900 dark:text-slate-100 transition-colors duration-200"
    >
      {/* Adaptive Daylight / Midnight Background with Live 3D Animated Open Book */}
      <LiveAnimatedBook
        accent={userWorkspace.settings.accentColor}
        themeMode={effectiveThemeMode}
      />

      {/* Persistent Do at it Top Bar (Shown on all views with safe camera-cutout clearance) */}
      <header className="shrink-0 z-30 pt-safe glass-surface border-x-0 border-t-0 transform-gpu">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Zone 1: Single-element brand wordmark */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('edux')}
              className="min-h-[44px] text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center"
            >
              Do <span className="text-sky-600 dark:text-sky-400">at it</span>
            </button>
          </div>

          {/* Zone 2: 5 concise single-line nav links (desktop lg+; <lg uses the persistent bottom bar) */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium min-w-0">
            {([
              { id: 'edux', label: 'Workspace' },
              { id: 'studies', label: 'Studies' },
              { id: 'community', label: 'Community' },
              { id: 'messages', label: 'Messages' },
              { id: 'profile', label: 'Profile' },
            ] as Array<{ id: NavTab; label: string }>).map((link) => {
              const active = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavigate(link.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-sky-700 dark:text-sky-300 border-sky-600 dark:border-sky-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-sky-700 dark:hover:text-sky-300'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Find + theme switcher + sign out + primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Find tools, subjects, and notes"
              title="Find tools & notes (Ctrl+K)"
              className="min-w-[40px] min-h-[40px] px-2.5 sm:px-3 rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-800/60 hover:bg-sky-50 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden min-[380px]:inline">Find</span>
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to Light Glass' : 'Switch to Dark Glass'}
              className="min-w-[40px] min-h-[40px] rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-800/60 hover:bg-sky-50 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title="Sign out"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-800/60 hover:bg-rose-50 dark:hover:bg-rose-500/20 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('timer')}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 sm:px-4 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold whitespace-nowrap shrink-0 items-center shadow-sm shadow-sky-600/20 dark:shadow-sky-500/25 transition-colors cursor-pointer"
            >
              Focus Timer
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Body - Collapsible Desktop Sidebar + Smooth Mouse-Wheel Scrolling Data Pane */}
      <div className="flex-1 min-h-0 w-full overflow-hidden relative z-10 flex flex-col">
        <div className="flex-1 min-h-0 max-w-[1400px] w-full mx-auto px-3.5 sm:px-6 flex flex-col lg:flex-row gap-5 sm:gap-6 items-stretch overflow-hidden">
          {/* Left Glass Tool Rail (Desktop) - Fixed dock, smoothly collapsible on wide screens */}
          <aside
            className={`hidden lg:flex flex-col shrink-0 h-full py-3.5 sm:py-5 overflow-hidden transition-[width] duration-200 ease-out ${
              sidebarCollapsed ? 'w-[78px]' : 'w-64'
            }`}
          >
            <nav
              aria-label="Workspace tools"
              className={`glass-surface rounded-3xl max-h-full overflow-y-auto custom-scrollbar flex-1 ${
                sidebarCollapsed ? 'p-2.5 space-y-3' : 'p-3.5 space-y-4'
              }`}
            >
              {sidebarCollapsed ? (
                <div className="flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSidebarCollapsed}
                    aria-label="Expand navigation bar"
                    title="Expand navigation bar"
                    className="w-full min-h-[40px] rounded-xl bg-white/90 dark:bg-slate-900/70 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <PanelLeftOpen className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="Find tools and notes"
                    title="Find tools & notes (Ctrl+K)"
                    className="w-full min-h-[40px] rounded-xl bg-white/90 dark:bg-slate-900/70 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="flex-1 min-w-0 min-h-[40px] px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-900/70 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Search className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span className="truncate">Find tools...</span>
                    </span>
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-50 dark:bg-slate-800 text-sky-700 dark:text-sky-300 border border-sky-200/70 dark:border-white/10 shrink-0">
                      Ctrl+K
                    </kbd>
                  </button>
                  <button
                    type="button"
                    onClick={toggleSidebarCollapsed}
                    aria-label="Collapse navigation bar"
                    title="Collapse navigation bar"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-white/90 dark:bg-slate-900/70 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                </div>
              )}

              {sidebarGroups.map((group, groupIndex) => (
                <div
                  key={group.title}
                  className={
                    groupIndex > 0
                      ? sidebarCollapsed
                        ? 'pt-2.5 border-t border-sky-200/70 dark:border-white/10'
                        : 'pt-3 border-t border-sky-200/70 dark:border-white/10'
                      : ''
                  }
                >
                  {!sidebarCollapsed && (
                    <p className="px-3 pb-1.5 text-xs font-semibold text-sky-800/80 dark:text-slate-400">
                      {group.title}
                    </p>
                  )}
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      const count = getItemCount(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          title={count !== undefined ? `${item.label} (${count})` : item.label}
                          aria-label={item.label}
                          className={`w-full min-h-[42px] rounded-xl text-sm font-medium flex items-center whitespace-nowrap cursor-pointer transition-colors ${
                            sidebarCollapsed
                              ? 'justify-center px-0 py-2.5'
                              : 'justify-between gap-2 px-3 py-2.5 text-left'
                          } ${
                            isActive
                              ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 font-semibold shadow-sm shadow-sky-600/20 dark:shadow-sky-500/25'
                              : 'text-slate-700 dark:text-slate-200 hover:text-sky-900 dark:hover:text-white hover:bg-sky-50/90 dark:hover:bg-slate-800/75'
                          }`}
                        >
                          {sidebarCollapsed ? (
                            <Icon
                              className={`w-[18px] h-[18px] shrink-0 ${
                                isActive ? 'text-white dark:text-slate-950' : 'text-sky-600/80 dark:text-sky-400'
                              }`}
                            />
                          ) : (
                            <>
                              <span className="flex items-center gap-3 min-w-0">
                                <Icon
                                  className={`w-4 h-4 shrink-0 ${
                                    isActive ? 'text-white dark:text-slate-950' : 'text-sky-600/80 dark:text-sky-400'
                                  }`}
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {count !== undefined && (
                                <span
                                  className={`text-xs font-mono tabular-nums shrink-0 ${
                                    isActive ? 'text-sky-100 dark:text-slate-900' : 'text-sky-700/70 dark:text-slate-400'
                                  }`}
                                >
                                  {count}
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          {/* Main Active Content Area - Dedicated mouse-wheel scrollable window */}
          <main
            ref={mainContentRef}
            tabIndex={0}
            className={`flex-1 w-full min-w-0 h-full focus:outline-none ${
              activeTab === 'messages'
                ? 'overflow-hidden flex flex-col py-2 sm:py-4 pb-[74px] lg:pb-5'
                : 'overflow-y-auto overscroll-contain custom-scrollbar py-3 sm:py-5 pb-24 lg:pb-8 space-y-4'
            }`}
          >
          {actionError && (
            <div
              role="alert"
              className="glass-surface rounded-2xl px-4 py-3 border border-rose-300 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-950/60 flex items-center justify-between gap-3 text-xs font-medium text-rose-800 dark:text-rose-200"
            >
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                {actionError}
              </span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss alert"
                className="p-1 rounded-lg hover:bg-rose-200/60 dark:hover:bg-rose-800/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'edux' && (
            <WorkspaceHome
              profile={userWorkspace.profile}
              tasks={tasks}
              resources={mergedResources}
              timetable={userWorkspace.timetable}
              bookmarks={userWorkspace.bookmarks}
              peers={effectivePeers}
              posts={posts}
              groups={groups}
              onNavigate={handleNavigate}
              onQuickOpenStudies={handleQuickOpenStudies}
              onToggleTask={handleToggleTask}
              onAddTask={handleAddTask}
            />
          )}

          {activeTab === 'studies' && (
            <AcademicLibrary
              key={`${studiesInitialLevel}-${studiesInitialSubjectId ?? 'all'}`}
              initialLevel={studiesInitialLevel}
              initialSubjectId={studiesInitialSubjectId}
              studentAge={userWorkspace.profile.age}
              selectedSubjectIds={userWorkspace.profile.selectedSubjects}
              resources={mergedResources}
              bookmarks={userWorkspace.bookmarks}
              currentUserId={userWorkspace.profile.uid}
              currentUserName={userWorkspace.profile.displayName}
              isAdmin={isAdmin}
              onAddResource={handleAddResource}
              onDeleteResource={handleDeleteResource}
              onAddBookmark={handleAddBookmark}
              onDeleteBookmark={handleDeleteBookmark}
            />
          )}

          {activeTab === 'tasks' && (
            <TodoList
              tasks={tasks}
              selectedSubjects={userWorkspace.profile.selectedSubjects}
              studyLevel={userWorkspace.profile.studyLevel}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={handleDeleteTask}
              onClearCompletedTasks={handleClearCompletedTasks}
            />
          )}

          {activeTab === 'timetable' && (
            <Timetable
              timetable={userWorkspace.timetable}
              selectedSubjects={userWorkspace.profile.selectedSubjects}
              studyLevel={userWorkspace.profile.studyLevel}
              tasks={tasks}
              onSaveSlot={handleSaveSlot}
              onDeleteSlot={handleDeleteSlot}
              onReplaceTimetable={handleReplaceTimetable}
            />
          )}

          {activeTab === 'timer' && (
            <FocusTimer
              totalStudyMinutes={userWorkspace.profile.totalStudyMinutes}
              sessionsCompleted={userWorkspace.profile.sessionsCompleted}
              soundEnabled={userWorkspace.settings.soundEffects}
              themeMode={effectiveThemeMode}
              selectedSubjects={userWorkspace.profile.selectedSubjects}
              studyLevel={userWorkspace.profile.studyLevel}
              onLogStudyMinutes={handleLogStudyMinutes}
            />
          )}

          {activeTab === 'calculator' && <Calculator />}

          {activeTab === 'community' && (
            <SocialCommunity
              profile={userWorkspace.profile}
              isAdmin={isAdmin}
              posts={posts}
              stories={stories}
              peers={effectivePeers}
              postCommentsMap={postCommentsMap}
              onSelectPostComments={handleSelectPostComments}
              onCreatePost={handleCreatePost}
              onDeletePost={handleDeletePost}
              onDeleteComment={handleDeleteComment}
              onToggleLike={handleToggleLike}
              onToggleBookmarkPost={handleToggleBookmarkPost}
              onAddComment={handleAddComment}
              onCreateStory={handleCreateStory}
              onDeleteStory={handleDeleteStory}
              onMarkStoryViewed={handleMarkStoryViewed}
              onToggleFollow={handleToggleFollow}
              onMessagePeer={handleOpenMessageFromCommunity}
            />
          )}

          {activeTab === 'messages' && (
            <MessagesHub
              profile={userWorkspace.profile}
              isAdmin={isAdmin}
              peers={effectivePeers}
              chats={enrichedChats}
              groups={groups}
              activeChatMessages={activeChatMessages}
              activeGroupMessages={activeGroupMessages}
              onSelectChat={setActiveChatId}
              onSelectGroup={setActiveGroupId}
              onStartDirectChat={handleStartDirectChat}
              onSendDirectMessage={handleSendDirectMessage}
              onSendGroupMessage={handleSendGroupMessage}
              onCreateGroup={handleCreateGroup}
              onJoinGroupByCode={handleJoinGroupByCode}
              onUpdateGroupName={handleUpdateGroupName}
              onToggleGroupAdmin={handleToggleGroupAdmin}
              onDeleteGroup={handleDeleteGroup}
              onDeleteDirectChat={handleDeleteDirectChat}
              onDeleteMessage={handleDeleteMessage}
              onUpdateLocation={handleUpdateLocation}
              onToggleFollow={handleToggleFollow}
              initialSelectedChatId={pendingChatId}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={userWorkspace.profile}
              peers={effectivePeers}
              onUpdateProfile={handleUpdateProfile}
              onAddGalleryItem={handleAddGalleryItem}
              onSignOut={() => void handleSignOut()}
              onDeleteAccount={handleDeleteMyAccount}
            />
          )}

          {/* Studies Library now includes Saved Study Links; separate Backups tab removed */}

          {activeTab === 'settings' && (
            <SettingsView
              settings={userWorkspace.settings}
              onUpdateSettings={handleUpdateSettings}
              onResetSettings={handleResetSettings}
              onDeleteAccount={handleDeleteMyAccount}
            />
          )}

          {activeTab === 'download' && (
            <DownloadAppView isAdmin={isAdmin} />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminOverview
              currentAdminUid={userWorkspace.profile.uid}
              peers={effectivePeers}
              resources={mergedResources}
              posts={posts}
              stories={stories}
              groups={adminGroups.length > 0 ? adminGroups : groups}
              onDeleteResource={handleDeleteResource}
              onDeletePost={handleDeletePost}
              onDeleteStory={handleDeleteStory}
              onDeleteGroup={handleDeleteGroup}
              onDeleteScholarData={handleAdminDeleteScholar}
              onOpenAppRelease={() => handleNavigate('download')}
            />
          )}
        </main>
      </div>
    </div>

      {/* 5-Slot Thumb-Friendly Mobile & Tablet Bottom Navigation (visible whenever desktop sidebar is hidden) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[60px] sm:min-h-[64px] pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1 glass-surface-strong border-x-0 border-b-0 px-1 sm:px-2 grid grid-cols-5 items-center gap-0.5 sm:gap-1"
      >
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = !drawerOpen && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                handleNavigate(item.id);
              }}
              className={`min-h-[46px] sm:min-h-[48px] min-w-0 px-0.5 sm:px-1 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] min-[380px]:text-[11px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-400/30'
                  : 'text-slate-500 dark:text-slate-400 border border-transparent hover:text-sky-700 dark:hover:text-sky-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-expanded={drawerOpen}
          className={`min-h-[46px] sm:min-h-[48px] min-w-0 px-0.5 sm:px-1 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] min-[380px]:text-[11px] font-semibold transition-colors cursor-pointer ${
            drawerOpen || SECONDARY_TABS.has(activeTab)
              ? 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-400/30'
              : 'text-slate-500 dark:text-slate-400 border border-transparent hover:text-sky-700 dark:hover:text-sky-300'
          }`}
        >
          <Menu className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">All Tools</span>
        </button>
      </nav>

      {/* Quick Tools & Global Search Drawer */}
      <QuickToolsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeTab={activeTab}
        groups={drawerGroups}
        resources={mergedResources}
        tasks={tasks}
        themeMode={effectiveThemeMode}
        onToggleTheme={handleToggleTheme}
        onNavigate={handleNavigate}
        onQuickOpenStudies={handleQuickOpenStudies}
        onSignOut={() => void handleSignOut()}
      />

      {/* First-Time Student Onboarding Modal (Age, O/L vs A/L, Stream, Subjects & Play Store Consent) */}
      {workspaceSynced && (!userWorkspace.profile.onboardingCompleted || !userWorkspace.profile.termsAccepted) && (
        <StudentOnboardingModal
          profile={userWorkspace.profile}
          onComplete={handleCompleteOnboarding}
        />
      )}
    </div>
  );
}
