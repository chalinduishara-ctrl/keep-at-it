import 'package:flutter/material.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/validation.dart';
import '../widgets/edux_ui.dart';

class StudentOnboardingModal extends StatefulWidget {
  final String displayName;
  final int? initialAge;
  final StudyLevel? initialLevel;
  final String? initialStream;
  final List<String>? initialSubjects;
  final Future<void> Function({
    required int age,
    required StudyLevel studyLevel,
    required String stream,
    required List<String> selectedSubjects,
  }) onComplete;

  const StudentOnboardingModal({
    super.key,
    required this.displayName,
    this.initialAge,
    this.initialLevel,
    this.initialStream,
    this.initialSubjects,
    required this.onComplete,
  });

  @override
  State<StudentOnboardingModal> createState() => _StudentOnboardingModalState();
}

class _StudentOnboardingModalState extends State<StudentOnboardingModal> {
  late final TextEditingController _ageCtrl;
  late StudyLevel _studyLevel;
  late String _alStream;
  late List<String> _selectedSubjects;
  String _error = '';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _ageCtrl = TextEditingController(text: (widget.initialAge ?? 17).toString());
    _studyLevel = widget.initialLevel ?? StudyLevel.al;
    _alStream = (widget.initialStream != null && widget.initialStream!.contains('A/L'))
        ? widget.initialStream!
        : alStreamOptions.first.label;
    _selectedSubjects = widget.initialSubjects != null && widget.initialSubjects!.isNotEmpty
        ? List<String>.from(widget.initialSubjects!)
        : List<String>.from(alStreamOptions.first.defaultSubjectIds);
  }

  @override
  void dispose() {
    _ageCtrl.dispose();
    super.dispose();
  }

  void _switchLevel(StudyLevel next) {
    setState(() {
      _studyLevel = next;
      _error = '';
      _selectedSubjects = next == StudyLevel.ol
          ? List<String>.from(defaultOlSubjectIds)
          : List<String>.from(
              alStreamOptions
                  .firstWhere((o) => o.label == _alStream, orElse: () => alStreamOptions.first)
                  .defaultSubjectIds,
            );
    });
  }

  void _pickStream(AlStreamOption option) {
    setState(() {
      _alStream = option.label;
      _selectedSubjects = List<String>.from(option.defaultSubjectIds);
      _error = '';
    });
  }

  void _toggleSubject(String id) {
    setState(() {
      if (_selectedSubjects.contains(id)) {
        _selectedSubjects.remove(id);
      } else {
        if (_selectedSubjects.length >= 12) {
          _error = 'You can select up to 12 study subjects.';
          return;
        }
        _selectedSubjects.add(id);
      }
      _error = '';
    });
  }

  Future<void> _submit() async {
    final safeAge = sanitizeAge(_ageCtrl.text);
    if (safeAge == null) {
      setState(() => _error = 'Please enter a valid student age between 10 and 60.');
      return;
    }
    if (_selectedSubjects.isEmpty) {
      setState(() => _error = 'Please select at least 1 subject to personalize your library.');
      return;
    }
    final resolvedStream = _studyLevel == StudyLevel.ol ? 'G.C.E. O/L Scholar' : _alStream;
    setState(() {
      _saving = true;
      _error = '';
    });
    try {
      await widget.onComplete(
        age: safeAge,
        studyLevel: _studyLevel,
        stream: resolvedStream,
        selectedSubjects: _selectedSubjects,
      );
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _error = err.toString().isNotEmpty ? err.toString() : 'Could not save study profile.';
        _saving = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    final availableSubjects = _studyLevel == StudyLevel.ol ? olSubjects : alSubjects;
    final firstName = widget.displayName.split(' ').first;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Container(
      color: isDark
          ? const Color(0xFF020617).withOpacity(0.78)
          : EduxColors.slate900.withOpacity(0.48),
      child: SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + bottomInset),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 660, maxHeight: 740),
              child: GlassSurface(
                variant: GlassVariant.strong,
                borderRadius: 28,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Header
                      Container(
                        padding: const EdgeInsets.fromLTRB(22, 18, 22, 16),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: isDark
                                ? [
                                    EduxColors.sky500.withOpacity(0.16),
                                    EduxColors.indigo400.withOpacity(0.14),
                                  ]
                                : [EduxColors.sky50, const Color(0xFFE0E7FF).withOpacity(0.65)],
                          ),
                          border: Border(
                            bottom: BorderSide(
                              color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                            ),
                          ),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 42,
                              height: 42,
                              decoration: BoxDecoration(
                                color: primary,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: Icon(
                                Icons.school_rounded,
                                color: Theme.of(context).colorScheme.onPrimary,
                                size: 22,
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Personalize Your Study Workspace',
                                    style: EduxText.display(
                                      fontSize: 17.5,
                                      color: isDark ? Colors.white : EduxColors.slate900,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Welcome, $firstName — tailor your exam level & subjects.',
                                    style: EduxText.body(
                                      fontSize: 12.5,
                                      color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Scrollable Body
                      Flexible(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.all(22),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (_error.isNotEmpty) ...[
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  margin: const EdgeInsets.only(bottom: 16),
                                  decoration: BoxDecoration(
                                    color: isDark
                                        ? EduxColors.rose600.withOpacity(0.16)
                                        : const Color(0xFFFFF1F2),
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: isDark
                                          ? EduxColors.rose400.withOpacity(0.35)
                                          : const Color(0xFFFECDD3),
                                    ),
                                  ),
                                  child: Text(
                                    _error,
                                    style: EduxText.body(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: isDark ? const Color(0xFFFECDD3) : const Color(0xFFBE123C),
                                    ),
                                  ),
                                ),
                              ],

                              // Step 1: Age
                              Text(
                                '1. Your Age',
                                style: EduxText.display(
                                  fontSize: 14,
                                  color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                  SizedBox(
                                    width: 88,
                                    child: TextField(
                                      controller: _ageCtrl,
                                      keyboardType: TextInputType.number,
                                      textAlign: TextAlign.center,
                                      onChanged: (_) => setState(() {}),
                                      style: EduxText.mono(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? Colors.white : EduxColors.slate900,
                                      ),
                                      decoration: const InputDecoration(
                                        contentPadding: EdgeInsets.symmetric(vertical: 10, horizontal: 10),
                                      ),
                                    ),
                                  ),
                                  for (final quickAge in const [15, 16, 17, 18, 19, 20])
                                    InkWell(
                                      borderRadius: BorderRadius.circular(11),
                                      onTap: () => setState(() => _ageCtrl.text = '$quickAge'),
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 9),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(11),
                                          color: _ageCtrl.text == '$quickAge'
                                              ? primary
                                              : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
                                          border: Border.all(
                                            color: _ageCtrl.text == '$quickAge'
                                                ? primary
                                                : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.sky200),
                                          ),
                                        ),
                                        child: Text(
                                          '$quickAge yrs',
                                          style: EduxText.mono(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                            color: _ageCtrl.text == '$quickAge'
                                                ? Theme.of(context).colorScheme.onPrimary
                                                : (isDark ? EduxColors.slate300 : EduxColors.slate700),
                                          ),
                                        ),
                                      ),
                                    ),
                                ],
                              ),

                              const SizedBox(height: 20),

                              // Step 2: Study Level
                              Text(
                                '2. Exam Level',
                                style: EduxText.display(
                                  fontSize: 14,
                                  color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                ),
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: _LevelRadioCard(
                                      title: 'G.C.E. O/L',
                                      subtitle: 'Ordinary Level (Grades 10–11)',
                                      selected: _studyLevel == StudyLevel.ol,
                                      onTap: () => _switchLevel(StudyLevel.ol),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: _LevelRadioCard(
                                      title: 'G.C.E. A/L',
                                      subtitle: 'Advanced Level (Grades 12–13)',
                                      selected: _studyLevel == StudyLevel.al,
                                      onTap: () => _switchLevel(StudyLevel.al),
                                    ),
                                  ),
                                ],
                              ),

                              if (_studyLevel == StudyLevel.al) ...[
                                const SizedBox(height: 20),
                                Text(
                                  '3. A/L Subject Stream',
                                  style: EduxText.display(
                                    fontSize: 14,
                                    color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                  ),
                                ),
                                const SizedBox(height: 10),
                                LayoutBuilder(
                                  builder: (context, sc) {
                                    final cardW = sc.maxWidth >= 560
                                        ? (sc.maxWidth - 10) / 2
                                        : sc.maxWidth;
                                    return Wrap(
                                      spacing: 10,
                                      runSpacing: 10,
                                      children: alStreamOptions.map((opt) {
                                        final selected = _alStream == opt.label;
                                        return InkWell(
                                          borderRadius: BorderRadius.circular(14),
                                          onTap: () => _pickStream(opt),
                                          child: Container(
                                            width: cardW,
                                            padding: const EdgeInsets.all(13),
                                            decoration: BoxDecoration(
                                              borderRadius: BorderRadius.circular(14),
                                              color: selected
                                                  ? (isDark ? EduxColors.sky500.withOpacity(0.18) : EduxColors.sky50)
                                                  : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
                                              border: Border.all(
                                                width: selected ? 1.5 : 1,
                                                color: selected
                                                    ? primary
                                                    : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.sky200),
                                              ),
                                            ),
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  opt.label,
                                                  style: EduxText.display(
                                                    fontSize: 13.5,
                                                    color: selected
                                                        ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                                        : (isDark ? Colors.white : EduxColors.slate900),
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  opt.description,
                                                  style: EduxText.body(
                                                    fontSize: 11.5,
                                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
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

                              const SizedBox(height: 20),

                              // Step 4: Subjects Selection
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    '${_studyLevel == StudyLevel.al ? '4' : '3'}. Your Study Subjects',
                                    style: EduxText.display(
                                      fontSize: 14,
                                      color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                    ),
                                  ),
                                  Text(
                                    '${_selectedSubjects.length} selected',
                                    style: EduxText.mono(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: availableSubjects.map((sub) {
                                  final active = _selectedSubjects.contains(sub.id);
                                  return InkWell(
                                    borderRadius: BorderRadius.circular(11),
                                    onTap: () => _toggleSubject(sub.id),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(11),
                                        color: active
                                            ? (isDark ? EduxColors.sky500.withOpacity(0.20) : EduxColors.sky50)
                                            : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
                                        border: Border.all(
                                          color: active
                                              ? primary
                                              : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.sky200),
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          if (active) ...[
                                            Icon(
                                              Icons.check_rounded,
                                              size: 14,
                                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                            ),
                                            const SizedBox(width: 5),
                                          ],
                                          Text(
                                            '${sub.name} (${sub.code})',
                                            style: EduxText.body(
                                              fontSize: 12,
                                              fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                                              color: active
                                                  ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                                  : (isDark ? EduxColors.slate300 : EduxColors.slate700),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  );
                                }).toList(),
                              ),
                            ],
                          ),
                        ),
                      ),

                      // Footer CTA
                      Container(
                        padding: const EdgeInsets.fromLTRB(22, 14, 22, 18),
                        decoration: BoxDecoration(
                          border: Border(
                            top: BorderSide(
                              color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                            ),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            EduxPrimaryButton(
                              onPressed: _saving ? null : _submit,
                              loading: _saving,
                              icon: Icons.check_rounded,
                              label: _saving ? 'Saving Workspace...' : 'Save & Enter Workspace',
                              height: 48,
                            ),
                          ],
                        ),
                      ),
                    ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LevelRadioCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const _LevelRadioCard({
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          color: selected
              ? (isDark ? EduxColors.sky500.withOpacity(0.18) : EduxColors.sky50)
              : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
          border: Border.all(
            width: selected ? 1.5 : 1,
            color: selected
                ? primary
                : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.sky200),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  title,
                  style: EduxText.display(
                    fontSize: 15.5,
                    color: selected
                        ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                        : (isDark ? Colors.white : EduxColors.slate900),
                  ),
                ),
                Icon(
                  selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                  size: 18,
                  color: selected ? primary : EduxColors.slate400,
                ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              subtitle,
              style: EduxText.body(
                fontSize: 11.5,
                color: isDark ? EduxColors.slate400 : EduxColors.slate500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
