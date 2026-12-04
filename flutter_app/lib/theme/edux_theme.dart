import 'dart:ui';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import '../models/edux_models.dart';

class AccentPalette {
  final Color primary;
  final Color darkPrimary;
  final Color soft;
  final Color darkSoft;
  final Color ribbon;

  const AccentPalette({
    required this.primary,
    required this.darkPrimary,
    required this.soft,
    required this.darkSoft,
    required this.ribbon,
  });

  Color adaptivePrimary(bool isDark) => isDark ? darkPrimary : primary;
  Color adaptiveSoft(bool isDark) => isDark ? darkSoft : soft;
}

class EduxColors {
  static const Color lightBgTop = Color(0xFFFFFFFF);
  static const Color lightBgMid = Color(0xFFFFFFFF);
  static const Color lightBgBottom = Color(0xFFFFFFFF);

  static const Color darkBgTop = Color(0xFF040914);
  static const Color darkBgMid = Color(0xFF071225);
  static const Color darkBgBottom = Color(0xFF0B1B35);

  static const Color slate950 = Color(0xFF020617);
  static const Color slate900 = Color(0xFF0F172A);
  static const Color slate800 = Color(0xFF1E293B);
  static const Color slate700 = Color(0xFF334155);
  static const Color slate600 = Color(0xFF475569);
  static const Color slate500 = Color(0xFF64748B);
  static const Color slate400 = Color(0xFF94A3B8);
  static const Color slate300 = Color(0xFFCBD5E1);
  static const Color slate200 = Color(0xFFE2E8F0);
  static const Color slate100 = Color(0xFFF1F5F9);

  static const Color sky950 = Color(0xFF082F49);
  static const Color sky900 = Color(0xFF0C4A6E);
  static const Color sky800 = Color(0xFF075985);
  static const Color sky700 = Color(0xFF0369A1);
  static const Color sky600 = Color(0xFF0284C7);
  static const Color sky500 = Color(0xFF0EA5E9);
  static const Color sky400 = Color(0xFF38BDF8);
  static const Color sky300 = Color(0xFF7DD3FC);
  static const Color sky200 = Color(0xFFBAE6FD);
  static const Color sky100 = Color(0xFFE0F2FE);
  static const Color sky50 = Color(0xFFF0F9FF);

  static const Color emerald700 = Color(0xFF047857);
  static const Color emerald600 = Color(0xFF059669);
  static const Color emerald500 = Color(0xFF10B981);
  static const Color emerald400 = Color(0xFF34D399);
  static const Color emerald300 = Color(0xFF6EE7B7);
  static const Color emerald50 = Color(0xFFECFDF5);
  static const Color rose600 = Color(0xFFE11D48);
  static const Color rose400 = Color(0xFFFB7185);
  static const Color amber600 = Color(0xFFD97706);
  static const Color amber400 = Color(0xFFFBBF24);
  static const Color amber900 = Color(0xFF78350F);
  static const Color amber200 = Color(0xFFFDE68A);
  static const Color amber100 = Color(0xFFFEF3C7);
  static const Color amber50 = Color(0xFFFFFBEB);
  static const Color indigo600 = Color(0xFF4F46E5);
  static const Color indigo500 = Color(0xFF6366F1);
  static const Color indigo400 = Color(0xFF818CF8);
  static const Color indigo200 = Color(0xFFC7D2FE);
  static const Color indigo50 = Color(0xFFEEF2FF);

  static AccentPalette paletteFor(AccentTheme accent) {
    switch (accent) {
      case AccentTheme.sky:
        return const AccentPalette(
          primary: Color(0xFF0284C7),
          darkPrimary: Color(0xFF38BDF8),
          soft: Color(0x240EA5E9),
          darkSoft: Color(0x2E38BDF8),
          ribbon: Color(0xFF0EA5E9),
        );
      case AccentTheme.indigo:
        return const AccentPalette(
          primary: Color(0xFF4F46E5),
          darkPrimary: Color(0xFF818CF8),
          soft: Color(0x246366F1),
          darkSoft: Color(0x2E818CF8),
          ribbon: Color(0xFF6366F1),
        );
      case AccentTheme.emerald:
        return const AccentPalette(
          primary: Color(0xFF059669),
          darkPrimary: Color(0xFF34D399),
          soft: Color(0x2410B981),
          darkSoft: Color(0x2E34D399),
          ribbon: Color(0xFF10B981),
        );
      case AccentTheme.rose:
        return const AccentPalette(
          primary: Color(0xFFE11D48),
          darkPrimary: Color(0xFFFB7185),
          soft: Color(0x24F43F5E),
          darkSoft: Color(0x2EFB7185),
          ribbon: Color(0xFFF43F5E),
        );
    }
  }
}

class EduxText {
  static TextStyle display({
    double fontSize = 20,
    FontWeight fontWeight = FontWeight.w800,
    Color? color,
    double? height,
    double? letterSpacing,
  }) {
    return GoogleFonts.plusJakartaSans(
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      height: height,
      letterSpacing: letterSpacing ?? (-0.025 * fontSize),
    );
  }

  static TextStyle body({
    double fontSize = 13.5,
    FontWeight fontWeight = FontWeight.w500,
    Color? color,
    double? height,
    double? letterSpacing,
    TextDecoration? decoration,
  }) {
    return GoogleFonts.dmSans(
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      height: height,
      letterSpacing: letterSpacing,
      decoration: decoration,
    );
  }

  static TextStyle mono({
    double fontSize = 12,
    FontWeight fontWeight = FontWeight.w700,
    Color? color,
    double? letterSpacing,
  }) {
    return GoogleFonts.jetBrainsMono(
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
  }
}

class EduxTheme {
  static InputDecorationTheme _inputTheme(bool isDark, Color primary) {
    final borderRadius = BorderRadius.circular(14);
    final enabledColor =
        isDark ? Colors.white.withOpacity(0.14) : EduxColors.sky200.withOpacity(0.95);
    return InputDecorationTheme(
      filled: true,
      fillColor: isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white.withOpacity(0.92),
      hintStyle: GoogleFonts.dmSans(
        fontSize: 13.5,
        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
      ),
      labelStyle: GoogleFonts.dmSans(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: isDark ? EduxColors.slate300 : EduxColors.slate700,
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      border: OutlineInputBorder(
        borderRadius: borderRadius,
        borderSide: BorderSide(color: enabledColor, width: 1),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: borderRadius,
        borderSide: BorderSide(color: enabledColor, width: 1),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: borderRadius,
        borderSide: BorderSide(color: primary, width: 1.6),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: borderRadius,
        borderSide: BorderSide(
          color: isDark ? EduxColors.rose400 : EduxColors.rose600,
          width: 1.2,
        ),
      ),
    );
  }

  static TextTheme _buildTextTheme(
    TextTheme base, {
    required Color bodyColor,
    required Color displayColor,
  }) {
    final dm = GoogleFonts.dmSansTextTheme(base).apply(
      bodyColor: bodyColor,
      displayColor: displayColor,
    );
    final jakarta = GoogleFonts.plusJakartaSansTextTheme(base).apply(
      bodyColor: displayColor,
      displayColor: displayColor,
    );
    return dm.copyWith(
      displayLarge: jakarta.displayLarge?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.6),
      displayMedium: jakarta.displayMedium?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.5),
      displaySmall: jakarta.displaySmall?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.4),
      headlineLarge: jakarta.headlineLarge?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.5),
      headlineMedium: jakarta.headlineMedium?.copyWith(fontWeight: FontWeight.w800, letterSpacing: -0.4),
      headlineSmall: jakarta.headlineSmall?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.3),
      titleLarge: jakarta.titleLarge?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.3),
      titleMedium: jakarta.titleMedium?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.2),
      titleSmall: jakarta.titleSmall?.copyWith(fontWeight: FontWeight.w700, letterSpacing: -0.15),
    );
  }

  static ThemeData light(AccentTheme accent) {
    final p = EduxColors.paletteFor(accent);
    final base = ThemeData.light(useMaterial3: true);
    final textTheme = _buildTextTheme(
      base.textTheme,
      bodyColor: EduxColors.slate900,
      displayColor: EduxColors.slate900,
    );

    return base.copyWith(
      brightness: Brightness.light,
      scaffoldBackgroundColor: const Color(0xFFFFFFFF),
      colorScheme: ColorScheme.light(
        primary: p.primary,
        secondary: EduxColors.indigo600,
        surface: const Color(0xFFE6F3FF),
        error: EduxColors.rose600,
        onPrimary: Colors.white,
        onSurface: EduxColors.slate900,
      ),
      textTheme: textTheme,
      inputDecorationTheme: _inputTheme(false, p.primary),
      dividerColor: EduxColors.sky200.withOpacity(0.65),
      dividerTheme: DividerThemeData(
        color: EduxColors.sky200.withOpacity(0.65),
        thickness: 1,
        space: 1,
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: EduxColors.slate800,
          side: BorderSide(color: EduxColors.sky200.withOpacity(0.95)),
          backgroundColor: Colors.white.withOpacity(0.88),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: GoogleFonts.dmSans(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: p.primary,
          foregroundColor: Colors.white,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: GoogleFonts.dmSans(fontSize: 13.5, fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: p.primary,
          textStyle: GoogleFonts.dmSans(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
      ),
    );
  }

  static ThemeData dark(AccentTheme accent) {
    final p = EduxColors.paletteFor(accent);
    final base = ThemeData.dark(useMaterial3: true);
    final textTheme = _buildTextTheme(
      base.textTheme,
      bodyColor: EduxColors.slate100,
      displayColor: Colors.white,
    );

    return base.copyWith(
      brightness: Brightness.dark,
      scaffoldBackgroundColor: const Color(0xFF040914),
      colorScheme: ColorScheme.dark(
        primary: p.darkPrimary,
        secondary: EduxColors.indigo400,
        surface: const Color(0xFF0D182E),
        error: EduxColors.rose400,
        onPrimary: const Color(0xFF040914),
        onSurface: EduxColors.slate100,
      ),
      textTheme: textTheme,
      inputDecorationTheme: _inputTheme(true, p.darkPrimary),
      dividerColor: Colors.white.withOpacity(0.10),
      dividerTheme: DividerThemeData(
        color: Colors.white.withOpacity(0.10),
        thickness: 1,
        space: 1,
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: EduxColors.slate100,
          side: BorderSide(color: Colors.white.withOpacity(0.14)),
          backgroundColor: EduxColors.slate900.withOpacity(0.75),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: GoogleFonts.dmSans(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: p.darkPrimary,
          foregroundColor: EduxColors.slate950,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: GoogleFonts.dmSans(fontSize: 13.5, fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: p.darkPrimary,
          textStyle: GoogleFonts.dmSans(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
      ),
    );
  }
}

enum GlassVariant { surface, strong, blueHero, subtle }

class GlassSurface extends StatelessWidget {
  final Widget child;
  final GlassVariant variant;
  final double borderRadius;
  final EdgeInsetsGeometry? padding;
  final EdgeInsetsGeometry? margin;
  final double blurSigma;
  final Border? border;
  final bool showSpecularRim;

  const GlassSurface({
    super.key,
    required this.child,
    this.variant = GlassVariant.surface,
    this.borderRadius = 24,
    this.padding,
    this.margin,
    this.blurSigma = 18,
    this.border,
    this.showSpecularRim = true,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Gradient? gradient;
    Color? color;
    Color borderColor;
    List<BoxShadow> shadows;

    switch (variant) {
      case GlassVariant.surface:
        if (isDark) {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF13203B).withOpacity(0.84),
              const Color(0xFF0A1224).withOpacity(0.88),
            ],
          );
          borderColor = const Color(0xFF94A3B8).withOpacity(0.20);
          shadows = [
            BoxShadow(
              color: const Color(0xFF020617).withOpacity(0.65),
              blurRadius: 28,
              offset: const Offset(0, 14),
            ),
          ];
        } else {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFFE0F2FE).withOpacity(0.86),
              const Color(0xFFECF6FF).withOpacity(0.90),
              const Color(0xFFD6EAFE).withOpacity(0.85),
            ],
          );
          borderColor = const Color(0xFF38BDF8).withOpacity(0.44);
          shadows = [
            BoxShadow(
              color: const Color(0xFF0E74B8).withOpacity(0.15),
              blurRadius: 26,
              offset: const Offset(0, 12),
            ),
          ];
        }
        break;
      case GlassVariant.blueHero:
        if (isDark) {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF102A4E).withOpacity(0.84),
              const Color(0xFF0D182E).withOpacity(0.88),
              const Color(0xFF182652).withOpacity(0.80),
            ],
          );
          borderColor = const Color(0xFF38BDF8).withOpacity(0.36);
          shadows = [
            BoxShadow(
              color: const Color(0xFF020617).withOpacity(0.72),
              blurRadius: 32,
              offset: const Offset(0, 16),
            ),
          ];
        } else {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFFBAE6FD).withOpacity(0.86),
              const Color(0xFFE0F2FE).withOpacity(0.92),
              const Color(0xFFCDE8FE).withOpacity(0.88),
            ],
          );
          borderColor = const Color(0xFF38BDF8).withOpacity(0.56);
          shadows = [
            BoxShadow(
              color: const Color(0xFF0284C7).withOpacity(0.17),
              blurRadius: 30,
              offset: const Offset(0, 14),
            ),
          ];
        }
        break;
      case GlassVariant.strong:
        if (isDark) {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFF14213D).withOpacity(0.94),
              const Color(0xFF091020).withOpacity(0.97),
            ],
          );
          borderColor = const Color(0xFF38BDF8).withOpacity(0.32);
          shadows = [
            BoxShadow(
              color: const Color(0xFF020617).withOpacity(0.82),
              blurRadius: 36,
              offset: const Offset(0, 18),
            ),
          ];
        } else {
          gradient = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              const Color(0xFFE0F2FE).withOpacity(0.94),
              const Color(0xFFECF6FF).withOpacity(0.97),
              const Color(0xFFD8EBFE).withOpacity(0.93),
            ],
          );
          borderColor = const Color(0xFF38BDF8).withOpacity(0.54);
          shadows = [
            BoxShadow(
              color: const Color(0xFF0284C7).withOpacity(0.19),
              blurRadius: 34,
              offset: const Offset(0, 16),
            ),
          ];
        }
        break;
      case GlassVariant.subtle:
        if (isDark) {
          color = const Color(0xFF0F1A30).withOpacity(0.70);
          borderColor = const Color(0xFF94A3B8).withOpacity(0.18);
          shadows = const [];
        } else {
          color = const Color(0xFFDBEAFE).withOpacity(0.66);
          borderColor = const Color(0xFF7DD3FC).withOpacity(0.62);
          shadows = const [];
        }
        break;
    }

    final radius = BorderRadius.circular(borderRadius);
    final useBackdropBlur = blurSigma > 0 &&
        (kIsWeb ||
            defaultTargetPlatform == TargetPlatform.iOS ||
            defaultTargetPlatform == TargetPlatform.macOS);

    final innerContent = Stack(
      children: [
        if (showSpecularRim && borderRadius > 0)
          Positioned(
            top: 0,
            left: 16,
            right: 16,
            height: 1,
            child: IgnorePointer(
              child: Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Colors.transparent,
                      (isDark ? EduxColors.sky300 : Colors.white).withOpacity(isDark ? 0.25 : 0.85),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
          ),
        Padding(
          padding: padding ?? EdgeInsets.zero,
          child: child,
        ),
      ],
    );

    final surfaceBody = Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        color: gradient == null ? color : null,
        gradient: gradient,
        border: border ?? Border.all(color: borderColor, width: 1),
      ),
      child: innerContent,
    );

    return Container(
      margin: margin,
      decoration: BoxDecoration(
        borderRadius: radius,
        boxShadow: shadows,
      ),
      child: ClipRRect(
        borderRadius: radius,
        child: useBackdropBlur
            ? BackdropFilter(
                filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
                child: surfaceBody,
              )
            : surfaceBody,
      ),
    );
  }
}
