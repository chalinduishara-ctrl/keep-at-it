import '../data/seed_data.dart';
import '../models/edux_models.dart';

enum QuickSearchKind { tool, subject, resource, task }

class QuickSearchResult {
  final String id;
  final QuickSearchKind kind;
  final String title;
  final String subtitle;
  final NavTab targetTab;
  final StudyLevel? studyLevel;
  final String? studySubjectId;

  const QuickSearchResult({
    required this.id,
    required this.kind,
    required this.title,
    required this.subtitle,
    required this.targetTab,
    this.studyLevel,
    this.studySubjectId,
  });

  String get kindLabel {
    switch (kind) {
      case QuickSearchKind.tool:
        return 'Tool';
      case QuickSearchKind.subject:
        return 'Subject';
      case QuickSearchKind.resource:
        return 'Study Material';
      case QuickSearchKind.task:
        return 'Study Task';
    }
  }
}

class _ToolEntry {
  final NavTab id;
  final String title;
  final String subtitle;
  final String keywords;
  const _ToolEntry(this.id, this.title, this.subtitle, this.keywords);
}

const List<_ToolEntry> _toolDirectory = [
  _ToolEntry(NavTab.studies, 'O/L & A/L Studies Library', 'Notes, past papers & saved links', 'notes papers ol al library study subjects links bookmarks'),
  _ToolEntry(NavTab.tasks, 'Study Tasks Planner', 'To-do goals & revision checklist', 'todo tasks goals checklist priority'),
  _ToolEntry(NavTab.timetable, 'Weekly Timetable', 'Daily & weekly study schedule', 'schedule calendar timetable routine slots'),
  _ToolEntry(NavTab.timer, 'Focus Study Timer', 'Pomodoro & deep work timer', 'pomodoro timer clock focus stopwatch'),
  _ToolEntry(NavTab.calculator, 'Scientific Calculator', 'Equations, trig, logs & history', 'calc math scientific sin cos log sqrt'),
  _ToolEntry(NavTab.community, 'Scholar Community', 'Posts, 24h stories & study peers', 'social feed posts stories peers follow'),
  _ToolEntry(NavTab.messages, 'Messages & Study Groups', 'Peer chats, group rooms & calls', 'chat group dm message call video'),
  _ToolEntry(NavTab.profile, 'Scholar Profile & Ranks', 'Leaderboard, milestones & desk photos', 'rank leaderboard profile badges milestone'),
  _ToolEntry(NavTab.settings, 'Workspace Settings', 'Theme tint, density & audio chime', 'settings preferences theme sound tint'),
];

List<QuickSearchResult> searchWorkspaceItems(
  String query,
  List<StudyResource> resources,
  List<StudyTask> tasks, {
  int limit = 8,
}) {
  final q = query.trim().toLowerCase();
  if (q.isEmpty) return [];

  final results = <QuickSearchResult>[];

  for (final tool in _toolDirectory) {
    if (tool.title.toLowerCase().contains(q) ||
        tool.subtitle.toLowerCase().contains(q) ||
        tool.keywords.contains(q)) {
      results.add(QuickSearchResult(
        id: 'tool-${tool.id.name}',
        kind: QuickSearchKind.tool,
        title: tool.title,
        subtitle: tool.subtitle,
        targetTab: tool.id,
      ));
    }
  }

  for (final sub in alSubjects) {
    if (sub.name.toLowerCase().contains(q) || sub.code.toLowerCase().contains(q)) {
      results.add(QuickSearchResult(
        id: 'al-sub-${sub.id}',
        kind: QuickSearchKind.subject,
        title: 'A/L ${sub.name}',
        subtitle: 'Subject code ${sub.code} · Notes & Past Papers',
        targetTab: NavTab.studies,
        studyLevel: StudyLevel.al,
        studySubjectId: sub.id,
      ));
    }
  }

  for (final sub in olSubjects) {
    if (sub.name.toLowerCase().contains(q) || sub.code.toLowerCase().contains(q)) {
      results.add(QuickSearchResult(
        id: 'ol-sub-${sub.id}',
        kind: QuickSearchKind.subject,
        title: 'O/L ${sub.name}',
        subtitle: 'Subject code ${sub.code} · Notes & Past Papers',
        targetTab: NavTab.studies,
        studyLevel: StudyLevel.ol,
        studySubjectId: sub.id,
      ));
    }
  }

  for (final res in resources) {
    if (res.title.toLowerCase().contains(q) ||
        res.subjectName.toLowerCase().contains(q) ||
        res.summary.toLowerCase().contains(q)) {
      results.add(QuickSearchResult(
        id: 'res-${res.id}',
        kind: QuickSearchKind.resource,
        title: res.title,
        subtitle: '${res.level.name.toUpperCase()} ${res.subjectName} · ${res.fileType}',
        targetTab: NavTab.studies,
        studyLevel: res.level,
        studySubjectId: res.subjectId,
      ));
    }
  }

  for (final task in tasks) {
    if (task.text.toLowerCase().contains(q) || task.subject.toLowerCase().contains(q)) {
      results.add(QuickSearchResult(
        id: 'task-${task.id}',
        kind: QuickSearchKind.task,
        title: task.text,
        subtitle: '${task.subject} · ${task.completed ? 'Completed' : 'Pending task'}',
        targetTab: NavTab.tasks,
      ));
    }
  }

  return results.take(limit).toList();
}
