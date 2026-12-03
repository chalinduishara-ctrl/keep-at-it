import '../models/edux_models.dart';

class BlueprintLimits {
  static final RegExp idPattern = RegExp(r'^[a-zA-Z0-9_-]+$');
  static final RegExp groupCodePattern = RegExp(r'^[A-Z0-9]+$');
  static const int maxIdLength = 128;
  static const int maxSubjectIdLength = 64;
  static const int maxDisplayNameLength = 80;
  static const int maxEmailLength = 160;
  static const int maxPhotoUrlLength = 500;
  static const int maxStreamLength = 80;
  static const int maxBioLength = 400;
  static const int maxTaskTextLength = 280;
  static const int maxSubjectLength = 60;
  static const int maxResourceTitleLength = 160;
  static const int maxResourceSummaryLength = 400;
  static const int maxResourceContentLength = 15000;
  static const int maxFileNameLength = 160;
  static const int maxPostTextLength = 2000;
  static const int maxPostImageLength = 250000;
  static const int maxCommentTextLength = 600;
  static const int maxStoryTitleLength = 120;
  static const int maxStoryCaptionLength = 400;
  static const int maxChatMessageLength = 2000;
  static const int maxGroupNameLength = 80;
  static const int maxBookmarks = 100;
  static const int maxGallery = 30;
  static const int maxFollowing = 500;
  static const int minAge = 10;
  static const int maxAge = 60;
  static const int minGrade = 6;
  static const int maxGrade = 13;
  static const int minTerm = 1;
  static const int maxTerm = 3;
  static const int maxLocationLabelLength = 60;
  static const int maxSelectedSubjects = 15;
  static const int maxTermsVersionLength = 24;
}

const List<String> adminEmails = ['chalinduishara@gmail.com'];

bool isAdminEmail(String? email) {
  if (email == null || email.trim().isEmpty) return false;
  final normalized = email.trim().toLowerCase();
  return adminEmails.contains(normalized);
}

bool isValidBlueprintId(String id) {
  return id.isNotEmpty &&
      id.length <= BlueprintLimits.maxIdLength &&
      BlueprintLimits.idPattern.hasMatch(id);
}

String sanitizeBoundedText(String? input, int maxLength) {
  if (input == null) return '';
  final trimmed = input.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return trimmed.substring(0, maxLength);
}

String? sanitizeSafeHttpUrl(String? rawUrl) {
  if (rawUrl == null) return null;
  final trimmed = rawUrl.trim();
  if (trimmed.isEmpty) return null;

  final schemePrefix = RegExp(r'^[a-zA-Z][a-zA-Z0-9+.-]*:');
  final httpPrefix = RegExp(r'^https?://', caseSensitive: false);
  if (schemePrefix.hasMatch(trimmed) && !httpPrefix.hasMatch(trimmed)) {
    return null;
  }
  final candidate = httpPrefix.hasMatch(trimmed) ? trimmed : 'https://$trimmed';
  final parsed = Uri.tryParse(candidate);
  if (parsed == null || (parsed.scheme != 'http' && parsed.scheme != 'https') || parsed.host.isEmpty) {
    return null;
  }
  final str = parsed.toString();
  return str.length <= 500 ? str : str.substring(0, 500);
}

String sanitizePhotoUrl(String? rawUrl) {
  if (rawUrl == null || rawUrl.trim().isEmpty) return '';
  final safe = sanitizeSafeHttpUrl(rawUrl);
  if (safe == null) return '';
  return safe.length <= BlueprintLimits.maxPhotoUrlLength
      ? safe
      : safe.substring(0, BlueprintLimits.maxPhotoUrlLength);
}

final RegExp _safeImageDataUrlPattern = RegExp(
  r'^data:image/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$',
  caseSensitive: false,
);

String? sanitizeImageDataUrl(String? raw) {
  if (raw == null) return null;
  final trimmed = raw.trim();
  if (trimmed.isEmpty || trimmed.length > BlueprintLimits.maxPostImageLength) return null;
  if (!_safeImageDataUrlPattern.hasMatch(trimmed)) return null;
  return trimmed;
}

TaskPriority normalizePriority(String? val) {
  if (val == 'high') return TaskPriority.high;
  if (val == 'low') return TaskPriority.low;
  return TaskPriority.medium;
}

String buildDeterministicChatId(String uidA, String uidB) {
  final cleanA = uidA.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '');
  final cleanB = uidB.replaceAll(RegExp(r'[^a-zA-Z0-9_-]'), '');
  final sorted = [cleanA, cleanB]..sort();
  final joined = sorted.join('_');
  return joined.length <= BlueprintLimits.maxIdLength
      ? joined
      : joined.substring(0, BlueprintLimits.maxIdLength);
}

int? sanitizeAge(dynamic raw) {
  final num? parsed = raw is num ? raw : num.tryParse(raw?.toString() ?? '');
  if (parsed == null || !parsed.isFinite) return null;
  final rounded = parsed.round();
  if (rounded < BlueprintLimits.minAge || rounded > BlueprintLimits.maxAge) return null;
  return rounded;
}

StudyLevel sanitizeStudyLevel(dynamic raw) {
  return raw == 'ol' || raw == StudyLevel.ol ? StudyLevel.ol : StudyLevel.al;
}

List<String> sanitizeSelectedSubjects(dynamic raw) {
  if (raw is! List) return [];
  final unique = <String>[];
  for (final item in raw) {
    if (item is String &&
        isValidBlueprintId(item) &&
        item.length <= BlueprintLimits.maxSubjectIdLength) {
      if (!unique.contains(item)) {
        unique.add(item);
      }
      if (unique.length >= BlueprintLimits.maxSelectedSubjects) break;
    }
  }
  return unique;
}

int? sanitizeGrade(dynamic raw) {
  final num? parsed = raw is num ? raw : num.tryParse(raw?.toString() ?? '');
  if (parsed == null || !parsed.isFinite) return null;
  final rounded = parsed.round();
  if (rounded < BlueprintLimits.minGrade || rounded > BlueprintLimits.maxGrade) return null;
  return rounded;
}

int? sanitizeTerm(dynamic raw) {
  final num? parsed = raw is num ? raw : num.tryParse(raw?.toString() ?? '');
  if (parsed == null || !parsed.isFinite) return null;
  final rounded = parsed.round();
  if (rounded < BlueprintLimits.minTerm || rounded > BlueprintLimits.maxTerm) return null;
  return rounded;
}

double? sanitizeCoordinate(
  dynamic raw, {
  required double min,
  required double max,
}) {
  final num? parsed = raw is num ? raw : num.tryParse(raw?.toString() ?? '');
  if (parsed == null || !parsed.isFinite) return null;
  final d = parsed.toDouble();
  if (d < min || d > max) return null;
  return (d * 20).roundToDouble() / 20.0;
}

String? sanitizeLocationLabel(String? raw) {
  final clean = sanitizeBoundedText(raw, BlueprintLimits.maxLocationLabelLength);
  return clean.isNotEmpty ? clean : null;
}

String? sanitizeTermsVersion(dynamic raw) {
  if (raw == null) return null;
  final clean = sanitizeBoundedText(
    raw.toString(),
    BlueprintLimits.maxTermsVersionLength,
  );
  return clean.isNotEmpty ? clean : null;
}

