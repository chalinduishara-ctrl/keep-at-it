import type { StudyLevel, WorkspaceState } from '../types/edux.ts';

export interface SubjectDefinition {
  id: string;
  name: string;
  level: StudyLevel;
  accent: string;
  code: string;
}

export const OL_SUBJECTS: SubjectDefinition[] = [
  { id: 'ol_maths', name: 'Mathematics', level: 'ol', accent: 'text-sky-600 bg-sky-50 border-sky-200', code: '32-E' },
  { id: 'ol_science', name: 'Science', level: 'ol', accent: 'text-emerald-600 bg-emerald-50 border-emerald-200', code: '34-E' },
  { id: 'ol_sinhala', name: 'Sinhala Language', level: 'ol', accent: 'text-amber-600 bg-amber-50 border-amber-200', code: '21-S' },
  { id: 'ol_english', name: 'English Language', level: 'ol', accent: 'text-indigo-600 bg-indigo-50 border-indigo-200', code: '31-E' },
  { id: 'ol_history', name: 'History', level: 'ol', accent: 'text-rose-600 bg-rose-50 border-rose-200', code: '33-E' },
  { id: 'ol_ict', name: 'ICT', level: 'ol', accent: 'text-slate-700 bg-slate-100 border-slate-300', code: '80-E' },
  { id: 'ol_commerce', name: 'Business & Accounting', level: 'ol', accent: 'text-teal-600 bg-teal-50 border-teal-200', code: '60-E' },
  { id: 'ol_geography', name: 'Geography', level: 'ol', accent: 'text-cyan-700 bg-cyan-50 border-cyan-200', code: '61-E' },
];

export const AL_SUBJECTS: SubjectDefinition[] = [
  { id: 'al_physics', name: 'Physics', level: 'al', accent: 'text-indigo-600 bg-indigo-50 border-indigo-200', code: '01-P' },
  { id: 'al_combined_maths', name: 'Combined Maths', level: 'al', accent: 'text-sky-600 bg-sky-50 border-sky-200', code: '10-M' },
  { id: 'al_chemistry', name: 'Chemistry', level: 'al', accent: 'text-rose-600 bg-rose-50 border-rose-200', code: '02-C' },
  { id: 'al_biology', name: 'Biology', level: 'al', accent: 'text-emerald-600 bg-emerald-50 border-emerald-200', code: '09-B' },
  { id: 'al_ict', name: 'ICT', level: 'al', accent: 'text-slate-700 bg-slate-100 border-slate-300', code: '20-I' },
  { id: 'al_accounting', name: 'Accounting', level: 'al', accent: 'text-amber-600 bg-amber-50 border-amber-200', code: '33-A' },
  { id: 'al_econ', name: 'Economics', level: 'al', accent: 'text-teal-600 bg-teal-50 border-teal-200', code: '21-E' },
  { id: 'al_tech', name: 'Engineering Tech', level: 'al', accent: 'text-orange-600 bg-orange-50 border-orange-200', code: '65-T' },
  { id: 'al_geography', name: 'Geography', level: 'al', accent: 'text-cyan-700 bg-cyan-50 border-cyan-200', code: '22-G' },
  { id: 'al_logic', name: 'Logic & Sci. Method', level: 'al', accent: 'text-violet-600 bg-violet-50 border-violet-200', code: '24-L' },
  { id: 'al_sinhala', name: 'Sinhala', level: 'al', accent: 'text-amber-700 bg-amber-50 border-amber-200', code: '71-S' },
];

export interface AlStreamOption {
  id: string;
  label: string;
  description: string;
  defaultSubjectIds: string[];
}

export const AL_STREAM_OPTIONS: AlStreamOption[] = [
  {
    id: 'physical-science',
    label: 'A/L Physical Science',
    description: 'Combined Maths, Physics & Chemistry / ICT',
    defaultSubjectIds: ['al_combined_maths', 'al_physics', 'al_chemistry'],
  },
  {
    id: 'biological-science',
    label: 'A/L Biological Science',
    description: 'Biology, Chemistry & Physics',
    defaultSubjectIds: ['al_biology', 'al_chemistry', 'al_physics'],
  },
  {
    id: 'commerce',
    label: 'A/L Commerce',
    description: 'Accounting, Economics & ICT',
    defaultSubjectIds: ['al_accounting', 'al_econ', 'al_ict'],
  },
  {
    id: 'technology',
    label: 'A/L Technology',
    description: 'Engineering Tech, ICT & Physics',
    defaultSubjectIds: ['al_tech', 'al_ict', 'al_physics'],
  },
  {
    id: 'arts',
    label: 'A/L Arts',
    description: 'Economics, Geography, Logic & Sinhala',
    defaultSubjectIds: ['al_econ', 'al_geography', 'al_sinhala'],
  },
];

export const DEFAULT_OL_SUBJECT_IDS: string[] = [
  'ol_maths',
  'ol_science',
  'ol_sinhala',
  'ol_english',
  'ol_history',
  'ol_ict',
];

export const INITIAL_WORKSPACE_STATE: WorkspaceState = {
  profile: {
    uid: 'scholar-local-01',
    displayName: 'Chalindu Ishara',
    email: 'scholar@doatit.lk',
    stream: 'A/L Physical Science',
    bio: 'Preparing for G.C.E. A/L 2026 — focusing on Mechanics, Calculus, and Organic Chemistry.',
    totalStudyMinutes: 385,
    sessionsCompleted: 14,
    streakDays: 6,
    followers: ['peer-nethmi', 'peer-tharindu'],
    following: ['peer-nethmi', 'peer-sithumi'],
    gallery: [
      { id: 'g-1', title: 'Mechanics Mind Map', caption: 'Rotational inertia summary sheet' , likes: ['peer-nethmi'] },
      { id: 'g-2', title: 'Desk Setup', caption: 'Morning calculus sprint notes', likes: [] },
    ],
  },
  tasks: [
    {
      id: 'task-1',
      text: 'Solve 2023 A/L Physics Structured Questions (Parts A & B)',
      subject: 'Physics',
      priority: 'high',
      completed: false,
      createdAt: '2026-11-26T06:10:00Z',
    },
    {
      id: 'task-2',
      text: 'Revise Integration by Parts & Partial Fractions theorems',
      subject: 'Combined Maths',
      priority: 'high',
      completed: false,
      createdAt: '2026-11-26T05:30:00Z',
    },
    {
      id: 'task-3',
      text: 'Summarize Chemical Equilibrium Kp/Kc worked examples',
      subject: 'Chemistry',
      priority: 'medium',
      completed: true,
      createdAt: '2026-11-25T18:00:00Z',
    },
    {
      id: 'task-4',
      text: 'Review O/L Quadratic Graphs & Circle Theorems',
      subject: 'Mathematics',
      priority: 'low',
      completed: false,
      createdAt: '2026-11-25T14:20:00Z',
    },
  ],
  timetable: {
    'MON-8': { id: 'MON-8', day: 'MON', hour: 8, subject: 'Combined Maths', room: 'Hall A · Pure', timeLabel: '08:00', color: 'sky' },
    'MON-14': { id: 'MON-14', day: 'MON', hour: 14, subject: 'Physics Lab', room: 'Lab 02', timeLabel: '14:00', color: 'indigo' },
    'TUE-9': { id: 'TUE-9', day: 'TUE', hour: 9, subject: 'Chemistry', room: 'Organic Unit', timeLabel: '09:00', color: 'rose' },
    'WED-10': { id: 'WED-10', day: 'WED', hour: 10, subject: 'Applied Maths', room: 'Vectors & Statics', timeLabel: '10:00', color: 'sky' },
    'THU-16': { id: 'THU-16', day: 'THU', hour: 16, subject: 'Physics Revision', room: 'Electromagnetism', timeLabel: '16:00', color: 'indigo' },
    'FRI-8': { id: 'FRI-8', day: 'FRI', hour: 8, subject: 'Past Paper Drill', room: 'Timed 2h Paper', timeLabel: '08:00', color: 'emerald' },
    'SAT-9': { id: 'SAT-9', day: 'SAT', hour: 9, subject: 'Study Group Sync', room: 'Online Room', timeLabel: '09:00', color: 'amber' },
  },
  resources: [],
  peers: [
    {
      uid: 'peer-nethmi',
      displayName: 'Nethmi Silva',
      stream: 'A/L Biological Science',
      bio: 'Medical entrance aspirant · Sharing Genetics & Organic Chemistry notes.',
      totalStudyMinutes: 460,
      isOnline: true,
      followersCount: 142,
      mutualCount: 4,
    },
    {
      uid: 'peer-sithumi',
      displayName: 'Sithumi Fernando',
      stream: 'A/L Physical Science',
      bio: 'Combined Maths enthusiast · Loves solving 2018–2024 past papers.',
      totalStudyMinutes: 350,
      isOnline: true,
      followersCount: 98,
      mutualCount: 3,
    },
    {
      uid: 'peer-tharindu',
      displayName: 'Tharindu Jayawardena',
      stream: 'G.C.E. O/L Candidate',
      bio: 'Working toward 9 A passes · Focusing on Mathematics and Science.',
      totalStudyMinutes: 295,
      isOnline: false,
      followersCount: 64,
      mutualCount: 2,
    },
    {
      uid: 'peer-kavisha',
      displayName: 'Kavisha Bandara',
      stream: 'A/L Commerce',
      bio: 'Accounting & Economics study lead · Weekly balance sheet drills.',
      totalStudyMinutes: 310,
      isOnline: true,
      followersCount: 83,
      mutualCount: 1,
    },
  ],
  stories: [
    {
      id: 'story-1',
      userId: 'peer-nethmi',
      userName: 'Nethmi Silva',
      userStream: 'A/L Bio',
      title: 'Organic Synthesis Map',
      caption: 'Completed all 18 aldehyde conversions before breakfast!',
      accent: 'emerald',
      viewers: ['peer-sithumi'],
      createdAt: '2026-11-26T05:30:00Z',
    },
    {
      id: 'story-2',
      userId: 'peer-sithumi',
      userName: 'Sithumi Fernando',
      userStream: 'A/L Maths',
      title: '2024 Applied Paper Drill',
      caption: 'Projectile motion question 4b solved using relative velocity.',
      accent: 'sky',
      viewers: ['scholar-local-01'],
      createdAt: '2026-11-26T04:15:00Z',
    },
    {
      id: 'story-3',
      userId: 'peer-kavisha',
      userName: 'Kavisha Bandara',
      userStream: 'A/L Commerce',
      title: 'Ratio Analysis Sheet',
      caption: 'Uploaded crisp Accounting liquidity ratio flashcards to library.',
      accent: 'amber',
      viewers: [],
      createdAt: '2026-11-26T02:00:00Z',
    },
  ],
  posts: [
    {
      id: 'post-1',
      userId: 'peer-nethmi',
      userName: 'Nethmi Silva',
      userStream: 'A/L Biological Science',
      subjectTag: 'Chemistry',
      text: 'Just uploaded my updated Carbonyl Reaction Mechanisms summary to the A/L Chemistry library. Make sure to review the Brady’s reagent colour observation for structured essays!',
      likes: ['scholar-local-01', 'peer-sithumi'],
      bookmarkedBy: ['scholar-local-01'],
      comments: [
        {
          id: 'c-1',
          userId: 'peer-sithumi',
          userName: 'Sithumi Fernando',
          text: 'The reflux vs distillation distinction at the bottom really cleared it up. Thank you!',
          createdAt: '2026-11-26T05:10:00Z',
        },
      ],
      createdAt: '2026-11-26T04:45:00Z',
    },
    {
      id: 'post-2',
      userId: 'peer-sithumi',
      userName: 'Sithumi Fernando',
      userStream: 'A/L Physical Science',
      subjectTag: 'Combined Maths',
      text: 'Quick tip for Integration by Parts: whenever you see ∫ e^x sin(x) dx, apply parts twice and move the repeating integral I to the left side—saves 5 minutes in exam conditions.',
      likes: ['peer-nethmi'],
      bookmarkedBy: [],
      comments: [],
      createdAt: '2026-11-25T20:15:00Z',
    },
  ],
  chats: [
    {
      id: 'chat-nethmi',
      peerId: 'peer-nethmi',
      peerName: 'Nethmi Silva',
      peerStream: 'A/L Biological Science',
      isOnline: true,
      messages: [
        {
          id: 'm-1',
          senderId: 'peer-nethmi',
          senderName: 'Nethmi Silva',
          text: 'Hey Chalindu, did you finish the 2024 Physics rotational dynamics essay?',
          createdAt: '2026-11-26T06:05:00Z',
        },
        {
          id: 'm-2',
          senderId: 'scholar-local-01',
          senderName: 'Chalindu Ishara',
          text: 'Almost done with part (c)! Checking the conservation of angular momentum step now.',
          createdAt: '2026-11-26T06:08:00Z',
        },
      ],
    },
    {
      id: 'chat-sithumi',
      peerId: 'peer-sithumi',
      peerName: 'Sithumi Fernando',
      peerStream: 'A/L Physical Science',
      isOnline: true,
      messages: [
        {
          id: 'm-3',
          senderId: 'peer-sithumi',
          senderName: 'Sithumi Fernando',
          text: 'Sharing our Saturday Applied Maths revision room link at 9 AM.',
          createdAt: '2026-11-25T19:30:00Z',
        },
      ],
    },
  ],
  groups: [
    {
      id: 'grp-phy26',
      displayId: 'PHY26A',
      name: 'A/L Physics 2026 Squad',
      subject: 'Physics',
      ownerId: 'scholar-local-01',
      admins: ['scholar-local-01', 'peer-sithumi'],
      members: [
        { uid: 'scholar-local-01', name: 'Chalindu Ishara', role: 'Owner' },
        { uid: 'peer-sithumi', name: 'Sithumi Fernando', role: 'Admin' },
        { uid: 'peer-nethmi', name: 'Nethmi Silva', role: 'Member' },
      ],
      messages: [
        {
          id: 'gm-1',
          senderId: 'peer-sithumi',
          senderName: 'Sithumi Fernando',
          text: 'Welcome everyone! Tonight we are reviewing Gauss’s Law and Electric Potential.',
          createdAt: '2026-11-26T05:00:00Z',
        },
      ],
      createdAt: '2026-11-15T10:00:00Z',
    },
  ],
  bookmarks: [
    {
      id: 'bm-1',
      title: 'DOE Official G.C.E. A/L Past Papers Archive',
      url: 'https://www.doenets.lk',
      subject: 'General',
      platform: 'Article',
      createdAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'bm-2',
      title: 'MIT OpenCourseWare — Classical Mechanics Lectures',
      url: 'https://ocw.mit.edu',
      subject: 'Physics',
      platform: 'YouTube',
      createdAt: '2026-11-22T14:00:00Z',
    },
  ],
  settings: {
    compactMode: false,
    soundEffects: true,
    publicProfile: true,
    showOnlineStatus: true,
    autoSave: true,
    accentColor: 'sky',
    themeMode: 'light',
  },
};
