import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../theme/edux_theme.dart';
import '../widgets/edux_ui.dart';
import 'resource_downloader_stub.dart'
    if (dart.library.io) 'resource_downloader_io.dart'
    if (dart.library.js_interop) 'resource_downloader_web.dart'
    if (dart.library.html) 'resource_downloader_web.dart' as platform_impl;

class SavedResourceResult {
  final bool cancelled;
  final String? filePath;
  final String fileName;
  final String displayLocation;
  final bool canOpenInApp;

  const SavedResourceResult({
    this.cancelled = false,
    this.filePath,
    required this.fileName,
    required this.displayLocation,
    this.canOpenInApp = false,
  });
}

class ResourceDownloader {
  static Future<bool> showStorageConsentDialog(
    BuildContext context, {
    required bool isPermanentlyDenied,
    VoidCallback? onOpenSettings,
  }) async {
    final res = await EduxGlassDialog.show<bool>(
      context,
      title: isPermanentlyDenied
          ? 'Enable Storage Permission'
          : 'Storage Permission Required',
      subtitle: 'Save PDFs & notes offline on your device',
      icon: Icons.folder_copy_outlined,
      maxWidth: 440,
      child: Builder(
        builder: (ctx) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                isPermanentlyDenied
                    ? 'Storage permission was denied for Do at it. Enable storage access in your app settings so study PDFs and past papers can be saved directly to your device.'
                    : 'Allow Do at it to access device storage so PDF notes and past papers can be downloaded directly inside the app without opening any external website.',
                style: EduxText.body(
                  fontSize: 13.5,
                  height: 1.5,
                  color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 18),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 10,
                runSpacing: 8,
                children: [
                  EduxSecondaryButton(
                    onPressed: () => Navigator.of(ctx).pop(false),
                    label: 'Cancel',
                  ),
                  EduxPrimaryButton(
                    onPressed: () {
                      if (isPermanentlyDenied && onOpenSettings != null) {
                        onOpenSettings();
                      }
                      Navigator.of(ctx).pop(!isPermanentlyDenied);
                    },
                    icon: isPermanentlyDenied
                        ? Icons.settings_outlined
                        : Icons.check_rounded,
                    label: isPermanentlyDenied ? 'Open Settings' : 'Allow Storage',
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
    return res == true;
  }

  static Future<bool> ensureStorageAccess(BuildContext context) {
    return platform_impl.ensureStorageAccess(context);
  }

  static Future<SavedResourceResult> saveBytesToDevice({
    required BuildContext context,
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
  }) {
    return platform_impl.saveBytesToDevice(
      context: context,
      bytes: bytes,
      fileName: fileName,
      mimeType: mimeType,
    );
  }

  static Future<bool> openSavedFile(String filePath, {String? mimeType}) {
    return platform_impl.openSavedFile(filePath, mimeType: mimeType);
  }
}
