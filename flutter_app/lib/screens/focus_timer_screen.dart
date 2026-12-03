import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/study_stats.dart';
import '../widgets/edux_ui.dart';

class _TimerPreset {
  final String label;
  final int minutes;
  const _TimerPreset(this.label, this.minutes);
}

const List<_TimerPreset> _presets = [
  _TimerPreset('Pomodoro', 25),
  _TimerPreset('Deep Focus', 50),
  _TimerPreset('Sprint', 15),
  _TimerPreset('Break', 5),
];

class FocusTimerScreen extends StatefulWidget {
  final int totalStudyMinutes;
  final int sessionsCompleted;
  final bool soundEffects;
  final List<String> selectedSubjects;
  final StudyLevel? studyLevel;
  final void Function(int minutes, {bool completeSession}) onLogStudyMinutes;
  final VoidCallback onToggleSound;

  const FocusTimerScreen({
    super.key,
    required this.totalStudyMinutes,
    required this.sessionsCompleted,
    required this.soundEffects,
    this.selectedSubjects = const [],
    this.studyLevel,
    required this.onLogStudyMinutes,
    required this.onToggleSound,
  });

  @override
  State<FocusTimerScreen> createState() => _FocusTimerScreenState();
}

class _FocusTimerScreenState extends State<FocusTimerScreen> {
  int _presetMinutes = 25;
  int _secondsLeft = 25 * 60;
  bool _isRunning = false;
  bool _justCompleted = false;
  int _sessionLoggedToday = 0;
  late String _selectedSubject;
  int _elapsedSeconds = 0;
  Timer? _timer;

  List<String> get _subjectOptions => buildOrderedSubjectNames(
        widget.selectedSubjects,
        widget.studyLevel,
        extraFallbacks: const ['O/L Revision', 'General'],
      );

  @override
  void initState() {
    super.initState();
    _selectedSubject = _subjectOptions.first;
  }

  @override
  void didUpdateWidget(covariant FocusTimerScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final opts = _subjectOptions;
    if (!_isRunning &&
        (!opts.contains(_selectedSubject) ||
            (oldWidget.selectedSubjects.isEmpty && widget.selectedSubjects.isNotEmpty))) {
      _selectedSubject = opts.first;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _toggleRun() {
    if (_isRunning) {
      _timer?.cancel();
      setState(() => _isRunning = false);
      return;
    }
    setState(() {
      _isRunning = true;
      _justCompleted = false;
    });
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      if (_secondsLeft <= 1) {
        _timer?.cancel();
        final nextElapsed = _elapsedSeconds + 1;
        final loggedMinute = nextElapsed % 60 == 0 ? 1 : 0;
        widget.onLogStudyMinutes(loggedMinute, completeSession: true);
        if (widget.soundEffects) {
          SystemSound.play(SystemSoundType.alert);
          HapticFeedback.mediumImpact();
        }
        setState(() {
          _secondsLeft = _presetMinutes * 60;
          _isRunning = false;
          _justCompleted = true;
          _elapsedSeconds = 0;
          _sessionLoggedToday += loggedMinute;
        });
      } else {
        final nextElapsed = _elapsedSeconds + 1;
        var extraMinute = 0;
        if (nextElapsed % 60 == 0) {
          widget.onLogStudyMinutes(1);
          extraMinute = 1;
        }
        setState(() {
          _secondsLeft -= 1;
          _elapsedSeconds = nextElapsed;
          _sessionLoggedToday += extraMinute;
        });
      }
    });
  }

  void _selectPreset(int minutes) {
    _timer?.cancel();
    setState(() {
      _isRunning = false;
      _justCompleted = false;
      _presetMinutes = minutes;
      _secondsLeft = minutes * 60;
      _elapsedSeconds = 0;
    });
  }

  void _resetTimer() {
    _timer?.cancel();
    setState(() {
      _isRunning = false;
      _justCompleted = false;
      _secondsLeft = _presetMinutes * 60;
      _elapsedSeconds = 0;
    });
  }

  void _completeAndLog() {
    _timer?.cancel();
    final unloggedMinutes = math.max(1, _elapsedSeconds ~/ 60);
    widget.onLogStudyMinutes(unloggedMinutes, completeSession: true);
    if (widget.soundEffects) {
      SystemSound.play(SystemSoundType.alert);
      HapticFeedback.mediumImpact();
    }
    setState(() {
      _isRunning = false;
      _justCompleted = true;
      _sessionLoggedToday += unloggedMinutes;
      _elapsedSeconds = 0;
      _secondsLeft = _presetMinutes * 60;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final mq = MediaQuery.sizeOf(context);
    final totalSec = _presetMinutes * 60;
    final progress = totalSec > 0 ? ((totalSec - _secondsLeft) / totalSec).clamp(0.0, 1.0) : 0.0;
    final formatted = formatTimerSeconds(_secondsLeft);
    final ringAccent = isDark ? EduxColors.sky400 : EduxColors.sky600;

    return GlassSurface(
      borderRadius: 28,
      padding: EdgeInsets.all(EduxResponsive.cardPadding(mq.width)),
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
                    'Focus Study Timer',
                    style: EduxText.display(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  Text(
                    'Track deep-work sessions synced to your academic leaderboard.',
                    style: EduxText.body(
                      fontSize: 12.5,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                ],
              ),
              EduxSecondaryButton(
                onPressed: widget.onToggleSound,
                icon: widget.soundEffects ? Icons.volume_up_rounded : Icons.volume_off_rounded,
                label: widget.soundEffects ? 'Chime On' : 'Muted',
                height: 40,
              ),
            ],
          ),

          const SizedBox(height: 18),

          // Preset Mode Switcher
          Center(
            child: EduxSegmentedControl<int>(
              value: _presetMinutes,
              options: _presets
                  .map(
                    (p) => EduxSegmentOption<int>(
                      value: p.minutes,
                      label: p.label,
                      badge: '${p.minutes}m',
                    ),
                  )
                  .toList(),
              onChanged: _selectPreset,
            ),
          ),

          if (_justCompleted) ...[
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                color: isDark
                    ? EduxColors.emerald400.withOpacity(0.14)
                    : const Color(0xFFECFDF5),
                border: Border.all(
                  color: isDark
                      ? EduxColors.emerald400.withOpacity(0.35)
                      : const Color(0xFFA7F3D0),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    Icons.check_circle_rounded,
                    size: 17,
                    color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                  ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      'Focus sprint logged to your $_selectedSubject study total!',
                      style: EduxText.body(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          const SizedBox(height: 24),

          // Circular Progress Ring with Luminous Halo
          Center(
            child: LayoutBuilder(
              builder: (context, ringConstraints) {
                final maxRing = mq.height < EduxResponsive.shortHeightMax ? 204.0 : 248.0;
                final ringSize = math.min(
                  maxRing,
                  math.max(168.0, ringConstraints.maxWidth * 0.84),
                );
                final innerSize = ringSize - 12;
                final timerFont = ringSize < 210 ? 38.0 : 50.0;
                return Container(
                  width: ringSize,
                  height: ringSize,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        ringAccent.withOpacity(isDark ? 0.14 : 0.08),
                        Colors.transparent,
                      ],
                    ),
                  ),
                  child: Stack(
                    alignment: Alignment.center,
                    children: [
                      CustomPaint(
                        size: Size(innerSize, innerSize),
                        painter: _TimerRingPainter(
                          progress: progress,
                          trackColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                          fillColor: ringAccent,
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              _selectedSubject,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.center,
                              style: EduxText.body(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                              ),
                            ),
                            const SizedBox(height: 6),
                            FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                '${formatted.minutes}:${formatted.seconds}',
                                style: EduxText.mono(
                                  fontSize: timerFont,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              _isRunning ? 'Session in progress' : 'Ready to focus',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.body(
                                fontSize: 12,
                                color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),

          const SizedBox(height: 24),

          // Controls
          Wrap(
            alignment: WrapAlignment.center,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 10,
            runSpacing: 10,
            children: [
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: math.min(260.0, math.max(180.0, mq.width - 72.0)),
                ),
                child: EduxDropdown<String>(
                  value: _subjectOptions.contains(_selectedSubject)
                      ? _selectedSubject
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
                    if (v != null) setState(() => _selectedSubject = v);
                  },
                ),
              ),
              EduxPrimaryButton(
                onPressed: _toggleRun,
                icon: _isRunning ? Icons.pause_rounded : Icons.play_arrow_rounded,
                label: _isRunning ? 'Pause' : 'Start Focus',
                height: 46,
              ),
              EduxSecondaryButton(
                onPressed: _resetTimer,
                icon: Icons.refresh_rounded,
                label: 'Reset',
                height: 46,
              ),
              EduxSecondaryButton(
                onPressed: _completeAndLog,
                icon: Icons.check_circle_outline_rounded,
                label: 'Complete & Log',
                accentColor: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                height: 46,
              ),
            ],
          ),

          const SizedBox(height: 24),
          Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200),
          const SizedBox(height: 16),

          // Totals Footer
          Row(
            children: [
              Expanded(
                child: _TimerFooterStat(label: 'Logged Today', value: '$_sessionLoggedToday min'),
              ),
              Expanded(
                child: _TimerFooterStat(
                  label: 'All-Time Focus',
                  value: formatStudyHours(widget.totalStudyMinutes),
                ),
              ),
              Expanded(
                child: _TimerFooterStat(label: 'Sessions', value: '${widget.sessionsCompleted}'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TimerFooterStat extends StatelessWidget {
  final String label;
  final String value;
  const _TimerFooterStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Column(
      children: [
        Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: EduxText.body(
            fontSize: 12,
            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
          ),
        ),
        const SizedBox(height: 4),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            value,
            style: EduxText.mono(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              color: isDark ? Colors.white : EduxColors.slate900,
            ),
          ),
        ),
      ],
    );
  }
}

class _TimerRingPainter extends CustomPainter {
  final double progress;
  final Color trackColor;
  final Color fillColor;

  const _TimerRingPainter({
    required this.progress,
    required this.trackColor,
    required this.fillColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = (size.width - 18) / 2;

    canvas.drawCircle(
      c,
      r,
      Paint()
        ..color = trackColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 10,
    );

    final sweep = 2 * math.pi * progress.clamp(0.0, 1.0);
    if (sweep > 0) {
      canvas.drawArc(
        Rect.fromCircle(center: c, radius: r),
        -math.pi / 2,
        sweep,
        false,
        Paint()
          ..color = fillColor
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeWidth = 10,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _TimerRingPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.trackColor != trackColor;
}
