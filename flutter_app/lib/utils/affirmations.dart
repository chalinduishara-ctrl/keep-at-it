import 'dart:math';

class AcademicAffirmation {
  final String id;
  final String quote;
  final String author;
  final String focus;

  const AcademicAffirmation({
    required this.id,
    required this.quote,
    required this.author,
    required this.focus,
  });

  factory AcademicAffirmation.fromMap(Map<String, dynamic> map) {
    return AcademicAffirmation(
      id: map['id']?.toString() ?? 'aff-1',
      quote: map['quote']?.toString() ?? '',
      author: map['author']?.toString() ?? 'Do at it Study Principle',
      focus: map['focus']?.toString() ?? 'Focus',
    );
  }
}

const List<AcademicAffirmation> academicAffirmations = [
  AcademicAffirmation(
    id: 'aff-1',
    quote: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
    focus: 'Consistency',
  ),
  AcademicAffirmation(
    id: 'aff-2',
    quote: 'Education is not the learning of facts, but the training of the mind to think.',
    author: 'Albert Einstein',
    focus: 'Deep Understanding',
  ),
  AcademicAffirmation(
    id: 'aff-3',
    quote: 'Every past paper you solve today turns tomorrow’s exam hall into familiar ground.',
    author: 'Do at it Study Principle',
    focus: 'Preparation',
  ),
  AcademicAffirmation(
    id: 'aff-4',
    quote: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
    focus: 'Focus',
  ),
  AcademicAffirmation(
    id: 'aff-5',
    quote: 'Clarity comes from working through the hard problems, not around them.',
    author: 'Maryam Mirzakhani',
    focus: 'Problem Solving',
  ),
  AcademicAffirmation(
    id: 'aff-6',
    quote: 'An investment in knowledge always pays the highest interest.',
    author: 'Benjamin Franklin',
    focus: 'Growth',
  ),
  AcademicAffirmation(
    id: 'aff-7',
    quote: 'You do not have to master the entire syllabus tonight—only the next single page.',
    author: 'Do at it Study Principle',
    focus: 'Momentum',
  ),
  AcademicAffirmation(
    id: 'aff-8',
    quote: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more.',
    author: 'Marie Curie',
    focus: 'Curiosity',
  ),
];

AcademicAffirmation getDailyAffirmation([DateTime? date]) {
  final d = date ?? DateTime.now();
  final key = '${d.year}-${d.month}-${d.day}';
  var hash = 0;
  for (var i = 0; i < key.length; i++) {
    hash = ((hash * 31 + key.codeUnitAt(i)) & 0xFFFFFFFF);
  }
  final index = hash % academicAffirmations.length;
  return academicAffirmations[index];
}

AcademicAffirmation getRandomAffirmation({String? excludeId}) {
  final pool = excludeId != null
      ? academicAffirmations.where((e) => e.id != excludeId).toList()
      : academicAffirmations;
  final source = pool.isNotEmpty ? pool : academicAffirmations;
  return source[Random().nextInt(source.length)];
}
