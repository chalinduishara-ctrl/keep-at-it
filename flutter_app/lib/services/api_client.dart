import 'dart:convert';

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

class EduxApiClient {
  static const String baseUrl = String.fromEnvironment(
    'DO_AT_IT_API_BASE_URL',
    defaultValue: 'https://keep-at-it.onrender.com',
  );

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
