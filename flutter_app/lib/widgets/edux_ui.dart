import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/edux_theme.dart';
import '../utils/responsive.dart';

/// Frosted adaptive modal container:
/// - On mobile (< 600px), renders as a crisp top-rounded bottom sheet with keyboard inset support.
/// - On tablet/desktop (>= 600px), renders as a centered rounded-28 frosted GlassSurface dialog.
class EduxGlassDialog {
  static Future<T?> show<T>(
    BuildContext context, {
    required String title,
    String? subtitle,
    IconData? icon,
    double maxWidth = 540,
    required Widget child,
    List<Widget>? actions,
    EdgeInsetsGeometry contentPadding = const EdgeInsets.fromLTRB(22, 18, 22, 20),
  }) {
    final screenW = MediaQuery.sizeOf(context).width;
    final resolvedPadding = screenW < 360 &&
            contentPadding == const EdgeInsets.fromLTRB(22, 18, 22, 20)
        ? const EdgeInsets.fromLTRB(16, 14, 16, 16)
        : contentPadding;
    if (screenW < 600) {
      return showModalBottomSheet<T>(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.transparent,
        builder: (ctx) => _EduxSheetScaffold(
          title: title,
          subtitle: subtitle,
          icon: icon,
          contentPadding: resolvedPadding,
          actions: actions,
          child: child,
        ),
      );
    }

    return showDialog<T>(
      context: context,
      barrierColor: Colors.black.withOpacity(0.55),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        elevation: 0,
        insetPadding: EduxResponsive.dialogInsetPadding(ctx),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: maxWidth,
            maxHeight: EduxResponsive.maxDialogHeight(ctx),
          ),
          child: _EduxDialogCard(
            title: title,
            subtitle: subtitle,
            icon: icon,
            contentPadding: resolvedPadding,
            actions: actions,
            child: child,
          ),
        ),
      ),
    );
  }
}

class _EduxSheetScaffold extends StatelessWidget {
  final String title;
  final String? subtitle;
  final IconData? icon;
  final Widget child;
  final List<Widget>? actions;
  final EdgeInsetsGeometry contentPadding;

  const _EduxSheetScaffold({
    required this.title,
    this.subtitle,
    this.icon,
    required this.child,
    this.actions,
    required this.contentPadding,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final size = MediaQuery.sizeOf(context);
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final maxH = math.min(
      size.height * 0.90,
      math.max(240.0, size.height - bottomInset - 16.0),
    );

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxH),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: isDark
                  ? const [Color(0xFF13203B), Color(0xFF091020)]
                  : const [Color(0xFFE0F2FE), Color(0xFFECF6FF), Color(0xFFD8EBFE)],
            ),
            border: Border(
              top: BorderSide(
                color: isDark
                    ? EduxColors.sky400.withOpacity(0.32)
                    : EduxColors.sky400.withOpacity(0.50),
              ),
              left: BorderSide(
                color: isDark
                    ? EduxColors.sky400.withOpacity(0.18)
                    : EduxColors.sky300.withOpacity(0.65),
              ),
              right: BorderSide(
                color: isDark
                    ? EduxColors.sky400.withOpacity(0.18)
                    : EduxColors.sky300.withOpacity(0.65),
              ),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(isDark ? 0.65 : 0.16),
                blurRadius: 32,
                offset: const Offset(0, -10),
              ),
            ],
          ),
          child: SafeArea(
            top: false,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 38,
                  height: 4,
                  decoration: BoxDecoration(
                    color: isDark
                        ? Colors.white.withOpacity(0.22)
                        : EduxColors.slate300,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
                _ModalHeader(
                  title: title,
                  subtitle: subtitle,
                  icon: icon,
                  isDark: isDark,
                ),
                Flexible(
                  child: SingleChildScrollView(
                    padding: contentPadding,
                    child: child,
                  ),
                ),
                if (actions != null && actions!.isNotEmpty)
                  _ModalFooter(actions: actions!, isDark: isDark),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _EduxDialogCard extends StatelessWidget {
  final String title;
  final String? subtitle;
  final IconData? icon;
  final Widget child;
  final List<Widget>? actions;
  final EdgeInsetsGeometry contentPadding;

  const _EduxDialogCard({
    required this.title,
    this.subtitle,
    this.icon,
    required this.child,
    this.actions,
    required this.contentPadding,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return GlassSurface(
      variant: GlassVariant.strong,
      borderRadius: 28,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          _ModalHeader(
            title: title,
            subtitle: subtitle,
            icon: icon,
            isDark: isDark,
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: contentPadding,
              child: child,
            ),
          ),
          if (actions != null && actions!.isNotEmpty)
            _ModalFooter(actions: actions!, isDark: isDark),
        ],
      ),
    );
  }
}

class _ModalHeader extends StatelessWidget {
  final String title;
  final String? subtitle;
  final IconData? icon;
  final bool isDark;

  const _ModalHeader({
    required this.title,
    this.subtitle,
    this.icon,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).width < 360;
    return Container(
      padding: EdgeInsets.fromLTRB(compact ? 16 : 20, 12, compact ? 10 : 14, 12),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: isDark
                ? Colors.white.withOpacity(0.10)
                : EduxColors.sky200.withOpacity(0.7),
          ),
        ),
      ),
      child: Row(
        children: [
          if (icon != null) ...[
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(11),
                color: isDark
                    ? EduxColors.sky500.withOpacity(0.18)
                    : EduxColors.sky100,
                border: Border.all(
                  color: isDark
                      ? EduxColors.sky400.withOpacity(0.32)
                      : EduxColors.sky200,
                ),
              ),
              child: Icon(
                icon,
                size: 18,
                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
              ),
            ),
            const SizedBox(width: 12),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: EduxText.display(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? Colors.white : EduxColors.slate900,
                  ),
                ),
                if (subtitle != null && subtitle!.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    subtitle!,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: EduxText.body(
                      fontSize: 12,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                ],
              ],
            ),
          ),
          IconButton(
            onPressed: () => Navigator.of(context).pop(),
            style: IconButton.styleFrom(
              minimumSize: const Size(38, 38),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(11),
              ),
            ),
            icon: Icon(
              Icons.close_rounded,
              size: 19,
              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
            ),
          ),
        ],
      ),
    );
  }
}

class _ModalFooter extends StatelessWidget {
  final List<Widget> actions;
  final bool isDark;

  const _ModalFooter({required this.actions, required this.isDark});

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).width < 360;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(compact ? 16 : 20, 12, compact ? 16 : 20, 16),
      decoration: BoxDecoration(
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withOpacity(0.10)
                : EduxColors.sky200.withOpacity(0.7),
          ),
        ),
      ),
      child: Wrap(
        alignment: WrapAlignment.end,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 10,
        runSpacing: 8,
        children: actions,
      ),
    );
  }
}

class EduxSegmentOption<T> {
  final T value;
  final String label;
  final IconData? icon;
  final String? badge;

  const EduxSegmentOption({
    required this.value,
    required this.label,
    this.icon,
    this.badge,
  });
}

/// Crisp segmented control matching React's glass tab strips (replaces Material SegmentedButton & boxy ChoiceChips).
class EduxSegmentedControl<T> extends StatelessWidget {
  final List<EduxSegmentOption<T>> options;
  final T value;
  final ValueChanged<T> onChanged;
  final bool expand;

  const EduxSegmentedControl({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
    this.expand = false,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final compact = MediaQuery.sizeOf(context).width < 360;
    final track = Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        color: isDark
            ? EduxColors.slate950.withOpacity(0.68)
            : EduxColors.sky50.withOpacity(0.95),
        border: Border.all(
          color: isDark
              ? Colors.white.withOpacity(0.12)
              : EduxColors.sky200.withOpacity(0.9),
        ),
      ),
      child: Row(
        mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
        children: options.map((opt) {
          final active = opt.value == value;
          final child = InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: () => onChanged(opt.value),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 160),
              curve: Curves.easeOutCubic,
              padding: EdgeInsets.symmetric(
                horizontal: compact ? 8 : 12,
                vertical: 8,
              ),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(10),
                color: active
                    ? (isDark ? EduxColors.slate800 : Colors.white)
                    : Colors.transparent,
                border: Border.all(
                  color: active
                      ? (isDark
                          ? EduxColors.sky400.withOpacity(0.32)
                          : EduxColors.sky200.withOpacity(0.85))
                      : Colors.transparent,
                ),
                boxShadow: active
                    ? [
                        BoxShadow(
                          color: Colors.black.withOpacity(isDark ? 0.35 : 0.06),
                          blurRadius: 8,
                          offset: const Offset(0, 2),
                        ),
                      ]
                    : const [],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (opt.icon != null) ...[
                    Icon(
                      opt.icon,
                      size: 15,
                      color: active
                          ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                          : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                    ),
                    const SizedBox(width: 6),
                  ],
                  Flexible(
                    child: Text(
                      opt.label,
                      overflow: TextOverflow.ellipsis,
                      style: EduxText.body(
                        fontSize: 12.5,
                        fontWeight: active ? FontWeight.w700 : FontWeight.w600,
                        color: active
                            ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                            : (isDark ? EduxColors.slate400 : EduxColors.slate600),
                      ),
                    ),
                  ),
                  if (opt.badge != null) ...[
                    const SizedBox(width: 5),
                    Text(
                      opt.badge!,
                      style: EduxText.mono(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: active
                            ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                            : EduxColors.slate400,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
          return expand ? Expanded(child: child) : child;
        }).toList(),
      ),
    );

    if (expand) return track;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: track,
    );
  }
}

/// Styled dropdown matching web's rounded-xl bordered <select> controls (no ugly Material underline).
class EduxDropdown<T> extends StatelessWidget {
  final T value;
  final List<DropdownMenuItem<T>> items;
  final ValueChanged<T?> onChanged;
  final String? label;
  final bool isExpanded;

  const EduxDropdown({
    super.key,
    required this.value,
    required this.items,
    required this.onChanged,
    this.label,
    this.isExpanded = false,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      height: 46,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        color: isDark
            ? EduxColors.slate950.withOpacity(0.68)
            : Colors.white.withOpacity(0.94),
        border: Border.all(
          color: isDark
              ? Colors.white.withOpacity(0.14)
              : EduxColors.sky200.withOpacity(0.95),
        ),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<T>(
          value: value,
          items: items,
          onChanged: onChanged,
          isExpanded: isExpanded,
          borderRadius: BorderRadius.circular(16),
          dropdownColor: isDark ? const Color(0xFF0F1B33) : Colors.white,
          icon: Icon(
            Icons.keyboard_arrow_down_rounded,
            size: 19,
            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
          ),
          style: EduxText.body(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: isDark ? EduxColors.slate100 : EduxColors.slate900,
          ),
        ),
      ),
    );
  }
}

class EduxPrimaryButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final String label;
  final IconData? icon;
  final bool loading;
  final double height;
  final bool fullWidth;

  const EduxPrimaryButton({
    super.key,
    required this.onPressed,
    required this.label,
    this.icon,
    this.loading = false,
    this.height = 46,
    this.fullWidth = false,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;

    return Container(
      width: fullWidth ? double.infinity : null,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        boxShadow: onPressed != null && !loading
            ? [
                BoxShadow(
                  color: primary.withOpacity(isDark ? 0.24 : 0.22),
                  blurRadius: 16,
                  offset: const Offset(0, 6),
                ),
              ]
            : const [],
      ),
      child: FilledButton(
        onPressed: loading ? null : onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: onPrimary,
          minimumSize: Size(fullWidth ? double.infinity : 0, height),
          padding: const EdgeInsets.symmetric(horizontal: 18),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
        child: Row(
          mainAxisSize: fullWidth ? MainAxisSize.max : MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (loading) ...[
              SizedBox(
                width: 15,
                height: 15,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: onPrimary,
                ),
              ),
              const SizedBox(width: 9),
            ] else if (icon != null) ...[
              Icon(icon, size: 17),
              const SizedBox(width: 8),
            ],
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: EduxText.body(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: onPrimary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class EduxSecondaryButton extends StatelessWidget {
  final VoidCallback? onPressed;
  final String label;
  final IconData? icon;
  final double height;
  final bool fullWidth;
  final Color? accentColor;

  const EduxSecondaryButton({
    super.key,
    required this.onPressed,
    required this.label,
    this.icon,
    this.height = 44,
    this.fullWidth = false,
    this.accentColor,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fg = accentColor ?? (isDark ? EduxColors.slate100 : EduxColors.slate800);
    final border = accentColor != null
        ? accentColor!.withOpacity(0.35)
        : (isDark ? Colors.white.withOpacity(0.14) : EduxColors.sky200);

    return OutlinedButton(
      onPressed: onPressed,
      style: OutlinedButton.styleFrom(
        foregroundColor: fg,
        backgroundColor: isDark
            ? EduxColors.slate900.withOpacity(0.72)
            : Colors.white.withOpacity(0.92),
        side: BorderSide(color: border),
        minimumSize: Size(fullWidth ? double.infinity : 0, height),
        padding: const EdgeInsets.symmetric(horizontal: 14),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      child: Row(
        mainAxisSize: fullWidth ? MainAxisSize.max : MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 17, color: fg),
            const SizedBox(width: 7),
          ],
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: EduxText.body(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: fg,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Custom toggle switch matching React SettingsView.tsx (smooth 52x28 pill-less rounded track).
class EduxToggleSwitch extends StatelessWidget {
  final bool value;
  final ValueChanged<bool> onChanged;

  const EduxToggleSwitch({
    super.key,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    return GestureDetector(
      onTap: () => onChanged(!value),
      behavior: HitTestBehavior.opaque,
      child: SizedBox(
        width: 52,
        height: 44,
        child: Center(
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            curve: Curves.easeOutCubic,
            width: 48,
            height: 26,
            padding: const EdgeInsets.all(2.5),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(99),
              color: value
                  ? primary
                  : (isDark ? EduxColors.slate800 : EduxColors.slate200),
              border: Border.all(
                color: value
                    ? primary
                    : (isDark
                        ? Colors.white.withOpacity(0.14)
                        : EduxColors.slate300),
              ),
            ),
            child: AnimatedAlign(
              duration: const Duration(milliseconds: 180),
              curve: Curves.easeOutCubic,
              alignment: value ? Alignment.centerRight : Alignment.centerLeft,
              child: Container(
                width: 19,
                height: 19,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white,
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.18),
                      blurRadius: 4,
                      offset: const Offset(0, 1),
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

/// Custom dashed border box for upload & "+ Your Story" cards.
class DashedBorderBox extends StatelessWidget {
  final Widget child;
  final Color color;
  final double borderRadius;
  final double strokeWidth;

  const DashedBorderBox({
    super.key,
    required this.child,
    required this.color,
    this.borderRadius = 18,
    this.strokeWidth = 1.5,
  });

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _DashedRRectPainter(
        color: color,
        borderRadius: borderRadius,
        strokeWidth: strokeWidth,
      ),
      child: child,
    );
  }
}

class _DashedRRectPainter extends CustomPainter {
  final Color color;
  final double borderRadius;
  final double strokeWidth;

  const _DashedRRectPainter({
    required this.color,
    required this.borderRadius,
    required this.strokeWidth,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final rrect = RRect.fromRectAndRadius(
      rect.deflate(strokeWidth / 2),
      Radius.circular(borderRadius),
    );
    final path = Path()..addRRect(rrect);
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;

    for (final metric in path.computeMetrics()) {
      var distance = 0.0;
      const dashLen = 6.0;
      const gapLen = 4.5;
      while (distance < metric.length) {
        final next = math.min(distance + dashLen, metric.length);
        canvas.drawPath(metric.extractPath(distance, next), paint);
        distance = next + gapLen;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DashedRRectPainter oldDelegate) =>
      oldDelegate.color != color ||
      oldDelegate.borderRadius != borderRadius ||
      oldDelegate.strokeWidth != strokeWidth;
}
