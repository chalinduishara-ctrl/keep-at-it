import 'dart:math';

import '../data/seed_data.dart';
import '../models/edux_models.dart';

enum PreferredStudyTime { earlyBird, afternoon, nightOwl, balanced }

enum StudyPacing { gentle, balanced, sprint }

enum SubjectPriorityLevel { weak, normal, strong }

class ExtraClassInput {
  final String id;
  final String subject;
  final String day;
  final int startHour;
  final int durationHours;

  const ExtraClassInput({
    required this.id,
    required this.subject,
    required this.day,
    required this.startHour,
    this.durationHours = 2,
  });
}

class SubjectPreferenceInput {
  final String subject;
  final SubjectPriorityLevel priority;

  const SubjectPreferenceInput({
    required this.subject,
    required this.priority,
  });
}

class SmartTimetableConfig {
  final int wakeHour;
  final int sleepHour;
  final int breakfastHour;
  final int lunchHour;
  final int dinnerHour;
  final bool hasSchool;
  final int schoolStartHour;
  final int schoolEndHour;
  final List<ExtraClassInput> classes;
  final PreferredStudyTime preferredTime;
  final StudyPacing pacing;
  final int weekdayStudyHours;
  final int weekendStudyHours;
  final String examName;
  final int daysUntilExam;
  final List<SubjectPreferenceInput> subjectPreferences;
  final bool prioritizePendingTasks;

  const SmartTimetableConfig({
    required this.wakeHour,
    required this.sleepHour,
    required this.breakfastHour,
    required this.lunchHour,
    required this.dinnerHour,
    required this.hasSchool,
    required this.schoolStartHour,
    required this.schoolEndHour,
    required this.classes,
    required this.preferredTime,
    required this.pacing,
    required this.weekdayStudyHours,
    required this.weekendStudyHours,
    required this.examName,
    required this.daysUntilExam,
    required this.subjectPreferences,
    required this.prioritizePendingTasks,
  });
}

class SmartTimetableSummary {
  final int totalStudyHours;
  final int totalRechargeBreaks;
  final int totalRoutineHours;
  final int totalScheduledSlots;
  final double dailyAverageStudyHours;
  final Map<String, int> subjectHours;
  final String examPhaseLabel;
  final String examStrategy;
  final String coachNote;

  const SmartTimetableSummary({
    required this.totalStudyHours,
    required this.totalRechargeBreaks,
    required this.totalRoutineHours,
    required this.totalScheduledSlots,
    required this.dailyAverageStudyHours,
    required this.subjectHours,
    required this.examPhaseLabel,
    required this.examStrategy,
    required this.coachNote,
  });
}

class SmartTimetableResult {
  final Map<String, TimetableSlot> slots;
  final SmartTimetableSummary summary;

  const SmartTimetableResult({
    required this.slots,
    required this.summary,
  });
}

const List<String> timetableDays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const Set<String> _weekdaysSet = {'MON', 'TUE', 'WED', 'THU', 'FRI'};
const int minTimetableHour = 5;
const int maxTimetableHour = 22;
const int maxFirestoreTimetableSlots = 96;

List<String> resolveUserSubjectNames(
  StudyLevel? studyLevel,
  List<String>? selectedSubjectIds,
) {
  final level = studyLevel == StudyLevel.ol ? StudyLevel.ol : StudyLevel.al;
  final catalog = level == StudyLevel.ol ? olSubjects : alSubjects;
  final allCatalog = [...alSubjects, ...olSubjects];
  final fallbackIds =
      level == StudyLevel.ol ? defaultOlSubjectIds : alStreamOptions.first.defaultSubjectIds;
  final ids =
      (selectedSubjectIds != null && selectedSubjectIds.isNotEmpty)
          ? selectedSubjectIds
          : fallbackIds;

  final resolved = <String>[];
  for (final id in ids) {
    final match = catalog.where((s) => s.id == id).firstOrNull ??
        allCatalog.where((s) => s.id == id).firstOrNull;
    if (match != null && !resolved.contains(match.name)) {
      resolved.add(match.name);
    }
  }
  if (resolved.isEmpty) {
    return level == StudyLevel.ol
        ? ['Mathematics', 'Science', 'English Language', 'ICT']
        : ['Combined Maths', 'Physics', 'Chemistry'];
  }
  return resolved.take(8).toList();
}

SmartTimetableConfig createDefaultSmartTimetableConfig(
  StudyLevel? studyLevel,
  List<String>? selectedSubjectIds,
) {
  final subjects = resolveUserSubjectNames(studyLevel, selectedSubjectIds);
  final examName =
      studyLevel == StudyLevel.ol ? 'G.C.E. O/L Term Exam' : 'G.C.E. A/L Term Exam';
  return SmartTimetableConfig(
    wakeHour: 6,
    sleepHour: 22,
    breakfastHour: 7,
    lunchHour: 14,
    dinnerHour: 20,
    hasSchool: true,
    schoolStartHour: 8,
    schoolEndHour: 13,
    classes: const [],
    preferredTime: PreferredStudyTime.balanced,
    pacing: StudyPacing.balanced,
    weekdayStudyHours: 3,
    weekendStudyHours: 5,
    examName: examName,
    daysUntilExam: 30,
    subjectPreferences: [
      for (var i = 0; i < subjects.length; i++)
        SubjectPreferenceInput(
          subject: subjects[i],
          priority: i == 0 ? SubjectPriorityLevel.weak : SubjectPriorityLevel.normal,
        ),
    ],
    prioritizePendingTasks: true,
  );
}

int _clampHour(int hour, [int minH = minTimetableHour, int maxH = maxTimetableHour]) {
  return max(minH, min(maxH, hour));
}

String _formatHour(int hour) => '${_clampHour(hour, 0, 23).toString().padLeft(2, '0')}:00';

String _pickSubjectColor(String subject, SubjectPriorityLevel priority) {
  if (priority == SubjectPriorityLevel.weak) return 'rose';
  const palette = ['indigo', 'sky', 'emerald', 'amber'];
  var hash = 0;
  for (final code in subject.codeUnits) {
    hash = (hash * 31 + code) % 997;
  }
  return palette[hash.abs() % palette.length];
}

int _getPreferredTimeBoost(int hour, PreferredStudyTime pref, bool isWeekend) {
  switch (pref) {
    case PreferredStudyTime.earlyBird:
      if (hour >= 5 && hour <= 7) return 46;
      if (hour >= 8 && hour <= 11 && isWeekend) return 32;
      if (hour >= 16 && hour <= 19) return 18;
      if (hour >= 21) return -36;
      return 6;
    case PreferredStudyTime.afternoon:
      if (hour >= 15 && hour <= 18) return 40;
      if (hour >= 9 && hour <= 12 && isWeekend) return 30;
      if (hour <= 6) return -28;
      if (hour >= 21) return -14;
      return 10;
    case PreferredStudyTime.nightOwl:
      if (hour >= 19 && hour <= 22) return 46;
      if (hour >= 16 && hour <= 18) return 22;
      if (hour <= 6) return -42;
      if (hour == 7) return -18;
      return 8;
    case PreferredStudyTime.balanced:
      if (hour >= 6 && hour <= 7) return 24;
      if (hour >= 9 && hour <= 11 && isWeekend) return 36;
      if (hour >= 16 && hour <= 19) return 32;
      if (hour == 20 || hour == 21) return 14;
      if (hour <= 5) return -12;
      return 8;
  }
}

({String mode, String label, String strategy}) _getExamPhase(int daysUntilExam) {
  final days = max(1, daysUntilExam);
  if (days <= 14) {
    return (
      mode: 'sprint',
      label: 'Final Sprint (${days}d left)',
      strategy:
          'Prioritizes timed past papers, rapid formula recall, and weak-subject rescue without late-night burnout.',
    );
  }
  if (days <= 45) {
    return (
      mode: 'prep',
      label: 'Exam Prep (${days}d left)',
      strategy:
          'Balances concept reinforcement with structured past-paper drills and active spaced repetition.',
    );
  }
  return (
    mode: 'foundation',
    label: 'Deep Mastery (${days}d left)',
    strategy:
        'Builds steady syllabus mastery across weekdays with longer problem-solving & review blocks on weekends.',
  );
}

String _buildStudyModeLabel(
  SubjectPriorityLevel priority,
  String examMode,
  bool isWeekend,
  int pendingTaskCount,
  String day,
  int hour,
) {
  if (day == 'SUN' && hour >= 16 && examMode != 'foundation') {
    return 'Weekly Mock & Review';
  }
  if (pendingTaskCount > 0 && (hour.isEven || priority == SubjectPriorityLevel.weak)) {
    return examMode == 'sprint' ? 'Target Task & Past Paper' : 'Task & Topic Practice';
  }
  if (examMode == 'sprint') {
    if (priority == SubjectPriorityLevel.weak) return 'Weak Topic Paper Drill';
    return isWeekend ? 'Full Timed Paper' : 'Past Paper Recall';
  }
  if (examMode == 'prep') {
    if (priority == SubjectPriorityLevel.weak) return 'Guided Concept Boost';
    return isWeekend ? 'Structured Q Practice' : 'Active Recall Notes';
  }
  if (priority == SubjectPriorityLevel.weak) return 'Concept Foundation';
  return isWeekend ? 'Deep Problem Solving' : 'Concept & Summary';
}

class _SubjectProfile {
  final String subject;
  final SubjectPriorityLevel priority;
  final int pendingCount;
  final double weight;
  int assignedHours = 0;

  _SubjectProfile({
    required this.subject,
    required this.priority,
    required this.pendingCount,
    required this.weight,
  });
}

SmartTimetableResult generateSmartTimetable(
  SmartTimetableConfig config, [
  List<StudyTask> tasks = const [],
]) {
  final wakeHour = _clampHour(config.wakeHour, minTimetableHour, 10);
  final sleepHour = _clampHour(config.sleepHour, max(wakeHour + 8, 19), maxTimetableHour + 1);
  final lastActiveHour = min(maxTimetableHour, sleepHour - 1);

  final hasSchool = config.hasSchool;
  final schoolStartHour = _clampHour(config.schoolStartHour, 6, 11);
  final schoolEndHour = _clampHour(config.schoolEndHour, schoolStartHour + 2, 16);

  final breakfastHour = _clampHour(config.breakfastHour, wakeHour, 11);
  final lunchHour = _clampHour(config.lunchHour, 11, 16);
  final dinnerHour = _clampHour(config.dinnerHour, 17, lastActiveHour);

  final maxConsecutiveStudy = config.pacing == StudyPacing.gentle
      ? 1
      : config.pacing == StudyPacing.sprint
          ? (config.daysUntilExam <= 21 ? 3 : 2)
          : 2;

  final weekdayGoal = max(1, min(7, config.weekdayStudyHours));
  final weekendGoal = max(1, min(9, config.weekendStudyHours));
  final examPhase = _getExamPhase(config.daysUntilExam);

  final subjectPrefs = config.subjectPreferences
      .where((s) => s.subject.trim().isNotEmpty)
      .map((s) {
        final trimmed = s.subject.trim();
        return SubjectPreferenceInput(
          subject: trimmed.length > 56 ? trimmed.substring(0, 56) : trimmed,
          priority: s.priority,
        );
      })
      .toList();

  if (subjectPrefs.isEmpty) {
    subjectPrefs.addAll(const [
      SubjectPreferenceInput(subject: 'Mathematics', priority: SubjectPriorityLevel.weak),
      SubjectPreferenceInput(subject: 'Science', priority: SubjectPriorityLevel.normal),
      SubjectPreferenceInput(subject: 'English Language', priority: SubjectPriorityLevel.normal),
    ]);
  }

  final pendingBySubject = <String, ({int total, int high})>{};
  if (config.prioritizePendingTasks) {
    for (final t in tasks) {
      if (t.completed) continue;
      final key = t.subject.trim().toLowerCase();
      if (key.isEmpty) continue;
      final prev = pendingBySubject[key] ?? (total: 0, high: 0);
      pendingBySubject[key] = (
        total: prev.total + 1,
        high: prev.high + (t.priority == TaskPriority.high ? 1 : 0),
      );
    }
  }

  final subjectProfiles = subjectPrefs.map((pref) {
    final key = pref.subject.toLowerCase();
    final taskStats = pendingBySubject[key] ?? (total: 0, high: 0);
    final baseWeight = pref.priority == SubjectPriorityLevel.weak
        ? 3.2
        : pref.priority == SubjectPriorityLevel.normal
            ? 1.85
            : 1.05;
    final examBoost =
        (examPhase.mode == 'sprint' && pref.priority == SubjectPriorityLevel.weak) ? 1.35 : 1.0;
    final taskBoost = min(1.5, taskStats.high * 0.55 + taskStats.total * 0.2);
    return _SubjectProfile(
      subject: pref.subject,
      priority: pref.priority,
      pendingCount: taskStats.total,
      weight: (baseWeight + taskBoost) * examBoost,
    );
  }).toList();

  final slots = <String, TimetableSlot>{};
  final lockedKind = <String, String>{};

  void putSlot(
    String day,
    int hour,
    String subject,
    String room,
    String color, [
    String? kind,
  ]) {
    if (hour < minTimetableHour || hour > maxTimetableHour) return;
    final id = '$day-$hour';
    slots[id] = TimetableSlot(
      id: id,
      day: day,
      hour: hour,
      subject: subject,
      room: room,
      timeLabel: _formatHour(hour),
      color: color,
    );
    if (kind != null) lockedKind[id] = kind;
  }

  // 1. Fixed Tuition / Extra Classes
  for (final cls in config.classes) {
    final cleanTitle = cls.subject.trim();
    if (cleanTitle.isEmpty) continue;
    final title = cleanTitle.length > 56 ? cleanTitle.substring(0, 56) : cleanTitle;
    final start = _clampHour(cls.startHour);
    final dur = max(1, min(4, cls.durationHours));
    for (var offset = 0; offset < dur; offset++) {
      final h = start + offset;
      if (h > maxTimetableHour) break;
      putSlot(cls.day, h, title, 'Tuition Class', 'indigo', 'class');
    }
  }

  // 2. Daily School & Meal Anchors
  for (final day in timetableDays) {
    final isWeekday = _weekdaysSet.contains(day);
    if (hasSchool && isWeekday) {
      for (var h = schoolStartHour; h < schoolEndHour; h++) {
        final id = '$day-$h';
        if (!lockedKind.containsKey(id)) {
          putSlot(day, h, 'School Classes', 'School Routine', 'sky', 'school');
        }
      }
    }

    var effectiveBreakfast = breakfastHour;
    if (hasSchool &&
        isWeekday &&
        effectiveBreakfast >= schoolStartHour &&
        effectiveBreakfast < schoolEndHour) {
      effectiveBreakfast = max(minTimetableHour, schoolStartHour - 1);
    }
    if (!lockedKind.containsKey('$day-$effectiveBreakfast')) {
      putSlot(day, effectiveBreakfast, 'Breakfast & Prep', 'Meal Break', 'amber', 'meal');
    }

    var effectiveLunch = lunchHour;
    if (hasSchool &&
        isWeekday &&
        effectiveLunch >= schoolStartHour &&
        effectiveLunch < schoolEndHour) {
      effectiveLunch = min(maxTimetableHour, schoolEndHour);
    }
    if (!lockedKind.containsKey('$day-$effectiveLunch')) {
      putSlot(day, effectiveLunch, 'Lunch & Unwind', 'Meal Break', 'amber', 'meal');
    }

    if (!lockedKind.containsKey('$day-$dinnerHour')) {
      putSlot(day, dinnerHour, 'Dinner & Family', 'Meal Break', 'amber', 'meal');
    }
  }

  final fixedSlotCount = slots.length;
  var remainingBudget = max(7, maxFirestoreTimetableSlots - fixedSlotCount);

  final studySlotsByDay = <String, Map<int, String>>{
    for (final d in timetableDays) d: <int, String>{},
  };
  final subjectDayCount = <String, int>{};

  int countConsecutiveStudyIfPlaced(String day, Map<int, String> dayMap, int hour) {
    var run = 1;
    var h = hour - 1;
    while (h >= wakeHour) {
      final k = lockedKind['$day-$h'];
      if (dayMap.containsKey(h) || k == 'class') {
        run += 1;
        h -= 1;
      } else {
        break;
      }
    }
    h = hour + 1;
    while (h <= lastActiveHour) {
      final k = lockedKind['$day-$h'];
      if (dayMap.containsKey(h) || k == 'class') {
        run += 1;
        h += 1;
      } else {
        break;
      }
    }
    return run;
  }

  final dailyTargets = <String, int>{
    for (final day in timetableDays)
      day: _weekdaysSet.contains(day) ? weekdayGoal : weekendGoal,
  };

  var assignedAnyInRound = true;
  while (assignedAnyInRound && remainingBudget > 0) {
    assignedAnyInRound = false;

    for (final day in timetableDays) {
      if (remainingBudget <= 0) break;
      final dayMap = studySlotsByDay[day]!;
      final target = dailyTargets[day]!;
      if (dayMap.length >= target) continue;

      final isWeekend = !_weekdaysSet.contains(day);
      final candidates = <({int hour, int score})>[];

      for (var h = wakeHour; h <= lastActiveHour; h++) {
        final id = '$day-$h';
        if (slots.containsKey(id)) continue;

        final projectedRun = countConsecutiveStudyIfPlaced(day, dayMap, h);
        if (projectedRun > maxConsecutiveStudy) continue;

        var score = _getPreferredTimeBoost(h, config.preferredTime, isWeekend);
        if (!isWeekend && hasSchool && h == schoolEndHour) score -= 18;
        if (day == 'SUN' && h >= 16 && h <= 19) score += 12;
        if (config.pacing == StudyPacing.gentle &&
            (dayMap.containsKey(h - 1) || dayMap.containsKey(h + 1))) {
          score -= 40;
        }
        candidates.add((hour: h, score: score));
      }

      if (candidates.isEmpty) continue;
      candidates.sort((a, b) {
        final cmp = b.score.compareTo(a.score);
        return cmp != 0 ? cmp : a.hour.compareTo(b.hour);
      });
      final bestHour = candidates.first.hour;

      final prevHourSubject = dayMap[bestHour - 1];
      final nextHourSubject = dayMap[bestHour + 1];

      final totalAssigned =
          subjectProfiles.fold<int>(0, (acc, s) => acc + s.assignedHours) + 1;
      final totalWeight =
          subjectProfiles.fold<double>(0, (acc, s) => acc + s.weight);

      var chosen = subjectProfiles.first;
      var bestSubjectScore = double.negativeInfinity;

      for (final sp in subjectProfiles) {
        final targetShare = sp.weight / totalWeight;
        final actualShare = sp.assignedHours / totalAssigned;
        var subScore = (targetShare - actualShare) * 100 + sp.weight * 4;

        final countToday = subjectDayCount['$day:${sp.subject}'] ?? 0;
        if (countToday >= 2 && subjectProfiles.length > 1) {
          subScore -= 45;
        } else if (countToday == 1 && subjectProfiles.length > 2) {
          subScore -= 14;
        }

        if ((sp.subject == prevHourSubject || sp.subject == nextHourSubject) &&
            subjectProfiles.length > 1) {
          subScore -= 60;
        }

        if (subScore > bestSubjectScore) {
          bestSubjectScore = subScore;
          chosen = sp;
        }
      }

      final modeLabel = _buildStudyModeLabel(
        chosen.priority,
        examPhase.mode,
        isWeekend,
        chosen.pendingCount,
        day,
        bestHour,
      );

      putSlot(
        day,
        bestHour,
        chosen.subject,
        modeLabel,
        _pickSubjectColor(chosen.subject, chosen.priority),
      );
      dayMap[bestHour] = chosen.subject;
      chosen.assignedHours += 1;
      subjectDayCount['$day:${chosen.subject}'] =
          (subjectDayCount['$day:${chosen.subject}'] ?? 0) + 1;
      remainingBudget -= 1;
      assignedAnyInRound = true;
    }
  }

  // 4. Recharge & Hobby Breaks
  var totalRechargeBreaks = 0;
  for (final day in timetableDays) {
    if (remainingBudget <= 0) break;
    final dayMap = studySlotsByDay[day]!;
    final sortedHours = dayMap.keys.toList()..sort();

    for (var i = 0; i < sortedHours.length; i++) {
      if (remainingBudget <= 0) break;
      final h = sortedHours[i];
      final nextHour = h + 1;
      final isRunEnd = !dayMap.containsKey(nextHour);
      final runLength =
          dayMap.containsKey(h - 1) ? (dayMap.containsKey(h - 2) ? 3 : 2) : 1;
      final shouldAddBreak = isRunEnd &&
          nextHour <= lastActiveHour &&
          !slots.containsKey('$day-$nextHour') &&
          (runLength >= maxConsecutiveStudy ||
              (config.pacing == StudyPacing.gentle && i == 0));

      if (shouldAddBreak) {
        putSlot(
          day,
          nextHour,
          'Recharge & Hobby Break',
          'Recharge Break',
          'emerald',
          'break',
        );
        remainingBudget -= 1;
        totalRechargeBreaks += 1;
      }
    }
  }

  final subjectHours = <String, int>{};
  var totalStudyHours = 0;
  var totalRoutineHours = 0;

  for (final slot in slots.values) {
    final kind = lockedKind[slot.id];
    if (kind == 'meal' || kind == 'school' || kind == 'break') {
      totalRoutineHours += 1;
    } else {
      totalStudyHours += 1;
      subjectHours[slot.subject] = (subjectHours[slot.subject] ?? 0) + 1;
    }
  }

  final weakSubjects = subjectProfiles
      .where((s) => s.priority == SubjectPriorityLevel.weak)
      .map((s) => s.subject)
      .toList();

  final examLabel = config.examName.trim().isNotEmpty ? config.examName.trim() : 'your exam';
  final coachNote = weakSubjects.isNotEmpty
      ? 'Protected your meals & ${maxConsecutiveStudy}h anti-burnout cap while boosting ${weakSubjects.take(2).join(' & ')} ahead of $examLabel.'
      : 'Balanced ${totalStudyHours}h of focused study & classes with $totalRechargeBreaks recharge breaks so you stay consistent without burnout.';

  return SmartTimetableResult(
    slots: slots,
    summary: SmartTimetableSummary(
      totalStudyHours: totalStudyHours,
      totalRechargeBreaks: totalRechargeBreaks,
      totalRoutineHours: totalRoutineHours,
      totalScheduledSlots: slots.length,
      dailyAverageStudyHours: ((totalStudyHours / 7) * 10).round() / 10,
      subjectHours: subjectHours,
      examPhaseLabel: examPhase.label,
      examStrategy: examPhase.strategy,
      coachNote: coachNote,
    ),
  );
}
