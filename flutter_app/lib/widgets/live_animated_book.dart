import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';

class LiveAnimatedBookStage extends StatefulWidget {
  final AccentTheme accent;
  final EduxThemeMode themeMode;

  const LiveAnimatedBookStage({
    super.key,
    required this.accent,
    required this.themeMode,
  });

  @override
  State<LiveAnimatedBookStage> createState() => _LiveAnimatedBookStageState();
}

class _LiveAnimatedBookStageState extends State<LiveAnimatedBookStage>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 9),
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = widget.themeMode == EduxThemeMode.dark;
    final palette = EduxColors.paletteFor(widget.accent);
    final strokeColor = palette.adaptivePrimary(isDark);
    final calloutColor = palette.adaptiveSoft(isDark);

    return IgnorePointer(
      child: Container(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: isDark
                  ? const [EduxColors.darkBgTop, EduxColors.darkBgMid, EduxColors.darkBgBottom]
                  : const [EduxColors.lightBgTop, EduxColors.lightBgMid, EduxColors.lightBgBottom],
            ),
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              // Ambient luminous studio blooms
              Positioned(
                top: -110,
                right: -60,
                child: Container(
                  width: 620,
                  height: 620,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: isDark
                          ? [
                              palette.darkSoft,
                              EduxColors.sky500.withOpacity(0.18),
                              EduxColors.indigo600.withOpacity(0.10),
                              Colors.transparent,
                            ]
                          : [
                              palette.soft,
                              const Color(0xFFDBEAFE).withOpacity(0.42),
                              Colors.transparent,
                            ],
                    ),
                  ),
                ),
              ),
              Positioned(
                bottom: -140,
                left: -60,
                child: Container(
                  width: 560,
                  height: 560,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: isDark
                          ? [
                              const Color(0xFF1D4ED8).withOpacity(0.24),
                              EduxColors.sky400.withOpacity(0.14),
                              Colors.transparent,
                            ]
                          : [
                              EduxColors.sky200.withOpacity(0.40),
                              EduxColors.sky100.withOpacity(0.24),
                              Colors.transparent,
                            ],
                    ),
                  ),
                ),
              ),

              // Architectural drafting dot-grid
              Positioned.fill(
                child: CustomPaint(
                  painter: _DotGridPainter(
                    color: isDark
                        ? EduxColors.sky400.withOpacity(0.20)
                        : const Color(0xFF93C5FD).withOpacity(0.40),
                  ),
                ),
              ),

              // Floating 3D Animated Open Book Stage
              LayoutBuilder(
                builder: (context, constraints) {
                  final isWide = constraints.maxWidth >= 760;
                  final bookW = (constraints.maxWidth * (isWide ? 0.44 : 0.78))
                      .clamp(300.0, 610.0);
                  final bookH = bookW * 0.66;

                  return Align(
                    alignment: isWide
                        ? const Alignment(0.76, 0.08)
                        : const Alignment(0.0, 0.14),
                    child: AnimatedBuilder(
                      animation: _controller,
                      builder: (context, _) {
                        final v = _controller.value;
                        final floatOffset = math.sin(v * 2 * math.pi) * 6;
                        final rotY = -0.10 + math.sin(v * 2 * math.pi) * 0.035;
                        final leaf1Turn = (math.sin(v * 2 * math.pi - math.pi / 2) + 1) / 2;
                        final leaf2Turn = (math.sin(((v + 0.35) % 1.0) * 2 * math.pi - math.pi / 2) + 1) / 2;
                        final ribbonSway = math.sin(v * 4 * math.pi) * 0.08;

                        return Opacity(
                          opacity: isDark ? 0.90 : 0.92,
                          child: Transform.translate(
                            offset: Offset(0, floatOffset),
                            child: Transform(
                              alignment: Alignment.center,
                              transform: Matrix4.identity()
                                ..setEntry(3, 2, 0.0010)
                                ..rotateX(0.30)
                                ..rotateY(rotY),
                              child: SizedBox(
                                width: bookW,
                                height: bookH,
                                child: Container(
                                  padding: const EdgeInsets.all(11),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(22),
                                    border: Border.all(
                                      color: isDark
                                          ? EduxColors.sky400.withOpacity(0.50)
                                          : EduxColors.sky300.withOpacity(0.80),
                                    ),
                                    gradient: LinearGradient(
                                      begin: Alignment.topCenter,
                                      end: Alignment.bottomCenter,
                                      colors: isDark
                                          ? const [Color(0xFF172B4D), Color(0xFF10203B), Color(0xFF0A162B)]
                                          : [EduxColors.sky100, const Color(0xFFDBEAFE), EduxColors.sky200],
                                    ),
                                    boxShadow: [
                                      BoxShadow(
                                        color: isDark
                                            ? EduxColors.sky500.withOpacity(0.28)
                                            : const Color(0xFF0E74B8).withOpacity(0.16),
                                        blurRadius: 48,
                                        offset: const Offset(0, 22),
                                      ),
                                    ],
                                  ),
                                  child: Stack(
                                    clipBehavior: Clip.none,
                                    children: [
                                      Row(
                                        children: [
                                          // Left Static Page
                                          Expanded(
                                            child: _AmbientPage(
                                              isLeft: true,
                                              isDark: isDark,
                                              headerLeft: 'CH. IV · DYNAMICS',
                                              headerRight: '142',
                                              strokeColor: strokeColor,
                                              calloutColor: calloutColor,
                                              showWaveDiagram: true,
                                            ),
                                          ),
                                          // Right Static Page
                                          Expanded(
                                            child: _AmbientPage(
                                              isLeft: false,
                                              isDark: isDark,
                                              headerLeft: '143',
                                              headerRight: 'DO AT IT NOTES',
                                              strokeColor: strokeColor,
                                              calloutColor: calloutColor,
                                              showWaveDiagram: false,
                                            ),
                                          ),
                                        ],
                                      ),

                                      // Spine Shadow
                                      Align(
                                        alignment: Alignment.center,
                                        child: Container(
                                          width: 28,
                                          decoration: BoxDecoration(
                                            gradient: LinearGradient(
                                              colors: isDark
                                                  ? [
                                                      Colors.transparent,
                                                      const Color(0xFF020617).withOpacity(0.55),
                                                      EduxColors.sky400.withOpacity(0.20),
                                                      const Color(0xFF020617).withOpacity(0.55),
                                                      Colors.transparent,
                                                    ]
                                                  : [
                                                      Colors.transparent,
                                                      const Color(0xFF0E74B8).withOpacity(0.10),
                                                      const Color(0xFF0E74B8).withOpacity(0.16),
                                                      const Color(0xFF0E74B8).withOpacity(0.09),
                                                      Colors.transparent,
                                                    ],
                                            ),
                                          ),
                                        ),
                                      ),

                                      // Turning Leaf 2 (staggered)
                                      Positioned(
                                        right: 0,
                                        top: 0,
                                        bottom: 0,
                                        width: (bookW - 22) / 2,
                                        child: Transform(
                                          alignment: Alignment.centerLeft,
                                          transform: Matrix4.identity()
                                            ..setEntry(3, 2, 0.0012)
                                            ..rotateY(-leaf2Turn * math.pi * 0.92),
                                          child: Opacity(
                                            opacity: leaf2Turn < 0.5 ? 0.9 : 0.0,
                                            child: _AmbientPage(
                                              isLeft: false,
                                              isDark: isDark,
                                              headerLeft: 'Chemistry · Organic',
                                              headerRight: '146',
                                              strokeColor: strokeColor,
                                              calloutColor: calloutColor,
                                              showWaveDiagram: false,
                                            ),
                                          ),
                                        ),
                                      ),

                                      // Turning Leaf 1
                                      Positioned(
                                        right: 0,
                                        top: 0,
                                        bottom: 0,
                                        width: (bookW - 22) / 2,
                                        child: Transform(
                                          alignment: Alignment.centerLeft,
                                          transform: Matrix4.identity()
                                            ..setEntry(3, 2, 0.0012)
                                            ..rotateY(-leaf1Turn * math.pi * 0.94),
                                          child: Opacity(
                                            opacity: leaf1Turn < 0.5 ? 0.94 : 0.0,
                                            child: _AmbientPage(
                                              isLeft: false,
                                              isDark: isDark,
                                              headerLeft: 'Calculus · §2.4',
                                              headerRight: '144',
                                              strokeColor: strokeColor,
                                              calloutColor: calloutColor,
                                              showWaveDiagram: true,
                                            ),
                                          ),
                                        ),
                                      ),

                                      // Bookmark Ribbon
                                      Positioned(
                                        left: (bookW - 22) / 2 - 7,
                                        bottom: -26,
                                        child: Transform.rotate(
                                          alignment: Alignment.topCenter,
                                          angle: ribbonSway,
                                          child: CustomPaint(
                                            size: const Size(14, 48),
                                            painter: _RibbonPainter(color: palette.ribbon),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      );
  }
}

class _DotGridPainter extends CustomPainter {
  final Color color;
  const _DotGridPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    const step = 28.0;
    for (var x = 14.0; x < size.width; x += step) {
      for (var y = 14.0; y < size.height; y += step) {
        canvas.drawCircle(Offset(x, y), 1.0, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotGridPainter oldDelegate) => oldDelegate.color != color;
}

class _AmbientPage extends StatelessWidget {
  final bool isLeft;
  final bool isDark;
  final String headerLeft;
  final String headerRight;
  final Color strokeColor;
  final Color calloutColor;
  final bool showWaveDiagram;

  const _AmbientPage({
    required this.isLeft,
    required this.isDark,
    required this.headerLeft,
    required this.headerRight,
    required this.strokeColor,
    required this.calloutColor,
    required this.showWaveDiagram,
  });

  @override
  Widget build(BuildContext context) {
    final lineFill = isDark
        ? EduxColors.sky400.withOpacity(0.14)
        : EduxColors.sky100.withOpacity(0.90);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: isLeft
            ? const BorderRadius.horizontal(left: Radius.circular(12))
            : const BorderRadius.horizontal(right: Radius.circular(12)),
        border: Border.all(
          color: isDark
              ? EduxColors.sky400.withOpacity(0.30)
              : EduxColors.sky200.withOpacity(0.85),
        ),
        gradient: LinearGradient(
          begin: isLeft ? Alignment.centerLeft : Alignment.centerRight,
          end: isLeft ? Alignment.centerRight : Alignment.centerLeft,
          colors: isDark
              ? const [Color(0xFF0E1D36), Color(0xFF142748), Color(0xFF172C50)]
              : [EduxColors.sky100.withOpacity(0.65), Colors.white, Colors.white],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  headerLeft,
                  overflow: TextOverflow.ellipsis,
                  style: EduxText.mono(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: isDark ? EduxColors.sky300 : EduxColors.sky600.withOpacity(0.8),
                  ),
                ),
              ),
              Text(
                headerRight,
                style: EduxText.mono(
                  fontSize: 9.5,
                  fontWeight: FontWeight.w700,
                  color: EduxColors.sky400,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Divider(
            height: 1,
            color: isDark ? EduxColors.sky400.withOpacity(0.28) : EduxColors.sky200,
          ),
          const SizedBox(height: 10),
          if (showWaveDiagram)
            SizedBox(
              height: 54,
              child: CustomPaint(
                painter: _AmbientCurvePainter(
                  strokeColor: strokeColor,
                  axisColor: isDark ? const Color(0xFF1E3A5F) : EduxColors.sky200,
                ),
              ),
            )
          else
            Container(
              height: 36,
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(8),
                color: calloutColor,
                border: Border.all(
                  color: isDark ? EduxColors.sky400.withOpacity(0.35) : calloutColor,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  FractionallySizedBox(
                    widthFactor: 0.65,
                    child: Container(
                      height: 5,
                      decoration: BoxDecoration(
                        color: strokeColor.withOpacity(0.45),
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                  ),
                  FractionallySizedBox(
                    widthFactor: 0.45,
                    child: Container(
                      height: 5,
                      decoration: BoxDecoration(
                        color: strokeColor.withOpacity(0.28),
                        borderRadius: BorderRadius.circular(3),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 12),
          for (final w in const [0.92, 0.84, 0.88, 0.68]) ...[
            FractionallySizedBox(
              alignment: Alignment.centerLeft,
              widthFactor: w,
              child: Container(
                height: 6,
                decoration: BoxDecoration(
                  color: lineFill,
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
            const SizedBox(height: 7),
          ],
        ],
      ),
    );
  }
}

class _AmbientCurvePainter extends CustomPainter {
  final Color strokeColor;
  final Color axisColor;

  const _AmbientCurvePainter({required this.strokeColor, required this.axisColor});

  @override
  void paint(Canvas canvas, Size size) {
    final axis = Paint()
      ..color = axisColor
      ..strokeWidth = 1;
    canvas.drawLine(Offset(6, size.height - 8), Offset(size.width - 6, size.height - 8), axis);
    canvas.drawLine(const Offset(14, 4), Offset(14, size.height - 4), axis);

    final p = Path()
      ..moveTo(14, size.height * 0.66)
      ..quadraticBezierTo(size.width * 0.34, 6, size.width * 0.54, size.height * 0.52)
      ..quadraticBezierTo(size.width * 0.78, size.height * 0.88, size.width - 10, size.height * 0.28);
    canvas.drawPath(
      p,
      Paint()
        ..color = strokeColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.9,
    );
    canvas.drawCircle(
      Offset(size.width * 0.54, size.height * 0.52),
      3.4,
      Paint()..color = strokeColor,
    );
  }

  @override
  bool shouldRepaint(covariant _AmbientCurvePainter oldDelegate) =>
      oldDelegate.strokeColor != strokeColor;
}

class _RibbonPainter extends CustomPainter {
  final Color color;
  const _RibbonPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Path()
      ..moveTo(0, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height)
      ..lineTo(size.width / 2, size.height * 0.80)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      p.shift(const Offset(0, 2)),
      Paint()..color = color.withOpacity(0.26),
    );
    canvas.drawPath(p, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _RibbonPainter oldDelegate) => oldDelegate.color != color;
}
