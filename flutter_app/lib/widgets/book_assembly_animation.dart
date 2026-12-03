import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';

enum BookAssemblyVariant { hero, loader }

class _AssemblyStep {
  final String code;
  final String total;
  final String label;
  const _AssemblyStep(this.code, this.total, this.label);
}

const List<_AssemblyStep> _assemblySteps = [
  _AssemblyStep('01', '05', 'Opening hardcover spine & binding boards'),
  _AssemblyStep('02', '05', 'Setting Mechanics & Calculus foundation folios'),
  _AssemblyStep('03', '05', 'Binding Chemistry & Wave Optics leaves'),
  _AssemblyStep('04', '05', 'Layering Biology & Organic syllabus notes'),
  _AssemblyStep('05', '05', 'Setting silk bookmark · Volume ready'),
];

class BookAssemblyAnimation extends StatefulWidget {
  final EduxThemeMode themeMode;
  final BookAssemblyVariant variant;
  final String? title;
  final String? subtitle;
  final bool showReplay;

  const BookAssemblyAnimation({
    super.key,
    this.themeMode = EduxThemeMode.light,
    this.variant = BookAssemblyVariant.loader,
    this.title,
    this.subtitle,
    this.showReplay = false,
  });

  @override
  State<BookAssemblyAnimation> createState() => _BookAssemblyAnimationState();
}

class _BookAssemblyAnimationState extends State<BookAssemblyAnimation>
    with SingleTickerProviderStateMixin {
  late final AnimationController _cycleCtrl;

  @override
  void initState() {
    super.initState();
    // Single unified 8.5s continuous loop matching web's synchronized CSS assembly keyframes
    _cycleCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 8500),
    )..repeat();
  }

  void _handleReplay() {
    _cycleCtrl.forward(from: 0).then((_) {
      if (mounted) _cycleCtrl.repeat();
    });
  }

  @override
  void dispose() {
    _cycleCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = widget.themeMode == EduxThemeMode.dark;

    return LayoutBuilder(
      builder: (context, constraints) {
        final maxW = constraints.maxWidth.isFinite ? constraints.maxWidth : 520.0;
        final double bookW = widget.variant == BookAssemblyVariant.hero
            ? math.min(500.0, math.max(180.0, maxW))
            : math.min(360.0, math.max(180.0, maxW));
        final double bookH = bookW * 0.63;
        final double compactScale = (bookW / 440.0).clamp(0.72, 1.0);

        return AnimatedBuilder(
          animation: _cycleCtrl,
          builder: (context, _) {
            final v = _cycleCtrl.value;
            // Derive step & continuous progress directly from _cycleCtrl so they never desync
            final stepIdx = (v * _assemblySteps.length)
                .floor()
                .clamp(0, _assemblySteps.length - 1);
            final step = _assemblySteps[stepIdx];
            final progress = v.clamp(0.04, 1.0);

            // Continuous assembly phase within [0.0 .. 0.72], hold showcase [0.72 .. 0.94], gentle reset [0.94 .. 1.0]
            final t = (v / 0.72).clamp(0.0, 1.0);
            final idlePhase = math.sin(v * 2 * math.pi);

            final rise = Curves.easeOutCubic.transform((t / 0.24).clamp(0.0, 1.0));
            final settleFade =
                v > 0.94 ? (1.0 - ((v - 0.94) / 0.06)).clamp(0.0, 1.0) : 1.0;

            final floatY = (1 - rise) * 20 + idlePhase * 3.5;
            final tiltX = 0.28 + (1 - rise) * 0.12;
            final tiltY = -0.05 + idlePhase * 0.035;

            final leftFolioT =
                Curves.easeOutCubic.transform(((t - 0.08) / 0.22).clamp(0.0, 1.0));
            final rightFolioT =
                Curves.easeOutCubic.transform(((t - 0.16) / 0.22).clamp(0.0, 1.0));

            final leaf1T =
                Curves.easeInOutCubic.transform(((t - 0.26) / 0.28).clamp(0.0, 1.0));
            final leaf2T =
                Curves.easeInOutCubic.transform(((t - 0.44) / 0.28).clamp(0.0, 1.0));
            final leaf3T =
                Curves.easeOutCubic.transform(((t - 0.64) / 0.22).clamp(0.0, 1.0));
            final ribbonT =
                Curves.easeOutBack.transform(((t - 0.78) / 0.18).clamp(0.0, 1.0));

            final leaf1Arc = math.sin(leaf1T * math.pi);
            final leaf2Arc = math.sin(leaf2T * math.pi);
            final leaf1Angle = -leaf1T * math.pi * 0.985;
            final leaf2Angle = -leaf2T * math.pi * 0.985;
            final halfPageW = (bookW - bookW * 0.052) / 2;

            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Opacity(
                  opacity: settleFade,
                  child: SizedBox(
                    width: bookW,
                    height: bookH + 30,
                    child: Stack(
                      clipBehavior: Clip.none,
                      alignment: Alignment.center,
                      children: [
                        // Soft ground shadow
                        Positioned(
                          bottom: 2,
                          child: Container(
                            width: bookW * 0.88,
                            height: 32,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(100),
                              gradient: RadialGradient(
                                colors: isDark
                                    ? [
                                        EduxColors.sky400.withOpacity(0.24),
                                        const Color(0xFF020617).withOpacity(0.58),
                                        Colors.transparent,
                                      ]
                                    : [
                                        const Color(0xFF0E74B8).withOpacity(0.18),
                                        EduxColors.sky500.withOpacity(0.06),
                                        Colors.transparent,
                                      ],
                              ),
                            ),
                          ),
                        ),

                        // 3D Hardcover Book Assembly
                        Transform.translate(
                          offset: Offset(0, floatY - 8),
                          child: Transform(
                            alignment: Alignment.center,
                            transform: Matrix4.identity()
                              ..setEntry(3, 2, 0.0011)
                              ..rotateX(tiltX)
                              ..rotateY(tiltY),
                            child: Container(
                              width: bookW,
                              height: bookH,
                              padding: EdgeInsets.all(bookW * 0.026),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(
                                  color: isDark
                                      ? EduxColors.sky400.withOpacity(0.45)
                                      : EduxColors.sky300.withOpacity(0.92),
                                ),
                                gradient: LinearGradient(
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                  colors: isDark
                                      ? const [
                                          Color(0xFF172B4D),
                                          Color(0xFF10203A),
                                          Color(0xFF0B1629),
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
                                        ? const Color(0xFF020617).withOpacity(0.85)
                                        : const Color(0xFF0E74B8).withOpacity(0.18),
                                    blurRadius: 34,
                                    offset: const Offset(0, 16),
                                  ),
                                ],
                              ),
                              child: Stack(
                                clipBehavior: Clip.none,
                                children: [
                                  // Static Inner Tray + Paper Edge Stack Striations
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Container(
                                          decoration: BoxDecoration(
                                            color: isDark
                                                ? const Color(0xFF0C192F)
                                                : EduxColors.sky50,
                                            borderRadius: const BorderRadius.horizontal(
                                              left: Radius.circular(12),
                                            ),
                                            border: Border(
                                              left: BorderSide(
                                                width: 3,
                                                color: isDark
                                                    ? EduxColors.sky400.withOpacity(0.18)
                                                    : EduxColors.sky200,
                                              ),
                                              right: BorderSide(
                                                color: isDark
                                                    ? EduxColors.sky400.withOpacity(0.20)
                                                    : EduxColors.sky200.withOpacity(0.8),
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                      Expanded(
                                        child: Container(
                                          decoration: BoxDecoration(
                                            color: isDark
                                                ? const Color(0xFF0C192F)
                                                : EduxColors.sky50,
                                            borderRadius: const BorderRadius.horizontal(
                                              right: Radius.circular(12),
                                            ),
                                            border: Border(
                                              right: BorderSide(
                                                width: 3,
                                                color: isDark
                                                    ? EduxColors.sky400.withOpacity(0.18)
                                                    : EduxColors.sky200,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),

                                  // LAYER 1: Foundation Folio Left (01. Mechanics) glides softly from air
                                  Positioned(
                                    left: 0,
                                    top: 0,
                                    bottom: 0,
                                    width: halfPageW,
                                    child: Opacity(
                                      opacity: leftFolioT.clamp(0.0, 1.0),
                                      child: Transform.translate(
                                        offset: Offset((1 - leftFolioT) * -14, (1 - leftFolioT) * -22),
                                        child: Transform.rotate(
                                          angle: (1 - leftFolioT) * -0.05,
                                          child: _FolioPageCard(
                                            isLeft: true,
                                            isDark: isDark,
                                            scale: compactScale,
                                            headerLeft: '01. Mechanics',
                                            headerRight: '101',
                                            footerLeft: 'F = dp/dt',
                                            footerRight: 'Ch. 01',
                                            diagramType: _PageDiagramType.mechanics,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),

                                  // LAYER 2: Foundation Folio Right (02. Calculus) glides softly from air
                                  Positioned(
                                    right: 0,
                                    top: 0,
                                    bottom: 0,
                                    width: halfPageW,
                                    child: Opacity(
                                      opacity: rightFolioT.clamp(0.0, 1.0),
                                      child: Transform.translate(
                                        offset: Offset((1 - rightFolioT) * 14, (1 - rightFolioT) * -22),
                                        child: Transform.rotate(
                                          angle: (1 - rightFolioT) * 0.05,
                                          child: _FolioPageCard(
                                            isLeft: false,
                                            isDark: isDark,
                                            scale: compactScale,
                                            headerLeft: '102',
                                            headerRight: '02. Calculus',
                                            footerLeft: '∫ u dv = uv − ∫ v du',
                                            footerRight: 'Ch. 02',
                                            diagramType: _PageDiagramType.calculus,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),

                                  // Central Spine Channel
                                  Align(
                                    alignment: Alignment.center,
                                    child: Container(
                                      width: 24,
                                      decoration: BoxDecoration(
                                        gradient: LinearGradient(
                                          colors: isDark
                                              ? [
                                                  Colors.transparent,
                                                  const Color(0xFF020617).withOpacity(0.72),
                                                  EduxColors.sky400.withOpacity(0.24),
                                                  const Color(0xFF020617).withOpacity(0.72),
                                                  Colors.transparent,
                                                ]
                                              : [
                                                  Colors.transparent,
                                                  EduxColors.slate900.withOpacity(0.11),
                                                  EduxColors.sky600.withOpacity(0.18),
                                                  EduxColors.slate900.withOpacity(0.11),
                                                  Colors.transparent,
                                                ],
                                        ),
                                      ),
                                    ),
                                  ),

                                  // Sweeping Cast Shadows Beneath Turning Leaves 1 & 2
                                  if (t >= 0.26 && leaf1Arc > 0.03)
                                    Positioned(
                                      top: 6,
                                      bottom: 6,
                                      left: ((1.0 - leaf1T) * (halfPageW + 10))
                                          .clamp(
                                            4.0,
                                            math.max(
                                              4.0,
                                              (bookW - bookW * 0.052) - halfPageW * 0.45,
                                            ),
                                          ),
                                      width: halfPageW * 0.46,
                                      child: Container(
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(18),
                                          gradient: RadialGradient(
                                            colors: [
                                              (isDark ? const Color(0xFF020617) : EduxColors.slate900)
                                                  .withOpacity((isDark ? 0.44 : 0.16) * leaf1Arc),
                                              Colors.transparent,
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),
                                  if (t >= 0.44 && leaf2Arc > 0.03)
                                    Positioned(
                                      top: 6,
                                      bottom: 6,
                                      left: ((1.0 - leaf2T) * (halfPageW + 10))
                                          .clamp(
                                            4.0,
                                            math.max(
                                              4.0,
                                              (bookW - bookW * 0.052) - halfPageW * 0.45,
                                            ),
                                          ),
                                      width: halfPageW * 0.46,
                                      child: Container(
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(18),
                                          gradient: RadialGradient(
                                            colors: [
                                              (isDark ? const Color(0xFF020617) : EduxColors.slate900)
                                                  .withOpacity((isDark ? 0.44 : 0.16) * leaf2Arc),
                                              Colors.transparent,
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),

                                  // LEAF 1: Airborne dual-sided flipping (Chemistry -> Wave Optics)
                                  if (t >= 0.26)
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      bottom: 0,
                                      width: halfPageW,
                                      child: Transform.translate(
                                        offset: Offset(0, -leaf1Arc * 22.0),
                                        child: Transform(
                                          alignment: Alignment.centerLeft,
                                          transform: Matrix4.identity()
                                            ..setEntry(3, 2, 0.00145)
                                            ..scale(1.0 + leaf1Arc * 0.055, 1.0 + leaf1Arc * 0.055, 1.0)
                                            ..rotateZ(-leaf1Arc * 0.06 + math.sin(leaf1T * 2 * math.pi) * 0.02)
                                            ..rotateY(leaf1Angle),
                                          child: leaf1Angle.abs() <= math.pi / 2
                                              ? _FolioPageCard(
                                                  isLeft: false,
                                                  isDark: isDark,
                                                  scale: compactScale,
                                                  headerLeft: '103',
                                                  headerRight: '03. Chemistry',
                                                  footerLeft: 'Kp = Kc(RT)^Δn',
                                                  footerRight: 'A/L',
                                                  diagramType: _PageDiagramType.chemistry,
                                                  curlHighlight: leaf1Arc,
                                                )
                                              : Transform(
                                                  alignment: Alignment.center,
                                                  transform: Matrix4.rotationY(math.pi),
                                                  child: _FolioPageCard(
                                                    isLeft: true,
                                                    isDark: isDark,
                                                    scale: compactScale,
                                                    headerLeft: '04. Wave Optics',
                                                    headerRight: '104',
                                                    footerLeft: 'λ = v / f',
                                                    footerRight: 'Ch. 04',
                                                    diagramType: _PageDiagramType.waveOptics,
                                                    curlHighlight: leaf1Arc,
                                                  ),
                                                ),
                                        ),
                                      ),
                                    ),

                                  // LEAF 2: Airborne dual-sided flipping (Thermo -> Dynamics)
                                  if (t >= 0.44)
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      bottom: 0,
                                      width: halfPageW,
                                      child: Transform.translate(
                                        offset: Offset(0, -leaf2Arc * 22.0),
                                        child: Transform(
                                          alignment: Alignment.centerLeft,
                                          transform: Matrix4.identity()
                                            ..setEntry(3, 2, 0.00145)
                                            ..scale(1.0 + leaf2Arc * 0.055, 1.0 + leaf2Arc * 0.055, 1.0)
                                            ..rotateZ(-leaf2Arc * 0.06 + math.sin(leaf2T * 2 * math.pi) * 0.02)
                                            ..rotateY(leaf2Angle),
                                          child: leaf2Angle.abs() <= math.pi / 2
                                              ? _FolioPageCard(
                                                  isLeft: false,
                                                  isDark: isDark,
                                                  scale: compactScale,
                                                  headerLeft: '105',
                                                  headerRight: '05. Thermo',
                                                  footerLeft: 'ΔU = Q − W',
                                                  footerRight: 'Ch. 05',
                                                  diagramType: _PageDiagramType.thermo,
                                                  curlHighlight: leaf2Arc,
                                                )
                                              : Transform(
                                                  alignment: Alignment.center,
                                                  transform: Matrix4.rotationY(math.pi),
                                                  child: _FolioPageCard(
                                                    isLeft: true,
                                                    isDark: isDark,
                                                    scale: compactScale,
                                                    headerLeft: '06. Dynamics',
                                                    headerRight: '106',
                                                    footerLeft: 'τ = I · α',
                                                    footerRight: 'Ch. 06',
                                                    diagramType: _PageDiagramType.dynamics,
                                                    curlHighlight: leaf2Arc,
                                                  ),
                                                ),
                                        ),
                                      ),
                                    ),

                                  // LEAF 3: Wind-borne Finishing Top-Right Page (07. Do at it Notes)
                                  if (t >= 0.62)
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      bottom: 0,
                                      width: halfPageW,
                                      child: Opacity(
                                        opacity: leaf3T.clamp(0.0, 1.0),
                                        child: Transform.translate(
                                          offset: Offset((1 - leaf3T) * 24, (1 - leaf3T) * -22),
                                          child: Transform.rotate(
                                            angle: (1 - leaf3T) * 0.07,
                                            child: _FolioPageCard(
                                              isLeft: false,
                                              isDark: isDark,
                                              scale: compactScale,
                                              headerLeft: '107',
                                              headerRight: '07. Do at it Notes',
                                              footerLeft: 'O/L · A/L Bound',
                                              footerRight: 'Ch. 07',
                                              diagramType: _PageDiagramType.eduxNotes,
                                              curlHighlight: (1 - leaf3T) * 0.6,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),

                                  // Silk Bookmark Ribbon
                                  Positioned(
                                    left: halfPageW - 7,
                                    bottom: -22 * ribbonT.clamp(0.0, 1.2),
                                    child: Opacity(
                                      opacity: ribbonT.clamp(0.0, 1.0),
                                      child: CustomPaint(
                                        size: const Size(14, 44),
                                        painter: _BookmarkRibbonPainter(
                                          color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),

                if (widget.title != null || widget.subtitle != null) ...[
                  const SizedBox(height: 16),
                  if (widget.title != null)
                    Text(
                      widget.title!,
                      textAlign: TextAlign.center,
                      style: EduxText.display(
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                  if (widget.subtitle != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      widget.subtitle!,
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 13.5,
                        color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                        height: 1.45,
                      ),
                    ),
                  ],
                ],

                const SizedBox(height: 14),
                SizedBox(
                  width: math.min(maxW, 460),
                  child: Column(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: progress,
                          minHeight: 3,
                          backgroundColor: isDark
                              ? EduxColors.slate800
                              : EduxColors.sky100,
                          valueColor: AlwaysStoppedAnimation(
                            isDark ? EduxColors.sky400 : EduxColors.sky600,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          Text(
                            '${step.code} / ${step.total}',
                            style: EduxText.mono(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            ),
                          ),
                          const SizedBox(width: 7),
                          Text(
                            '·',
                            style: TextStyle(
                              color: isDark ? EduxColors.slate600 : EduxColors.slate300,
                            ),
                          ),
                          const SizedBox(width: 7),
                          Expanded(
                            child: Text(
                              step.label,
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.body(
                                fontSize: 12,
                                color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                              ),
                            ),
                          ),
                          if (widget.showReplay)
                            InkWell(
                              borderRadius: BorderRadius.circular(8),
                              onTap: _handleReplay,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.refresh_rounded,
                                      size: 14,
                                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      'Replay',
                                      style: EduxText.body(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        );
      },
    );
  }
}

enum _PageDiagramType {
  mechanics,
  calculus,
  chemistry,
  waveOptics,
  thermo,
  dynamics,
  eduxNotes,
}

class _FolioPageCard extends StatelessWidget {
  final bool isLeft;
  final bool isDark;
  final double scale;
  final String headerLeft;
  final String headerRight;
  final String footerLeft;
  final String footerRight;
  final _PageDiagramType diagramType;
  final double curlHighlight;

  const _FolioPageCard({
    required this.isLeft,
    required this.isDark,
    required this.scale,
    required this.headerLeft,
    required this.headerRight,
    required this.footerLeft,
    required this.footerRight,
    required this.diagramType,
    this.curlHighlight = 0.0,
  });

  @override
  Widget build(BuildContext context) {
    final radius = isLeft
        ? const BorderRadius.horizontal(left: Radius.circular(12))
        : const BorderRadius.horizontal(right: Radius.circular(12));
    final accentText = isDark ? EduxColors.sky300 : EduxColors.sky700;
    final lineBg = isDark ? EduxColors.sky400.withOpacity(0.18) : EduxColors.sky200;
    final pad = (13.0 * scale).clamp(9.0, 14.0);
    final diagH = (50.0 * scale).clamp(32.0, 54.0);

    return Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        border: Border.all(
          color: isDark ? EduxColors.sky400.withOpacity(0.35) : EduxColors.sky300.withOpacity(0.82),
        ),
        gradient: LinearGradient(
          begin: isLeft ? Alignment.centerLeft : Alignment.centerRight,
          end: isLeft ? Alignment.centerRight : Alignment.centerLeft,
          colors: isDark
              ? const [Color(0xFF0E1D36), Color(0xFF142748), Color(0xFF1B345E)]
              : [EduxColors.sky100.withOpacity(0.75), const Color(0xFFF3F9FF), Colors.white],
        ),
        boxShadow: curlHighlight > 0.05
            ? [
                BoxShadow(
                  color: (isDark ? const Color(0xFF020617) : const Color(0xFF0E74B8))
                      .withOpacity((isDark ? 0.38 : 0.14) * curlHighlight),
                  blurRadius: 14 * curlHighlight,
                  offset: Offset(isLeft ? -4 : 4, 6 * curlHighlight),
                ),
              ]
            : null,
      ),
      child: Stack(
        children: [
          Padding(
            padding: EdgeInsets.all(pad),
            child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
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
                        fontSize: (9.5 * scale).clamp(7.5, 9.5),
                        fontWeight: isLeft ? FontWeight.w700 : FontWeight.w500,
                        color: isLeft ? accentText : EduxColors.slate400,
                      ),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Flexible(
                    child: Text(
                      headerRight,
                      overflow: TextOverflow.ellipsis,
                      style: EduxText.mono(
                        fontSize: (9.5 * scale).clamp(7.5, 9.5),
                        fontWeight: !isLeft ? FontWeight.w700 : FontWeight.w500,
                        color: !isLeft ? accentText : EduxColors.slate400,
                      ),
                    ),
                  ),
                ],
              ),
              SizedBox(height: (5 * scale).clamp(3, 5)),
              Divider(
                height: 1,
                color: isDark ? EduxColors.sky400.withOpacity(0.25) : EduxColors.slate200,
              ),
              SizedBox(height: (7 * scale).clamp(4, 8)),
              SizedBox(
                height: diagH,
                child: diagramType == _PageDiagramType.eduxNotes
                    ? Container(
                        padding: EdgeInsets.symmetric(
                          horizontal: 7 * scale,
                          vertical: 5 * scale,
                        ),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(8),
                          color: isDark
                              ? EduxColors.sky500.withOpacity(0.12)
                              : EduxColors.sky50,
                          border: Border.all(
                            color: isDark
                                ? EduxColors.sky400.withOpacity(0.32)
                                : EduxColors.sky200,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              'E = mc² · pV = nRT',
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.mono(
                                fontSize: (9.2 * scale).clamp(7.2, 9.5),
                                fontWeight: FontWeight.w700,
                                color: accentText,
                              ),
                            ),
                            SizedBox(height: 4 * scale),
                            FractionallySizedBox(
                              widthFactor: 0.65,
                              child: Container(
                                height: 4.5,
                                decoration: BoxDecoration(
                                  color: lineBg,
                                  borderRadius: BorderRadius.circular(4),
                                ),
                              ),
                            ),
                          ],
                        ),
                      )
                    : CustomPaint(
                        painter: _DiagramPainter(
                          type: diagramType,
                          isDark: isDark,
                        ),
                      ),
              ),
              SizedBox(height: (7 * scale).clamp(4, 8)),
              FractionallySizedBox(
                alignment: Alignment.centerLeft,
                widthFactor: 0.86,
                child: Container(
                  height: 4.5,
                  decoration: BoxDecoration(
                    color: lineBg,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              ),
              const SizedBox(height: 4),
              FractionallySizedBox(
                alignment: Alignment.centerLeft,
                widthFactor: 0.68,
                child: Container(
                  height: 4.5,
                  decoration: BoxDecoration(
                    color: lineBg.withOpacity(0.65),
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
              ),
            ],
          ),
          Column(
            children: [
              Divider(
                height: 1,
                color: isDark ? EduxColors.sky400.withOpacity(0.18) : EduxColors.slate200,
              ),
              const SizedBox(height: 4),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Text(
                      footerLeft,
                      overflow: TextOverflow.ellipsis,
                      style: EduxText.mono(
                        fontSize: (8.5 * scale).clamp(6.8, 8.5),
                        fontWeight: FontWeight.w500,
                        color: EduxColors.slate400,
                      ),
                    ),
                  ),
                  Text(
                    footerRight,
                    style: EduxText.mono(
                      fontSize: (8.5 * scale).clamp(6.8, 8.5),
                      fontWeight: FontWeight.w500,
                      color: EduxColors.slate400,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
          ),
          if (curlHighlight > 0.02)
            Positioned.fill(
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    borderRadius: radius,
                    gradient: LinearGradient(
                      begin: isLeft ? Alignment.centerRight : Alignment.centerLeft,
                      end: isLeft ? Alignment.centerLeft : Alignment.centerRight,
                      colors: [
                        (isDark ? const Color(0xFF020617) : const Color(0xFF0E74B8))
                            .withOpacity(0.14 * curlHighlight),
                        Colors.white.withOpacity((isDark ? 0.08 : 0.24) * curlHighlight),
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

class _DiagramPainter extends CustomPainter {
  final _PageDiagramType type;
  final bool isDark;

  const _DiagramPainter({required this.type, required this.isDark});

  @override
  void paint(Canvas canvas, Size size) {
    final strokeColor = isDark ? EduxColors.sky400 : EduxColors.sky600;
    final stroke = Paint()
      ..color = strokeColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round;

    final thinStroke = Paint()
      ..color = strokeColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.25
      ..strokeCap = StrokeCap.round;

    final axis = Paint()
      ..color = isDark ? const Color(0xFF1E3A5F) : EduxColors.slate300
      ..strokeWidth = 1;

    final fillDot = Paint()
      ..color = isDark ? EduxColors.sky300 : EduxColors.sky600
      ..style = PaintingStyle.fill;

    switch (type) {
      case _PageDiagramType.mechanics:
        canvas.drawLine(Offset(6, size.height - 6), Offset(size.width - 6, size.height - 6), axis);
        canvas.drawLine(const Offset(12, 4), Offset(12, size.height - 2), axis);
        final p = Path()
          ..moveTo(12, size.height - 10)
          ..quadraticBezierTo(size.width * 0.35, 2, size.width * 0.56, size.height * 0.52)
          ..quadraticBezierTo(size.width * 0.78, size.height * 0.85, size.width - 10, 10);
        canvas.drawPath(p, stroke);
        canvas.drawCircle(Offset(size.width * 0.56, size.height * 0.52), 3.2, fillDot);
        break;
      case _PageDiagramType.calculus:
        final area = Path()
          ..moveTo(8, size.height - 6)
          ..cubicTo(
            size.width * 0.30,
            size.height - 8,
            size.width * 0.44,
            10,
            size.width * 0.68,
            18,
          )
          ..cubicTo(size.width * 0.84, 22, size.width * 0.90, 8, size.width - 8, 6)
          ..lineTo(size.width - 8, size.height - 6)
          ..close();
        canvas.drawPath(
          area,
          Paint()
            ..color = isDark
                ? EduxColors.sky400.withOpacity(0.18)
                : EduxColors.sky500.withOpacity(0.14),
        );
        final curve = Path()
          ..moveTo(8, size.height - 6)
          ..cubicTo(
            size.width * 0.30,
            size.height - 8,
            size.width * 0.44,
            10,
            size.width * 0.68,
            18,
          )
          ..cubicTo(size.width * 0.84, 22, size.width * 0.90, 8, size.width - 8, 6);
        canvas.drawPath(curve, stroke);
        canvas.drawLine(Offset(6, size.height - 6), Offset(size.width - 6, size.height - 6), axis);
        break;
      case _PageDiagramType.chemistry:
        final cx = size.width / 2;
        final cy = size.height / 2;
        final r = math.min(size.width, size.height) * 0.38;
        final hex = Path();
        for (var i = 0; i < 6; i++) {
          final a = (math.pi / 3) * i - math.pi / 2;
          final x = cx + r * math.cos(a);
          final y = cy + r * math.sin(a);
          if (i == 0) {
            hex.moveTo(x, y);
          } else {
            hex.lineTo(x, y);
          }
        }
        hex.close();
        canvas.drawPath(hex, stroke);
        canvas.drawCircle(Offset(cx, cy), r * 0.48, thinStroke);
        break;
      case _PageDiagramType.waveOptics:
        canvas.drawLine(Offset(6, size.height / 2), Offset(size.width - 6, size.height / 2), axis);
        final w = Path();
        for (var x = 6.0; x <= size.width - 6; x += 2) {
          final norm = (x - 6) / math.max(1, size.width - 12);
          final y = size.height / 2 - math.sin(norm * 4 * math.pi) * (size.height * 0.32);
          if (x == 6.0) {
            w.moveTo(x, y);
          } else {
            w.lineTo(x, y);
          }
        }
        canvas.drawPath(w, stroke);
        break;
      case _PageDiagramType.thermo:
        final p = Path()
          ..moveTo(14, 10)
          ..quadraticBezierTo(size.width * 0.35, size.height * 0.65, size.width - 12, size.height - 10);
        canvas.drawPath(p, stroke);
        canvas.drawLine(Offset(8, size.height - 6), Offset(size.width - 6, size.height - 6), axis);
        canvas.drawLine(const Offset(10, 6), Offset(10, size.height - 4), axis);
        break;
      case _PageDiagramType.dynamics:
        final c = Offset(size.width / 2, size.height / 2);
        final r = math.min(size.width, size.height) * 0.36;
        canvas.drawCircle(c, r, stroke);
        canvas.drawCircle(c, 3.8, fillDot);
        canvas.drawLine(c, Offset(c.dx + r, c.dy), thinStroke);
        break;
      case _PageDiagramType.eduxNotes:
        break;
    }
  }

  @override
  bool shouldRepaint(covariant _DiagramPainter oldDelegate) =>
      oldDelegate.type != type || oldDelegate.isDark != isDark;
}

class _BookmarkRibbonPainter extends CustomPainter {
  final Color color;
  const _BookmarkRibbonPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Path()
      ..moveTo(0, 0)
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height)
      ..lineTo(size.width / 2, size.height * 0.78)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      p.shift(const Offset(0, 2)),
      Paint()..color = Colors.black.withOpacity(0.18),
    );
    canvas.drawPath(p, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _BookmarkRibbonPainter oldDelegate) =>
      oldDelegate.color != color;
}
