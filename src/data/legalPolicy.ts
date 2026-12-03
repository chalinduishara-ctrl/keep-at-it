import type { StudyLevel } from '../types/edux';

export const CURRENT_TERMS_VERSION = '2026-12';

export interface PolicyDisclosureItem {
  id: string;
  title: string;
  dataCollected: string;
  purpose: string;
}

export const TERMS_DATA_DISCLOSURES: PolicyDisclosureItem[] = [
  {
    id: 'account',
    title: 'Google Account Identity',
    dataCollected: 'Display name, email address, profile photo URL, and Google user ID.',
    purpose:
      'Used strictly to authenticate your account and show your scholar name/avatar. Your email address is private and never displayed publicly.',
  },
  {
    id: 'academic',
    title: 'Academic Profile & Age',
    dataCollected: 'Your age, G.C.E. O/L or A/L exam level, subject stream, selected subjects, and optional bio.',
    purpose:
      'Used to match your school grade, personalize term tests and study libraries, and organize your subjects. Age stays private to your account.',
  },
  {
    id: 'workspace',
    title: 'Study Progress & Cloud Workspace',
    dataCollected: 'Study tasks, weekly timetable slots, saved bookmarks, focus timer minutes, sessions, streak days, profile gallery items, and app preferences.',
    purpose:
      'Synced securely with Google Firebase Cloud Firestore so your study schedule and progress stay available across your devices.',
  },
  {
    id: 'community',
    title: 'Library Uploads, Community & Messages',
    dataCollected: 'Notes/PDFs/past papers you upload, community posts & comments, 24-hour study stories, 1:1 chats, and study group messages.',
    purpose:
      'Uploaded PDFs and study files are stored on our file storage server for shared O/L & A/L learning; posts and messages are visible to the scholars or groups you participate in.',
  },
  {
    id: 'permissions',
    title: 'Optional Location, Online Status & Storage',
    dataCollected: 'Approximate city/coordinates (only if you enable Peer Locator), online presence status (toggleable in Settings), and device storage access.',
    purpose:
      'Device storage permission is used solely to save downloaded PDFs/notes onto your device inside the app or select files you choose to upload.',
  },
];

export const TERMS_REGULATIONS_RULES: string[] = [
  'Minimum Age & Safety: Do at it is designed for learners aged 10 and above. Keep your academic profile accurate and respectful.',
  'Acceptable Study Content: Only upload notes, past papers, or posts that you have permission to share. Harassment, spam, misleading content, or abusive behaviour is prohibited.',
  'No Ad Tracking or Data Selling: We never sell your personal information or share your private study records with third-party advertisers.',
  'Your Rights & Account Deletion: You can update your visibility settings at any time or permanently delete your account and personal records from Profile or Settings.',
];

export interface OnboardingValidationInput {
  age: number;
  studyLevel: StudyLevel;
  selectedSubjects: string[];
  termsAccepted: boolean;
}

export function validateOnboardingSubmission(
  input: OnboardingValidationInput
): string | null {
  if (!Number.isFinite(input.age) || input.age < 10 || input.age > 60) {
    return 'Please enter a valid age between 10 and 60.';
  }
  if (!Array.isArray(input.selectedSubjects) || input.selectedSubjects.length === 0) {
    return 'Please select at least one subject to personalize your workspace.';
  }
  if (!input.termsAccepted) {
    return 'Please agree to the Terms, Regulations & Data Collection Policy to continue.';
  }
  return null;
}
