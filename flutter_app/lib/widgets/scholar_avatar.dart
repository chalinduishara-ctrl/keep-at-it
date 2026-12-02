import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../theme/edux_theme.dart';
import '../utils/validation.dart';

enum ScholarAvatarSize { sm, md, lg, xl }

class ScholarAvatar extends StatefulWidget {
  final String name;
  final String? photoURL;
  final ScholarAvatarSize size;
  final bool online;

  const ScholarAvatar({
    super.key,
    required this.name,
    this.photoURL,
    this.size = ScholarAvatarSize.md,
    this.online = false,
  });

  @override
  State<ScholarAvatar> createState() => _ScholarAvatarState();
}

class _ScholarAvatarState extends State<ScholarAvatar> {
  bool _imgError = false;

  @override
  void didUpdateWidget(covariant ScholarAvatar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.photoURL != widget.photoURL) {
      _imgError = false;
    }
  }

  double get _dimension {
    switch (widget.size) {
      case ScholarAvatarSize.sm:
        return 32;
      case ScholarAvatarSize.md:
        return 40;
      case ScholarAvatarSize.lg:
        return 56;
      case ScholarAvatarSize.xl:
        return 80;
    }
  }

  double get _radius {
    switch (widget.size) {
      case ScholarAvatarSize.sm:
        return 8;
      case ScholarAvatarSize.md:
        return 12;
      case ScholarAvatarSize.lg:
        return 16;
      case ScholarAvatarSize.xl:
        return 18;
    }
  }

  double get _fontSize {
    switch (widget.size) {
      case ScholarAvatarSize.sm:
        return 12;
      case ScholarAvatarSize.md:
        return 14;
      case ScholarAvatarSize.lg:
        return 18;
      case ScholarAvatarSize.xl:
        return 24;
    }
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return 'DA';
    if (parts.length == 1) {
      return parts.first.substring(0, parts.first.length >= 2 ? 2 : 1).toUpperCase();
    }
    return (parts.first[0] + parts.last[0]).toUpperCase();
  }

  int _hashName(String name) {
    var sum = 0;
    for (var i = 0; i < name.length; i++) {
      sum += name.codeUnitAt(i);
    }
    return sum % 5;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final safePhoto = sanitizePhotoUrl(widget.photoURL);
    final dim = _dimension;
    final rad = _radius;

    final lightBgs = [
      EduxColors.sky100,
      const Color(0xFFE0E7FF),
      const Color(0xFFD1FAE5),
      const Color(0xFFFEF3C7),
      EduxColors.slate100,
    ];
    final lightFgs = [
      EduxColors.sky700,
      EduxColors.indigo600,
      EduxColors.emerald600,
      EduxColors.amber600,
      EduxColors.slate700,
    ];
    final darkBgs = [
      EduxColors.sky500.withOpacity(0.22),
      EduxColors.indigo400.withOpacity(0.22),
      EduxColors.emerald400.withOpacity(0.22),
      EduxColors.amber400.withOpacity(0.22),
      EduxColors.slate700.withOpacity(0.65),
    ];
    final darkFgs = [
      EduxColors.sky200,
      const Color(0xFFC7D2FE),
      const Color(0xFFA7F3D0),
      const Color(0xFFFDE68A),
      EduxColors.slate200,
    ];

    final idx = _hashName(widget.name);
    final bg = isDark ? darkBgs[idx] : lightBgs[idx];
    final fg = isDark ? darkFgs[idx] : lightFgs[idx];
    final border = isDark
        ? Colors.white.withOpacity(0.16)
        : EduxColors.sky200.withOpacity(0.85);

    return SizedBox(
      width: dim,
      height: dim,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(rad),
            child: (safePhoto.isNotEmpty && !_imgError)
                ? Image.network(
                    safePhoto,
                    width: dim,
                    height: dim,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) {
                      WidgetsBinding.instance.addPostFrameCallback((_) {
                        if (mounted && !_imgError) setState(() => _imgError = true);
                      });
                      return _FallbackInitials(
                        dim: dim,
                        rad: rad,
                        bg: bg,
                        fg: fg,
                        border: border,
                        fontSize: _fontSize,
                        initials: _initials(widget.name),
                      );
                    },
                  )
                : _FallbackInitials(
                    dim: dim,
                    rad: rad,
                    bg: bg,
                    fg: fg,
                    border: border,
                    fontSize: _fontSize,
                    initials: _initials(widget.name),
                  ),
          ),
          if (widget.online)
            Positioned(
              right: -2,
              bottom: -2,
              child: Container(
                width: 12,
                height: 12,
                decoration: BoxDecoration(
                  color: const Color(0xFF10B981),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: isDark ? EduxColors.slate900 : Colors.white,
                    width: 2,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _FallbackInitials extends StatelessWidget {
  final double dim;
  final double rad;
  final Color bg;
  final Color fg;
  final Color border;
  final double fontSize;
  final String initials;

  const _FallbackInitials({
    required this.dim,
    required this.rad,
    required this.bg,
    required this.fg,
    required this.border,
    required this.fontSize,
    required this.initials,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: dim,
      height: dim,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(rad),
        border: Border.all(color: border),
      ),
      alignment: Alignment.center,
      child: Text(
        initials,
        style: EduxText.display(
          color: fg,
          fontSize: fontSize,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class SafeImagePreview extends StatelessWidget {
  final String dataOrUrl;
  final double? height;
  final BoxFit fit;

  const SafeImagePreview({
    super.key,
    required this.dataOrUrl,
    this.height,
    this.fit = BoxFit.cover,
  });

  Uint8List? _decodeBase64DataUrl(String raw) {
    final safe = sanitizeImageDataUrl(raw);
    if (safe == null) return null;
    final commaIdx = safe.indexOf(',');
    if (commaIdx < 0) return null;
    try {
      return base64Decode(safe.substring(commaIdx + 1));
    } catch (_) {
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final bytes = _decodeBase64DataUrl(dataOrUrl);
    if (bytes != null) {
      return Image.memory(
        bytes,
        height: height,
        width: double.infinity,
        fit: fit,
        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
      );
    }
    final safeHttp = sanitizeSafeHttpUrl(dataOrUrl);
    if (safeHttp != null) {
      return Image.network(
        safeHttp,
        height: height,
        width: double.infinity,
        fit: fit,
        errorBuilder: (_, __, ___) => const SizedBox.shrink(),
      );
    }
    return const SizedBox.shrink();
  }
}
