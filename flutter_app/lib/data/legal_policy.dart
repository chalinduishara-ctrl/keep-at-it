class PolicyDisclosureItem {
  final String id;
  final String title;
  final String dataCollected;
  final String purpose;

  const PolicyDisclosureItem({
    required this.id,
    required this.title,
    required this.dataCollected,
    required this.purpose,
  });
}

const String currentTermsVersion = '2026-12';

const List<PolicyDisclosureItem> termsDataDisclosures = [
  PolicyDisclosureItem(
    id: 'account',
    title: 'Google Account Identity',
    dataCollected:
        'Display name, email address, profile photo URL, and Google user ID.',
    purpose:
        'Used strictly to authenticate your account and display your scholar name and avatar. Your email address stays private and is never shown publicly.',
  ),
  PolicyDisclosureItem(
    id: 'academic',
    title: 'Academic Profile & Age',
    dataCollected:
        'Your age, G.C.E. O/L or A/L exam level, subject stream, selected subjects, and optional bio.',
    purpose:
        'Used to match your school grade, personalize term tests and study libraries, and organize your subjects. Your age stays private to your account.',
  ),
  PolicyDisclosureItem(
    id: 'workspace',
    title: 'Study Progress & Cloud Workspace',
    dataCollected:
        'Study tasks, weekly timetable slots, saved study links, focus timer minutes, completed sessions, streak days, gallery items, and app preferences.',
    purpose:
        'Synced securely with Google Firebase Cloud Firestore so your study schedule and progress remain backed up across your devices.',
  ),
  PolicyDisclosureItem(
    id: 'community',
    title: 'Library Uploads, Community & Messages',
    dataCollected:
        'Study notes, PDFs, or past papers you upload, community posts & comments, 24-hour study stories, 1:1 chats, and study group messages.',
    purpose:
        'Uploaded study PDFs/notes are stored on our file server for shared O/L & A/L learning; posts and messages are shared only with the community or chat/group members.',
  ),
  PolicyDisclosureItem(
    id: 'permissions',
    title: 'Optional Location, Online Status & Storage',
    dataCollected:
        'Approximate city/coordinates (only if you turn on Peer Locator), online presence indicator (controllable in Settings), and device storage access.',
    purpose:
        'Storage permission is used solely to save downloaded PDF notes & past papers directly onto your device or let you pick files to upload.',
  ),
];

const List<String> termsRegulationsRules = [
  'Minimum Age & Safety: Do at it is intended for learners aged 10 and above. Keep your academic profile accurate and respectful.',
  'Acceptable Study Content: Only share notes, past papers, and messages you are permitted to post. Spam, harassment, or harmful content is strictly prohibited.',
  'No Ad Tracking or Data Selling: We never sell your personal data or share your private workspace records with third-party ad networks.',
  'Your Control & Account Deletion: You can change visibility toggles anytime or permanently delete your account and personal records inside Profile or Settings.',
];
