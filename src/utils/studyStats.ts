import type { PeerScholar, StudyTask, TimetableSlot, UserProfile } from '../types/edux';

export function formatTimerSeconds(totalSeconds: number): { minutes: string; seconds: string } {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return {
    minutes: m.toString().padStart(2, '0'),
    seconds: s.toString().padStart(2, '0'),
  };
}

export function calculateTaskSummary(tasks: StudyTask[]): {
  total: number;
  completed: number;
  pending: number;
  completionRate: number;
} {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, pending, completionRate };
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  stream: string;
  totalStudyMinutes: number;
  isCurrentUser: boolean;
  rank: number;
}

export function buildStudyLeaderboard(
  profile: UserProfile,
  peers: PeerScholar[],
  limit = 6
): LeaderboardEntry[] {
  const combined = [
    {
      uid: profile.uid,
      displayName: profile.displayName,
      stream: profile.stream,
      totalStudyMinutes: profile.totalStudyMinutes,
      isCurrentUser: true,
    },
    ...peers.map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      stream: p.stream,
      totalStudyMinutes: p.totalStudyMinutes,
      isCurrentUser: false,
    })),
  ];

  combined.sort((a, b) => {
    if (b.totalStudyMinutes !== a.totalStudyMinutes) {
      return b.totalStudyMinutes - a.totalStudyMinutes;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  return combined.slice(0, limit).map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

export function getTodaysTimetableSlots(
  timetable: Record<string, TimetableSlot>,
  dayCode: string
): TimetableSlot[] {
  return Object.values(timetable)
    .filter((slot) => slot.day === dayCode && slot.subject.trim().length > 0)
    .sort((a, b) => a.hour - b.hour);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
