import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/study_progress_analytics.dart';
import '../widgets/edux_ui.dart';
import '../widgets/smart_timetable_wizard_dialog.dart';

const List<String> _days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const List<String> _sundayFirst = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
final List<int> _hours = List.generate(18, (i) => i + 5); // 05:00 - 22:00

class _SlotColorStyle {
  final Color bgLight;
  final Color bgDark;
  final Color borderLight;
  final Color borderDark;
  final Color fgLight;
  final Color fgDark;
  final Color swatch;

  const _SlotColorStyle({
    required this.bgLight,
    required this.bgDark,
    required this.borderLight,
    required this.borderDark,
    required this.fgLight,
    required this.fgDark,
    required this.swatch,
  });
}

const Map<String, _SlotColorStyle> _slotColors = {
  'sky': _SlotColorStyle(
    bgLight: Color(0xFFF0F9FF),
    bgDark: Color(0x260EA5E9),
    borderLight: Color(0xFFBAE6FD),
    borderDark: Color(0x5938BDF8),
    fgLight: Color(0xFF0C4A6E),
    fgDark: Color(0xFFE0F2FE),
    swatch: EduxColors.sky500,
  ),
  'indigo': _SlotColorStyle(
    bgLight: Color(0xFFEEF2FF),
    bgDark: Color(0x266366F1),
    borderLight: Color(0xFFC7D2FE),
    borderDark: Color(0x59818CF8),
    fgLight: Color(0xFF312E81),
    fgDark: Color(0xFFE0E7FF),
    swatch: EduxColors.indigo600,
  ),
  'emerald': _SlotColorStyle(
    bgLight: Color(0xFFECFDF5),
    bgDark: Color(0x2610B981),
    borderLight: Color(0xFFA7F3D0),
    borderDark: Color(0x5934D399),
    fgLight: Color(0xFF064E3B),
    fgDark: Color(0xFFD1FAE5),
    swatch: EduxColors.emerald600,
  ),
  'amber': _SlotColorStyle(
    bgLight: Color(0xFFFFFBEB),
    bgDark: Color(0x26F59E0B),
    borderLight: Color(0xFFFDE68A),
    borderDark: Color(0x59FBBF24),
    fgLight: Color(0xFF78350F),
    fgDark: Color(0xFFFEF3C7),
    swatch: EduxColors.amber600,
  ),
  'rose': _SlotColorStyle(
    bgLight: Color(0xFFFFF1F2),
    bgDark: Color(0x26F43F5E),
    borderLight: Color(0xFFFECDD3),
    borderDark: Color(0x59FB7185),
    fgLight: Color(0xFF881337),
    fgDark: Color(0xFFFFE4E6),
    swatch: EduxColors.rose600,
  ),
};

class TimetableScreen extends StatefulWidget {
  final Map<String, TimetableSlot> timetable;
  final List<String> selectedSubjects;
  final StudyLevel? studyLevel;
  final List<StudyTask> tasks;
  final ValueChanged<TimetableSlot> onSaveSlot;
  final ValueChanged<String> onDeleteSlot;
  final ValueChanged<Map<String, TimetableSlot>>? onReplaceTimetable;

  const TimetableScreen({
    super.key,
    required this.timetable,
    this.selectedSubjects = const [],
    this.studyLevel,
    this.tasks = const [],
    required this.onSaveSlot,
    required this.onDeleteSlot,
    this.onReplaceTimetable,
  });

  @override
  State<TimetableScreen> createState() => _TimetableScreenState();
}

class _TimetableScreenState extends State<TimetableScreen> {
  late String _selectedDayMobile;

  @override
  void initState() {
    super.initState();
    final idx = DateTime.now().weekday % 7;
    _selectedDayMobile = _sundayFirst[idx];
  }

  void _openEditor(String day, int hour) {
    final id = '$day-$hour';
    final existing = widget.timetable[id];
    final subjectCtrl = TextEditingController(text: existing?.subject ?? '');
    final roomCtrl = TextEditingController(text: existing?.room ?? '');
    final timeCtrl = TextEditingController(
      text: existing?.timeLabel ?? '${hour.toString().padLeft(2, '0')}:00',
    );
    var color = existing?.color ?? 'sky';
    var error = '';

    EduxGlassDialog.show<void>(
      context,
      title: 'Schedule Session',
      subtitle: '$day · ${hour.toString().padLeft(2, '0')}:00',
      icon: Icons.calendar_today_rounded,
      maxWidth: 480,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (error.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(10),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    color: isDark
                        ? EduxColors.rose600.withOpacity(0.16)
                        : const Color(0xFFFFF1F2),
                    border: Border.all(
                      color: isDark
                          ? EduxColors.rose400.withOpacity(0.35)
                          : const Color(0xFFFECDD3),
                    ),
                  ),
                  child: Text(
                    error,
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: isDark ? const Color(0xFFFECDD3) : const Color(0xFFBE123C),
                    ),
                  ),
                ),
              ],
              TextField(
                controller: subjectCtrl,
                decoration: const InputDecoration(
                  labelText: 'Subject or Topic',
                  hintText: 'e.g., Combined Maths — Vectors',
                ),
              ),
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, c) {
                  final roomField = TextField(
                    controller: roomCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Room or Notes',
                      hintText: 'Hall A / Online',
                    ),
                  );
                  final timeField = TextField(
                    controller: timeCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Display Time',
                      hintText: '08:00',
                    ),
                  );
                  if (c.maxWidth < 340) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        roomField,
                        const SizedBox(height: 10),
                        timeField,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(child: roomField),
                      const SizedBox(width: 10),
                      Expanded(child: timeField),
                    ],
                  );
                },
              ),
              const SizedBox(height: 14),
              Text(
                'Color Accent',
                style: EduxText.body(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: ['sky', 'indigo', 'emerald', 'amber', 'rose'].map((c) {
                  final st = _slotColors[c]!;
                  final isSelected = color == c;
                  return InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: () => setModalState(() => color = c),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        color: isSelected
                            ? (isDark ? st.bgDark : st.bgLight)
                            : (isDark ? EduxColors.slate900.withOpacity(0.7) : Colors.white),
                        border: Border.all(
                          width: isSelected ? 1.6 : 1,
                          color: isSelected
                              ? st.swatch
                              : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.slate200),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 12,
                            height: 12,
                            decoration: BoxDecoration(
                              color: st.swatch,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            c[0].toUpperCase() + c.substring(1),
                            style: EduxText.body(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: isSelected
                                  ? (isDark ? st.fgDark : st.fgLight)
                                  : (isDark ? EduxColors.slate300 : EduxColors.slate700),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 18),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (existing != null)
                    EduxSecondaryButton(
                      onPressed: () {
                        widget.onDeleteSlot(id);
                        Navigator.of(ctx).pop();
                      },
                      icon: Icons.delete_outline_rounded,
                      label: 'Clear Slot',
                      accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                    ),
                  EduxSecondaryButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    label: 'Cancel',
                  ),
                  EduxPrimaryButton(
                    onPressed: () {
                      if (subjectCtrl.text.trim().isEmpty) {
                        setModalState(() => error = 'Please enter a subject name.');
                        return;
                      }
                      widget.onSaveSlot(TimetableSlot(
                        id: id,
                        day: day,
                        hour: hour,
                        subject: subjectCtrl.text.trim(),
                        room: roomCtrl.text.trim(),
                        timeLabel: timeCtrl.text.trim().isNotEmpty
                            ? timeCtrl.text.trim()
                            : '${hour.toString().padLeft(2, '0')}:00',
                        color: color,
                      ));
                      Navigator.of(ctx).pop();
                    },
                    icon: Icons.check_rounded,
                    label: 'Save Session',
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }

  void _openSmartWizard() {
    final replaceFn = widget.onReplaceTimetable;
    if (replaceFn == null) return;
    SmartTimetableWizardDialog.show(
      context,
      studyLevel: widget.studyLevel,
      selectedSubjects: widget.selectedSubjects,
      tasks: widget.tasks,
      onApply: replaceFn,
    );
  }

  void _confirmClearTimetable() {
    final replaceFn = widget.onReplaceTimetable;
    if (replaceFn == null) return;
    EduxGlassDialog.show<void>(
      context,
      title: 'Clear Timetable?',
      subtitle: 'Removes all scheduled slots so you can rebuild from scratch.',
      icon: Icons.delete_sweep_rounded,
      maxWidth: 420,
      child: Builder(
        builder: (dCtx) => SizedBox(
          width: double.infinity,
          child: Wrap(
            alignment: WrapAlignment.end,
            spacing: 8,
            runSpacing: 8,
            children: [
              EduxSecondaryButton(
                label: 'Cancel',
                onPressed: () => Navigator.of(dCtx).pop(),
              ),
              EduxPrimaryButton(
                label: 'Clear All',
                icon: Icons.delete_outline_rounded,
                onPressed: () {
                  replaceFn(const {});
                  Navigator.of(dCtx).pop();
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenW = MediaQuery.sizeOf(context).width;
    final studyHoursCount = widget.timetable.values
        .where((s) => s.subject.trim().isNotEmpty && !isRoutineOrBreakSlot(s))
        .length;

    return GlassSurface(
      borderRadius: 24,
      padding: EdgeInsets.all(EduxResponsive.cardPadding(screenW)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 10,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Weekly Study Timetable',
                    style: EduxText.display(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  Text(
                    'Generate an exam-smart weekly routine or tap any slot to customize.',
                    style: EduxText.body(
                      fontSize: 12.5,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                ],
              ),
              Wrap(
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                runSpacing: 8,
                children: [
                  Text(
                    '${studyHoursCount}h study · ${widget.timetable.length} blocks',
                    style: EduxText.mono(
                      fontSize: 12,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                  if (widget.onReplaceTimetable != null)
                    EduxPrimaryButton(
                      height: 38,
                      label: 'Smart Builder',
                      icon: Icons.auto_awesome_rounded,
                      onPressed: _openSmartWizard,
                    ),
                  if (widget.onReplaceTimetable != null && widget.timetable.isNotEmpty)
                    EduxSecondaryButton(
                      label: 'Clear',
                      icon: Icons.delete_outline_rounded,
                      onPressed: _confirmClearTimetable,
                    ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 18),

          LayoutBuilder(
            builder: (context, c) {
              if (c.maxWidth < 740) {
                // Mobile single-day selector + hour list
                return Column(
                  children: [
                    Row(
                      children: _days.map((d) {
                        final active = _selectedDayMobile == d;
                        return Expanded(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 2),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(11),
                              onTap: () => setState(() => _selectedDayMobile = d),
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 160),
                                height: 38,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(11),
                                  color: active
                                      ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                                      : (isDark
                                          ? EduxColors.slate900.withOpacity(0.75)
                                          : Colors.white),
                                  border: Border.all(
                                    color: active
                                        ? (isDark ? EduxColors.sky300 : EduxColors.sky500)
                                        : (isDark
                                            ? Colors.white.withOpacity(0.12)
                                            : EduxColors.sky200),
                                  ),
                                ),
                                child: FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    d,
                                    style: EduxText.mono(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                      color: active
                                          ? (isDark ? EduxColors.slate950 : Colors.white)
                                          : (isDark ? EduxColors.slate200 : EduxColors.slate700),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 12),
                    ..._hours.map((hour) {
                      final id = '$_selectedDayMobile-$hour';
                      final slot = widget.timetable[id];
                      final st = slot != null ? (_slotColors[slot.color] ?? _slotColors['sky']!) : null;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(14),
                          onTap: () => _openEditor(_selectedDayMobile, hour),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(14),
                              color: isDark
                                  ? EduxColors.slate900.withOpacity(0.72)
                                  : Colors.white.withOpacity(0.90),
                              border: Border.all(
                                color: isDark
                                    ? Colors.white.withOpacity(0.10)
                                    : EduxColors.sky100,
                              ),
                            ),
                            child: Row(
                              children: [
                                SizedBox(
                                  width: 54,
                                  child: Text(
                                    '${hour.toString().padLeft(2, '0')}:00',
                                    style: EduxText.mono(
                                      fontSize: 12,
                                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  child: slot != null && st != null
                                      ? Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 12,
                                            vertical: 8,
                                          ),
                                          decoration: BoxDecoration(
                                            color: isDark ? st.bgDark : st.bgLight,
                                            borderRadius: BorderRadius.circular(10),
                                            border: Border.all(
                                              color: isDark ? st.borderDark : st.borderLight,
                                            ),
                                          ),
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                slot.subject,
                                                style: EduxText.body(
                                                  fontSize: 13.5,
                                                  fontWeight: FontWeight.w700,
                                                  color: isDark ? st.fgDark : st.fgLight,
                                                ),
                                              ),
                                              Text(
                                                slot.room.isNotEmpty ? slot.room : slot.timeLabel,
                                                style: EduxText.body(
                                                  fontSize: 11.5,
                                                  color: (isDark ? st.fgDark : st.fgLight)
                                                      .withOpacity(0.8),
                                                ),
                                              ),
                                            ],
                                          ),
                                        )
                                      : Text(
                                          'Empty slot · Tap to schedule',
                                          style: EduxText.body(
                                            fontSize: 12,
                                            color: isDark
                                                ? EduxColors.slate500
                                                : EduxColors.slate400,
                                          ),
                                        ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),
                  ],
                );
              }

              // Desktop 7-Day Grid
              return SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: SizedBox(
                  width: c.maxWidth.clamp(820.0, 1400.0),
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: isDark ? EduxColors.sky500.withOpacity(0.25) : EduxColors.sky200,
                      ),
                      color: isDark
                          ? EduxColors.slate900.withOpacity(0.75)
                          : Colors.white.withOpacity(0.85),
                    ),
                    child: Column(
                      children: [
                        Container(
                          decoration: BoxDecoration(
                            color: isDark ? EduxColors.slate800.withOpacity(0.85) : EduxColors.sky50,
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(17)),
                            border: Border(
                              bottom: BorderSide(
                                color: isDark
                                    ? EduxColors.sky500.withOpacity(0.25)
                                    : EduxColors.sky200,
                              ),
                            ),
                          ),
                          child: Row(
                            children: [
                              SizedBox(
                                width: 72,
                                child: Padding(
                                  padding: const EdgeInsets.all(10),
                                  child: Text(
                                    'Time',
                                    textAlign: TextAlign.center,
                                    style: EduxText.body(fontSize: 12, fontWeight: FontWeight.w700),
                                  ),
                                ),
                              ),
                              for (final d in _days)
                                Expanded(
                                  child: Container(
                                    padding: const EdgeInsets.all(10),
                                    decoration: BoxDecoration(
                                      border: Border(
                                        left: BorderSide(
                                          color: isDark
                                              ? EduxColors.sky500.withOpacity(0.20)
                                              : EduxColors.sky200.withOpacity(0.7),
                                        ),
                                      ),
                                    ),
                                    child: Text(
                                      d,
                                      textAlign: TextAlign.center,
                                      style: EduxText.mono(fontSize: 12, fontWeight: FontWeight.w800),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                        ..._hours.map((hour) {
                          return Container(
                            decoration: BoxDecoration(
                              border: Border(
                                top: BorderSide(
                                  color: isDark
                                      ? EduxColors.slate800
                                      : EduxColors.slate200.withOpacity(0.6),
                                ),
                              ),
                            ),
                            child: Row(
                              children: [
                                SizedBox(
                                  width: 72,
                                  child: Text(
                                    '${hour.toString().padLeft(2, '0')}:00',
                                    textAlign: TextAlign.center,
                                    style: EduxText.mono(
                                      fontSize: 11.5,
                                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                    ),
                                  ),
                                ),
                                for (final d in _days)
                                  Expanded(
                                    child: InkWell(
                                      onTap: () => _openEditor(d, hour),
                                      child: Container(
                                        height: 68,
                                        padding: const EdgeInsets.all(5),
                                        decoration: BoxDecoration(
                                          border: Border(
                                            left: BorderSide(
                                              color: isDark
                                                  ? EduxColors.slate800
                                                  : EduxColors.slate200.withOpacity(0.6),
                                            ),
                                          ),
                                        ),
                                        child: Builder(
                                          builder: (_) {
                                            final slot = widget.timetable['$d-$hour'];
                                            if (slot == null) {
                                              return const SizedBox.shrink();
                                            }
                                            final st = _slotColors[slot.color] ?? _slotColors['sky']!;
                                            return Container(
                                              padding: const EdgeInsets.all(6),
                                              decoration: BoxDecoration(
                                                color: isDark ? st.bgDark : st.bgLight,
                                                borderRadius: BorderRadius.circular(10),
                                                border: Border.all(
                                                  color: isDark ? st.borderDark : st.borderLight,
                                                ),
                                              ),
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                                children: [
                                                  Text(
                                                    slot.subject,
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: EduxText.body(
                                                      fontSize: 11.5,
                                                      fontWeight: FontWeight.w800,
                                                      color: isDark ? st.fgDark : st.fgLight,
                                                    ),
                                                  ),
                                                  Text(
                                                    slot.room.isNotEmpty
                                                        ? slot.room
                                                        : slot.timeLabel,
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: EduxText.body(
                                                      fontSize: 10,
                                                      color: (isDark ? st.fgDark : st.fgLight)
                                                          .withOpacity(0.8),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            );
                                          },
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ],
      ),
    );
  }
}
