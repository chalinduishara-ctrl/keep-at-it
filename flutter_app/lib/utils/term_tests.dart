import '../models/edux_models.dart';

const List<int> allSchoolGrades = [6, 7, 8, 9, 10, 11, 12, 13];
const List<int> termNumbers = [1, 2, 3];

String formatTermLabel(int term) {
  if (term == 1) return '1st Term';
  if (term == 2) return '2nd Term';
  return '3rd Term';
}

/// Maps a student's login/onboarding age to their Sri Lankan school grade (Grades 6–13).
/// Rule: Grade = Age - 5 (e.g., 11 -> Gr 6, 15 -> Gr 10, 16 -> Gr 11, 17 -> Gr 12, 18 -> Gr 13).
int inferSchoolGradeFromAge(int? age) {
  if (age == null) return 12;
  return (age - 5).clamp(6, 13);
}

/// Returns the primary highlighted grade for the current exam level based on the student's age.
int inferGradeForLevel(int? age, StudyLevel level) {
  if (age == null) {
    return level == StudyLevel.al ? 12 : 10;
  }
  final rawGrade = inferSchoolGradeFromAge(age);
  if (level == StudyLevel.al) {
    return rawGrade >= 12 ? rawGrade : 12;
  }
  return rawGrade.clamp(6, 11);
}

/// Returns the default visible grade sections inside a subject's Term Test Papers panel:
/// - A/L ('al'): always Grade 12 and Grade 13 (1st, 2nd, 3rd Term each = 6 term slots).
/// - Other / O/L ('ol'): their age-derived school grade (showing 1st, 2nd, 3rd Term).
List<int> getDefaultTermTestGrades(int? age, StudyLevel level) {
  if (level == StudyLevel.al) {
    return const [12, 13];
  }
  return [inferGradeForLevel(age, StudyLevel.ol)];
}

/// Returns all additional grades shown when clicking "More Grades".
List<int> getAdditionalTermTestGrades(List<int> defaultGrades) {
  final defaultSet = defaultGrades.toSet();
  return allSchoolGrades.where((g) => !defaultSet.contains(g)).toList();
}

enum PaperMode { term, exam }

class TermSlotSelection {
  final int grade;
  final int term;

  const TermSlotSelection({
    required this.grade,
    required this.term,
  });

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TermSlotSelection && other.grade == grade && other.term == term;

  @override
  int get hashCode => Object.hash(grade, term);
}

bool shouldShowExamModeSelector(int? age, StudyLevel level) {
  if (level == StudyLevel.al) return true;
  return inferGradeForLevel(age, StudyLevel.ol) >= 11;
}

bool hasSubjectExamPapers(
  List<StudyResource> resources,
  StudyLevel level,
  String subjectId,
) {
  return resources.any(
    (item) =>
        item.level == level &&
        item.category == ResourceCategory.papers &&
        item.subjectId == subjectId &&
        item.fileType != 'Term Test' &&
        item.grade == null,
  );
}

List<StudyResource> filterResourcesByTermSlot(
  List<StudyResource> resources,
  StudyLevel level,
  String subjectId,
  int grade,
  int term,
) {
  return resources
      .where(
        (item) =>
            item.level == level &&
            item.category == ResourceCategory.papers &&
            item.subjectId == subjectId &&
            item.grade == grade &&
            item.term == term,
      )
      .toList();
}

List<StudyResource> filterSubjectPapersByMode(
  List<StudyResource> resources,
  StudyLevel level,
  String subjectId,
  PaperMode mode, [
  TermSlotSelection? slot,
]) {
  return resources.where((item) {
    if (item.level != level ||
        item.category != ResourceCategory.papers ||
        item.subjectId != subjectId) {
      return false;
    }
    final isTermTest = item.fileType == 'Term Test' || item.grade != null;
    if (mode == PaperMode.exam) {
      return !isTermTest;
    }
    if (!isTermTest) {
      return false;
    }
    if (slot != null) {
      return item.grade == slot.grade && item.term == slot.term;
    }
    return true;
  }).toList();
}
