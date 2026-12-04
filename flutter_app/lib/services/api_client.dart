import 'dart:convert';
import 'dart:typed_data';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

class BackendValidationError implements Exception {
  final String message;
  final int status;

  BackendValidationError(this.message, this.status);

  @override
  String toString() => message;
}

class FocusValidationResponse {
  final int acceptedMinutes;
  final bool completeSession;
  final String validatedAt;

  const FocusValidationResponse({
    required this.acceptedMinutes,
    required this.completeSession,
    required this.validatedAt,
  });
}

class UploadedResourceFile {
  final String fileKey;
  final String fileName;
  final int sizeBytes;
  final String contentType;
  final String sha256;

  const UploadedResourceFile({
    required this.fileKey,
    required this.fileName,
    required this.sizeBytes,
    required this.contentType,
    required this.sha256,
  });
}

class ResourceDownloadResolution {
  final Uint8List bytes;
  final String fileName;
  final String contentType;

  const ResourceDownloadResolution({
    required this.bytes,
    required this.fileName,
    required this.contentType,
  });
}

class EduxApiClient {
  static const String _rawBaseUrl = String.fromEnvironment(
    'DO_AT_IT_API_BASE_URL',
    defaultValue: 'https://keep-at-it.onrender.com',
  );

  static String normalizeBaseUrl(String raw) {
    var trimmed = raw.trim().replaceAll(RegExp(r'/+$'), '');
    if (trimmed.toLowerCase().endsWith('/api')) {
      trimmed = trimmed.substring(0, trimmed.length - 4);
    }
    return trimmed;
  }

  static String get baseUrl => normalizeBaseUrl(_rawBaseUrl);

  static String normalizeDownloadFileName(String rawName, String contentType) {
    final cleaned = rawName
        .split(RegExp(r'[/\\]'))
        .last
        .replaceAll(RegExp(r'[\x00-\x1F<>:"|?*]'), '')
        .trim();
    var base = cleaned.isEmpty ? 'study-material' : cleaned;
    final lowerCt = contentType.toLowerCase();
    final hasExtension = RegExp(r'\.[a-zA-Z0-9]{1,8}$').hasMatch(base);
    if (!hasExtension) {
      if (lowerCt.contains('application/pdf')) {
        base = '$base.pdf';
      } else if (lowerCt.contains('text/plain')) {
        base = '$base.txt';
      } else if (lowerCt.contains('image/png')) {
        base = '$base.png';
      } else if (lowerCt.contains('image/jpeg')) {
        base = '$base.jpg';
      }
    }
    return base;
  }

  static String _extractFileNameFromHeaders(
    Map<String, String> headers,
    String fallbackFileName,
    String contentType,
  ) {
    final disposition = headers['content-disposition'] ?? '';
    final utf8Match = RegExp(
      r"filename\*=UTF-8''([^;]+)",
      caseSensitive: false,
    ).firstMatch(disposition);
    if (utf8Match != null) {
      final decoded = Uri.decodeComponent(utf8Match.group(1) ?? '').trim();
      if (decoded.isNotEmpty) {
        return normalizeDownloadFileName(decoded, contentType);
      }
    }
    final plainMatch = RegExp(
      r'filename="?([^";]+)"?',
      caseSensitive: false,
    ).firstMatch(disposition);
    final resolved = plainMatch?.group(1)?.trim();
    if (resolved != null && resolved.isNotEmpty) {
      return normalizeDownloadFileName(resolved, contentType);
    }
    return normalizeDownloadFileName(fallbackFileName, contentType);
  }

  static Future<void> warmBackendConnection() async {
    try {
      await http
          .get(Uri.parse('$baseUrl/api/health'))
          .timeout(const Duration(seconds: 45));
    } catch (_) {
      // Best-effort wakeup for Render cold start
    }
  }

  static Future<Map<String, dynamic>> _fetchWithAuth(
    String path, {
    String method = 'GET',
    Map<String, dynamic>? body,
    bool retryOnUnauthorized = true,
  }) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw BackendValidationError('Not signed in.', 401);
    }

    final uri = Uri.parse('$baseUrl$path');
    final token = await user.getIdToken();
    if (token == null || token.isEmpty) {
      throw BackendValidationError('Not signed in.', 401);
    }
    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
    };

    Future<http.Response> send(Map<String, String> reqHeaders) {
      if (method == 'POST') {
        return http
            .post(uri, headers: reqHeaders, body: jsonEncode(body ?? {}))
            .timeout(const Duration(seconds: 35));
      }
      if (method == 'DELETE') {
        return http
            .delete(uri, headers: reqHeaders)
            .timeout(const Duration(seconds: 35));
      }
      return http
          .get(uri, headers: reqHeaders)
          .timeout(const Duration(seconds: 35));
    }

    var res = await send(headers);

    if (res.statusCode == 401 && retryOnUnauthorized) {
      final refreshed = await user.getIdToken(true);
      if (refreshed == null || refreshed.isEmpty) {
        throw BackendValidationError('Not signed in.', 401);
      }
      final retryHeaders = {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $refreshed',
      };
      res = await send(retryHeaders);
    }

    final decoded = res.body.isNotEmpty
        ? (jsonDecode(res.body) as Map<String, dynamic>? ?? <String, dynamic>{})
        : <String, dynamic>{};

    if (res.statusCode < 200 || res.statusCode >= 300) {
      final errMsg = decoded['error']?.toString() ?? 'Request failed (${res.statusCode})';
      throw BackendValidationError(errMsg, res.statusCode);
    }

    return decoded;
  }

  static Future<Map<String, dynamic>> verifyBackendSession() =>
      _fetchWithAuth('/api/v1/session');

  static Future<Map<String, dynamic>> fetchBackendCatalog() =>
      _fetchWithAuth('/api/v1/catalog');

  static Future<Map<String, dynamic>> fetchBackendAffirmations() =>
      _fetchWithAuth('/api/v1/affirmations');

  static Future<UploadedResourceFile> uploadResourceFile(
    Uint8List bytes,
    String fileName,
  ) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw BackendValidationError('Not signed in.', 401);
    }
    if (bytes.isEmpty) {
      throw BackendValidationError('Selected file is empty.', 400);
    }
    if (bytes.length > 25 * 1024 * 1024) {
      throw BackendValidationError('Study file exceeds the 25 MB upload limit.', 413);
    }

    final uri = Uri.parse('$baseUrl/api/v1/resources/upload');
    Future<http.Response> sendWithToken(String token) {
      return http
          .post(
            uri,
            headers: {
              'Authorization': 'Bearer $token',
              'Content-Type': 'application/octet-stream',
              'X-Resource-Filename': Uri.encodeComponent(fileName),
            },
            body: bytes,
          )
          .timeout(const Duration(seconds: 120));
    }

    var token = await user.getIdToken();
    if (token == null || token.isEmpty) {
      throw BackendValidationError('Not signed in.', 401);
    }
    var res = await sendWithToken(token);
    if (res.statusCode == 401) {
      token = await user.getIdToken(true);
      if (token == null || token.isEmpty) {
        throw BackendValidationError('Not signed in.', 401);
      }
      res = await sendWithToken(token);
    } else if (res.statusCode == 502 || res.statusCode == 503 || res.statusCode == 504) {
      await warmBackendConnection();
      await Future<void>.delayed(const Duration(milliseconds: 1500));
      res = await sendWithToken(token);
    }

    Map<String, dynamic> decoded = <String, dynamic>{};
    if (res.body.isNotEmpty) {
      try {
        final raw = jsonDecode(res.body);
        if (raw is Map<String, dynamic>) decoded = raw;
      } catch (_) {}
    }

    if (res.statusCode < 200 || res.statusCode >= 300) {
      final errMsg = decoded['error']?.toString() ?? 'Upload failed (${res.statusCode})';
      throw BackendValidationError(errMsg, res.statusCode);
    }

    return UploadedResourceFile(
      fileKey: decoded['fileKey']?.toString() ?? '',
      fileName: decoded['fileName']?.toString() ?? fileName,
      sizeBytes: (decoded['sizeBytes'] is num)
          ? (decoded['sizeBytes'] as num).toInt()
          : bytes.length,
      contentType: decoded['contentType']?.toString() ?? 'application/octet-stream',
      sha256: decoded['sha256']?.toString() ?? '',
    );
  }

  static Future<ResourceDownloadResolution> resolveResourceDownload(
    String fileKey,
    String fallbackFileName,
  ) async {
    if (fileKey.trim().isEmpty) {
      throw BackendValidationError('No downloadable file attached.', 400);
    }
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) {
      throw BackendValidationError('Not signed in.', 401);
    }

    final uri = Uri.parse(
      '$baseUrl/api/v1/resources/file?key=${Uri.encodeQueryComponent(fileKey)}&download=1',
    );
    Future<http.Response> fetchFile(String bearerToken) {
      return http
          .get(uri, headers: {'Authorization': 'Bearer $bearerToken'})
          .timeout(const Duration(seconds: 120));
    }

    var token = await user.getIdToken();
    if (token == null || token.isEmpty) {
      throw BackendValidationError('Not signed in.', 401);
    }
    var res = await fetchFile(token);
    if (res.statusCode == 401) {
      token = await user.getIdToken(true);
      if (token == null || token.isEmpty) {
        throw BackendValidationError('Not signed in.', 401);
      }
      res = await fetchFile(token);
    } else if (res.statusCode == 502 || res.statusCode == 503 || res.statusCode == 504) {
      await warmBackendConnection();
      await Future<void>.delayed(const Duration(milliseconds: 1500));
      res = await fetchFile(token);
    }

    final contentType = res.headers['content-type'] ?? 'application/octet-stream';
    if (res.statusCode < 200 || res.statusCode >= 300) {
      String errMsg = 'Unable to download study file (${res.statusCode}).';
      if (res.body.isNotEmpty) {
        try {
          final parsed = jsonDecode(res.body);
          if (parsed is Map && parsed['error'] != null) {
            errMsg = parsed['error'].toString();
          }
        } catch (_) {}
      }
      throw BackendValidationError(errMsg, res.statusCode);
    }

    // If the server responded with a redirectUrl JSON payload (e.g., public R2 CDN),
    // fetch the file bytes directly inside the app rather than opening an external website.
    if (contentType.toLowerCase().contains('application/json') && res.body.isNotEmpty) {
      final decoded = jsonDecode(res.body);
      if (decoded is Map && decoded['redirectUrl'] != null) {
        final targetUrl = decoded['redirectUrl'].toString();
        final targetUri = Uri.tryParse(targetUrl);
        if (targetUri == null) {
          throw BackendValidationError('Invalid study file download location.', 500);
        }
        final directRes = await http.get(targetUri).timeout(const Duration(seconds: 120));
        if (directRes.statusCode < 200 || directRes.statusCode >= 300) {
          throw BackendValidationError(
            'Unable to download study file (${directRes.statusCode}).',
            directRes.statusCode,
          );
        }
        if (directRes.bodyBytes.isEmpty) {
          throw BackendValidationError('Downloaded study file is empty.', 500);
        }
        final directCt =
            directRes.headers['content-type'] ?? 'application/octet-stream';
        final preferredName =
            decoded['fileName']?.toString() ?? fallbackFileName;
        return ResourceDownloadResolution(
          bytes: directRes.bodyBytes,
          fileName: _extractFileNameFromHeaders(
            directRes.headers,
            preferredName,
            directCt,
          ),
          contentType: directCt,
        );
      }
    }

    if (res.bodyBytes.isEmpty) {
      throw BackendValidationError('Downloaded study file is empty.', 500);
    }

    return ResourceDownloadResolution(
      bytes: res.bodyBytes,
      fileName: _extractFileNameFromHeaders(
        res.headers,
        fallbackFileName,
        contentType,
      ),
      contentType: contentType,
    );
  }

  static Future<void> deleteResourceFile(String fileKey) async {
    if (fileKey.trim().isEmpty) return;
    await _fetchWithAuth(
      '/api/v1/resources/file?key=${Uri.encodeQueryComponent(fileKey)}',
      method: 'DELETE',
    );
  }

  static Future<FocusValidationResponse> validateFocusSessionOnBackend(
    int minutes,
    bool completeSession,
  ) async {
    final data = await _fetchWithAuth(
      '/api/v1/focus/validate',
      method: 'POST',
      body: {
        'minutes': minutes,
        'completeSession': completeSession,
      },
    );
    return FocusValidationResponse(
      acceptedMinutes: (data['acceptedMinutes'] is num)
          ? (data['acceptedMinutes'] as num).round()
          : minutes,
      completeSession: data['completeSession'] == true,
      validatedAt: data['validatedAt']?.toString() ?? DateTime.now().toIso8601String(),
    );
  }
}
