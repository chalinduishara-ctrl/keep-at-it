import '../models/edux_models.dart';

class SubjectDefinition {
  final String id;
  final String name;
  final StudyLevel level;
  final String code;

  const SubjectDefinition({
    required this.id,
    required this.name,
    required this.level,
    required this.code,
  });
}

class AlStreamOption {
  final String id;
  final String label;
  final String description;
  final List<String> defaultSubjectIds;

  const AlStreamOption({
    required this.id,
    required this.label,
    required this.description,
    required this.defaultSubjectIds,
  });
}

const List<SubjectDefinition> olSubjects = [
  SubjectDefinition(id: 'ol_maths', name: 'Mathematics', level: StudyLevel.ol, code: '32-E'),
  SubjectDefinition(id: 'ol_science', name: 'Science', level: StudyLevel.ol, code: '34-E'),
  SubjectDefinition(id: 'ol_sinhala', name: 'Sinhala Language', level: StudyLevel.ol, code: '21-S'),
  SubjectDefinition(id: 'ol_english', name: 'English Language', level: StudyLevel.ol, code: '31-E'),
  SubjectDefinition(id: 'ol_history', name: 'History', level: StudyLevel.ol, code: '33-E'),
  SubjectDefinition(id: 'ol_ict', name: 'ICT', level: StudyLevel.ol, code: '80-E'),
  SubjectDefinition(id: 'ol_commerce', name: 'Business & Accounting', level: StudyLevel.ol, code: '60-E'),
  SubjectDefinition(id: 'ol_geography', name: 'Geography', level: StudyLevel.ol, code: '61-E'),
];

const List<SubjectDefinition> alSubjects = [
  SubjectDefinition(id: 'al_physics', name: 'Physics', level: StudyLevel.al, code: '01-P'),
  SubjectDefinition(id: 'al_combined_maths', name: 'Combined Maths', level: StudyLevel.al, code: '10-M'),
  SubjectDefinition(id: 'al_chemistry', name: 'Chemistry', level: StudyLevel.al, code: '02-C'),
  SubjectDefinition(id: 'al_biology', name: 'Biology', level: StudyLevel.al, code: '09-B'),
  SubjectDefinition(id: 'al_ict', name: 'ICT', level: StudyLevel.al, code: '20-I'),
  SubjectDefinition(id: 'al_accounting', name: 'Accounting', level: StudyLevel.al, code: '33-A'),
  SubjectDefinition(id: 'al_econ', name: 'Economics', level: StudyLevel.al, code: '21-E'),
  SubjectDefinition(id: 'al_tech', name: 'Engineering Tech', level: StudyLevel.al, code: '65-T'),
  SubjectDefinition(id: 'al_geography', name: 'Geography', level: StudyLevel.al, code: '22-G'),
  SubjectDefinition(id: 'al_logic', name: 'Logic & Sci. Method', level: StudyLevel.al, code: '24-L'),
  SubjectDefinition(id: 'al_sinhala', name: 'Sinhala', level: StudyLevel.al, code: '71-S'),
];

const List<AlStreamOption> alStreamOptions = [
  AlStreamOption(
    id: 'physical-science',
    label: 'A/L Physical Science',
    description: 'Combined Maths, Physics & Chemistry / ICT',
    defaultSubjectIds: ['al_combined_maths', 'al_physics', 'al_chemistry'],
  ),
  AlStreamOption(
    id: 'biological-science',
    label: 'A/L Biological Science',
    description: 'Biology, Chemistry & Physics',
    defaultSubjectIds: ['al_biology', 'al_chemistry', 'al_physics'],
  ),
  AlStreamOption(
    id: 'commerce',
    label: 'A/L Commerce',
    description: 'Accounting, Economics & ICT',
    defaultSubjectIds: ['al_accounting', 'al_econ', 'al_ict'],
  ),
  AlStreamOption(
    id: 'technology',
    label: 'A/L Technology',
    description: 'Engineering Tech, ICT & Physics',
    defaultSubjectIds: ['al_tech', 'al_ict', 'al_physics'],
  ),
  AlStreamOption(
    id: 'arts',
    label: 'A/L Arts',
    description: 'Economics, Geography, Logic & Sinhala',
    defaultSubjectIds: ['al_econ', 'al_geography', 'al_sinhala'],
  ),
];

const List<String> defaultOlSubjectIds = [
  'ol_maths',
  'ol_science',
  'ol_sinhala',
  'ol_english',
  'ol_history',
  'ol_ict',
];

List<String> buildOrderedSubjectNames(
  List<String> selectedSubjectIds,
  StudyLevel? studyLevel, {
  List<String> extraFallbacks = const [],
}) {
  final allCatalog = studyLevel == StudyLevel.ol
      ? [...olSubjects, ...alSubjects]
      : [...alSubjects, ...olSubjects];

  final seen = <String>{};
  final ordered = <String>[];

  void addIfUnique(String name) {
    final trimmed = name.trim();
    if (trimmed.isNotEmpty && seen.add(trimmed)) {
      ordered.add(trimmed);
    }
  }

  for (final id in selectedSubjectIds) {
    final match = allCatalog.where((s) => s.id == id).firstOrNull;
    if (match != null) addIfUnique(match.name);
  }

  final levelCatalog = studyLevel == StudyLevel.ol ? olSubjects : alSubjects;
  for (final s in levelCatalog) {
    addIfUnique(s.name);
  }
  for (final extra in extraFallbacks) {
    addIfUnique(extra);
  }
  return ordered;
}

const AppSettings defaultAppSettings = AppSettings(
  compactMode: false,
  soundEffects: true,
  publicProfile: true,
  showOnlineStatus: true,
  autoSave: true,
  accentColor: AccentTheme.sky,
  themeMode: EduxThemeMode.light,
);

const UserProfile seedUserProfile = UserProfile(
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
    GalleryItem(id: 'g-1', title: 'Mechanics Mind Map', caption: 'Rotational inertia summary sheet', likes: ['peer-nethmi']),
    GalleryItem(id: 'g-2', title: 'Desk Setup', caption: 'Morning calculus sprint notes', likes: []),
  ],
);

const List<StudyTask> seedTasks = [
  StudyTask(
    id: 'task-1',
    text: 'Solve 2023 A/L Physics Structured Questions (Parts A & B)',
    subject: 'Physics',
    priority: TaskPriority.high,
    completed: false,
    createdAt: '2026-11-26T06:10:00Z',
  ),
  StudyTask(
    id: 'task-2',
    text: 'Revise Integration by Parts & Partial Fractions theorems',
    subject: 'Combined Maths',
    priority: TaskPriority.high,
    completed: false,
    createdAt: '2026-11-26T05:30:00Z',
  ),
  StudyTask(
    id: 'task-3',
    text: 'Summarize Chemical Equilibrium Kp/Kc worked examples',
    subject: 'Chemistry',
    priority: TaskPriority.medium,
    completed: true,
    createdAt: '2026-11-25T18:00:00Z',
  ),
  StudyTask(
    id: 'task-4',
    text: 'Review O/L Quadratic Graphs & Circle Theorems',
    subject: 'Mathematics',
    priority: TaskPriority.low,
    completed: false,
    createdAt: '2026-11-25T14:20:00Z',
  ),
];

const Map<String, TimetableSlot> seedTimetable = {
  'MON-8': TimetableSlot(id: 'MON-8', day: 'MON', hour: 8, subject: 'Combined Maths', room: 'Hall A · Pure', timeLabel: '08:00', color: 'sky'),
  'MON-14': TimetableSlot(id: 'MON-14', day: 'MON', hour: 14, subject: 'Physics Lab', room: 'Lab 02', timeLabel: '14:00', color: 'indigo'),
  'TUE-9': TimetableSlot(id: 'TUE-9', day: 'TUE', hour: 9, subject: 'Chemistry', room: 'Organic Unit', timeLabel: '09:00', color: 'rose'),
  'WED-10': TimetableSlot(id: 'WED-10', day: 'WED', hour: 10, subject: 'Applied Maths', room: 'Vectors & Statics', timeLabel: '10:00', color: 'sky'),
  'THU-16': TimetableSlot(id: 'THU-16', day: 'THU', hour: 16, subject: 'Physics Revision', room: 'Electromagnetism', timeLabel: '16:00', color: 'indigo'),
  'FRI-8': TimetableSlot(id: 'FRI-8', day: 'FRI', hour: 8, subject: 'Past Paper Drill', room: 'Timed 2h Paper', timeLabel: '08:00', color: 'emerald'),
  'SAT-9': TimetableSlot(id: 'SAT-9', day: 'SAT', hour: 9, subject: 'Study Group Sync', room: 'Online Room', timeLabel: '09:00', color: 'amber'),
};

const List<StudyResource> seedResources = [];

const List<StudyBookmark> seedBookmarks = [
  StudyBookmark(
    id: 'bm-1',
    title: 'DOE Official G.C.E. A/L Past Papers Archive',
    url: 'https://www.doenets.lk',
    subject: 'General',
    platform: 'Article',
    createdAt: '2026-11-20T10:00:00Z',
  ),
  StudyBookmark(
    id: 'bm-2',
    title: 'MIT OpenCourseWare — Classical Mechanics Lectures',
    url: 'https://ocw.mit.edu',
    subject: 'Physics',
    platform: 'YouTube',
    createdAt: '2026-11-22T14:00:00Z',
  ),
];
