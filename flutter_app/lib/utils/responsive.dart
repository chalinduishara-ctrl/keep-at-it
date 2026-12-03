import 'dart:math' as math;
import 'package:flutter/material.dart';

/// Shared adaptive layout helpers so Do at it renders without overflows or
/// clipped dialogs across compact phones (< 360px), phones (< 640px),
/// tablets (640px–959px), desktops (>= 960px), and short landscape screens.
class EduxResponsive {
  EduxResponsive._();

  static const double compactPhoneMax = 380;
  static const double phoneMax = 640;
  static const double desktopMin = 960;
  static const double shortHeightMax = 560;

  static bool isCompactPhone(double width) => width < compactPhoneMax;
  static bool isUltraNarrow(double width) => width < 340;
  static bool isPhone(double width) => width < phoneMax;
  static bool isTablet(double width) => width >= phoneMax && width < desktopMin;
  static bool isDesktop(double width) => width >= desktopMin;
  static bool isShortHeight(double height) => height < shortHeightMax;

  static double pageHorizontalPadding(double width) {
    if (width < 360) return 12;
    if (width < phoneMax) return 14;
    if (width < desktopMin) return 20;
    return 24;
  }

  static double cardPadding(double width) {
    if (width < 360) return 14;
    if (width < phoneMax) return 16;
    return 20;
  }

  static int gridColumns(
    double width, {
    int ultraNarrow = 1,
    int phone = 2,
    int tablet = 3,
    int desktop = 4,
  }) {
    if (width < 340) return ultraNarrow;
    if (width < phoneMax) return phone;
    if (width < desktopMin) return tablet;
    return desktop;
  }

  static EdgeInsets dialogInsetPadding(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final h = size.width < 380 ? 12.0 : 20.0;
    final v = size.height < shortHeightMax ? 10.0 : 20.0;
    return EdgeInsets.symmetric(horizontal: h, vertical: v);
  }

  static double maxDialogHeight(BuildContext context, {double fraction = 0.88}) {
    final size = MediaQuery.sizeOf(context);
    final insets = MediaQuery.viewInsetsOf(context);
    final available = math.max(240.0, size.height - insets.bottom - 36.0);
    return math.min(size.height * fraction, available);
  }
}
