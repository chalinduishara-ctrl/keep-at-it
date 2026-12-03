import 'dart:typed_data';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';

import 'resource_downloader.dart';

Future<bool> ensureStorageAccess(BuildContext context) async => true;

Future<SavedResourceResult> saveBytesToDevice({
  required BuildContext context,
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) async {
  final xf = XFile.fromData(
    bytes,
    mimeType: mimeType,
    name: fileName,
  );
  await xf.saveTo(fileName);
  return SavedResourceResult(
    fileName: fileName,
    displayLocation: 'Downloads',
    canOpenInApp: false,
  );
}

Future<bool> openSavedFile(String filePath, {String? mimeType}) async => false;
