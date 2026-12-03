import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/study_progress_analytics.dart';
import '../utils/study_stats.dart';
import 'edux_ui.dart';

class StudyProgressHub extends StatefulWidget {
  final UserProfile profile;
  final StudyProgressSnapshot snapshot;
  final ValueChanged<NavTab> onNavigate;
  final void Function(StudyLevel level, String? subjectId) onQuickOpenStudies;

  const StudyProgressHub({
    super.key,
    required this.profile,
    required this.snapshot,
    required this.onNavigate,
    required this.onQuickOpenStudies,
  });

  @override
  State<StudyProgressHub> createState() => _StudyProgressHubState();
}

class _StudyProgressHubState extends State<StudyProgressHub> {
  late int _selectedDayIndex;

  @override
  void initState() {
    super.initState();
    final idx = widget.snapshot.weeklyRhythm.indexWhere((d) => d.isToday);
    _selectedDayIndex = idx >= 0 ? idx : 0;
  }

  void _handleNextMove() {
    final m = widget.snapshot.nextStudyMove;
    if (m.target == NavTab.studies && m.studyLevel != null) {
      widget.onQuickOpenStudies(m.studyLevel!, m.subjectId);
    } else {
      widget.onNavigate(m.target);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenW = MediaQuery.sizeOf(context).width;
    final cardPad = EduxResponsive.cardPadding(screenW);
    final snap = widget.snapshot;
    final activeDay = snap.weeklyRhythm[_selectedDayIndex.clamp(0, snap.weeklyRhythm.length - 1)];

    var maxWeekly = 2;
    for (final d in snap.weeklyRhythm) {
      maxWeekly = math.max(maxWeekly, math.max(d.plannedHours, d.tasksCreated));
    }

    var maxPeerMinutes = 30;
    for (final p in snap.rankComparison.topPeers) {
      maxPeerMinutes = math.max(maxPeerMinutes, p.minutes);
    }

    return GlassSurface(
      borderRadius: 24,
      padding: EdgeInsets.all(cardPad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Header + Start Focus CTA
          LayoutBuilder(
            builder: (context, constraints) {
              final narrow = constraints.maxWidth < 560;
              final headerIdentity = Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: isDark ? EduxColors.sky500.withOpacity(0.20) : EduxColors.sky100,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isDark ? EduxColors.sky400.withOpacity(0.32) : EduxColors.sky200,
                      ),
                    ),
                    child: Icon(
                      Icons.track_changes_rounded,
                      size: 20,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Your Study Progress',
                          style: EduxText.display(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                        Text(
                          'Live insights across timer, tasks, timetable, subjects & scholar rank',
                          style: EduxText.body(
                            fontSize: 12.5,
                            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              );

              final focusBtn = EduxPrimaryButton(
                onPressed: () => widget.onNavigate(NavTab.timer),
                icon: Icons.timer_outlined,
                label: 'Start Focus Session',
                fullWidth: constraints.maxWidth < 340,
                height: 44,
              );

              if (narrow) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    headerIdentity,
                    const SizedBox(height: 12),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: focusBtn,
                    ),
                  ],
                );
              }

              return Row(
                children: [
                  Expanded(child: headerIdentity),
                  const SizedBox(width: 12),
                  focusBtn,
                ],
              );
            },
          ),

          const SizedBox(height: 14),
          Divider(
            height: 1,
            color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.7),
          ),
          const SizedBox(height: 14),

          // Recommended Next Study Move Strip
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: isDark
                    ? EduxColors.sky400.withOpacity(0.28)
                    : EduxColors.sky200.withOpacity(0.85),
              ),
              gradient: LinearGradient(
                colors: isDark
                    ? [
                        const Color(0xFF082F49).withOpacity(0.55),
                        EduxColors.slate900.withOpacity(0.70),
                        const Color(0xFF064E3B).withOpacity(0.40),
                      ]
                    : [
                        EduxColors.sky100.withOpacity(0.85),
                        EduxColors.sky50.withOpacity(0.90),
                        const Color(0xFFECFDF5).withOpacity(0.75),
                      ],
              ),
            ),
            child: LayoutBuilder(
              builder: (context, c) {
                final narrow = c.maxWidth < 520;
                final textCol = Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.trending_up_rounded,
                          size: 14,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'Recommended Next Study Move',
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.body(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      snap.nextStudyMove.headline,
                      style: EduxText.display(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      snap.nextStudyMove.reason,
                      style: EduxText.body(
                        fontSize: 12,
                        color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                        height: 1.4,
                      ),
                    ),
                  ],
                );

                final btn = OutlinedButton(
                  onPressed: _handleNextMove,
                  style: OutlinedButton.styleFrom(
                    backgroundColor: isDark ? EduxColors.slate800.withOpacity(0.9) : Colors.white,
                    foregroundColor: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    side: BorderSide(
                      color: isDark ? EduxColors.sky400.withOpacity(0.38) : EduxColors.sky200,
                    ),
                    minimumSize: const Size(0, 44),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        snap.nextStudyMove.ctaLabel,
                        style: EduxText.body(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                      ),
                      const SizedBox(width: 6),
                      const Icon(Icons.arrow_forward_rounded, size: 16),
                    ],
                  ),
                );

                if (narrow) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      textCol,
                      const SizedBox(height: 12),
                      btn,
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: textCol),
                    const SizedBox(width: 14),
                    btn,
                  ],
                );
              },
            ),
          ),

          const SizedBox(height: 14),

          // 4 KPI Cards
          LayoutBuilder(
            builder: (context, c) {
              final cols = c.maxWidth >= 760
                  ? 4
                  : (c.maxWidth < 300 ? 1 : 2);
              final itemW = (c.maxWidth - (cols - 1) * 10) / cols;
              return Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  _KpiTile(
                    width: itemW,
                    icon: Icons.schedule_rounded,
                    iconColor: isDark ? EduxColors.sky400 : EduxColors.sky600,
                    label: 'Total Focus',
                    value: formatStudyHours(widget.profile.totalStudyMinutes),
                    sub: '${widget.profile.sessionsCompleted} session${widget.profile.sessionsCompleted == 1 ? '' : 's'} logged',
                  ),
                  _KpiTile(
                    width: itemW,
                    icon: Icons.local_fire_department_rounded,
                    iconColor: isDark ? EduxColors.amber400 : EduxColors.amber600,
                    label: 'Study Streak',
                    value: '${widget.profile.streakDays} ${widget.profile.streakDays == 1 ? 'day' : 'days'}',
                    sub: '${snap.totalWeeklyPlannedHours}h/wk in timetable',
                  ),
                  _KpiTile(
                    width: itemW,
                    icon: Icons.check_circle_outline_rounded,
                    iconColor: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                    label: 'Task Mastery',
                    value: '${snap.taskSummary.completionRate}%',
                    sub: '${snap.taskSummary.completed}/${snap.taskSummary.total} tasks completed',
                  ),
                  _KpiTile(
                    width: itemW,
                    icon: Icons.menu_book_rounded,
                    iconColor: isDark ? EduxColors.indigo400 : EduxColors.indigo600,
                    label: 'Notes & Circle',
                    value: '#${snap.rankComparison.userRank}',
                    sub: '${snap.userNotesCount} notes · ${snap.bookmarksCount} links · ${snap.groupsCount} groups',
                  ),
                ],
              );
            },
          ),

          const SizedBox(height: 16),

          // Charts Grid
          LayoutBuilder(
            builder: (context, c) {
              final twoCol = c.maxWidth >= 820;

              final donutCard = _AnalyticsCard(
                title: 'Task Completion & Priority',
                subtitle: 'Completed vs remaining workload',
                actionLabel: 'Tasks',
                onAction: () => widget.onNavigate(NavTab.tasks),
                child: LayoutBuilder(
                  builder: (context, cc) {
                    final stack = cc.maxWidth < 330;
                    final donut = SizedBox(
                      width: 118,
                      height: 118,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          CustomPaint(
                            size: const Size(118, 118),
                            painter: _DonutRingPainter(
                              fraction: snap.taskSummary.completionRate / 100.0,
                              trackColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                              fillColor: isDark ? EduxColors.emerald400 : const Color(0xFF10B981),
                            ),
                          ),
                          Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                '${snap.taskSummary.completionRate}%',
                                style: EduxText.mono(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                              Text(
                                '${snap.taskSummary.completed}/${snap.taskSummary.total}',
                                style: EduxText.mono(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    );

                    final bars = Column(
                      children: snap.priorityBreakdown.map((item) {
                        final pct = item.total > 0 ? item.completed / item.total : 0.0;
                        final barColor = item.priority == TaskPriority.high
                            ? (isDark ? EduxColors.rose400 : const Color(0xFFF43F5E))
                            : item.priority == TaskPriority.medium
                                ? (isDark ? EduxColors.sky400 : EduxColors.sky500)
                                : (isDark ? EduxColors.slate500 : EduxColors.slate400);
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Column(
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Flexible(
                                    child: Text(
                                      '${item.label} Priority',
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    '${item.completed}/${item.total} done',
                                    style: EduxText.mono(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 5),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(99),
                                child: LinearProgressIndicator(
                                  value: pct,
                                  minHeight: 7,
                                  backgroundColor: isDark ? EduxColors.slate800 : EduxColors.slate100,
                                  valueColor: AlwaysStoppedAnimation(barColor),
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    );

                    if (stack) {
                      return Column(
                        children: [donut, const SizedBox(height: 16), bars],
                      );
                    }
                    return Row(
                      children: [
                        donut,
                        const SizedBox(width: 18),
                        Expanded(child: bars),
                      ],
                    );
                  },
                ),
              );

              final weeklyCard = _AnalyticsCard(
                title: 'Weekly Study Rhythm (Mon – Sun)',
                subtitle: 'Scheduled study hours vs tasks logged · Tap any day',
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _LegendDot(
                      color: isDark ? EduxColors.sky400 : EduxColors.sky500,
                      label: 'Hrs',
                    ),
                    const SizedBox(width: 8),
                    _LegendDot(
                      color: isDark ? EduxColors.emerald400 : const Color(0xFF10B981),
                      label: 'Tasks',
                    ),
                  ],
                ),
                child: Column(
                  children: [
                    SizedBox(
                      height: 132,
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: List.generate(snap.weeklyRhythm.length, (idx) {
                          final day = snap.weeklyRhythm[idx];
                          final isSelected = idx == _selectedDayIndex;
                          final hrsH = day.plannedHours > 0
                              ? (day.plannedHours / maxWeekly).clamp(0.16, 1.0)
                              : 0.06;
                          final taskH = day.tasksCreated > 0
                              ? (day.tasksCreated / maxWeekly).clamp(0.16, 1.0)
                              : 0.06;

                          return Expanded(
                            child: GestureDetector(
                              onTap: () => setState(() => _selectedDayIndex = idx),
                              child: Container(
                                margin: const EdgeInsets.symmetric(horizontal: 2),
                                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(12),
                                  color: isSelected
                                      ? (isDark
                                          ? EduxColors.sky500.withOpacity(0.15)
                                          : EduxColors.sky50)
                                      : Colors.transparent,
                                  border: isSelected
                                      ? Border.all(
                                          color: isDark
                                              ? EduxColors.sky400.withOpacity(0.40)
                                              : EduxColors.sky300,
                                        )
                                      : null,
                                ),
                                child: Column(
                                  children: [
                                    Expanded(
                                      child: Row(
                                        mainAxisAlignment: MainAxisAlignment.center,
                                        crossAxisAlignment: CrossAxisAlignment.end,
                                        children: [
                                          Flexible(
                                            child: FractionallySizedBox(
                                              heightFactor: hrsH,
                                              child: Container(
                                                width: 11,
                                                decoration: BoxDecoration(
                                                  color: (isDark ? EduxColors.sky400 : EduxColors.sky500)
                                                      .withOpacity(day.plannedHours > 0 ? 1 : 0.22),
                                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                                                ),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 3),
                                          Flexible(
                                            child: FractionallySizedBox(
                                              heightFactor: taskH,
                                              child: Container(
                                                width: 11,
                                                decoration: BoxDecoration(
                                                  color: (isDark ? EduxColors.emerald400 : const Color(0xFF10B981))
                                                      .withOpacity(day.tasksCreated > 0 ? 1 : 0.22),
                                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: Text(
                                        day.label,
                                        style: EduxText.body(
                                          fontSize: 11,
                                          fontWeight: day.isToday ? FontWeight.w800 : FontWeight.w600,
                                          color: day.isToday
                                              ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                              : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        }),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Divider(
                      height: 1,
                      color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        Text(
                          '${activeDay.label}${activeDay.isToday ? ' (Today)' : ''}: ${activeDay.plannedHours}h scheduled · ${activeDay.tasksCreated} task${activeDay.tasksCreated == 1 ? '' : 's'} · ${activeDay.tasksCompleted} completed',
                          style: EduxText.body(
                            fontSize: 11.5,
                            color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                          ),
                        ),
                        TextButton.icon(
                          onPressed: () => widget.onNavigate(NavTab.timetable),
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 8),
                            minimumSize: const Size(0, 32),
                          ),
                          icon: const Icon(Icons.calendar_today_rounded, size: 13),
                          label: Text(
                            snap.totalWeeklyPlannedHours == 0 ? 'Set timetable' : 'Edit timetable',
                            style: EduxText.body(fontSize: 12, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );

              final subjectCard = _AnalyticsCard(
                title: 'Subject Mastery & Readiness',
                subtitle: 'Task progress, weekly hours & library materials · Tap to study',
                actionLabel: 'Studies',
                onAction: () => widget.onNavigate(NavTab.studies),
                child: snap.subjectAnalytics.isEmpty
                    ? Padding(
                        padding: const EdgeInsets.symmetric(vertical: 22),
                        child: Text(
                          'Select your subjects or add a task below to chart subject progress.',
                          textAlign: TextAlign.center,
                          style: EduxText.body(
                            fontSize: 12.5,
                            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                          ),
                        ),
                      )
                    : Column(
                        children: snap.subjectAnalytics.map((subj) {
                          final barPct = subj.tasksTotal > 0
                              ? subj.completionPct / 100.0
                              : subj.scheduledHours > 0
                                  ? math.min(1.0, subj.scheduledHours * 0.2)
                                  : 0.0;
                          return InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: () {
                              if (subj.subjectId != null) {
                                widget.onQuickOpenStudies(subj.studyLevel, subj.subjectId);
                              } else {
                                widget.onNavigate(NavTab.studies);
                              }
                            },
                            child: Padding(
                              padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 6),
                              child: Column(
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          subj.subjectName,
                                          overflow: TextOverflow.ellipsis,
                                          style: EduxText.body(
                                            fontSize: 12.5,
                                            fontWeight: FontWeight.w700,
                                            color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Text(
                                        subj.tasksTotal > 0
                                            ? '${subj.tasksCompleted}/${subj.tasksTotal} (${subj.completionPct}%) · ${subj.resourcesCount} notes'
                                            : '${subj.scheduledHours}h/wk · ${subj.resourcesCount} notes',
                                        style: EduxText.mono(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(99),
                                    child: LinearProgressIndicator(
                                      value: barPct,
                                      minHeight: 7,
                                      backgroundColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                                      valueColor: AlwaysStoppedAnimation(
                                        subj.tasksTotal > 0
                                            ? (isDark ? EduxColors.emerald400 : const Color(0xFF10B981))
                                            : (isDark ? EduxColors.sky400 : EduxColors.sky500),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }).toList(),
                      ),
              );

              final milestoneCard = _AnalyticsCard(
                title: 'Focus Goal & Scholar Rank',
                subtitle: 'Real study time milestone & peer comparison',
                actionLabel: 'Leaderboard',
                onAction: () => widget.onNavigate(NavTab.profile),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        color: isDark ? EduxColors.slate800.withOpacity(0.55) : EduxColors.sky100.withOpacity(0.70),
                        border: Border.all(
                          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.85),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(
                                Icons.workspace_premium_rounded,
                                size: 15,
                                color: isDark ? EduxColors.amber400 : EduxColors.amber600,
                              ),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  'Next Milestone: ${snap.focusMilestone.milestoneLabel}',
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                '${snap.focusMilestone.progressPct}%',
                                style: EduxText.mono(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(99),
                            child: LinearProgressIndicator(
                              value: snap.focusMilestone.progressPct / 100.0,
                              minHeight: 8,
                              backgroundColor: isDark ? EduxColors.slate900 : Colors.white,
                              valueColor: AlwaysStoppedAnimation(
                                isDark ? EduxColors.sky400 : EduxColors.sky600,
                              ),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            '${formatStudyHours(snap.focusMilestone.minutesRemaining)} left to unlock ${snap.focusMilestone.milestoneLabel}${snap.userPostsCount > 0 ? ' · ${snap.userPostsCount} posts (${snap.userPostLikes} likes)' : ''}',
                            style: EduxText.body(
                              fontSize: 11,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Study Time vs Peers',
                          style: EduxText.body(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            snap.rankComparison.nextPeerName != null
                                ? '${snap.rankComparison.minutesBehindNext}m behind ${snap.rankComparison.nextPeerName}'
                                : 'Rank #1 of ${snap.rankComparison.totalRanked}',
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.body(
                              fontSize: 11.5,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    ...snap.rankComparison.topPeers.map((entry) {
                      final frac = math.max(
                        entry.minutes > 0 ? 0.08 : 0.02,
                        entry.minutes / maxPeerMinutes,
                      );
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 9),
                        child: Column(
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Text(
                                    '#${entry.rank} ${entry.name}',
                                    overflow: TextOverflow.ellipsis,
                                    style: EduxText.body(
                                      fontSize: 12,
                                      fontWeight:
                                          entry.isCurrentUser ? FontWeight.w800 : FontWeight.w500,
                                      color: entry.isCurrentUser
                                          ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                          : (isDark ? EduxColors.slate300 : EduxColors.slate600),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  formatStudyHours(entry.minutes),
                                  style: EduxText.mono(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(99),
                              child: LinearProgressIndicator(
                                value: frac,
                                minHeight: 7,
                                backgroundColor: isDark ? EduxColors.slate800 : EduxColors.slate100,
                                valueColor: AlwaysStoppedAnimation(
                                  entry.isCurrentUser
                                      ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                                      : EduxColors.indigo400.withOpacity(0.75),
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
              );

              if (!twoCol) {
                return Column(
                  children: [
                    donutCard,
                    const SizedBox(height: 14),
                    weeklyCard,
                    const SizedBox(height: 14),
                    subjectCard,
                    const SizedBox(height: 14),
                    milestoneCard,
                  ],
                );
              }

              return Column(
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(flex: 5, child: donutCard),
                      const SizedBox(width: 14),
                      Expanded(flex: 7, child: weeklyCard),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: subjectCard),
                      const SizedBox(width: 14),
                      Expanded(child: milestoneCard),
                    ],
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _KpiTile extends StatelessWidget {
  final double width;
  final IconData icon;
  final Color iconColor;
  final String label;
  final String value;
  final String sub;

  const _KpiTile({
    required this.width,
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.value,
    required this.sub,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: width,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? EduxColors.slate900.withOpacity(0.65) : EduxColors.sky50.withOpacity(0.78),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.85),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 15, color: iconColor),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: EduxText.body(
                    fontSize: 12,
                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            value,
            style: EduxText.mono(
              fontSize: 20,
              fontWeight: FontWeight.w800,
              color: isDark ? Colors.white : EduxColors.slate900,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            sub,
            overflow: TextOverflow.ellipsis,
            style: EduxText.body(
              fontSize: 11,
              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
            ),
          ),
        ],
      ),
    );
  }
}

class _AnalyticsCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  final Widget? trailing;
  final Widget child;

  const _AnalyticsCard({
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
    this.trailing,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final compact = EduxResponsive.isCompactPhone(MediaQuery.sizeOf(context).width);
    return Container(
      padding: EdgeInsets.all(compact ? 14 : 16),
      decoration: BoxDecoration(
        color: isDark ? EduxColors.slate900.withOpacity(0.65) : EduxColors.sky50.withOpacity(0.78),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.85),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 4,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: EduxText.display(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: EduxText.body(
                      fontSize: 11.5,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                ],
              ),
              if (trailing != null) trailing!,
              if (actionLabel != null && onAction != null)
                TextButton(
                  onPressed: onAction,
                  style: TextButton.styleFrom(
                    minimumSize: const Size(0, 30),
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                  ),
                  child: Text(
                    actionLabel!,
                    style: EduxText.body(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    );
  }
}

class _LegendDot extends StatelessWidget {
  final Color color;
  final String label;
  const _LegendDot({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 9,
          height: 9,
          decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(2)),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: EduxText.body(
            fontSize: 11,
            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
          ),
        ),
      ],
    );
  }
}

class _DonutRingPainter extends CustomPainter {
  final double fraction;
  final Color trackColor;
  final Color fillColor;

  const _DonutRingPainter({
    required this.fraction,
    required this.trackColor,
    required this.fillColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - 14) / 2;
    const strokeWidth = 12.0;

    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..color = trackColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth,
    );

    final sweep = 2 * math.pi * fraction.clamp(0.0, 1.0);
    if (sweep > 0) {
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -math.pi / 2,
        sweep,
        false,
        Paint()
          ..color = fillColor
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = strokeWidth,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _DonutRingPainter oldDelegate) =>
      oldDelegate.fraction != fraction ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.fillColor != fillColor;
}
