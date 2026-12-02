import 'dart:math';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import 'study_stats.dart';

const Set<String> _routineRoomTags = {
  'meal break',
  'school routine',
  'recharge break',
  'rest & sleep',
};

const Set<String> _routineSubjectNames = {
  'breakfast & prep',
  'breakfast',
  'lunch & unwind',
  'lunch',
  'dinner & family',
  'dinner',
  'school classes',
  'recharge & hobby break',
  'recharge break',
  'rest break',
  'sleep wind-down',
};

bool isRoutineOrBreakSlot(TimetableSlot slot) {
  if (_routineRoomTags.contains(slot.room.trim().toLowerCase())) return true;
  return _routineSubjectNames.contains(slot.subject.trim().toLowerCase());
}

class PriorityBreakdownItem {
  final TaskPriority priority;
  final String label;
  final int completed;
  final int pending;
  final int total;

  const PriorityBreakdownItem({
    required this.priority,
    required this.label,
    required this.completed,
    required this.pending,
    required this.total,
  });
}

class SubjectAnalyticsItem {
  final String? subjectId;
  final String subjectName;
  final StudyLevel studyLevel;
  final bool isChosen;
  int tasksCompleted;
  int tasksPending;
  int tasksTotal;
  int completionPct;
  int resourcesCount;
  int scheduledHours;

  SubjectAnalyticsItem({
    required this.subjectId,
    required this.subjectName,
    required this.studyLevel,
    required this.isChosen,
    this.tasksCompleted = 0,
    this.tasksPending = 0,
    this.tasksTotal = 0,
    this.completionPct = 0,
    this.resourcesCount = 0,
    this.scheduledHours = 0,
  });
}

class WeeklyRhythmDay {
  final String dayCode;
  final String label;
  final bool isToday;
  final int plannedHours;
  final int tasksCreated;
  final int tasksCompleted;

  const WeeklyRhythmDay({
    required this.dayCode,
    required this.label,
    required this.isToday,
    required this.plannedHours,
    required this.tasksCreated,
    required this.tasksCompleted,
  });
}

class FocusMilestoneInfo {
  final int currentMinutes;
  final int prevMilestoneMinutes;
  final int nextMilestoneMinutes;
  final int progressPct;
  final int minutesRemaining;
  final String milestoneLabel;

  const FocusMilestoneInfo({
    required this.currentMinutes,
    required this.prevMilestoneMinutes,
    required this.nextMilestoneMinutes,
    required this.progressPct,
    required this.minutesRemaining,
    required this.milestoneLabel,
  });
}

class RankComparisonPeer {
  final String uid;
  final String name;
  final int minutes;
  final bool isCurrentUser;
  final int rank;

  const RankComparisonPeer({
    required this.uid,
    required this.name,
    required this.minutes,
    required this.isCurrentUser,
    required this.rank,
  });
}

class RankComparisonInfo {
  final int userRank;
  final int totalRanked;
  final String? nextPeerName;
  final int minutesBehindNext;
  final List<RankComparisonPeer> topPeers;

  const RankComparisonInfo({
    required this.userRank,
    required this.totalRanked,
    required this.nextPeerName,
    required this.minutesBehindNext,
    required this.topPeers,
  });
}

class NextStudyMove {
  final String headline;
  final String reason;
  final String ctaLabel;
  final NavTab target;
  final StudyLevel? studyLevel;
  final String? subjectId;

  const NextStudyMove({
    required this.headline,
    required this.reason,
    required this.ctaLabel,
    required this.target,
    this.studyLevel,
    this.subjectId,
  });
}

class StudyProgressSnapshot {
  final TaskSummary taskSummary;
  final List<PriorityBreakdownItem> priorityBreakdown;
  final List<SubjectAnalyticsItem> subjectAnalytics;
  final List<WeeklyRhythmDay> weeklyRhythm;
  final FocusMilestoneInfo focusMilestone;
  final RankComparisonInfo rankComparison;
  final int userNotesCount;
  final int userPostsCount;
  final int userPostLikes;
  final int bookmarksCount;
  final int groupsCount;
  final int totalWeeklyPlannedHours;
  final NextStudyMove nextStudyMove;

  const StudyProgressSnapshot({
    required this.taskSummary,
    required this.priorityBreakdown,
    required this.subjectAnalytics,
    required this.weeklyRhythm,
    required this.focusMilestone,
    required this.rankComparison,
    required this.userNotesCount,
    required this.userPostsCount,
    required this.userPostLikes,
    required this.bookmarksCount,
    required this.groupsCount,
    required this.totalWeeklyPlannedHours,
    required this.nextStudyMove,
  });
}

const List<({String code, String label, int weekday})> _weekdays = [
  (code: 'MON', label: 'Mon', weekday: DateTime.monday),
  (code: 'TUE', label: 'Tue', weekday: DateTime.tuesday),
  (code: 'WED', label: 'Wed', weekday: DateTime.wednesday),
  (code: 'THU', label: 'Thu', weekday: DateTime.thursday),
  (code: 'FRI', label: 'Fri', weekday: DateTime.friday),
  (code: 'SAT', label: 'Sat', weekday: DateTime.saturday),
  (code: 'SUN', label: 'Sun', weekday: DateTime.sunday),
];

const List<int> _focusMilestonesMinutes = [60, 180, 300, 600, 1200, 1800, 3000, 6000];
final List<SubjectDefinition> _allSubjects = [...alSubjects, ...olSubjects];

String _normalizeSubjectKey(String name) => name.trim().toLowerCase();

String _getLocalDateKey(DateTime dt) =>
    '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

FocusMilestoneInfo computeFocusMilestone(int totalMinutes) {
  final safeMinutes = max(0, totalMinutes);
  var prev = 0;
  var next = _focusMilestonesMinutes.last;

  for (final target in _focusMilestonesMinutes) {
    if (safeMinutes < target) {
      next = target;
      break;
    }
    prev = target;
  }

  if (safeMinutes >= next) {
    prev = next;
    next = (((safeMinutes + 60) / 600).ceil()) * 600;
  }

  final span = max(1, next - prev);
  final progressPct = (((safeMinutes - prev) / span) * 100).round().clamp(0, 100);
  final minutesRemaining = max(0, next - safeMinutes);
  final nextHours = next >= 60 ? '${(next / 60).round()}h Goal' : '${next}m Goal';

  return FocusMilestoneInfo(
    currentMinutes: safeMinutes,
    prevMilestoneMinutes: prev,
    nextMilestoneMinutes: next,
    progressPct: progressPct,
    minutesRemaining: minutesRemaining,
    milestoneLabel: nextHours,
  );
}

StudyProgressSnapshot buildStudyProgressSnapshot({
  required UserProfile profile,
  required List<StudyTask> tasks,
  required List<StudyResource> resources,
  required Map<String, TimetableSlot> timetable,
  required List<StudyBookmark> bookmarks,
  required List<PeerScholar> peers,
  required List<SocialPost> posts,
  required List<StudyGroup> groups,
  DateTime? now,
}) {
  final current = now ?? DateTime.now();
  final taskSummary = calculateTaskSummary(tasks);

  final priorityOrder = [
    (priority: TaskPriority.high, label: 'Urgent'),
    (priority: TaskPriority.medium, label: 'Medium'),
    (priority: TaskPriority.low, label: 'Low'),
  ];

  final priorityBreakdown = priorityOrder.map((item) {
    final matching = tasks.where((t) => t.priority == item.priority).toList();
    final completed = matching.where((t) => t.completed).length;
    return PriorityBreakdownItem(
      priority: item.priority,
      label: item.label,
      completed: completed,
      pending: matching.length - completed,
      total: matching.length,
    );
  }).toList();

  final userLevel = profile.studyLevel ?? StudyLevel.al;
  final chosenIds = profile.selectedSubjects.toSet();
  final subjectMap = <String, SubjectAnalyticsItem>{};

  for (final subjectId in chosenIds) {
    final matches = _allSubjects.where((s) => s.id == subjectId);
    if (matches.isEmpty) continue;
    final meta = matches.first;
    final key = _normalizeSubjectKey(meta.name);
    subjectMap[key] = SubjectAnalyticsItem(
      subjectId: meta.id,
      subjectName: meta.name,
      studyLevel: meta.level,
      isChosen: true,
    );
  }

  for (final task in tasks) {
    final cleanName = task.subject.trim().isEmpty ? 'General' : task.subject.trim();
    final key = _normalizeSubjectKey(cleanName);
    final matches = _allSubjects.where((s) => _normalizeSubjectKey(s.name) == key);
    final meta = matches.isNotEmpty ? matches.first : null;
    final existing = subjectMap[key] ??
        SubjectAnalyticsItem(
          subjectId: meta?.id,
          subjectName: meta?.name ?? cleanName,
          studyLevel: meta?.level ?? userLevel,
          isChosen: meta != null && chosenIds.contains(meta.id),
        );
    existing.tasksTotal += 1;
    if (task.completed) {
      existing.tasksCompleted += 1;
    } else {
      existing.tasksPending += 1;
    }
    subjectMap[key] = existing;
  }

  for (final slot in timetable.values) {
    final cleanName = slot.subject.trim();
    if (cleanName.isEmpty || isRoutineOrBreakSlot(slot)) continue;
    final key = _normalizeSubjectKey(cleanName);
    final entry = subjectMap[key];
    if (entry != null) {
      entry.scheduledHours += 1;
    } else {
      final matches = _allSubjects.where((s) => _normalizeSubjectKey(s.name) == key);
      final meta = matches.isNotEmpty ? matches.first : null;
      subjectMap[key] = SubjectAnalyticsItem(
        subjectId: meta?.id,
        subjectName: meta?.name ?? cleanName,
        studyLevel: meta?.level ?? userLevel,
        isChosen: meta != null && chosenIds.contains(meta.id),
        scheduledHours: 1,
      );
    }
  }

  for (final res in resources) {
    final keyByName = _normalizeSubjectKey(res.subjectName);
    var entry = subjectMap[keyByName];
    entry ??= subjectMap.values.where((i) => i.subjectId == res.subjectId).firstOrNull;
    if (entry != null) {
      entry.resourcesCount += 1;
    }
  }

  final subjectAnalytics = subjectMap.values.toList()
    ..forEach((item) {
      item.completionPct =
          item.tasksTotal == 0 ? 0 : ((item.tasksCompleted / item.tasksTotal) * 100).round();
    })
    ..sort((a, b) {
      if (a.isChosen != b.isChosen) return a.isChosen ? -1 : 1;
      if (b.tasksTotal != a.tasksTotal) return b.tasksTotal.compareTo(a.tasksTotal);
      if (b.scheduledHours != a.scheduledHours) return b.scheduledHours.compareTo(a.scheduledHours);
      return b.resourcesCount.compareTo(a.resourcesCount);
    });
  final topSubjectAnalytics = subjectAnalytics.take(6).toList();

  // Weekly rhythm Mon-Sun
  final offsetFromMonday = current.weekday - DateTime.monday;
  final monday = DateTime(current.year, current.month, current.day - offsetFromMonday);
  final slotList = timetable.values.toList();

  final weeklyRhythm = List.generate(_weekdays.length, (idx) {
    final wd = _weekdays[idx];
    final targetDateKey = _getLocalDateKey(DateTime(monday.year, monday.month, monday.day + idx));
    final plannedHours = slotList
        .where(
          (s) =>
              s.day == wd.code &&
              s.subject.trim().isNotEmpty &&
              !isRoutineOrBreakSlot(s),
        )
        .length;

    var tasksCreated = 0;
    var tasksCompleted = 0;
    for (final task in tasks) {
      final parsed = DateTime.tryParse(task.createdAt);
      if (parsed == null) continue;
      if (_getLocalDateKey(parsed.toLocal()) == targetDateKey) {
        tasksCreated += 1;
        if (task.completed) tasksCompleted += 1;
      }
    }

    return WeeklyRhythmDay(
      dayCode: wd.code,
      label: wd.label,
      isToday: wd.weekday == current.weekday,
      plannedHours: plannedHours,
      tasksCreated: tasksCreated,
      tasksCompleted: tasksCompleted,
    );
  });

  final totalWeeklyPlannedHours =
      weeklyRhythm.fold<int>(0, (sum, d) => sum + d.plannedHours);

  // Focus milestone & leaderboard rank
  final focusMilestone = computeFocusMilestone(profile.totalStudyMinutes);
  final fullBoard = buildStudyLeaderboard(profile, peers, limit: max(peers.length + 1, 50));
  final userIdx = fullBoard.indexWhere((e) => e.isCurrentUser);
  final userRank = userIdx >= 0 ? fullBoard[userIdx].rank : 1;
  final peerAhead = userIdx > 0 ? fullBoard[userIdx - 1] : null;
  final minutesBehindNext = peerAhead != null
      ? max(1, peerAhead.totalStudyMinutes - profile.totalStudyMinutes)
      : 0;

  var windowEntries = fullBoard.take(5).toList();
  if (userIdx >= 5) {
    final start = max(0, userIdx - 2);
    windowEntries = fullBoard.skip(start).take(5).toList();
  }

  final rankComparison = RankComparisonInfo(
    userRank: userRank,
    totalRanked: fullBoard.length,
    nextPeerName: peerAhead != null ? peerAhead.displayName.split(' ').first : null,
    minutesBehindNext: minutesBehindNext,
    topPeers: windowEntries
        .map((e) => RankComparisonPeer(
              uid: e.uid,
              name: e.isCurrentUser ? 'You' : e.displayName.split(' ').first,
              minutes: e.totalStudyMinutes,
              isCurrentUser: e.isCurrentUser,
              rank: e.rank,
            ))
        .toList(),
  );

  final userNotesCount = resources.where((r) => r.ownerId == profile.uid).length;
  final userPosts = posts.where((p) => p.userId == profile.uid).toList();
  final userPostsCount = userPosts.length;
  final userPostLikes = userPosts.fold<int>(0, (sum, p) => sum + p.likes.length);

  final urgentTask = tasks.where((t) => !t.completed && t.priority == TaskPriority.high).firstOrNull;
  final nextPendingTask = urgentTask ?? tasks.where((t) => !t.completed).firstOrNull;
  final untouchedChosenSubject = topSubjectAnalytics
      .where((s) => s.isChosen && s.tasksTotal == 0 && s.scheduledHours == 0)
      .firstOrNull;
  final todayObj = weeklyRhythm.where((d) => d.isToday).firstOrNull;

  late final NextStudyMove nextStudyMove;
  if (urgentTask != null) {
    nextStudyMove = NextStudyMove(
      headline: 'Finish urgent ${urgentTask.subject} task',
      reason: '"${urgentTask.text}" — clearing high-priority items first accelerates your completion score.',
      ctaLabel: 'Start 25m Focus',
      target: NavTab.timer,
    );
  } else if (profile.totalStudyMinutes == 0) {
    nextStudyMove = NextStudyMove(
      headline: 'Log your first 25m Pomodoro session',
      reason: peerAhead != null && minutesBehindNext <= 60
          ? 'Only ${minutesBehindNext}m behind ${peerAhead.displayName.split(' ').first} on the Scholar Rank chart.'
          : 'Complete one focused session to start climbing your Focus Milestone and Scholar Rank.',
      ctaLabel: 'Launch Focus Timer',
      target: NavTab.timer,
    );
  } else if (untouchedChosenSubject != null) {
    nextStudyMove = NextStudyMove(
      headline: 'Give ${untouchedChosenSubject.subjectName} some study time',
      reason: '${untouchedChosenSubject.resourcesCount} study material${untouchedChosenSubject.resourcesCount == 1 ? '' : 's'} ready in your library, with 0 tasks logged yet.',
      ctaLabel: 'Open ${untouchedChosenSubject.subjectName}',
      target: NavTab.studies,
      studyLevel: untouchedChosenSubject.studyLevel,
      subjectId: untouchedChosenSubject.subjectId,
    );
  } else if (nextPendingTask != null) {
    nextStudyMove = NextStudyMove(
      headline: 'Keep momentum on ${nextPendingTask.subject}',
      reason: '${taskSummary.pending} pending task${taskSummary.pending == 1 ? '' : 's'} left — knock out "${nextPendingTask.text}" next.',
      ctaLabel: 'Start Focus Session',
      target: NavTab.timer,
    );
  } else if (todayObj != null && todayObj.plannedHours > 0) {
    nextStudyMove = NextStudyMove(
      headline: 'You have ${todayObj.plannedHours}h scheduled today',
      reason: peerAhead != null
          ? 'Just ${minutesBehindNext}m more focus puts you ahead of ${peerAhead.displayName.split(' ').first}.'
          : 'You are #1 in your study circle with ${profile.streakDays} day streak.',
      ctaLabel: 'Start Focus Timer',
      target: NavTab.timer,
    );
  } else {
    nextStudyMove = NextStudyMove(
      headline: 'Plan your next revision sprint',
      reason: peerAhead != null
          ? 'You\'re ${minutesBehindNext}m behind ${peerAhead.displayName.split(' ').first} — add a task or start a focus block.'
          : 'All tasks complete! Keep your ${profile.streakDays}-day streak alive with a quick revision session.',
      ctaLabel: 'Start Focus Timer',
      target: NavTab.timer,
    );
  }

  return StudyProgressSnapshot(
    taskSummary: taskSummary,
    priorityBreakdown: priorityBreakdown,
    subjectAnalytics: topSubjectAnalytics,
    weeklyRhythm: weeklyRhythm,
    focusMilestone: focusMilestone,
    rankComparison: rankComparison,
    userNotesCount: userNotesCount,
    userPostsCount: userPostsCount,
    userPostLikes: userPostLikes,
    bookmarksCount: bookmarks.length,
    groupsCount: groups.length,
    totalWeeklyPlannedHours: totalWeeklyPlannedHours,
    nextStudyMove: nextStudyMove,
  );
}
