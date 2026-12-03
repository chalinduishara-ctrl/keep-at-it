import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'resource_downloader.dart';

const String _storageConsentPrefKey = 'edux_storage_download_consent_v1';

Future<bool> ensureStorageAccess(BuildContext context) async {
  if (!Platform.isAndroid) {
    return true;
  }

  final currentStatus = await Permission.storage.status;
  if (currentStatus.isGranted) {
    return true;
  }

  final prefs = await SharedPreferences.getInstance();
  final hasConfirmedScopedAccess = prefs.getBool(_storageConsentPrefKey) == true;
  if (hasConfirmedScopedAccess &&
      await _hasWritableAppDirectory()) {
    return true;
  }

  if (!context.mounted) return false;
  final userAgreed = await ResourceDownloader.showStorageConsentDialog(
    context,
    isPermanentlyDenied: false,
  );
  if (!userAgreed) {
    return false;
  }

  final reqStatus = await Permission.storage.request();
  if (reqStatus.isGranted) {
    await prefs.setBool(_storageConsentPrefKey, true);
    return true;
  }

  // On Android <= 12, denying the OS permission sheet sets shouldShowRequestRationale = true.
  // On Android 13+, legacy storage permission returns denied/permanentlyDenied with rationale = false
  // because scoped app Downloads directories do not use WRITE_EXTERNAL_STORAGE.
  final rationaleShown = await Permission.storage.shouldShowRequestRationale;
  if (rationaleShown) {
    return false;
  }

  if (reqStatus.isPermanentlyDenied) {
    final canFallbackScoped = await _hasWritableAppDirectory();
    if (!canFallbackScoped) {
      if (context.mounted) {
        await ResourceDownloader.showStorageConsentDialog(
          context,
          isPermanentlyDenied: true,
          onOpenSettings: openAppSettings,
        );
      }
      return false;
    }
  }

  await prefs.setBool(_storageConsentPrefKey, true);
  return true;
}

Future<bool> _hasWritableAppDirectory() async {
  try {
    final extDownloads = await getExternalStorageDirectories(
      type: StorageDirectory.downloads,
    );
    if (extDownloads != null && extDownloads.isNotEmpty) {
      return true;
    }
  } catch (_) {}
  try {
    await getApplicationDocumentsDirectory();
    return true;
  } catch (_) {
    return false;
  }
}

Future<Directory> _resolveSaveDirectory() async {
  if (Platform.isAndroid) {
    final storageGranted = await Permission.storage.isGranted;
    if (storageGranted) {
      final publicDir = Directory('/storage/emulated/0/Download/Do at it');
      try {
        if (!await publicDir.exists()) {
          await publicDir.create(recursive: true);
        }
        return publicDir;
      } catch (_) {
        // Fall through to app-scoped Downloads directory
      }
    }

    try {
      final extDirs = await getExternalStorageDirectories(
        type: StorageDirectory.downloads,
      );
      if (extDirs != null && extDirs.isNotEmpty) {
        final target = Directory('${extDirs.first.path}/Do at it');
        if (!await target.exists()) {
          await target.create(recursive: true);
        }
        return target;
      }
    } catch (_) {}

    final extRoot = await getExternalStorageDirectory();
    if (extRoot != null) {
      final target = Directory('${extRoot.path}/Do at it');
      if (!await target.exists()) {
        await target.create(recursive: true);
      }
      return target;
    }
  }

  try {
    final downloadsDir = await getDownloadsDirectory();
    if (downloadsDir != null) {
      final target = Directory('${downloadsDir.path}/Do at it');
      if (!await target.exists()) {
        await target.create(recursive: true);
      }
      return target;
    }
  } catch (_) {}

  final docsDir = await getApplicationDocumentsDirectory();
  final target = Directory('${docsDir.path}/Do at it');
  if (!await target.exists()) {
    await target.create(recursive: true);
  }
  return target;
}

String _sanitizeLocalFileName(String rawName) {
  final cleaned = rawName
      .split(RegExp(r'[/\\]'))
      .last
      .replaceAll(RegExp(r'[\x00-\x1F<>:"|?*]'), '')
      .trim();
  return cleaned.isEmpty ? 'study-material.pdf' : cleaned;
}

Future<File> _createUniqueFile(Directory dir, String fileName) async {
  final safeName = _sanitizeLocalFileName(fileName);
  final dotIdx = safeName.lastIndexOf('.');
  final base = dotIdx > 0 ? safeName.substring(0, dotIdx) : safeName;
  final ext = dotIdx > 0 ? safeName.substring(dotIdx) : '';

  var candidate = File('${dir.path}/$safeName');
  var index = 1;
  while (await candidate.exists() && index < 200) {
    candidate = File('${dir.path}/$base ($index)$ext');
    index++;
  }
  return candidate;
}

Future<SavedResourceResult> saveBytesToDevice({
  required BuildContext context,
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) async {
  final targetDir = await _resolveSaveDirectory();
  final targetFile = await _createUniqueFile(targetDir, fileName);
  await targetFile.writeAsBytes(bytes, flush: true);

  final resolvedName = targetFile.uri.pathSegments.isNotEmpty
      ? targetFile.uri.pathSegments.last
      : _sanitizeLocalFileName(fileName);
  final isPublicDownload = targetDir.path.contains('/storage/emulated/0/Download');
  final displayLocation = isPublicDownload
      ? 'Downloads/Do at it'
      : 'Device Storage (Do at it)';

  return SavedResourceResult(
    filePath: targetFile.path,
    fileName: resolvedName,
    displayLocation: displayLocation,
    canOpenInApp: true,
  );
}

Future<bool> openSavedFile(String filePath, {String? mimeType}) async {
  final result = await OpenFilex.open(
    filePath,
    type: (mimeType != null && mimeType.trim().isNotEmpty && !mimeType.contains('octet-stream'))
        ? mimeType.split(';').first.trim()
        : null,
  );
  return result.type == ResultType.done;
}
