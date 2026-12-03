export type StudyLevel = 'ol' | 'al';
export type ResourceCategory = 'notes' | 'papers';
export type TermNumber = 1 | 2 | 3;
export type TaskPriority = 'low' | 'medium' | 'high';
export type AccentTheme = 'sky' | 'indigo' | 'emerald' | 'rose';
export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  age?: number;
  studyLevel?: StudyLevel;
  selectedSubjects?: string[];
  onboardingCompleted?: boolean;
  termsAccepted?: boolean;
  termsAcceptedAt?: string;
  termsVersion?: string;
  stream: string;
  bio: string;
  totalStudyMinutes: number;
  sessionsCompleted: number;
  streakDays: number;
  followers: string[];
  following: string[];
  approxLat?: number;
  approxLng?: number;
  locationLabel?: string;
  gallery: Array<{ id: string; title: string; caption: string; dataUrl?: string; likes: string[] }>;
}

export interface StudyTask {
  id: string;
  text: string;
  subject: string;
  priority: TaskPriority;
  completed: boolean;
  createdAt: string;
}

export interface TimetableSlot {
  id: string; // e.g., "MON-8"
  day: string;
  hour: number;
  subject: string;
  room: string;
  timeLabel: string;
  color: 'sky' | 'indigo' | 'emerald' | 'amber' | 'rose';
}

export interface StudyResource {
  id: string;
  level: StudyLevel;
  subjectId: string;
  subjectName: string;
  category: ResourceCategory;
  title: string;
  summary: string;
  content: string;
  uploadedBy: string;
  ownerId: string;
  createdAt: string;
  fileType: 'PDF Note' | 'Past Paper' | 'Term Test' | 'Formula Sheet' | 'Uploaded File';
  fileName?: string;
  fileDataUrl?: string;
  grade?: number;
  term?: TermNumber;
}

export interface PostComment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface SocialPost {
  id: string;
  userId: string;
  userName: string;
  userStream: string;
  text: string;
  subjectTag: string;
  imageDataUrl?: string;
  likes: string[];
  bookmarkedBy: string[];
  comments: PostComment[];
  createdAt: string;
}

export interface StoryItem {
  id: string;
  userId: string;
  userName: string;
  userStream: string;
  title: string;
  caption: string;
  accent: 'sky' | 'indigo' | 'emerald' | 'amber';
  imageDataUrl?: string;
  viewers: string[];
  createdAt: string;
}

export interface PeerScholar {
  uid: string;
  displayName: string;
  photoURL?: string;
  stream: string;
  bio: string;
  totalStudyMinutes: number;
  sessionsCompleted?: number;
  isOnline: boolean;
  rawIsOnline?: boolean;
  lastSeenAt?: string;
  followersCount: number;
  mutualCount: number;
  approxLat?: number;
  approxLng?: number;
  locationLabel?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
  attachmentName?: string;
}

export interface ChatThread {
  id: string;
  peerId: string;
  peerName: string;
  peerStream: string;
  peerLocationLabel?: string;
  lastMessageAt?: string;
  isOnline: boolean;
  messages: ChatMessage[];
}

export interface StudyGroup {
  id: string;
  displayId: string;
  name: string;
  subject: string;
  ownerId: string;
  admins: string[];
  members: Array<{ uid: string; name: string; role: 'Owner' | 'Admin' | 'Member' }>;
  messages: ChatMessage[];
  createdAt: string;
}

export interface StudyBookmark {
  id: string;
  title: string;
  url: string;
  subject: string;
  platform: 'YouTube' | 'Drive PDF' | 'Article' | 'Other';
  createdAt: string;
}

export interface AppSettings {
  compactMode: boolean;
  soundEffects: boolean;
  publicProfile: boolean;
  showOnlineStatus: boolean;
  autoSave: boolean;
  accentColor: AccentTheme;
  themeMode: ThemeMode;
}

export interface WorkspaceState {
  profile: UserProfile;
  tasks: StudyTask[];
  timetable: Record<string, TimetableSlot>;
  resources: StudyResource[];
  posts: SocialPost[];
  stories: StoryItem[];
  peers: PeerScholar[];
  chats: ChatThread[];
  groups: StudyGroup[];
  bookmarks: StudyBookmark[];
  settings: AppSettings;
}

export interface AppReleaseInfo {
  id: string;
  fileName: string;
  version: string;
  releaseNotes: string;
  sizeBytes: number;
  sha256: string;
  uploadedAt: string;
  downloadCount: number;
}

export type NavTab =
  | 'edux'
  | 'studies'
  | 'tasks'
  | 'timetable'
  | 'timer'
  | 'calculator'
  | 'community'
  | 'messages'
  | 'profile'
  | 'settings'
  | 'download'
  | 'admin';
