import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/quick_search.dart';
import '../utils/responsive.dart';
import '../utils/study_progress_analytics.dart';
import '../utils/study_stats.dart';
import '../widgets/edux_ui.dart';
import '../widgets/study_progress_hub.dart';

class WorkspaceHomeScreen extends StatefulWidget {
  final UserProfile profile;
  final List<StudyTask> tasks;
  final List<StudyResource> resources;
  final Map<String, TimetableSlot> timetable;
  final List<StudyBookmark> bookmarks;
  final List<PeerScholar> peers;
  final List<SocialPost> posts;
  final List<StoryItem> stories;
  final List<StudyGroup> groups;
  final ValueChanged<NavTab> onNavigate;
  final void Function(StudyLevel level, String? subjectId) onQuickOpenStudies;
  final void Function({
    required String text,
    required String subject,
    required TaskPriority priority,
  }) onAddTask;
  final ValueChanged<String> onToggleTask;
  final VoidCallback onOpenToolsDrawer;

  const WorkspaceHomeScreen({
    super.key,
    required this.profile,
    required this.tasks,
    required this.resources,
    required this.timetable,
    required this.bookmarks,
    required this.peers,
    required this.posts,
    required this.stories,
    required this.groups,
    required this.onNavigate,
    required this.onQuickOpenStudies,
    required this.onAddTask,
    required this.onToggleTask,
    required this.onOpenToolsDrawer,
  });

  @override
  State<WorkspaceHomeScreen> createState() => _WorkspaceHomeScreenState();
}

class _WorkspaceHomeScreenState extends State<WorkspaceHomeScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _taskTextCtrl = TextEditingController();
  String _searchQuery = '';
  late String _taskSubject;
  TaskPriority _taskPriority = TaskPriority.high;
  bool _showQuickAdd = false;

  List<String> get _subjectOptions => buildOrderedSubjectNames(
        widget.profile.selectedSubjects,
        widget.profile.studyLevel,
        extraFallbacks: const ['O/L General', 'General'],
      );

  @override
  void initState() {
    super.initState();
    _taskSubject = _subjectOptions.first;
  }

  @override
  void didUpdateWidget(covariant WorkspaceHomeScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final opts = _subjectOptions;
    if (!opts.contains(_taskSubject)) {
      _taskSubject = opts.first;
    }
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _taskTextCtrl.dispose();
    super.dispose();
  }

  void _handleQuickAdd() {
    final text = _taskTextCtrl.text.trim();
    if (text.isEmpty) return;
    widget.onAddTask(text: text, subject: _taskSubject, priority: _taskPriority);
    _taskTextCtrl.clear();
    setState(() => _showQuickAdd = false);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenW = MediaQuery.sizeOf(context).width;
    final cardPad = EduxResponsive.cardPadding(screenW);
    final firstName = widget.profile.displayName.split(' ').first;
    final todayLabel = DateFormat('EEEE, MMMM d').format(DateTime.now());
    final snapshot = buildStudyProgressSnapshot(
      profile: widget.profile,
      tasks: widget.tasks,
      resources: widget.resources,
      timetable: widget.timetable,
      bookmarks: widget.bookmarks,
      peers: widget.peers,
      posts: widget.posts,
      groups: widget.groups,
    );

    final pendingTasks = widget.tasks.where((t) => !t.completed).toList()
      ..sort((a, b) {
        const order = {TaskPriority.high: 0, TaskPriority.medium: 1, TaskPriority.low: 2};
        return order[a.priority]!.compareTo(order[b.priority]!);
      });

    final quickResults = _searchQuery.trim().isNotEmpty
        ? searchWorkspaceItems(_searchQuery, widget.resources, widget.tasks, limit: 8)
        : const <QuickSearchResult>[];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Welcome Header + Unified Finder
        GlassSurface(
          variant: GlassVariant.blueHero,
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, c) {
                  final wide = c.maxWidth >= 640;
                  final titleBlock = Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '$todayLabel · ${widget.profile.stream}${widget.profile.age != null ? ' · Age ${widget.profile.age}' : ''}',
                        style: EduxText.body(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Welcome back, $firstName',
                        style: EduxText.display(
                          fontSize: 25,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                    ],
                  );

                  final statsBlock = Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _MiniStat(
                        label: 'Focus Time',
                        value: formatStudyHours(widget.profile.totalStudyMinutes),
                      ),
                      _StatDivider(isDark: isDark),
                      _MiniStat(
                        label: 'Tasks Done',
                        value: '${snapshot.taskSummary.completed}/${snapshot.taskSummary.total}',
                      ),
                      _StatDivider(isDark: isDark),
                      _MiniStat(
                        label: 'Streak',
                        value: '${widget.profile.streakDays}d',
                      ),
                    ],
                  );

                  if (wide) {
                    return Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(child: titleBlock),
                        const SizedBox(width: 16),
                        statsBlock,
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      titleBlock,
                      const SizedBox(height: 14),
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: statsBlock,
                      ),
                    ],
                  );
                },
              ),

              const SizedBox(height: 16),

              // Unified Quick Finder
              LayoutBuilder(
                builder: (context, c) {
                  final showToolsLabel = c.maxWidth >= 430;
                  return Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _searchCtrl,
                          onChanged: (v) => setState(() => _searchQuery = v),
                          decoration: InputDecoration(
                            hintText: showToolsLabel
                                ? 'Find Physics notes, Pomodoro timer, or tasks...'
                                : 'Find notes, timer, or tasks...',
                            prefixIcon: Icon(
                              Icons.search_rounded,
                              size: 19,
                              color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                            ),
                            suffixIcon: _searchQuery.isNotEmpty
                                ? IconButton(
                                    onPressed: () {
                                      _searchCtrl.clear();
                                      setState(() => _searchQuery = '');
                                    },
                                    icon: const Icon(Icons.close_rounded, size: 17),
                                  )
                                : null,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      if (showToolsLabel)
                        EduxSecondaryButton(
                          onPressed: widget.onOpenToolsDrawer,
                          icon: Icons.apps_rounded,
                          label: 'All Tools',
                          height: 48,
                        )
                      else
                        Tooltip(
                          message: 'All Tools',
                          child: InkWell(
                            borderRadius: BorderRadius.circular(14),
                            onTap: widget.onOpenToolsDrawer,
                            child: Container(
                              width: 48,
                              height: 48,
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(14),
                                color: isDark
                                    ? EduxColors.slate900.withOpacity(0.85)
                                    : Colors.white.withOpacity(0.92),
                                border: Border.all(
                                  color: isDark
                                      ? Colors.white.withOpacity(0.14)
                                      : EduxColors.sky200,
                                ),
                              ),
                              alignment: Alignment.center,
                              child: Icon(
                                Icons.apps_rounded,
                                size: 20,
                                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                              ),
                            ),
                          ),
                        ),
                    ],
                  );
                },
              ),

              if (_searchQuery.trim().isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  decoration: BoxDecoration(
                    color: isDark
                        ? EduxColors.slate900.withOpacity(0.94)
                        : Colors.white.withOpacity(0.97),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isDark ? EduxColors.sky400.withOpacity(0.30) : EduxColors.sky200,
                    ),
                  ),
                  child: quickResults.isEmpty
                      ? Padding(
                          padding: const EdgeInsets.all(16),
                          child: Text(
                            'No matching tools, subjects, notes, or tasks found for "$_searchQuery".',
                            style: EduxText.body(
                              fontSize: 13,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        )
                      : Column(
                          children: List.generate(quickResults.length, (i) {
                            final res = quickResults[i];
                            return InkWell(
                              borderRadius: BorderRadius.vertical(
                                top: i == 0 ? const Radius.circular(16) : Radius.zero,
                                bottom: i == quickResults.length - 1
                                    ? const Radius.circular(16)
                                    : Radius.zero,
                              ),
                              onTap: () {
                                _searchCtrl.clear();
                                setState(() => _searchQuery = '');
                                if (res.targetTab == NavTab.studies && res.studyLevel != null) {
                                  widget.onQuickOpenStudies(res.studyLevel!, res.studySubjectId);
                                } else {
                                  widget.onNavigate(res.targetTab);
                                }
                              },
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 11,
                                ),
                                decoration: i < quickResults.length - 1
                                    ? BoxDecoration(
                                        border: Border(
                                          bottom: BorderSide(
                                            color: isDark
                                                ? Colors.white.withOpacity(0.08)
                                                : EduxColors.sky100,
                                          ),
                                        ),
                                      )
                                    : null,
                                child: Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            res.title,
                                            overflow: TextOverflow.ellipsis,
                                            style: EduxText.body(
                                              fontSize: 13.5,
                                              fontWeight: FontWeight.w700,
                                              color: isDark ? Colors.white : EduxColors.slate900,
                                            ),
                                          ),
                                          Text(
                                            res.subtitle,
                                            overflow: TextOverflow.ellipsis,
                                            style: EduxText.body(
                                              fontSize: 11.5,
                                              color: isDark
                                                  ? EduxColors.slate400
                                                  : EduxColors.slate500,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(8),
                                        color: isDark
                                            ? EduxColors.sky500.withOpacity(0.18)
                                            : EduxColors.sky50,
                                      ),
                                      child: Text(
                                        res.kindLabel,
                                        style: EduxText.body(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }),
                        ),
                ),
              ],
            ],
          ),
        ),

        const SizedBox(height: 18),

        // Visual Study Progress Hub
        StudyProgressHub(
          profile: widget.profile,
          snapshot: snapshot,
          onNavigate: widget.onNavigate,
          onQuickOpenStudies: widget.onQuickOpenStudies,
        ),

        const SizedBox(height: 18),

        // Study Task Reminders Section
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 10,
                runSpacing: 10,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Study Task Reminders',
                        style: EduxText.display(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                      Text(
                        '${pendingTasks.length} pending · ${snapshot.taskSummary.completed} completed · Sorted by priority',
                        style: EduxText.body(
                          fontSize: 12,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    ],
                  ),
                  Wrap(
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      EduxSecondaryButton(
                        onPressed: () => setState(() => _showQuickAdd = !_showQuickAdd),
                        icon: _showQuickAdd ? Icons.close_rounded : Icons.add_rounded,
                        label: _showQuickAdd ? 'Cancel' : 'Add Reminder',
                        height: 40,
                      ),
                      TextButton.icon(
                        onPressed: () => widget.onNavigate(NavTab.tasks),
                        icon: const Text('Manage All'),
                        label: const Icon(Icons.arrow_forward_rounded, size: 15),
                      ),
                    ],
                  ),
                ],
              ),

              if (_showQuickAdd) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: isDark ? EduxColors.slate900.withOpacity(0.75) : EduxColors.sky50,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isDark ? EduxColors.sky400.withOpacity(0.30) : EduxColors.sky200,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextField(
                        controller: _taskTextCtrl,
                        decoration: const InputDecoration(
                          hintText: 'e.g., Revise Organic Chemistry aldehydes & ketones',
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        children: [
                          ConstrainedBox(
                            constraints: BoxConstraints(
                              maxWidth: math.min(240.0, math.max(170.0, screenW - 88.0)),
                            ),
                            child: EduxDropdown<String>(
                              value: _subjectOptions.contains(_taskSubject)
                                  ? _taskSubject
                                  : _subjectOptions.first,
                              isExpanded: true,
                              items: _subjectOptions
                                  .map(
                                    (s) => DropdownMenuItem(
                                      value: s,
                                      child: Text(s, overflow: TextOverflow.ellipsis),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) setState(() => _taskSubject = v);
                              },
                            ),
                          ),
                          EduxDropdown<TaskPriority>(
                            value: _taskPriority,
                            items: const [
                              DropdownMenuItem(value: TaskPriority.high, child: Text('Urgent')),
                              DropdownMenuItem(value: TaskPriority.medium, child: Text('Medium')),
                              DropdownMenuItem(value: TaskPriority.low, child: Text('Low')),
                            ],
                            onChanged: (v) {
                              if (v != null) setState(() => _taskPriority = v);
                            },
                          ),
                          EduxPrimaryButton(
                            onPressed: _handleQuickAdd,
                            icon: Icons.check_rounded,
                            label: 'Save Reminder',
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 14),
              if (pendingTasks.isEmpty)
                Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    color: isDark
                        ? EduxColors.slate900.withOpacity(0.55)
                        : EduxColors.sky50.withOpacity(0.75),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky200.withOpacity(0.85),
                    ),
                  ),
                  child: Text(
                    'All study tasks completed! Add a new reminder above or review your timetable.',
                    textAlign: TextAlign.center,
                    style: EduxText.body(
                      fontSize: 13,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                )
              else
                LayoutBuilder(
                  builder: (context, c) {
                    final cols = c.maxWidth >= 700 ? 2 : 1;
                    final itemW = (c.maxWidth - (cols - 1) * 12) / cols;
                    return Wrap(
                      spacing: 12,
                      runSpacing: 12,
                      children: pendingTasks.take(6).map((task) {
                        final priorityColor = task.priority == TaskPriority.high
                            ? (isDark ? EduxColors.rose400 : EduxColors.rose600)
                            : task.priority == TaskPriority.medium
                                ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                : (isDark ? EduxColors.slate400 : EduxColors.slate500);
                        return InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () => widget.onToggleTask(task.id),
                          child: Container(
                            width: itemW,
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: isDark
                                  ? EduxColors.slate900.withOpacity(0.68)
                                  : EduxColors.sky50.withOpacity(0.78),
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.85),
                              ),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Icon(
                                  Icons.radio_button_unchecked_rounded,
                                  size: 20,
                                  color: priorityColor,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        task.text,
                                        style: EduxText.body(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w700,
                                          color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Row(
                                        children: [
                                          Flexible(
                                            child: Text(
                                              task.subject,
                                              overflow: TextOverflow.ellipsis,
                                              style: EduxText.body(
                                                fontSize: 11.5,
                                                color: isDark
                                                    ? EduxColors.slate400
                                                    : EduxColors.slate500,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Text(
                                            '· ${task.priority == TaskPriority.high ? 'Urgent' : task.priority == TaskPriority.medium ? 'Medium' : 'Low'}',
                                            style: EduxText.body(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                              color: priorityColor,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }).toList(),
                    );
                  },
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _StatDivider extends StatelessWidget {
  final bool isDark;
  const _StatDivider({required this.isDark});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 28,
      width: 1,
      margin: const EdgeInsets.symmetric(horizontal: 14),
      color: isDark ? Colors.white.withOpacity(0.14) : EduxColors.sky200,
    );
  }
}

class _MiniStat extends StatelessWidget {
  final String label;
  final String value;
  const _MiniStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: EduxText.body(
            fontSize: 11,
            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
          ),
        ),
        Text(
          value,
          style: EduxText.mono(
            fontSize: 16.5,
            fontWeight: FontWeight.w800,
            color: isDark ? Colors.white : EduxColors.slate900,
          ),
        ),
      ],
    );
  }
}
