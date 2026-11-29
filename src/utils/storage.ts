import { INITIAL_WORKSPACE_STATE } from '../data/seedData';
import type { WorkspaceState } from '../types/edux';
import { normalizeThemeMode } from './theme';

const STORAGE_KEY = 'edux_workspace_v2';

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === 'undefined') {
    return INITIAL_WORKSPACE_STATE;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return INITIAL_WORKSPACE_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const mergedSettings = { ...INITIAL_WORKSPACE_STATE.settings, ...(parsed.settings ?? {}) };
    return {
      profile: { ...INITIAL_WORKSPACE_STATE.profile, ...(parsed.profile ?? {}) },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_WORKSPACE_STATE.tasks,
      timetable: parsed.timetable && typeof parsed.timetable === 'object' ? parsed.timetable : INITIAL_WORKSPACE_STATE.timetable,
      resources: Array.isArray(parsed.resources) ? parsed.resources : INITIAL_WORKSPACE_STATE.resources,
      posts: Array.isArray(parsed.posts) ? parsed.posts : INITIAL_WORKSPACE_STATE.posts,
      stories: Array.isArray(parsed.stories) ? parsed.stories : INITIAL_WORKSPACE_STATE.stories,
      peers: Array.isArray(parsed.peers) ? parsed.peers : INITIAL_WORKSPACE_STATE.peers,
      chats: Array.isArray(parsed.chats) ? parsed.chats : INITIAL_WORKSPACE_STATE.chats,
      groups: Array.isArray(parsed.groups) ? parsed.groups : INITIAL_WORKSPACE_STATE.groups,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : INITIAL_WORKSPACE_STATE.bookmarks,
      settings: {
        ...mergedSettings,
        themeMode: normalizeThemeMode(mergedSettings.themeMode),
      },
    };
  } catch {
    return INITIAL_WORKSPACE_STATE;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function resetWorkspaceState(): WorkspaceState {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return INITIAL_WORKSPACE_STATE;
}

export function calculateWorkspaceStorageBytes(state: WorkspaceState): number {
  try {
    return new Blob([JSON.stringify(state)]).size;
  } catch {
    return JSON.stringify(state).length;
  }
}

export function validateImportedWorkspace(rawJson: string): WorkspaceState | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<WorkspaceState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile || !Array.isArray(parsed.tasks)) {
      return null;
    }
    const mergedSettings = { ...INITIAL_WORKSPACE_STATE.settings, ...(parsed.settings ?? {}) };
    return {
      profile: { ...INITIAL_WORKSPACE_STATE.profile, ...parsed.profile },
      tasks: parsed.tasks,
      timetable: parsed.timetable && typeof parsed.timetable === 'object' ? parsed.timetable : {},
      resources: Array.isArray(parsed.resources) ? parsed.resources : INITIAL_WORKSPACE_STATE.resources,
      posts: Array.isArray(parsed.posts) ? parsed.posts : INITIAL_WORKSPACE_STATE.posts,
      stories: Array.isArray(parsed.stories) ? parsed.stories : INITIAL_WORKSPACE_STATE.stories,
      peers: Array.isArray(parsed.peers) ? parsed.peers : INITIAL_WORKSPACE_STATE.peers,
      chats: Array.isArray(parsed.chats) ? parsed.chats : INITIAL_WORKSPACE_STATE.chats,
      groups: Array.isArray(parsed.groups) ? parsed.groups : INITIAL_WORKSPACE_STATE.groups,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : INITIAL_WORKSPACE_STATE.bookmarks,
      settings: {
        ...mergedSettings,
        themeMode: normalizeThemeMode(mergedSettings.themeMode),
      },
    };
  } catch {
    return null;
  }
}
