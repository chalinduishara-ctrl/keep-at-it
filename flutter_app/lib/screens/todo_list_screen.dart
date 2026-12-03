import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../widgets/edux_ui.dart';

enum _TaskFilter { all, active, completed }

const List<String> _taskSubjects = [
  'Physics',
  'Combined Maths',
  'Chemistry',
  'Biology',
  'ICT',
  'Accounting',
  'Economics',
  'Business Studies',
  'Mathematics',
  'Science',
  'Sinhala Language',
  'English Language',
  'History',
  'Buddhism',
  'Geography',
  'Commerce',
  'General',
];

class TodoListScreen extends StatefulWidget {
  final List<StudyTask> tasks;
  final List<String> selectedSubjects;
  final StudyLevel? studyLevel;
  final void Function({
    required String text,
    required String subject,
    required TaskPriority priority,
  }) onAddTask;
  final ValueChanged<String> onToggleTask;
  final void Function(
    String id, {
    required String text,
    required String subject,
    required TaskPriority priority,
  })? onUpdateTask;
  final ValueChanged<String> onDeleteTask;
  final VoidCallback? onClearCompletedTasks;

  const TodoListScreen({
    super.key,
    required this.tasks,
    this.selectedSubjects = const [],
    this.studyLevel,
    required this.onAddTask,
    required this.onToggleTask,
    this.onUpdateTask,
    required this.onDeleteTask,
    this.onClearCompletedTasks,
  });

  @override
  State<TodoListScreen> createState() => _TodoListScreenState();
}

class _TodoListScreenState extends State<TodoListScreen> {
  final TextEditingController _textCtrl = TextEditingController();
  final TextEditingController _searchCtrl = TextEditingController();
  late String _subject;
  TaskPriority _priority = TaskPriority.medium;
  _TaskFilter _filter = _TaskFilter.all;

  List<String> get _subjectOptions => buildOrderedSubjectNames(
        widget.selectedSubjects,
        widget.studyLevel,
        extraFallbacks: _taskSubjects,
      );

  @override
  void initState() {
    super.initState();
    _subject = _subjectOptions.first;
  }

  @override
  void didUpdateWidget(covariant TodoListScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final opts = _subjectOptions;
    if (!opts.contains(_subject) ||
        (oldWidget.selectedSubjects.isEmpty && widget.selectedSubjects.isNotEmpty)) {
      _subject = opts.first;
    }
  }

  String _priorityLabel(TaskPriority priority) {
    switch (priority) {
      case TaskPriority.high:
        return 'High priority';
      case TaskPriority.medium:
        return 'Medium priority';
      case TaskPriority.low:
        return 'Low priority';
    }
  }

  @override
  void dispose() {
    _textCtrl.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  void _submit() {
    final t = _textCtrl.text.trim();
    if (t.isEmpty) return;
    widget.onAddTask(text: t, subject: _subject, priority: _priority);
    _textCtrl.clear();
  }

  void _openEditTaskModal(StudyTask task) {
    final onUpdate = widget.onUpdateTask;
    if (onUpdate == null) return;

    final editCtrl = TextEditingController(text: task.text);
    final ordered = _subjectOptions;
    final subjectOptions = ordered.contains(task.subject)
        ? ordered
        : [task.subject, ...ordered];
    var editSubject = task.subject.isNotEmpty ? task.subject : ordered.first;
    if (!subjectOptions.contains(editSubject)) {
      editSubject = 'General';
    }
    var editPriority = task.priority;

    EduxGlassDialog.show<void>(
      context,
      title: 'Edit Study Task',
      subtitle: 'Update task text, subject, or priority',
      icon: Icons.edit_outlined,
      maxWidth: 460,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: editCtrl,
                autofocus: true,
                decoration: const InputDecoration(
                  labelText: 'Task Title',
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  ConstrainedBox(
                    constraints: BoxConstraints(
                      maxWidth: math.min(
                        260.0,
                        math.max(170.0, MediaQuery.sizeOf(ctx).width - 68.0),
                      ),
                    ),
                    child: EduxDropdown<String>(
                      value: editSubject,
                      isExpanded: true,
                      items: subjectOptions
                          .map(
                            (s) => DropdownMenuItem(
                              value: s,
                              child: Text(s, overflow: TextOverflow.ellipsis),
                            ),
                          )
                          .toList(),
                      onChanged: (v) {
                        if (v != null) setModalState(() => editSubject = v);
                      },
                    ),
                  ),
                  EduxDropdown<TaskPriority>(
                    value: editPriority,
                    items: const [
                      DropdownMenuItem(value: TaskPriority.high, child: Text('High')),
                      DropdownMenuItem(value: TaskPriority.medium, child: Text('Medium')),
                      DropdownMenuItem(value: TaskPriority.low, child: Text('Low')),
                    ],
                    onChanged: (v) {
                      if (v != null) setModalState(() => editPriority = v);
                    },
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 10,
                runSpacing: 8,
                children: [
                  EduxSecondaryButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    label: 'Cancel',
                  ),
                  EduxPrimaryButton(
                    onPressed: () {
                      final trimmed = editCtrl.text.trim();
                      if (trimmed.isEmpty) return;
                      onUpdate(
                        task.id,
                        text: trimmed,
                        subject: editSubject,
                        priority: editPriority,
                      );
                      Navigator.of(ctx).pop();
                    },
                    icon: Icons.check_rounded,
                    label: 'Save Changes',
                  ),
                ],
              ),
            ],
          );
        },
      ),
    ).then((_) => editCtrl.dispose());
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenW = MediaQuery.sizeOf(context).width;
    final cardPad = EduxResponsive.cardPadding(screenW);
    final completedCount = widget.tasks.where((t) => t.completed).length;
    final pct = widget.tasks.isEmpty ? 0.0 : completedCount / widget.tasks.length;
    final q = _searchCtrl.text.trim().toLowerCase();

    final visible = widget.tasks.where((t) {
      if (_filter == _TaskFilter.active && t.completed) return false;
      if (_filter == _TaskFilter.completed && !t.completed) return false;
      if (q.isNotEmpty) {
        return t.text.toLowerCase().contains(q) || t.subject.toLowerCase().contains(q);
      }
      return true;
    }).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 8,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Study Tasks & Goals',
                        style: EduxText.display(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                      Text(
                        'Break past paper targets and revision milestones into manageable steps.',
                        style: EduxText.body(
                          fontSize: 12.5,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    ],
                  ),
                  Text(
                    '$completedCount / ${widget.tasks.length} completed (${(pct * 100).round()}%)',
                    style: EduxText.mono(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w800,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: pct,
                  minHeight: 8,
                  backgroundColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                  valueColor: AlwaysStoppedAnimation(
                    isDark ? EduxColors.emerald400 : EduxColors.sky600,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _textCtrl,
                onSubmitted: (_) => _submit(),
                decoration: const InputDecoration(
                  hintText: 'Add a study task (e.g., Solve 2022 Physics MCQ)...',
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
                      maxWidth: math.min(240.0, math.max(170.0, screenW - 72.0)),
                    ),
                    child: EduxDropdown<String>(
                      value: _subjectOptions.contains(_subject) ? _subject : _subjectOptions.first,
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
                        if (v != null) setState(() => _subject = v);
                      },
                    ),
                  ),
                  EduxDropdown<TaskPriority>(
                    value: _priority,
                    items: const [
                      DropdownMenuItem(value: TaskPriority.high, child: Text('High')),
                      DropdownMenuItem(value: TaskPriority.medium, child: Text('Medium')),
                      DropdownMenuItem(value: TaskPriority.low, child: Text('Low')),
                    ],
                    onChanged: (v) {
                      if (v != null) setState(() => _priority = v);
                    },
                  ),
                  EduxPrimaryButton(
                    onPressed: _submit,
                    icon: Icons.add_rounded,
                    label: 'Add Task',
                    height: 46,
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 16),

        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, c) {
                  final wide = c.maxWidth >= 560;
                  final filterBar = EduxSegmentedControl<_TaskFilter>(
                    value: _filter,
                    options: const [
                      EduxSegmentOption(value: _TaskFilter.all, label: 'All'),
                      EduxSegmentOption(value: _TaskFilter.active, label: 'Active'),
                      EduxSegmentOption(value: _TaskFilter.completed, label: 'Completed'),
                    ],
                    onChanged: (v) => setState(() => _filter = v),
                  );
                  final searchField = TextField(
                    controller: _searchCtrl,
                    onChanged: (_) => setState(() {}),
                    decoration: InputDecoration(
                      hintText: 'Filter tasks...',
                      prefixIcon: const Icon(Icons.search_rounded, size: 17),
                      suffixIcon: q.isNotEmpty
                          ? IconButton(
                              onPressed: () {
                                _searchCtrl.clear();
                                setState(() {});
                              },
                              icon: const Icon(Icons.close_rounded, size: 16),
                            )
                          : null,
                    ),
                  );
                  if (wide) {
                    return Row(
                      children: [
                        filterBar,
                        const SizedBox(width: 12),
                        Expanded(child: searchField),
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      filterBar,
                      const SizedBox(height: 10),
                      searchField,
                    ],
                  );
                },
              ),
              if (completedCount > 0 && widget.onClearCompletedTasks != null) ...[
                const SizedBox(height: 10),
                Align(
                  alignment: Alignment.centerRight,
                  child: EduxSecondaryButton(
                    onPressed: widget.onClearCompletedTasks,
                    icon: Icons.cleaning_services_outlined,
                    label: 'Clear Completed ($completedCount)',
                    accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                    height: 36,
                  ),
                ),
              ],
              const SizedBox(height: 14),
              if (visible.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    'No study tasks match this filter.',
                    textAlign: TextAlign.center,
                    style: EduxText.body(
                      fontSize: 13,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                )
              else
                ...visible.map((task) {
                  final priColor = task.priority == TaskPriority.high
                      ? (isDark ? EduxColors.rose400 : EduxColors.rose600)
                      : task.priority == TaskPriority.medium
                          ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                          : (isDark ? EduxColors.slate400 : EduxColors.slate500);
                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      color: isDark
                          ? EduxColors.slate900.withOpacity(0.68)
                          : Colors.white.withOpacity(0.92),
                      border: Border.all(
                        color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                      ),
                    ),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => widget.onToggleTask(task.id),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
                        child: Row(
                          children: [
                            // 44x44 accessible tap target custom check box
                            SizedBox(
                              width: 44,
                              height: 44,
                              child: Center(
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 160),
                                  width: 22,
                                  height: 22,
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(7),
                                    color: task.completed
                                        ? (isDark ? EduxColors.emerald400 : EduxColors.emerald600)
                                        : Colors.transparent,
                                    border: Border.all(
                                      width: 1.8,
                                      color: task.completed
                                          ? (isDark ? EduxColors.emerald400 : EduxColors.emerald600)
                                          : priColor.withOpacity(0.75),
                                    ),
                                  ),
                                  child: task.completed
                                      ? Icon(
                                          Icons.check_rounded,
                                          size: 15,
                                          color: isDark ? EduxColors.slate950 : Colors.white,
                                        )
                                      : null,
                                ),
                              ),
                            ),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    task.text,
                                    style: EduxText.body(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      decoration: task.completed ? TextDecoration.lineThrough : null,
                                      color: task.completed
                                          ? EduxColors.slate400
                                          : (isDark ? Colors.white : EduxColors.slate900),
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${task.subject} · ${_priorityLabel(task.priority)}',
                                    style: EduxText.body(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: priColor,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            if (widget.onUpdateTask != null)
                              IconButton(
                                tooltip: 'Edit task',
                                onPressed: () => _openEditTaskModal(task),
                                icon: Icon(
                                  Icons.edit_outlined,
                                  size: 18,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                              ),
                            IconButton(
                              tooltip: 'Delete task',
                              onPressed: () => widget.onDeleteTask(task.id),
                              icon: Icon(
                                Icons.delete_outline_rounded,
                                size: 19,
                                color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
            ],
          ),
        ),
      ],
    );
  }
}
