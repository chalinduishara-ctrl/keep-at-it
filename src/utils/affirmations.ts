export interface AcademicAffirmation {
  id: string;
  quote: string;
  author: string;
  focus: string;
}

export const ACADEMIC_AFFIRMATIONS: AcademicAffirmation[] = [
  {
    id: 'aff-1',
    quote: 'Success is the sum of small efforts, repeated day in and day out.',
    author: 'Robert Collier',
    focus: 'Consistency',
  },
  {
    id: 'aff-2',
    quote: 'Education is not the learning of facts, but the training of the mind to think.',
    author: 'Albert Einstein',
    focus: 'Deep Understanding',
  },
  {
    id: 'aff-3',
    quote: 'Every past paper you solve today turns tomorrow’s exam hall into familiar ground.',
    author: 'Do at it Study Principle',
    focus: 'Preparation',
  },
  {
    id: 'aff-4',
    quote: 'Discipline is choosing between what you want now and what you want most.',
    author: 'Abraham Lincoln',
    focus: 'Focus',
  },
  {
    id: 'aff-5',
    quote: 'Clarity comes from working through the hard problems, not around them.',
    author: 'Maryam Mirzakhani',
    focus: 'Problem Solving',
  },
  {
    id: 'aff-6',
    quote: 'An investment in knowledge always pays the highest interest.',
    author: 'Benjamin Franklin',
    focus: 'Growth',
  },
  {
    id: 'aff-7',
    quote: 'You do not have to master the entire syllabus tonight—only the next single page.',
    author: 'Do at it Study Principle',
    focus: 'Momentum',
  },
  {
    id: 'aff-8',
    quote: 'Nothing in life is to be feared, it is only to be understood. Now is the time to understand more.',
    author: 'Marie Curie',
    focus: 'Curiosity',
  },
];

/**
 * Deterministically picks one encouraging quote per calendar day.
 */
export function getDailyAffirmation(date: Date = new Date()): AcademicAffirmation {
  const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const index = hash % ACADEMIC_AFFIRMATIONS.length;
  return ACADEMIC_AFFIRMATIONS[index];
}

/**
 * Picks a random encouraging quote different from the currently displayed one.
 */
export function getRandomAffirmation(
  excludeId?: string,
  rng: () => number = Math.random
): AcademicAffirmation {
  const pool = excludeId
    ? ACADEMIC_AFFIRMATIONS.filter((item) => item.id !== excludeId)
    : ACADEMIC_AFFIRMATIONS;
  const source = pool.length > 0 ? pool : ACADEMIC_AFFIRMATIONS;
  const idx = Math.floor(rng() * source.length) % source.length;
  return source[idx];
}
