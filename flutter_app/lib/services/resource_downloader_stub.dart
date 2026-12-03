import 'dart:typed_data';

import 'package:flutter/material.dart';

import 'resource_downloader.dart';

Future<bool> ensureStorageAccess(BuildContext context) async => true;

Future<SavedResourceResult> saveBytesToDevice({
  required BuildContext context,
  required Uint8List bytes,
  required String fileName,
  required String mimeType,
}) {
  throw UnsupportedError('File saving is not supported on this platform.');
}

Future<bool> openSavedFile(String filePath, {String? mimeType}) async => false;
