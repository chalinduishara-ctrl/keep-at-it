import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/smart_timetable_generator.dart';
import 'edux_ui.dart';

class SmartTimetableWizardDialog {
  static Future<void> show(
    BuildContext context, {
    required StudyLevel? studyLevel,
    required List<String> selectedSubjects,
    required List<StudyTask> tasks,
    required ValueChanged<Map<String, TimetableSlot>> onApply,
  }) {
    var step = 1;
    var config = createDefaultSmartTimetableConfig(studyLevel, selectedSubjects);
    final availableSubjects = resolveUserSubjectNames(studyLevel, selectedSubjects);
    final classSubjectCtrl = TextEditingController(
      text: '${availableSubjects.isNotEmpty ? availableSubjects.first : 'Physics'} Class',
    );
    final examNameCtrl = TextEditingController(text: config.examName);
    final extraSubjectCtrl = TextEditingController();
    var classDay = 'SAT';
    var classStartHour = 9;
    var classDuration = 2;

    String formatHour(int h) => '${h.toString().padLeft(2, '0')}:00';

    return EduxGlassDialog.show<void>(
      context,
      title: 'Smart Timetable Builder',
      subtitle:
          'Builds an exam-ready weekly routine around meals, school, tuition & breaks.',
      icon: Icons.auto_awesome_rounded,
      maxWidth: 660,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final preview = generateSmartTimetable(config, tasks);
          final sortedAllocation = preview.summary.subjectHours.entries.toList()
            ..sort((a, b) => b.value.compareTo(a.value));

          Widget stepPill(int num, String label) {
            final active = step == num;
            final completed = step > num;
            return Expanded(
              child: InkWell(
                borderRadius: BorderRadius.circular(11),
                onTap: () => setModalState(() => step = num),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 6),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(11),
                    color: active
                        ? (isDark ? EduxColors.sky500 : EduxColors.sky600)
                        : completed
                            ? (isDark
                                ? EduxColors.emerald500.withOpacity(0.18)
                                : EduxColors.emerald50)
                            : (isDark
                                ? EduxColors.slate900.withOpacity(0.75)
                                : Colors.white),
                    border: Border.all(
                      color: active
                          ? Colors.transparent
                          : completed
                              ? EduxColors.emerald500.withOpacity(0.45)
                              : (isDark
                                  ? Colors.white.withOpacity(0.12)
                                  : EduxColors.slate200),
                    ),
                  ),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      label,
                      maxLines: 1,
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: active
                            ? Colors.white
                            : completed
                                ? (isDark ? EduxColors.emerald300 : EduxColors.emerald700)
                                : (isDark ? EduxColors.slate300 : EduxColors.slate700),
                      ),
                    ),
                  ),
                ),
              ),
            );
          }

          Widget hourDropdown({
            required int value,
            required List<int> hours,
            required ValueChanged<int> onChanged,
          }) {
            return EduxDropdown<int>(
              value: hours.contains(value) ? value : hours.first,
              isExpanded: true,
              items: hours
                  .map(
                    (h) => DropdownMenuItem<int>(
                      value: h,
                      child: Text(formatHour(h)),
                    ),
                  )
                  .toList(),
              onChanged: (val) {
                if (val != null) onChanged(val);
              },
            );
          }

          return ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: EduxResponsive.maxDialogHeight(ctx, fraction: 0.76),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    stepPill(1, '1. Routine'),
                    const SizedBox(width: 8),
                    stepPill(2, '2. Rhythm'),
                    const SizedBox(width: 8),
                    stepPill(3, '3. Exam & Plan'),
                  ],
                ),
                const SizedBox(height: 16),
                Flexible(
                  child: SingleChildScrollView(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (step == 1) ...[
                          LayoutBuilder(
                            builder: (context, c) {
                              final wakeCol = Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Wake Up Time',
                                    style: EduxText.body(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  hourDropdown(
                                    value: config.wakeHour,
                                    hours: const [5, 6, 7, 8, 9, 10],
                                    onChanged: (v) => setModalState(() {
                                      config = _copyConfig(config, wakeHour: v);
                                    }),
                                  ),
                                ],
                              );
                              final bedCol = Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Bedtime',
                                    style: EduxText.body(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  hourDropdown(
                                    value: config.sleepHour,
                                    hours: const [20, 21, 22, 23],
                                    onChanged: (v) => setModalState(() {
                                      config = _copyConfig(config, sleepHour: v);
                                    }),
                                  ),
                                ],
                              );
                              if (c.maxWidth < 310) {
                                return Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    wakeCol,
                                    const SizedBox(height: 10),
                                    bedCol,
                                  ],
                                );
                              }
                              return Row(
                                children: [
                                  Expanded(child: wakeCol),
                                  const SizedBox(width: 10),
                                  Expanded(child: bedCol),
                                ],
                              );
                            },
                          ),
                          const SizedBox(height: 14),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(16),
                              color: isDark
                                  ? EduxColors.amber600.withOpacity(0.12)
                                  : const Color(0xFFFFFBEB),
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.amber400.withOpacity(0.30)
                                    : const Color(0xFFFDE68A),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Protected Meal Times',
                                  style: EduxText.body(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w800,
                                    color: isDark
                                        ? const Color(0xFFFEF3C7)
                                        : const Color(0xFF78350F),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                LayoutBuilder(
                                  builder: (context, c) {
                                    final bCol = Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('Breakfast', style: EduxText.body(fontSize: 11)),
                                        const SizedBox(height: 4),
                                        hourDropdown(
                                          value: config.breakfastHour,
                                          hours: const [6, 7, 8, 9, 10],
                                          onChanged: (v) => setModalState(() {
                                            config = _copyConfig(config, breakfastHour: v);
                                          }),
                                        ),
                                      ],
                                    );
                                    final lCol = Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('Lunch', style: EduxText.body(fontSize: 11)),
                                        const SizedBox(height: 4),
                                        hourDropdown(
                                          value: config.lunchHour,
                                          hours: const [12, 13, 14, 15],
                                          onChanged: (v) => setModalState(() {
                                            config = _copyConfig(config, lunchHour: v);
                                          }),
                                        ),
                                      ],
                                    );
                                    final dCol = Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text('Dinner', style: EduxText.body(fontSize: 11)),
                                        const SizedBox(height: 4),
                                        hourDropdown(
                                          value: config.dinnerHour,
                                          hours: const [18, 19, 20, 21],
                                          onChanged: (v) => setModalState(() {
                                            config = _copyConfig(config, dinnerHour: v);
                                          }),
                                        ),
                                      ],
                                    );
                                    if (c.maxWidth < 330) {
                                      return Column(
                                        crossAxisAlignment: CrossAxisAlignment.stretch,
                                        children: [
                                          bCol,
                                          const SizedBox(height: 8),
                                          lCol,
                                          const SizedBox(height: 8),
                                          dCol,
                                        ],
                                      );
                                    }
                                    return Row(
                                      children: [
                                        Expanded(child: bCol),
                                        const SizedBox(width: 8),
                                        Expanded(child: lCol),
                                        const SizedBox(width: 8),
                                        Expanded(child: dCol),
                                      ],
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 14),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(16),
                              color: isDark
                                  ? EduxColors.sky500.withOpacity(0.12)
                                  : EduxColors.sky50,
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.sky400.withOpacity(0.30)
                                    : EduxColors.sky200,
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  alignment: WrapAlignment.spaceBetween,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  spacing: 8,
                                  runSpacing: 6,
                                  children: [
                                    Text(
                                      'Weekday School (Mon–Fri)',
                                      style: EduxText.body(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    InkWell(
                                      borderRadius: BorderRadius.circular(10),
                                      onTap: () => setModalState(() {
                                        config = _copyConfig(
                                          config,
                                          hasSchool: !config.hasSchool,
                                        );
                                      }),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 6,
                                        ),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(10),
                                          color: config.hasSchool
                                              ? EduxColors.sky600
                                              : (isDark
                                                  ? EduxColors.slate800
                                                  : Colors.white),
                                        ),
                                        child: Text(
                                          config.hasSchool ? 'School On' : 'No School',
                                          style: EduxText.body(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                            color: config.hasSchool
                                                ? Colors.white
                                                : (isDark
                                                    ? EduxColors.slate300
                                                    : EduxColors.slate700),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                if (config.hasSchool) ...[
                                  const SizedBox(height: 10),
                                  LayoutBuilder(
                                    builder: (context, c) {
                                      final startDrop = hourDropdown(
                                        value: config.schoolStartHour,
                                        hours: const [7, 8, 9],
                                        onChanged: (v) => setModalState(() {
                                          config = _copyConfig(config, schoolStartHour: v);
                                        }),
                                      );
                                      final endDrop = hourDropdown(
                                        value: config.schoolEndHour,
                                        hours: const [12, 13, 14, 15],
                                        onChanged: (v) => setModalState(() {
                                          config = _copyConfig(config, schoolEndHour: v);
                                        }),
                                      );
                                      if (c.maxWidth < 290) {
                                        return Column(
                                          crossAxisAlignment: CrossAxisAlignment.stretch,
                                          children: [
                                            startDrop,
                                            const Padding(
                                              padding: EdgeInsets.symmetric(vertical: 4),
                                              child: Text('to', textAlign: TextAlign.center),
                                            ),
                                            endDrop,
                                          ],
                                        );
                                      }
                                      return Row(
                                        children: [
                                          Expanded(child: startDrop),
                                          const SizedBox(width: 8),
                                          const Text('to'),
                                          const SizedBox(width: 8),
                                          Expanded(child: endDrop),
                                        ],
                                      );
                                    },
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(height: 14),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(16),
                              color: isDark
                                  ? EduxColors.indigo600.withOpacity(0.12)
                                  : const Color(0xFFEEF2FF),
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.indigo500.withOpacity(0.30)
                                    : const Color(0xFFC7D2FE),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Tuition & Extra Classes (${config.classes.length})',
                                  style: EduxText.body(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                TextField(
                                  controller: classSubjectCtrl,
                                  decoration: const InputDecoration(
                                    labelText: 'Class Name',
                                    hintText: 'e.g., Physics Class',
                                  ),
                                ),
                                const SizedBox(height: 8),
                                LayoutBuilder(
                                  builder: (context, c) {
                                    final dayDrop = EduxDropdown<String>(
                                      value: classDay,
                                      isExpanded: true,
                                      items: timetableDays
                                          .map((d) => DropdownMenuItem(
                                                value: d,
                                                child: Text(d),
                                              ))
                                          .toList(),
                                      onChanged: (v) {
                                        if (v != null) {
                                          setModalState(() => classDay = v);
                                        }
                                      },
                                    );
                                    final startDrop = hourDropdown(
                                      value: classStartHour,
                                      hours: List.generate(16, (i) => i + 6),
                                      onChanged: (v) =>
                                          setModalState(() => classStartHour = v),
                                    );
                                    final durDrop = EduxDropdown<int>(
                                      value: classDuration,
                                      isExpanded: true,
                                      items: const [1, 2, 3]
                                          .map((d) => DropdownMenuItem(
                                                value: d,
                                                child: Text('${d}h'),
                                              ))
                                          .toList(),
                                      onChanged: (v) {
                                        if (v != null) {
                                          setModalState(() => classDuration = v);
                                        }
                                      },
                                    );
                                    final addBtn = EduxPrimaryButton(
                                      height: 44,
                                      fullWidth: c.maxWidth < 400,
                                      label: 'Add',
                                      icon: Icons.add_rounded,
                                      onPressed: () {
                                        final clean = classSubjectCtrl.text.trim();
                                        if (clean.isEmpty) return;
                                        final item = ExtraClassInput(
                                          id: 'cls-${DateTime.now().millisecondsSinceEpoch}',
                                          subject: clean,
                                          day: classDay,
                                          startHour: classStartHour,
                                          durationHours: classDuration,
                                        );
                                        setModalState(() {
                                          config = _copyConfig(
                                            config,
                                            classes: [...config.classes, item],
                                          );
                                        });
                                      },
                                    );
                                    final dropRow = Row(
                                      children: [
                                        Expanded(child: dayDrop),
                                        const SizedBox(width: 8),
                                        Expanded(child: startDrop),
                                        const SizedBox(width: 8),
                                        Expanded(child: durDrop),
                                      ],
                                    );
                                    if (c.maxWidth < 400) {
                                      return Column(
                                        crossAxisAlignment: CrossAxisAlignment.stretch,
                                        children: [
                                          dropRow,
                                          const SizedBox(height: 8),
                                          addBtn,
                                        ],
                                      );
                                    }
                                    return Row(
                                      children: [
                                        Expanded(child: dropRow),
                                        const SizedBox(width: 8),
                                        addBtn,
                                      ],
                                    );
                                  },
                                ),
                                if (config.classes.isNotEmpty) ...[
                                  const SizedBox(height: 8),
                                  for (final cls in config.classes)
                                    Padding(
                                      padding: const EdgeInsets.only(top: 6),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 10,
                                          vertical: 8,
                                        ),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(10),
                                          color: isDark
                                              ? EduxColors.slate900.withOpacity(0.8)
                                              : Colors.white,
                                        ),
                                        child: Row(
                                          children: [
                                            Expanded(
                                              child: Text(
                                                '${cls.day} · ${formatHour(cls.startHour)} (${cls.durationHours}h) — ${cls.subject}',
                                                style: EduxText.body(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                            ),
                                            InkWell(
                                              onTap: () => setModalState(() {
                                                config = _copyConfig(
                                                  config,
                                                  classes: config.classes
                                                      .where((c) => c.id != cls.id)
                                                      .toList(),
                                                );
                                              }),
                                              child: const Icon(
                                                Icons.delete_outline_rounded,
                                                size: 18,
                                                color: EduxColors.rose600,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                ],
                              ],
                            ),
                          ),
                        ],
                        if (step == 2) ...[
                          Text(
                            'When do you enjoy studying most?',
                            style: EduxText.body(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 8),
                          for (final opt in const [
                            (
                              id: PreferredStudyTime.earlyBird,
                              title: 'Early Bird',
                              desc: 'Fresh 05:00–07:00 morning sessions + light evening'
                            ),
                            (
                              id: PreferredStudyTime.afternoon,
                              title: 'Afternoon Flow',
                              desc: 'Best focus 15:00–18:00 right after school rest'
                            ),
                            (
                              id: PreferredStudyTime.nightOwl,
                              title: 'Night Owl',
                              desc: 'Quiet 19:00–22:00 night blocks, skips dawn hours'
                            ),
                            (
                              id: PreferredStudyTime.balanced,
                              title: 'Balanced Rhythm',
                              desc: 'Mixes steady morning/evening + strong weekends'
                            ),
                          ])
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(14),
                                onTap: () => setModalState(() {
                                  config = _copyConfig(config, preferredTime: opt.id);
                                }),
                                child: Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(14),
                                    color: config.preferredTime == opt.id
                                        ? (isDark
                                            ? EduxColors.sky500.withOpacity(0.18)
                                            : EduxColors.sky50)
                                        : (isDark
                                            ? EduxColors.slate900.withOpacity(0.7)
                                            : Colors.white),
                                    border: Border.all(
                                      width: config.preferredTime == opt.id ? 1.6 : 1,
                                      color: config.preferredTime == opt.id
                                          ? EduxColors.sky500
                                          : (isDark
                                              ? Colors.white.withOpacity(0.12)
                                              : EduxColors.slate200),
                                    ),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        opt.title,
                                        style: EduxText.body(
                                          fontSize: 13,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        opt.desc,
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
                              ),
                            ),
                          const SizedBox(height: 8),
                          Text(
                            'Anti-Burnout Pacing',
                            style: EduxText.body(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              for (final p in const [
                                (id: StudyPacing.gentle, label: 'Gentle\n(1h + Break)'),
                                (id: StudyPacing.balanced, label: 'Balanced\n(2h + Break)'),
                                (id: StudyPacing.sprint, label: 'Sprint\n(2–3h)'),
                              ])
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 3),
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(12),
                                      onTap: () => setModalState(() {
                                        config = _copyConfig(config, pacing: p.id);
                                      }),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          vertical: 10,
                                          horizontal: 6,
                                        ),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(12),
                                          color: config.pacing == p.id
                                              ? (isDark
                                                  ? EduxColors.emerald500.withOpacity(0.18)
                                                  : EduxColors.emerald50)
                                              : (isDark
                                                  ? EduxColors.slate900.withOpacity(0.7)
                                                  : Colors.white),
                                          border: Border.all(
                                            color: config.pacing == p.id
                                                ? EduxColors.emerald500
                                                : (isDark
                                                    ? Colors.white.withOpacity(0.12)
                                                    : EduxColors.slate200),
                                          ),
                                        ),
                                        child: FittedBox(
                                          fit: BoxFit.scaleDown,
                                          child: Text(
                                            p.label,
                                            textAlign: TextAlign.center,
                                            style: EduxText.body(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Text(
                            'Weekday Self-Study: ${config.weekdayStudyHours}h / day',
                            style: EduxText.body(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Slider(
                            min: 1,
                            max: 6,
                            divisions: 5,
                            value: config.weekdayStudyHours.toDouble(),
                            onChanged: (v) => setModalState(() {
                              config = _copyConfig(
                                config,
                                weekdayStudyHours: v.round(),
                              );
                            }),
                          ),
                          Text(
                            'Weekend Self-Study: ${config.weekendStudyHours}h / day',
                            style: EduxText.body(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          Slider(
                            min: 1,
                            max: 8,
                            divisions: 7,
                            value: config.weekendStudyHours.toDouble(),
                            onChanged: (v) => setModalState(() {
                              config = _copyConfig(
                                config,
                                weekendStudyHours: v.round(),
                              );
                            }),
                          ),
                        ],
                        if (step == 3) ...[
                          TextField(
                            controller: examNameCtrl,
                            onChanged: (v) => setModalState(() {
                              config = _copyConfig(config, examName: v);
                            }),
                            decoration: const InputDecoration(
                              labelText: 'Upcoming Exam Name',
                              hintText: 'e.g., G.C.E. A/L Term Exam',
                            ),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              for (final d in const [7, 14, 30, 60, 90])
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 2),
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(10),
                                      onTap: () => setModalState(() {
                                        config = _copyConfig(config, daysUntilExam: d);
                                      }),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(vertical: 9),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(10),
                                          color: config.daysUntilExam == d
                                              ? EduxColors.rose600
                                              : (isDark
                                                  ? EduxColors.slate900.withOpacity(0.7)
                                                  : Colors.white),
                                          border: Border.all(
                                            color: config.daysUntilExam == d
                                                ? EduxColors.rose600
                                                : (isDark
                                                    ? Colors.white.withOpacity(0.12)
                                                    : EduxColors.slate200),
                                          ),
                                        ),
                                        child: FittedBox(
                                          fit: BoxFit.scaleDown,
                                          child: Text(
                                            '${d}d',
                                            textAlign: TextAlign.center,
                                            style: EduxText.mono(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w800,
                                              color: config.daysUntilExam == d
                                                  ? Colors.white
                                                  : (isDark
                                                      ? EduxColors.slate200
                                                      : EduxColors.slate700),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          Text(
                            'Subject Weights',
                            style: EduxText.body(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 8),
                          for (final sp in config.subjectPreferences)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(12),
                                  color: isDark
                                      ? EduxColors.slate900.withOpacity(0.72)
                                      : Colors.white,
                                  border: Border.all(
                                    color: isDark
                                        ? Colors.white.withOpacity(0.10)
                                        : EduxColors.slate200,
                                  ),
                                ),
                                child: LayoutBuilder(
                                  builder: (context, c) {
                                    final subjectText = Text(
                                      sp.subject,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    );
                                    final pills = Wrap(
                                      spacing: 4,
                                      runSpacing: 4,
                                      children: [
                                        for (final lvl in const [
                                          (id: SubjectPriorityLevel.weak, label: 'Boost'),
                                          (id: SubjectPriorityLevel.normal, label: 'Normal'),
                                          (id: SubjectPriorityLevel.strong, label: 'Strong'),
                                        ])
                                          InkWell(
                                            borderRadius: BorderRadius.circular(8),
                                            onTap: () => setModalState(() {
                                              config = _copyConfig(
                                                config,
                                                subjectPreferences: config.subjectPreferences
                                                    .map((item) => item.subject == sp.subject
                                                        ? SubjectPreferenceInput(
                                                            subject: item.subject,
                                                            priority: lvl.id,
                                                          )
                                                        : item)
                                                    .toList(),
                                              );
                                            }),
                                            child: Container(
                                              padding: const EdgeInsets.symmetric(
                                                horizontal: 8,
                                                vertical: 5,
                                              ),
                                              decoration: BoxDecoration(
                                                borderRadius: BorderRadius.circular(8),
                                                color: sp.priority == lvl.id
                                                    ? (lvl.id == SubjectPriorityLevel.weak
                                                        ? EduxColors.rose600
                                                        : lvl.id == SubjectPriorityLevel.strong
                                                            ? EduxColors.emerald600
                                                            : EduxColors.sky600)
                                                    : Colors.transparent,
                                                border: Border.all(
                                                  color: sp.priority == lvl.id
                                                      ? Colors.transparent
                                                      : (isDark
                                                          ? Colors.white.withOpacity(0.12)
                                                          : EduxColors.slate200),
                                                ),
                                              ),
                                              child: Text(
                                                lvl.label,
                                                style: EduxText.body(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w700,
                                                  color: sp.priority == lvl.id
                                                      ? Colors.white
                                                      : (isDark
                                                          ? EduxColors.slate300
                                                          : EduxColors.slate700),
                                                ),
                                              ),
                                            ),
                                          ),
                                      ],
                                    );
                                    if (c.maxWidth < 340) {
                                      return Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          subjectText,
                                          const SizedBox(height: 8),
                                          pills,
                                        ],
                                      );
                                    }
                                    return Row(
                                      children: [
                                        Expanded(child: subjectText),
                                        const SizedBox(width: 8),
                                        pills,
                                      ],
                                    );
                                  },
                                ),
                              ),
                            ),
                          Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: extraSubjectCtrl,
                                  decoration: const InputDecoration(
                                    labelText: 'Add Subject (Optional)',
                                    hintText: 'e.g., ICT',
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              EduxSecondaryButton(
                                label: 'Add',
                                onPressed: () {
                                  final clean = extraSubjectCtrl.text.trim();
                                  if (clean.isEmpty) return;
                                  extraSubjectCtrl.clear();
                                  if (config.subjectPreferences.any(
                                    (s) => s.subject.toLowerCase() == clean.toLowerCase(),
                                  )) {
                                    return;
                                  }
                                  setModalState(() {
                                    config = _copyConfig(
                                      config,
                                      subjectPreferences: [
                                        ...config.subjectPreferences,
                                        SubjectPreferenceInput(
                                          subject: clean,
                                          priority: SubjectPriorityLevel.normal,
                                        ),
                                      ],
                                    );
                                  });
                                },
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          CheckboxListTile(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            value: config.prioritizePendingTasks,
                            onChanged: (v) => setModalState(() {
                              config = _copyConfig(
                                config,
                                prioritizePendingTasks: v ?? true,
                              );
                            }),
                            title: Text(
                              'Boost subjects with pending study tasks',
                              style: EduxText.body(fontSize: 12),
                            ),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(16),
                              color: isDark
                                  ? EduxColors.sky500.withOpacity(0.14)
                                  : EduxColors.sky50,
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.sky400.withOpacity(0.32)
                                    : EduxColors.sky200,
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${preview.summary.examPhaseLabel} · ${preview.summary.totalStudyHours}h Study · ${preview.summary.totalRechargeBreaks} Breaks',
                                  style: EduxText.mono(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w800,
                                    color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  preview.summary.coachNote,
                                  style: EduxText.body(fontSize: 12),
                                ),
                                const SizedBox(height: 8),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 6,
                                  children: sortedAllocation.take(6).map((entry) {
                                    return Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(8),
                                        color: isDark
                                            ? EduxColors.slate900.withOpacity(0.8)
                                            : Colors.white,
                                      ),
                                      child: Text(
                                        '${entry.key}: ${entry.value}h',
                                        style: EduxText.mono(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    );
                                  }).toList(),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    EduxSecondaryButton(
                      label: step > 1 ? 'Back' : 'Cancel',
                      onPressed: () {
                        if (step > 1) {
                          setModalState(() => step -= 1);
                        } else {
                          Navigator.of(ctx).pop();
                        }
                      },
                    ),
                    if (step < 3)
                      EduxPrimaryButton(
                        label: 'Continue',
                        icon: Icons.arrow_forward_rounded,
                        onPressed: () => setModalState(() => step += 1),
                      )
                    else
                      EduxPrimaryButton(
                        label: 'Apply Smart Timetable',
                        icon: Icons.auto_awesome_rounded,
                        onPressed: () {
                          onApply(preview.slots);
                          Navigator.of(ctx).pop();
                        },
                      ),
                  ],
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

SmartTimetableConfig _copyConfig(
  SmartTimetableConfig base, {
  int? wakeHour,
  int? sleepHour,
  int? breakfastHour,
  int? lunchHour,
  int? dinnerHour,
  bool? hasSchool,
  int? schoolStartHour,
  int? schoolEndHour,
  List<ExtraClassInput>? classes,
  PreferredStudyTime? preferredTime,
  StudyPacing? pacing,
  int? weekdayStudyHours,
  int? weekendStudyHours,
  String? examName,
  int? daysUntilExam,
  List<SubjectPreferenceInput>? subjectPreferences,
  bool? prioritizePendingTasks,
}) {
  return SmartTimetableConfig(
    wakeHour: wakeHour ?? base.wakeHour,
    sleepHour: sleepHour ?? base.sleepHour,
    breakfastHour: breakfastHour ?? base.breakfastHour,
    lunchHour: lunchHour ?? base.lunchHour,
    dinnerHour: dinnerHour ?? base.dinnerHour,
    hasSchool: hasSchool ?? base.hasSchool,
    schoolStartHour: schoolStartHour ?? base.schoolStartHour,
    schoolEndHour: schoolEndHour ?? base.schoolEndHour,
    classes: classes ?? base.classes,
    preferredTime: preferredTime ?? base.preferredTime,
    pacing: pacing ?? base.pacing,
    weekdayStudyHours: weekdayStudyHours ?? base.weekdayStudyHours,
    weekendStudyHours: weekendStudyHours ?? base.weekendStudyHours,
    examName: examName ?? base.examName,
    daysUntilExam: daysUntilExam ?? base.daysUntilExam,
    subjectPreferences: subjectPreferences ?? base.subjectPreferences,
    prioritizePendingTasks: prioritizePendingTasks ?? base.prioritizePendingTasks,
  );
}
