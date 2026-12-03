import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';

import 'config/firebase_options.dart';
import 'models/edux_models.dart';
import 'screens/app_shell.dart';
import 'screens/login_screen.dart';
import 'state/edux_controller.dart';
import 'theme/edux_theme.dart';
import 'widgets/book_assembly_animation.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
  } catch (err) {
    runApp(MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              'Firebase init error: $err',
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    ));
    return;
  }
  runApp(const EduxScholarApp());
}

class EduxScholarApp extends StatefulWidget {
  const EduxScholarApp({super.key});

  @override
  State<EduxScholarApp> createState() => _EduxScholarAppState();
}

class _EduxScholarAppState extends State<EduxScholarApp> {
  late final EduxController _controller;

  @override
  void initState() {
    super.initState();
    _controller = EduxController();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final mode = _controller.effectiveThemeMode;
        final accent = _controller.settings.accentColor;

        return MaterialApp(
          title: 'Do at it — Smart Study & Scholar Workspace',
          debugShowCheckedModeBanner: false,
          theme: EduxTheme.light(accent),
          darkTheme: EduxTheme.dark(accent),
          themeMode: mode == EduxThemeMode.dark ? ThemeMode.dark : ThemeMode.light,
          home: _resolveHome(),
        );
      },
    );
  }

  Widget _resolveHome() {
    if (!_controller.authReady) {
      return _BookLoaderScaffold(
        themeMode: _controller.effectiveThemeMode,
        title: 'Preparing Do at it Workspace...',
        subtitle: 'Assembling syllabus pages, timetable, and study notes',
      );
    }

    if (_controller.authUser == null) {
      return LoginScreen(
        themeMode: _controller.preAuthTheme,
        onToggleTheme: _controller.toggleTheme,
        onGoogleLogin: _controller.signInWithGoogle,
      );
    }

    if (!_controller.workspaceReady) {
      return _BookLoaderScaffold(
        themeMode: _controller.effectiveThemeMode,
        title: 'Syncing Cloud Study Workspace...',
        subtitle: 'Binding your notes, tasks, and scholar squads',
      );
    }

    return AppShell(controller: _controller);
  }
}

class _BookLoaderScaffold extends StatelessWidget {
  final EduxThemeMode themeMode;
  final String title;
  final String subtitle;

  const _BookLoaderScaffold({
    required this.themeMode,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = themeMode == EduxThemeMode.dark;
    return Scaffold(
      body: Stack(
        children: [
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
            ),
          ),
          Positioned.fill(
            child: CustomPaint(
              painter: _LoaderDotGridPainter(
                color: isDark
                    ? EduxColors.sky400.withOpacity(0.24)
                    : EduxColors.sky400.withOpacity(0.45),
                radius: isDark ? 1.05 : 1.35,
              ),
            ),
          ),
          Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 520),
                child: GlassSurface(
                  variant: GlassVariant.strong,
                  borderRadius: 28,
                  padding: const EdgeInsets.all(28),
                  child: BookAssemblyAnimation(
                    variant: BookAssemblyVariant.loader,
                    themeMode: themeMode,
                    title: title,
                    subtitle: subtitle,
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

class _LoaderDotGridPainter extends CustomPainter {
  final Color color;
  final double radius;
  const _LoaderDotGridPainter({required this.color, this.radius = 1.25});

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
  bool shouldRepaint(covariant _LoaderDotGridPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.radius != radius;
}
