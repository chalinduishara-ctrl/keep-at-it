import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../widgets/book_assembly_animation.dart';

class _WorkspaceChapter {
  final String num;
  final String title;
  final String detail;
  const _WorkspaceChapter(this.num, this.title, this.detail);
}

const List<_WorkspaceChapter> _chapters = [
  _WorkspaceChapter(
    '01.',
    'O/L & A/L Notes & Past Papers',
    'Structured syllabus summaries, formulas, and shared uploads',
  ),
  _WorkspaceChapter(
    '02.',
    'Focus Timer & Weekly Timetable',
    'Track study sprints and daily subject blocks in real time',
  ),
  _WorkspaceChapter(
    '03.',
    'Scholar Squads & Direct Chat',
    'Collaborate with verified peers across study groups',
  ),
];

class LoginScreen extends StatefulWidget {
  final EduxThemeMode themeMode;
  final VoidCallback onToggleTheme;
  final Future<void> Function() onGoogleLogin;

  const LoginScreen({
    super.key,
    required this.themeMode,
    required this.onToggleTheme,
    required this.onGoogleLogin,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _loading = false;
  String _errorMessage = '';

  Future<void> _handleLoginClick() async {
    setState(() {
      _loading = true;
      _errorMessage = '';
    });
    try {
      await widget.onGoogleLogin();
    } catch (err) {
      if (!mounted) return;
      final raw = err.toString();
      var friendly = 'Unable to sign in with Google right now. Please try again.';
      if (raw.contains('popup-blocked')) {
        friendly = 'Popups are blocked. Please allow popups and try again.';
      } else if (raw.contains('popup-closed-by-user')) {
        friendly = 'Sign-in was cancelled before completing.';
      } else if (raw.contains('ApiException: 10') || raw.contains('12500')) {
        friendly =
            'Android Google Sign-In needs your debug SHA-1 registered in Firebase Console (keep-atit) for package lk.doatit.keepatit.do_at_it.';
      } else if (raw.isNotEmpty) {
        friendly = raw;
      }
      setState(() {
        _errorMessage = friendly;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = widget.themeMode == EduxThemeMode.dark;
    final topPad = MediaQuery.paddingOf(context).top;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final mq = MediaQuery.sizeOf(context);
    final compact = mq.width < 360;
    final short = EduxResponsive.isShortHeight(mq.height);
    final hPad = EduxResponsive.pageHorizontalPadding(mq.width);

    return Scaffold(
      body: Stack(
        children: [
          // Background Studio Gradient + Bloom + Dot-grid (edge-to-edge)
          Positioned.fill(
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
                children: [
                  Positioned(
                    top: -120,
                    left: -40,
                    child: Container(
                      width: 540,
                      height: 540,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: RadialGradient(
                          colors: isDark
                              ? [
                                  EduxColors.sky400.withOpacity(0.16),
                                  EduxColors.sky500.withOpacity(0.05),
                                  Colors.transparent,
                                ]
                              : [
                                  EduxColors.sky300.withOpacity(0.30),
                                  EduxColors.sky100.withOpacity(0.14),
                                  Colors.transparent,
                                ],
                        ),
                      ),
                    ),
                  ),
                  Positioned.fill(
                    child: CustomPaint(
                      painter: _LoginDotGridPainter(
                        color: isDark
                            ? EduxColors.sky400.withOpacity(0.24)
                            : EduxColors.sky400.withOpacity(0.45),
                        radius: isDark ? 1.05 : 1.35,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Main Content Shell with Crisp Separated Frosted Header (prevents scrolled text/book clipping)
          Column(
            children: [
              // Sticky Header Bar
              GlassSurface(
                variant: GlassVariant.strong,
                borderRadius: 0,
                showSpecularRim: false,
                border: Border(
                  bottom: BorderSide(
                    color: isDark
                        ? Colors.white.withOpacity(0.10)
                        : EduxColors.sky200.withOpacity(0.75),
                  ),
                ),
                padding: EdgeInsets.fromLTRB(
                  hPad,
                  topPad + (short ? 6 : 10),
                  hPad,
                  short ? 8 : 12,
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 1120),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Flexible(
                          child: RichText(
                            overflow: TextOverflow.ellipsis,
                            text: TextSpan(
                              style: EduxText.display(
                                fontSize: compact ? 21 : 24,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.6,
                                color: isDark ? Colors.white : EduxColors.slate900,
                              ),
                              children: [
                                const TextSpan(text: 'Do '),
                                TextSpan(
                                  text: 'at it',
                                  style: TextStyle(
                                    color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: widget.onToggleTheme,
                          child: Container(
                            padding: EdgeInsets.symmetric(
                              horizontal: compact ? 10 : 12,
                              vertical: compact ? 7 : 9,
                            ),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(12),
                              color: isDark
                                  ? EduxColors.slate900.withOpacity(0.75)
                                  : Colors.white.withOpacity(0.92),
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.sky400.withOpacity(0.24)
                                    : EduxColors.sky200,
                              ),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  isDark
                                      ? Icons.wb_sunny_outlined
                                      : Icons.dark_mode_outlined,
                                  size: 16,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  isDark
                                      ? (compact ? 'Light' : 'Light Mode')
                                      : (compact ? 'Dark' : 'Dark Mode'),
                                  style: EduxText.body(
                                    fontSize: 12.5,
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
                  ),
                ),
              ),

              // Two-Zone Editorial Study Stage
              Expanded(
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 1120),
                    child: SingleChildScrollView(
                      padding: EdgeInsets.fromLTRB(
                        hPad,
                        short ? 12 : 18,
                        hPad,
                        bottomPad + (short ? 12 : 20),
                      ),
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          final isWide = constraints.maxWidth >= 860;

                          final heroSection = Column(
                            crossAxisAlignment: isWide
                                ? CrossAxisAlignment.start
                                : CrossAxisAlignment.center,
                            children: [
                              Text(
                                'G.C.E. O/L & A/L Scholar Workspace · Cloud Sync',
                                textAlign: isWide ? TextAlign.left : TextAlign.center,
                                style: EduxText.body(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                'Every syllabus note, bound in one study volume.',
                                textAlign: isWide ? TextAlign.left : TextAlign.center,
                                style: EduxText.display(
                                  fontSize: isWide
                                      ? 38
                                      : (constraints.maxWidth < 360 ? 22 : 26),
                                  fontWeight: FontWeight.w800,
                                  height: 1.15,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                              SizedBox(height: isWide ? 22 : 16),
                              BookAssemblyAnimation(
                                variant: BookAssemblyVariant.hero,
                                themeMode: widget.themeMode,
                                showReplay: true,
                              ),
                            ],
                          );

                          final signInDeck = GlassSurface(
                            variant: GlassVariant.strong,
                            borderRadius: 24,
                            padding: EdgeInsets.all(EduxResponsive.cardPadding(mq.width)),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Text(
                                  'Open your workspace',
                                  style: EduxText.display(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w800,
                                    color: isDark ? Colors.white : EduxColors.slate900,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  'Continue with your verified Google account to load your personal timetable, focus progress, and peer study rooms.',
                                  style: EduxText.body(
                                    fontSize: 13.5,
                                    height: 1.5,
                                    color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                                  ),
                                ),
                                const SizedBox(height: 16),
                                Container(
                                  decoration: BoxDecoration(
                                    border: Border.symmetric(
                                      horizontal: BorderSide(
                                        color: isDark
                                            ? Colors.white.withOpacity(0.10)
                                            : EduxColors.slate200,
                                      ),
                                    ),
                                  ),
                                  child: Column(
                                    children: List.generate(_chapters.length, (i) {
                                      final ch = _chapters[i];
                                      return Container(
                                        padding: const EdgeInsets.symmetric(vertical: 12),
                                        decoration: i < _chapters.length - 1
                                            ? BoxDecoration(
                                                border: Border(
                                                  bottom: BorderSide(
                                                    color: isDark
                                                        ? Colors.white.withOpacity(0.10)
                                                        : EduxColors.slate200,
                                                  ),
                                                ),
                                              )
                                            : null,
                                        child: Row(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Padding(
                                              padding: const EdgeInsets.only(top: 2),
                                              child: Text(
                                                ch.num,
                                                style: EduxText.mono(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                  color: isDark
                                                      ? EduxColors.sky300
                                                      : EduxColors.sky700,
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 12),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    ch.title,
                                                    style: EduxText.display(
                                                      fontSize: 13.5,
                                                      fontWeight: FontWeight.w700,
                                                      color: isDark
                                                          ? Colors.white
                                                          : EduxColors.slate900,
                                                    ),
                                                  ),
                                                  const SizedBox(height: 2),
                                                  Text(
                                                    ch.detail,
                                                    style: EduxText.body(
                                                      fontSize: 12,
                                                      color: isDark
                                                          ? EduxColors.slate400
                                                          : EduxColors.slate500,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      );
                                    }),
                                  ),
                                ),
                                if (_errorMessage.isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  Container(
                                    padding: const EdgeInsets.all(12),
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
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Icon(
                                          Icons.error_outline_rounded,
                                          size: 17,
                                          color: isDark
                                              ? EduxColors.rose400
                                              : EduxColors.rose600,
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            _errorMessage,
                                            style: EduxText.body(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w600,
                                              color: isDark
                                                  ? const Color(0xFFFECDD3)
                                                  : const Color(0xFFBE123C),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                                const SizedBox(height: 18),
                                Container(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(16),
                                    boxShadow: [
                                      BoxShadow(
                                        color: (isDark
                                                ? EduxColors.sky400
                                                : EduxColors.sky600)
                                            .withOpacity(0.24),
                                        blurRadius: 18,
                                        offset: const Offset(0, 8),
                                      ),
                                    ],
                                  ),
                                  child: FilledButton(
                                    onPressed: _loading ? null : _handleLoginClick,
                                    style: FilledButton.styleFrom(
                                      backgroundColor:
                                          isDark ? EduxColors.sky400 : EduxColors.sky600,
                                      foregroundColor:
                                          isDark ? const Color(0xFF040914) : Colors.white,
                                      minimumSize: const Size(double.infinity, 52),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Container(
                                          width: 24,
                                          height: 24,
                                          decoration: const BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                          ),
                                          padding: const EdgeInsets.all(4),
                                          child: CustomPaint(
                                            painter: _GoogleLogoPainter(),
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        Flexible(
                                          child: Text(
                                            'Continue with Google',
                                            overflow: TextOverflow.ellipsis,
                                            style: EduxText.body(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w800,
                                              color: isDark
                                                  ? const Color(0xFF040914)
                                                  : Colors.white,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 13),
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Icon(
                                      Icons.lock_outline_rounded,
                                      size: 14,
                                      color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                                    ),
                                    const SizedBox(width: 6),
                                    Flexible(
                                      child: Text(
                                        'Protected by Google OAuth · Private per-scholar access',
                                        style: EduxText.body(
                                          fontSize: 11.5,
                                          color: isDark
                                              ? EduxColors.slate400
                                              : EduxColors.slate500,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );

                          final footerRow = Padding(
                            padding: const EdgeInsets.only(top: 22),
                            child: Wrap(
                              alignment: WrapAlignment.spaceBetween,
                              spacing: 16,
                              runSpacing: 4,
                              children: [
                                Text(
                                  'Do at it Academic Workspace',
                                  style: EduxText.body(
                                    fontSize: 11.5,
                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                  ),
                                ),
                                Text(
                                  'O/L & A/L Notes · Study Planner · Peer Community',
                                  style: EduxText.body(
                                    fontSize: 11.5,
                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                  ),
                                ),
                              ],
                            ),
                          );

                          if (isWide) {
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.center,
                                  children: [
                                    Expanded(flex: 7, child: heroSection),
                                    const SizedBox(width: 44),
                                    Expanded(flex: 5, child: signInDeck),
                                  ],
                                ),
                                footerRow,
                              ],
                            );
                          }

                          return Column(
                            children: [
                              heroSection,
                              const SizedBox(height: 22),
                              ConstrainedBox(
                                constraints: const BoxConstraints(maxWidth: 460),
                                child: signInDeck,
                              ),
                              footerRow,
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),

          // Full-screen Book Assembly Modal while signing in
          if (_loading)
            Positioned.fill(
              child: Container(
                color: isDark
                    ? const Color(0xFF040914).withOpacity(0.88)
                    : Colors.white.withOpacity(0.86),
                alignment: Alignment.center,
                padding: EdgeInsets.all(compact ? 14 : 20),
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    maxWidth: 480,
                    maxHeight: mq.height - 32,
                  ),
                  child: GlassSurface(
                    variant: GlassVariant.strong,
                    borderRadius: 28,
                    padding: EdgeInsets.all(compact ? 18 : 28),
                    child: SingleChildScrollView(
                      child: BookAssemblyAnimation(
                        variant: BookAssemblyVariant.loader,
                        themeMode: widget.themeMode,
                        title: 'Connecting to Google...',
                        subtitle:
                            'Binding your personal study book and syncing your cloud workspace',
                      ),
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

class _LoginDotGridPainter extends CustomPainter {
  final Color color;
  final double radius;
  const _LoginDotGridPainter({required this.color, this.radius = 1.25});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()..color = color;
    const step = 28.0;
    for (var x = 14.0; x < size.width; x += step) {
      for (var y = 14.0; y < size.height; y += step) {
        canvas.drawCircle(Offset(x, y), radius, p);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _LoginDotGridPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.radius != radius;
}

class _GoogleLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width * 0.44;
    final strokeW = size.width * 0.22;
    final rect = Rect.fromCircle(center: c, radius: r);

    void arc(double startDeg, double sweepDeg, Color color) {
      canvas.drawArc(
        rect,
        startDeg * 3.1415926 / 180,
        sweepDeg * 3.1415926 / 180,
        false,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = strokeW,
      );
    }

    arc(-45, 90, const Color(0xFF4285F4));
    arc(45, 95, const Color(0xFF34A853));
    arc(140, 75, const Color(0xFFFBBC05));
    arc(215, 100, const Color(0xFFEA4335));

    canvas.drawLine(
      Offset(c.dx, c.dy),
      Offset(size.width * 0.92, c.dy),
      Paint()
        ..color = const Color(0xFF4285F4)
        ..strokeWidth = strokeW
        ..strokeCap = StrokeCap.butt,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
