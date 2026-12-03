import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';

class _LeafSpec {
  final int index;
  final double phaseOffset;
  final String frontLeft;
  final String frontRight;
  final bool frontWave;
  final String backLeft;
  final String backRight;
  final bool backWave;

  const _LeafSpec({
    required this.index,
    required this.phaseOffset,
    required this.frontLeft,
    required this.frontRight,
    required this.frontWave,
    required this.backLeft,
    required this.backRight,
    required this.backWave,
  });
}

const List<_LeafSpec> _floatingLeaves = [
  _LeafSpec(
    index: 0,
    phaseOffset: 0.0,
    frontLeft: 'Calculus · §2.4',
    frontRight: '144',
    frontWave: true,
    backLeft: 'Wave Optics · §4.1',
    backRight: '145',
    backWave: false,
  ),
  _LeafSpec(
    index: 1,
    phaseOffset: 1 / 3,
    frontLeft: 'Chemistry · Organic',
    frontRight: '146',
    frontWave: false,
    backLeft: 'Rotational Motion',
    backRight: '147',
    backWave: true,
  ),
  _LeafSpec(
    index: 2,
    phaseOffset: 2 / 3,
    frontLeft: 'Physics · Thermo',
    frontRight: '148',
    frontWave: true,
    backLeft: 'Electrostatics · §5.3',
    backRight: '149',
    backWave: false,
  ),
];

class _LeafMotionState {
  final _LeafSpec spec;
  final double flipFraction;
  final double angle;
  final double arc;
  final double liftY;
  final double flutterZ;
  final double scaleBoost;
  final double opacity;
  final double paintOrder;

  const _LeafMotionState({
    required this.spec,
    required this.flipFraction,
    required this.angle,
    required this.arc,
    required this.liftY,
    required this.flutterZ,
    required this.scaleBoost,
    required this.opacity,
    required this.paintOrder,
  });
}

_LeafMotionState _computeLeafMotion(_LeafSpec spec, double globalV) {
  final p = (globalV + spec.phaseOffset) % 1.0;

  double u = 0.0;
  double opacity = 0.0;

  if (p < 0.08) {
    final enter = (p / 0.08).clamp(0.0, 1.0);
    u = 0.0;
    opacity = Curves.easeOut.transform(enter) * 0.96;
  } else if (p < 0.60) {
    final raw = ((p - 0.08) / 0.52).clamp(0.0, 1.0);
    u = Curves.easeInOutCubic.transform(raw);
    opacity = 0.97;
  } else if (p < 0.78) {
    u = 1.0;
    final settle = ((p - 0.60) / 0.18).clamp(0.0, 1.0);
    opacity = 0.97 - settle * 0.24;
  } else if (p < 0.87) {
    u = 1.0;
    final fade = ((p - 0.78) / 0.09).clamp(0.0, 1.0);
    opacity = 0.73 * (1.0 - Curves.easeIn.transform(fade));
  } else {
    u = 0.0;
    opacity = 0.0;
  }

  final arc = math.sin(u * math.pi);
  final angle = -u * math.pi * 0.985;
  final liftY = -arc * 22.0;
  final flutterZ = -arc * 0.055 + math.sin(u * 2 * math.pi) * 0.022;
  final scaleBoost = 1.0 + arc * 0.055;
  final paintOrder = arc > 0.01 ? (10.0 + arc * 10.0) : (1.0 - p);

  return _LeafMotionState(
    spec: spec,
    flipFraction: u,
    angle: angle,
    arc: arc,
    liftY: liftY,
    flutterZ: flutterZ,
    scaleBoost: scaleBoost,
    opacity: opacity.clamp(0.0, 1.0),
    paintOrder: paintOrder,
  );
}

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
      duration: const Duration(milliseconds: 9600),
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
        color: isDark ? null : const Color(0xFFFFFFFF),
        decoration: isDark
            ? const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    EduxColors.darkBgTop,
                    EduxColors.darkBgMid,
                    EduxColors.darkBgBottom,
                  ],
                ),
              )
            : null,
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            // Ambient studio blooms (crisp white outer canvas in light mode)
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
                            palette.soft.withOpacity(0.62),
                            EduxColors.sky100.withOpacity(0.32),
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
                            EduxColors.sky300.withOpacity(0.26),
                            EduxColors.sky100.withOpacity(0.14),
                            Colors.transparent,
                          ],
                  ),
                ),
              ),
            ),

            // Architectural drafting dot-grid — crisp light-blue dots in both themes
            Positioned.fill(
              child: CustomPaint(
                painter: _DotGridPainter(
                  color: isDark
                      ? EduxColors.sky400.withOpacity(0.24)
                      : EduxColors.sky400.withOpacity(0.45),
                  radius: isDark ? 1.05 : 1.35,
                ),
              ),
            ),

            // Floating 3D Animated Open Book Stage
            LayoutBuilder(
              builder: (context, constraints) {
                final isWide = constraints.maxWidth >= 760;
                final rawW = constraints.maxWidth * (isWide ? 0.44 : 0.78);
                final maxAllowed = math.max(160.0, constraints.maxWidth - 16.0);
                final bookW = math.min(maxAllowed, rawW.clamp(160.0, 610.0));
                final bookH = bookW * 0.66;
                final halfPageW = (bookW - 22) / 2;

                return Align(
                  alignment: isWide
                      ? const Alignment(0.76, 0.08)
                      : const Alignment(0.0, 0.14),
                  child: AnimatedBuilder(
                    animation: _controller,
                    builder: (context, _) {
                      final v = _controller.value;
                      final floatWave = math.sin(v * 2 * math.pi);
                      final floatOffset = floatWave * 7.5;
                      final rotY = -0.10 + floatWave * 0.036;
                      final rotX = 0.30 + math.cos(v * 2 * math.pi) * 0.015;
                      final ribbonSway = math.sin(v * 4 * math.pi) * 0.09;
                      final cornerFlutter =
                          (math.sin(v * 6 * math.pi) + 1.0) * 0.5;

                      final leafStates = _floatingLeaves
                          .map((spec) => _computeLeafMotion(spec, v))
                          .where((state) => state.opacity > 0.01)
                          .toList()
                        ..sort((a, b) => a.paintOrder.compareTo(b.paintOrder));

                      return Opacity(
                        opacity: isDark ? 0.92 : 0.95,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Transform.translate(
                              offset: Offset(0, floatOffset),
                              child: Transform(
                                alignment: Alignment.center,
                                transform: Matrix4.identity()
                                  ..setEntry(3, 2, 0.00105)
                                  ..rotateX(rotX)
                                  ..rotateY(rotY),
                                child: SizedBox(
                                  width: bookW,
                                  height: bookH,
                                  child: Stack(
                                    clipBehavior: Clip.none,
                                    children: [
                                      // Stacked Paper Block Base Depth
                                      Positioned(
                                        left: 6,
                                        right: 6,
                                        top: 6,
                                        bottom: -6,
                                        child: Container(
                                          decoration: BoxDecoration(
                                            borderRadius:
                                                BorderRadius.circular(22),
                                            color: isDark
                                                ? const Color(0xFF0A162B)
                                                : EduxColors.sky200
                                                    .withOpacity(0.55),
                                            border: Border.all(
                                              color: isDark
                                                  ? EduxColors.sky400
                                                      .withOpacity(0.22)
                                                  : EduxColors.sky300
                                                      .withOpacity(0.75),
                                            ),
                                          ),
                                        ),
                                      ),

                                      // Main Hardcover & Open Spread
                                      Container(
                                        padding: const EdgeInsets.all(11),
                                        decoration: BoxDecoration(
                                          borderRadius:
                                              BorderRadius.circular(22),
                                          border: Border.all(
                                            color: isDark
                                                ? EduxColors.sky400
                                                    .withOpacity(0.50)
                                                : EduxColors.sky300
                                                    .withOpacity(0.85),
                                          ),
                                          gradient: LinearGradient(
                                            begin: Alignment.topCenter,
                                            end: Alignment.bottomCenter,
                                            colors: isDark
                                                ? const [
                                                    Color(0xFF172B4D),
                                                    Color(0xFF10203B),
                                                    Color(0xFF0A162B),
                                                  ]
                                                : [
                                                    EduxColors.sky100,
                                                    const Color(0xFFDBEAFE),
                                                    EduxColors.sky200,
                                                  ],
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: isDark
                                                  ? EduxColors.sky500
                                                      .withOpacity(0.28)
                                                  : const Color(0xFF0E74B8)
                                                      .withOpacity(0.16),
                                              blurRadius: 46,
                                              offset: const Offset(0, 22),
                                            ),
                                          ],
                                        ),
                                        child: Stack(
                                          clipBehavior: Clip.none,
                                          children: [
                                            Row(
                                              children: [
                                                // Left Static Page with stacked edge striations
                                                Expanded(
                                                  child: Stack(
                                                    children: [
                                                      _AmbientPage(
                                                        isLeft: true,
                                                        isDark: isDark,
                                                        headerLeft:
                                                            'CH. IV · DYNAMICS',
                                                        headerRight: '142',
                                                        strokeColor:
                                                            strokeColor,
                                                        calloutColor:
                                                            calloutColor,
                                                        showWaveDiagram: true,
                                                      ),
                                                      Positioned(
                                                        left: 0,
                                                        top: 8,
                                                        bottom: 8,
                                                        width: 4,
                                                        child: Container(
                                                          decoration:
                                                              BoxDecoration(
                                                            border: Border(
                                                              right: BorderSide(
                                                                color: isDark
                                                                    ? EduxColors
                                                                        .sky400
                                                                        .withOpacity(
                                                                            0.25)
                                                                    : EduxColors
                                                                        .sky300
                                                                        .withOpacity(
                                                                            0.70),
                                                              ),
                                                            ),
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                                // Right Static Page with gently fluttering page corner
                                                Expanded(
                                                  child: Stack(
                                                    children: [
                                                      _AmbientPage(
                                                        isLeft: false,
                                                        isDark: isDark,
                                                        headerLeft: '143',
                                                        headerRight:
                                                            'DO AT IT NOTES',
                                                        strokeColor:
                                                            strokeColor,
                                                        calloutColor:
                                                            calloutColor,
                                                        showWaveDiagram: false,
                                                      ),
                                                      Positioned(
                                                        right: 0,
                                                        bottom: 0,
                                                        child: Transform(
                                                          alignment: Alignment
                                                              .bottomRight,
                                                          transform: Matrix4
                                                              .identity()
                                                            ..setEntry(
                                                                3, 2, 0.002)
                                                            ..rotateY(
                                                                -cornerFlutter *
                                                                    0.24)
                                                            ..rotateX(
                                                                cornerFlutter *
                                                                    0.16),
                                                          child: Container(
                                                            width: 24,
                                                            height: 24,
                                                            decoration:
                                                                BoxDecoration(
                                                              borderRadius:
                                                                  const BorderRadius
                                                                      .only(
                                                                topLeft: Radius
                                                                    .circular(
                                                                        10),
                                                                bottomRight:
                                                                    Radius
                                                                        .circular(
                                                                            12),
                                                              ),
                                                              gradient:
                                                                  LinearGradient(
                                                                begin: Alignment
                                                                    .topLeft,
                                                                end: Alignment
                                                                    .bottomRight,
                                                                colors: isDark
                                                                    ? [
                                                                        EduxColors
                                                                            .sky400
                                                                            .withOpacity(0.18),
                                                                        const Color(0xFF172C50),
                                                                      ]
                                                                    : [
                                                                        EduxColors
                                                                            .sky200
                                                                            .withOpacity(0.65),
                                                                        Colors
                                                                            .white,
                                                                      ],
                                                              ),
                                                            ),
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ],
                                            ),

                                            // Central Spine Shadow
                                            Align(
                                              alignment: Alignment.center,
                                              child: Container(
                                                width: 28,
                                                decoration: BoxDecoration(
                                                  gradient: LinearGradient(
                                                    colors: isDark
                                                        ? [
                                                            Colors.transparent,
                                                            const Color(
                                                                    0xFF020617)
                                                                .withOpacity(
                                                                    0.62),
                                                            EduxColors.sky400
                                                                .withOpacity(
                                                                    0.24),
                                                            const Color(
                                                                    0xFF020617)
                                                                .withOpacity(
                                                                    0.62),
                                                            Colors.transparent,
                                                          ]
                                                        : [
                                                            Colors.transparent,
                                                            const Color(
                                                                    0xFF0E74B8)
                                                                .withOpacity(
                                                                    0.11),
                                                            const Color(
                                                                    0xFF0E74B8)
                                                                .withOpacity(
                                                                    0.18),
                                                            const Color(
                                                                    0xFF0E74B8)
                                                                .withOpacity(
                                                                    0.10),
                                                            Colors.transparent,
                                                          ],
                                                  ),
                                                ),
                                              ),
                                            ),

                                            // Sweeping Cast Shadows Beneath Airborne Pages
                                            for (final leaf in leafStates)
                                              if (leaf.arc > 0.03)
                                                Positioned(
                                                  top: 6,
                                                  bottom: 6,
                                                  left: ((1.0 -
                                                              leaf.flipFraction) *
                                                          (halfPageW + 14))
                                                      .clamp(
                                                          4.0,
                                                          math.max(
                                                            4.0,
                                                            (bookW - 22) -
                                                                halfPageW * 0.45,
                                                          )),
                                                  width: halfPageW * 0.48,
                                                  child: IgnorePointer(
                                                    child: Container(
                                                      decoration: BoxDecoration(
                                                        borderRadius:
                                                            BorderRadius
                                                                .circular(18),
                                                        gradient:
                                                            RadialGradient(
                                                          colors: [
                                                            (isDark
                                                                    ? const Color(
                                                                        0xFF020617)
                                                                    : const Color(
                                                                        0xFF0F172A))
                                                                .withOpacity(
                                                                    (isDark
                                                                            ? 0.44
                                                                            : 0.16) *
                                                                        leaf.arc),
                                                            Colors.transparent,
                                                          ],
                                                        ),
                                                      ),
                                                    ),
                                                  ),
                                                ),

                                            // Staggered Double-Sided Floating & Turning Pages
                                            for (final leaf in leafStates)
                                              Positioned(
                                                right: 0,
                                                top: 0,
                                                bottom: 0,
                                                width: halfPageW,
                                                child: Opacity(
                                                  opacity: leaf.opacity,
                                                  child: Transform.translate(
                                                    offset: Offset(
                                                        0, leaf.liftY),
                                                    child: Transform(
                                                      alignment:
                                                          Alignment.centerLeft,
                                                      transform:
                                                          Matrix4.identity()
                                                            ..setEntry(
                                                                3, 2, 0.00135)
                                                            ..scale(
                                                                leaf.scaleBoost,
                                                                leaf.scaleBoost,
                                                                1.0)
                                                            ..rotateZ(
                                                                leaf.flutterZ)
                                                            ..rotateY(
                                                                leaf.angle),
                                                      child: _buildDualSidedLeaf(
                                                        leaf: leaf,
                                                        isDark: isDark,
                                                        strokeColor:
                                                            strokeColor,
                                                        calloutColor:
                                                            calloutColor,
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              ),

                                            // Silk Bookmark Ribbon
                                            Positioned(
                                              left: halfPageW - 7,
                                              bottom: -26,
                                              child: Transform.rotate(
                                                alignment: Alignment.topCenter,
                                                angle: ribbonSway,
                                                child: CustomPaint(
                                                  size: const Size(14, 48),
                                                  painter: _RibbonPainter(
                                                    color: palette.ribbon,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),

                            // Breathing Ground Halo Below Floating Volume
                            Transform.scale(
                              scaleX: 0.96 - floatWave * 0.04,
                              scaleY: 1.0,
                              child: Container(
                                width: bookW * 0.86,
                                height: 22,
                                margin: const EdgeInsets.only(top: 10),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(100),
                                  gradient: RadialGradient(
                                    colors: isDark
                                        ? [
                                            EduxColors.sky400
                                                .withOpacity(0.20),
                                            const Color(0xFF020617)
                                                .withOpacity(0.55),
                                            Colors.transparent,
                                          ]
                                        : [
                                            const Color(0xFF0E74B8)
                                                .withOpacity(0.14),
                                            EduxColors.sky400
                                                .withOpacity(0.05),
                                            Colors.transparent,
                                          ],
                                  ),
                                ),
                              ),
                            ),
                          ],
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

  Widget _buildDualSidedLeaf({
    required _LeafMotionState leaf,
    required bool isDark,
    required Color strokeColor,
    required Color calloutColor,
  }) {
    final isFront = leaf.angle.abs() <= math.pi / 2;
    final card = isFront
        ? _AmbientPage(
            isLeft: false,
            isDark: isDark,
            headerLeft: leaf.spec.frontLeft,
            headerRight: leaf.spec.frontRight,
            strokeColor: strokeColor,
            calloutColor: calloutColor,
            showWaveDiagram: leaf.spec.frontWave,
            curlHighlight: leaf.arc,
          )
        : Transform(
            alignment: Alignment.center,
            transform: Matrix4.rotationY(math.pi),
            child: _AmbientPage(
              isLeft: true,
              isDark: isDark,
              headerLeft: leaf.spec.backLeft,
              headerRight: leaf.spec.backRight,
              strokeColor: strokeColor,
              calloutColor: calloutColor,
              showWaveDiagram: leaf.spec.backWave,
              curlHighlight: leaf.arc,
            ),
          );

    return card;
  }
}

class _DotGridPainter extends CustomPainter {
  final Color color;
  final double radius;
  const _DotGridPainter({required this.color, this.radius = 1.25});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color;
    const step = 28.0;
    for (var x = 14.0; x < size.width; x += step) {
      for (var y = 14.0; y < size.height; y += step) {
        canvas.drawCircle(Offset(x, y), radius, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotGridPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.radius != radius;
}

class _AmbientPage extends StatelessWidget {
  final bool isLeft;
  final bool isDark;
  final String headerLeft;
  final String headerRight;
  final Color strokeColor;
  final Color calloutColor;
  final bool showWaveDiagram;
  final double curlHighlight;

  const _AmbientPage({
    required this.isLeft,
    required this.isDark,
    required this.headerLeft,
    required this.headerRight,
    required this.strokeColor,
    required this.calloutColor,
    required this.showWaveDiagram,
    this.curlHighlight = 0.0,
  });

  @override
  Widget build(BuildContext context) {
    final lineFill = isDark
        ? EduxColors.sky400.withOpacity(0.14)
        : EduxColors.sky100.withOpacity(0.90);

    return Container(
      decoration: BoxDecoration(
        borderRadius: isLeft
            ? const BorderRadius.horizontal(left: Radius.circular(12))
            : const BorderRadius.horizontal(right: Radius.circular(12)),
        border: Border.all(
          color: isDark
              ? EduxColors.sky400.withOpacity(0.32)
              : EduxColors.sky300.withOpacity(0.75),
        ),
        gradient: LinearGradient(
          begin: isLeft ? Alignment.centerLeft : Alignment.centerRight,
          end: isLeft ? Alignment.centerRight : Alignment.centerLeft,
          colors: isDark
              ? const [Color(0xFF0E1D36), Color(0xFF142748), Color(0xFF172C50)]
              : [
                  EduxColors.sky100.withOpacity(0.78),
                  const Color(0xFFF3F9FF),
                  Colors.white,
                ],
        ),
        boxShadow: curlHighlight > 0.05
            ? [
                BoxShadow(
                  color: (isDark
                          ? const Color(0xFF020617)
                          : const Color(0xFF0E74B8))
                      .withOpacity((isDark ? 0.35 : 0.14) * curlHighlight),
                  blurRadius: 16 * curlHighlight,
                  offset: Offset(isLeft ? -4 : 4, 6 * curlHighlight),
                ),
              ]
            : null,
      ),
      child: Stack(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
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
                          color: isDark
                              ? EduxColors.sky300
                              : EduxColors.sky600.withOpacity(0.85),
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
                  color: isDark
                      ? EduxColors.sky400.withOpacity(0.28)
                      : EduxColors.sky200,
                ),
                const SizedBox(height: 10),
                if (showWaveDiagram)
                  SizedBox(
                    height: 54,
                    child: CustomPaint(
                      painter: _AmbientCurvePainter(
                        strokeColor: strokeColor,
                        axisColor:
                            isDark ? const Color(0xFF1E3A5F) : EduxColors.sky200,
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
                        color: isDark
                            ? EduxColors.sky400.withOpacity(0.35)
                            : calloutColor,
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
          ),

          // Dynamic paper curvature lighting overlay when leaf is airborne
          if (curlHighlight > 0.02)
            Positioned.fill(
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    borderRadius: isLeft
                        ? const BorderRadius.horizontal(left: Radius.circular(12))
                        : const BorderRadius.horizontal(
                            right: Radius.circular(12)),
                    gradient: LinearGradient(
                      begin: isLeft
                          ? Alignment.centerRight
                          : Alignment.centerLeft,
                      end: isLeft
                          ? Alignment.centerLeft
                          : Alignment.centerRight,
                      colors: [
                        (isDark ? const Color(0xFF020617) : const Color(0xFF0E74B8))
                            .withOpacity(0.14 * curlHighlight),
                        Colors.white.withOpacity(
                            (isDark ? 0.08 : 0.24) * curlHighlight),
                        Colors.transparent,
                      ],
                      stops: const [0.0, 0.45, 1.0],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _AmbientCurvePainter extends CustomPainter {
  final Color strokeColor;
  final Color axisColor;

  const _AmbientCurvePainter({
    required this.strokeColor,
    required this.axisColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final axis = Paint()
      ..color = axisColor
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(6, size.height - 8),
      Offset(size.width - 6, size.height - 8),
      axis,
    );
    canvas.drawLine(
      const Offset(14, 4),
      Offset(14, size.height - 4),
      axis,
    );

    final p = Path()
      ..moveTo(14, size.height * 0.66)
      ..quadraticBezierTo(
        size.width * 0.34,
        6,
        size.width * 0.54,
        size.height * 0.52,
      )
      ..quadraticBezierTo(
        size.width * 0.78,
        size.height * 0.88,
        size.width - 10,
        size.height * 0.28,
      );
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
  bool shouldRepaint(covariant _RibbonPainter oldDelegate) =>
      oldDelegate.color != color;
}
