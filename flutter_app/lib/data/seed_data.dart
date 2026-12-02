import '../models/edux_models.dart';

class SubjectDefinition {
  final String id;
  final String name;
  final StudyLevel level;
  final String code;

  const SubjectDefinition({
    required this.id,
    required this.name,
    required this.level,
    required this.code,
  });
}

class AlStreamOption {
  final String id;
  final String label;
  final String description;
  final List<String> defaultSubjectIds;

  const AlStreamOption({
    required this.id,
    required this.label,
    required this.description,
    required this.defaultSubjectIds,
  });
}

const List<SubjectDefinition> olSubjects = [
  SubjectDefinition(id: 'ol_maths', name: 'Mathematics', level: StudyLevel.ol, code: '32-E'),
  SubjectDefinition(id: 'ol_science', name: 'Science', level: StudyLevel.ol, code: '34-E'),
  SubjectDefinition(id: 'ol_sinhala', name: 'Sinhala Language', level: StudyLevel.ol, code: '21-S'),
  SubjectDefinition(id: 'ol_english', name: 'English Language', level: StudyLevel.ol, code: '31-E'),
  SubjectDefinition(id: 'ol_history', name: 'History', level: StudyLevel.ol, code: '33-E'),
  SubjectDefinition(id: 'ol_ict', name: 'ICT', level: StudyLevel.ol, code: '80-E'),
  SubjectDefinition(id: 'ol_commerce', name: 'Business & Accounting', level: StudyLevel.ol, code: '60-E'),
  SubjectDefinition(id: 'ol_geography', name: 'Geography', level: StudyLevel.ol, code: '61-E'),
];

const List<SubjectDefinition> alSubjects = [
  SubjectDefinition(id: 'al_physics', name: 'Physics', level: StudyLevel.al, code: '01-P'),
  SubjectDefinition(id: 'al_combined_maths', name: 'Combined Maths', level: StudyLevel.al, code: '10-M'),
  SubjectDefinition(id: 'al_chemistry', name: 'Chemistry', level: StudyLevel.al, code: '02-C'),
  SubjectDefinition(id: 'al_biology', name: 'Biology', level: StudyLevel.al, code: '09-B'),
  SubjectDefinition(id: 'al_ict', name: 'ICT', level: StudyLevel.al, code: '20-I'),
  SubjectDefinition(id: 'al_accounting', name: 'Accounting', level: StudyLevel.al, code: '33-A'),
  SubjectDefinition(id: 'al_econ', name: 'Economics', level: StudyLevel.al, code: '21-E'),
  SubjectDefinition(id: 'al_tech', name: 'Engineering Tech', level: StudyLevel.al, code: '65-T'),
  SubjectDefinition(id: 'al_geography', name: 'Geography', level: StudyLevel.al, code: '22-G'),
  SubjectDefinition(id: 'al_logic', name: 'Logic & Sci. Method', level: StudyLevel.al, code: '24-L'),
  SubjectDefinition(id: 'al_sinhala', name: 'Sinhala', level: StudyLevel.al, code: '71-S'),
];

const List<AlStreamOption> alStreamOptions = [
  AlStreamOption(
    id: 'physical-science',
    label: 'A/L Physical Science',
    description: 'Combined Maths, Physics & Chemistry / ICT',
    defaultSubjectIds: ['al_combined_maths', 'al_physics', 'al_chemistry'],
  ),
  AlStreamOption(
    id: 'biological-science',
    label: 'A/L Biological Science',
    description: 'Biology, Chemistry & Physics',
    defaultSubjectIds: ['al_biology', 'al_chemistry', 'al_physics'],
  ),
  AlStreamOption(
    id: 'commerce',
    label: 'A/L Commerce',
    description: 'Accounting, Economics & ICT',
    defaultSubjectIds: ['al_accounting', 'al_econ', 'al_ict'],
  ),
  AlStreamOption(
    id: 'technology',
    label: 'A/L Technology',
    description: 'Engineering Tech, ICT & Physics',
    defaultSubjectIds: ['al_tech', 'al_ict', 'al_physics'],
  ),
  AlStreamOption(
    id: 'arts',
    label: 'A/L Arts',
    description: 'Economics, Geography, Logic & Sinhala',
    defaultSubjectIds: ['al_econ', 'al_geography', 'al_sinhala'],
  ),
];

const List<String> defaultOlSubjectIds = [
  'ol_maths',
  'ol_science',
  'ol_sinhala',
  'ol_english',
  'ol_history',
  'ol_ict',
];

List<String> buildOrderedSubjectNames(
  List<String> selectedSubjectIds,
  StudyLevel? studyLevel, {
  List<String> extraFallbacks = const [],
}) {
  final allCatalog = studyLevel == StudyLevel.ol
      ? [...olSubjects, ...alSubjects]
      : [...alSubjects, ...olSubjects];

  final seen = <String>{};
  final ordered = <String>[];

  void addIfUnique(String name) {
    final trimmed = name.trim();
    if (trimmed.isNotEmpty && seen.add(trimmed)) {
      ordered.add(trimmed);
    }
  }

  for (final id in selectedSubjectIds) {
    final match = allCatalog.where((s) => s.id == id).firstOrNull;
    if (match != null) addIfUnique(match.name);
  }

  final levelCatalog = studyLevel == StudyLevel.ol ? olSubjects : alSubjects;
  for (final s in levelCatalog) {
    addIfUnique(s.name);
  }
  for (final extra in extraFallbacks) {
    addIfUnique(extra);
  }
  return ordered;
}

const AppSettings defaultAppSettings = AppSettings(
  compactMode: false,
  soundEffects: true,
  publicProfile: true,
  showOnlineStatus: true,
  autoSave: true,
  accentColor: AccentTheme.sky,
  themeMode: EduxThemeMode.light,
);

const UserProfile seedUserProfile = UserProfile(
  uid: 'scholar-local-01',
  displayName: 'Chalindu Ishara',
  email: 'scholar@doatit.lk',
  stream: 'A/L Physical Science',
  bio: 'Preparing for G.C.E. A/L 2026 — focusing on Mechanics, Calculus, and Organic Chemistry.',
  totalStudyMinutes: 385,
  sessionsCompleted: 14,
  streakDays: 6,
  followers: ['peer-nethmi', 'peer-tharindu'],
  following: ['peer-nethmi', 'peer-sithumi'],
  gallery: [
    GalleryItem(id: 'g-1', title: 'Mechanics Mind Map', caption: 'Rotational inertia summary sheet', likes: ['peer-nethmi']),
    GalleryItem(id: 'g-2', title: 'Desk Setup', caption: 'Morning calculus sprint notes', likes: []),
  ],
);

const List<StudyTask> seedTasks = [
  StudyTask(
    id: 'task-1',
    text: 'Solve 2023 A/L Physics Structured Questions (Parts A & B)',
    subject: 'Physics',
    priority: TaskPriority.high,
    completed: false,
    createdAt: '2026-11-26T06:10:00Z',
  ),
  StudyTask(
    id: 'task-2',
    text: 'Revise Integration by Parts & Partial Fractions theorems',
    subject: 'Combined Maths',
    priority: TaskPriority.high,
    completed: false,
    createdAt: '2026-11-26T05:30:00Z',
  ),
  StudyTask(
    id: 'task-3',
    text: 'Summarize Chemical Equilibrium Kp/Kc worked examples',
    subject: 'Chemistry',
    priority: TaskPriority.medium,
    completed: true,
    createdAt: '2026-11-25T18:00:00Z',
  ),
  StudyTask(
    id: 'task-4',
    text: 'Review O/L Quadratic Graphs & Circle Theorems',
    subject: 'Mathematics',
    priority: TaskPriority.low,
    completed: false,
    createdAt: '2026-11-25T14:20:00Z',
  ),
];

const Map<String, TimetableSlot> seedTimetable = {
  'MON-8': TimetableSlot(id: 'MON-8', day: 'MON', hour: 8, subject: 'Combined Maths', room: 'Hall A · Pure', timeLabel: '08:00', color: 'sky'),
  'MON-14': TimetableSlot(id: 'MON-14', day: 'MON', hour: 14, subject: 'Physics Lab', room: 'Lab 02', timeLabel: '14:00', color: 'indigo'),
  'TUE-9': TimetableSlot(id: 'TUE-9', day: 'TUE', hour: 9, subject: 'Chemistry', room: 'Organic Unit', timeLabel: '09:00', color: 'rose'),
  'WED-10': TimetableSlot(id: 'WED-10', day: 'WED', hour: 10, subject: 'Applied Maths', room: 'Vectors & Statics', timeLabel: '10:00', color: 'sky'),
  'THU-16': TimetableSlot(id: 'THU-16', day: 'THU', hour: 16, subject: 'Physics Revision', room: 'Electromagnetism', timeLabel: '16:00', color: 'indigo'),
  'FRI-8': TimetableSlot(id: 'FRI-8', day: 'FRI', hour: 8, subject: 'Past Paper Drill', room: 'Timed 2h Paper', timeLabel: '08:00', color: 'emerald'),
  'SAT-9': TimetableSlot(id: 'SAT-9', day: 'SAT', hour: 9, subject: 'Study Group Sync', room: 'Online Room', timeLabel: '09:00', color: 'amber'),
};

const List<StudyResource> seedResources = [
  StudyResource(
    id: 'res-al-phy-1',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.notes,
    title: 'Rotational Motion & Moment of Inertia Master Note',
    summary: 'Complete derivations for rigid body dynamics, torque, angular momentum conservation, and rolling without slipping.',
    content: '''1. Moment of Inertia (I)
For a rigid body composed of point masses m_i at perpendicular distances r_i from the axis:
I = Σ m_i r_i²

Standard Values:
• Thin uniform rod about center: I = (1/12)ML²
• Thin uniform rod about end: I = (1/3)ML²
• Solid cylinder / disc about symmetry axis: I = (1/2)MR²
• Solid sphere about diameter: I = (2/5)MR²

2. Torque & Angular Acceleration
τ = I α = dL/dt

3. Rotational Kinetic Energy
K_rot = (1/2) I ω²
For rolling without slipping: v = Rω and K_total = (1/2)Mv² + (1/2)Iω²''',
    uploadedBy: 'Nethmi Silva',
    ownerId: 'peer-nethmi',
    createdAt: '2026-11-24T10:00:00Z',
    fileType: 'PDF Note',
  ),
  StudyResource(
    id: 'res-al-phy-2',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'G.C.E. A/L Physics 2024 Essay & Marking Scheme',
    summary: 'Structured questions covering Gravitational Fields, Simple Harmonic Motion, and Electromagnetic Induction with step-by-step marks.',
    content: '''Question 01 — Mechanics & SHM
(a) State Hooke's Law and define the spring constant k. [2 marks]
(b) A mass of 0.40 kg attached to a light vertical spring extends it by 4.0 cm at equilibrium. Calculate k (g = 10 m s⁻²).
Solution: k = mg / x = (0.40 × 10) / 0.04 = 100 N m⁻¹.
(c) Derive the period T = 2π √(m/k) and determine the frequency when displaced by 2.5 cm.
Solution: T = 2π √(0.40 / 100) = 0.397 s → f = 2.52 Hz.''',
    uploadedBy: 'Do at it Academic Board',
    ownerId: 'system',
    createdAt: '2026-11-22T09:15:00Z',
    fileType: 'Past Paper',
  ),
  StudyResource(
    id: 'res-al-math-1',
    level: StudyLevel.al,
    subjectId: 'al_combined_maths',
    subjectName: 'Combined Maths',
    category: ResourceCategory.notes,
    title: 'Differential Equations & Integration Techniques',
    summary: 'Essential substitutions, integration by parts LIATE rule, first-order linear equations, and boundary value solutions.',
    content: '''1. Integration by Parts
∫ u (dv/dx) dx = uv − ∫ v (du/dx) dx
Choose u in LIATE order: Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential.

2. First-Order Linear Differential Equations
dy/dx + P(x)y = Q(x)
Integrating Factor: IF = exp(∫ P(x) dx)
General Solution: y · IF = ∫ Q(x) · IF dx + C''',
    uploadedBy: 'Chalindu Ishara',
    ownerId: 'scholar-local-01',
    createdAt: '2026-11-23T15:40:00Z',
    fileType: 'Formula Sheet',
  ),
  StudyResource(
    id: 'res-al-chem-1',
    level: StudyLevel.al,
    subjectId: 'al_chemistry',
    subjectName: 'Chemistry',
    category: ResourceCategory.notes,
    title: 'Organic Reaction Pathways — Carbonyls & Carboxylic Acids',
    summary: 'Nucleophilic addition mechanisms, Brady’s reagent tests, Tollens’ mirror test, and esterification conditions.',
    content: '''Key Conversions:
• Primary Alcohol + PCC (CH₂Cl₂) → Aldehyde
• Primary Alcohol + K₂Cr₂O₇ / H⁺ (reflux) → Carboxylic Acid
• Aldehyde / Ketone + 2,4-DNP → Orange-yellow crystalline precipitate
• Aldehyde + Tollens' Reagent [Ag(NH₃)₂]⁺ → Silver mirror (ketones give no reaction)''',
    uploadedBy: 'Sithumi Fernando',
    ownerId: 'peer-sithumi',
    createdAt: '2026-11-21T11:20:00Z',
    fileType: 'PDF Note',
  ),
  StudyResource(
    id: 'res-ol-math-1',
    level: StudyLevel.ol,
    subjectId: 'ol_maths',
    subjectName: 'Mathematics',
    category: ResourceCategory.notes,
    title: 'Circle Theorems & Geometric Proofs (Grade 10–11)',
    summary: 'All 8 core O/L geometry theorems with angle chasing tips for Part B structured riders.',
    content: '''Core Theorems:
1. Angle at the center is twice the angle at the circumference subtended by the same arc.
2. Angles in the same segment are equal.
3. Angle in a semicircle is 90°.
4. Opposite angles of a cyclic quadrilateral sum to 180°.
5. Exterior angle of a cyclic quadrilateral equals the interior opposite angle.
6. Radius drawn to point of contact is perpendicular to the tangent.''',
    uploadedBy: 'Tharindu Jayawardena',
    ownerId: 'peer-tharindu',
    createdAt: '2026-11-20T08:00:00Z',
    fileType: 'PDF Note',
  ),
  StudyResource(
    id: 'res-ol-sci-1',
    level: StudyLevel.ol,
    subjectId: 'ol_science',
    subjectName: 'Science',
    category: ResourceCategory.papers,
    title: 'G.C.E. O/L Science 2024 Model Paper I & II',
    summary: '40 MCQs and structured biology, physics, and chemistry questions covering Newton’s laws, photosynthesis, and electrolysis.',
    content: '''Section A — Structured Question Sample
1. A student connects a 12 V battery across two resistors of 4 Ω and 2 Ω in series.
(a) Calculate the total resistance: R_total = 4 + 2 = 6 Ω.
(b) Find the current flowing through the circuit: I = V / R = 12 / 6 = 2 A.
(c) Calculate the potential difference across the 4 Ω resistor: V = 2 × 4 = 8 V.''',
    uploadedBy: 'Do at it Academic Board',
    ownerId: 'system',
    createdAt: '2026-11-19T12:00:00Z',
    fileType: 'Past Paper',
  ),
  StudyResource(
    id: 'res-term-al-phy-12-1',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 12 · 1st Term Test — Mechanics & Units',
    summary: 'Western Province 1st Term Test Paper covering Measurement, Vectors, Linear Motion, and Newton’s Laws with marking guide.',
    content: '''Grade 12 First Term Examination — Physics

Part I (MCQ Highlights)
1. Dimensional formula of Planck’s constant h: [M L² T⁻¹]
2. A projectile launched at 30° with speed 20 m s⁻¹ reaches max height H = u² sin²θ / (2g) = 5.0 m.

Part II (Structured Essay)
• Derive v² = u² + 2as from velocity-time graph area.
• Calculate tension in an Atwood machine with masses 3 kg and 5 kg (T = 37.5 N).''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-18T10:00:00Z',
    fileType: 'Term Test',
    grade: 12,
    term: 1,
  ),
  StudyResource(
    id: 'res-term-al-phy-12-2',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 12 · 2nd Term Test — Oscillations & Waves',
    summary: '2nd Term Evaluation covering Simple Harmonic Motion, Standing Waves, Doppler Effect, and Geometrical Optics.',
    content: '''Grade 12 Second Term Examination — Physics

Key Questions:
1. Show that acceleration of a simple pendulum for small angles satisfies a = −(g/L)x.
2. Calculate the fundamental frequency of a stretched string of length 0.8 m under 100 N tension.
3. Ray diagram & lens formula drill for converging lens magnification m = 3.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-17T10:00:00Z',
    fileType: 'Term Test',
    grade: 12,
    term: 2,
  ),
  StudyResource(
    id: 'res-term-al-phy-12-3',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 12 · 3rd Term Test — Heat & Rotational Dynamics',
    summary: 'Year-end Grade 12 Term Test spanning Calorimetry, Ideal Gases, Thermodynamics, and Rigid Body Rotation.',
    content: '''Grade 12 Third Term Examination — Physics

Structured Sections:
1. First Law of Thermodynamics: ΔU = Q − W applied to isothermal and adiabatic processes.
2. Specific heat capacity experiment with cooling correction.
3. Conservation of angular momentum for a rotating disc and falling mass.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-16T10:00:00Z',
    fileType: 'Term Test',
    grade: 12,
    term: 3,
  ),
  StudyResource(
    id: 'res-term-al-phy-13-1',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 13 · 1st Term Test — Electrostatics & Current Electricity',
    summary: 'Grade 13 1st Term Paper covering Gauss’s Law, Capacitors, Kirchhoff’s Laws, and Potentiometer Bridges.',
    content: '''Grade 13 First Term Examination — Physics

Problems:
1. Find equivalent capacitance of mixed series-parallel capacitor network and stored energy U = ½CV².
2. Potentiometer balance length determination for internal resistance r = R(l₁ − l₂)/l₂.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-15T10:00:00Z',
    fileType: 'Term Test',
    grade: 13,
    term: 1,
  ),
  StudyResource(
    id: 'res-term-al-phy-13-2',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 13 · 2nd Term Test — Electromagnetism & Electronics',
    summary: '2nd Term Paper on Magnetic Flux, Faraday’s Law, Operational Amplifiers, and Logic Gate Truth Tables.',
    content: '''Grade 13 Second Term Examination — Physics

Topics Checked:
• Force on current-carrying conductor F = BIl sinθ
• Induced EMF E = −N dΦ/dt in rotating coil
• Inverting & non-inverting op-amp voltage gain calculations.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-14T10:00:00Z',
    fileType: 'Term Test',
    grade: 13,
    term: 2,
  ),
  StudyResource(
    id: 'res-term-al-phy-13-3',
    level: StudyLevel.al,
    subjectId: 'al_physics',
    subjectName: 'Physics',
    category: ResourceCategory.papers,
    title: 'Grade 13 · 3rd Term Test — Full A/L Prototype Paper',
    summary: 'Final pre-exam Grade 13 3rd Term paper covering full syllabus including Modern Physics & Nuclear Radiation.',
    content: '''Grade 13 Third Term Examination — Physics

Full Prototype Review:
• Photoelectric equation hf = Φ + K_max
• Half-life decay curve & binding energy per nucleon
• Full Mechanics, Fields, and Properties of Matter essay questions.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-13T10:00:00Z',
    fileType: 'Term Test',
    grade: 13,
    term: 3,
  ),
  StudyResource(
    id: 'res-term-al-math-12-1',
    level: StudyLevel.al,
    subjectId: 'al_combined_maths',
    subjectName: 'Combined Maths',
    category: ResourceCategory.papers,
    title: 'Grade 12 · 1st Term Test — Quadratics, Trig & Vectors',
    summary: 'Pure & Applied 1st Term paper covering Roots of Quadratics, Circular Functions, and Resultant Forces.',
    content: '''Grade 12 First Term — Combined Maths

1. Express a cosθ + b sinθ in R cos(θ − α) form.
2. Resolve coplanar forces acting at a point and prove equilibrium via Lami’s theorem.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-12T10:00:00Z',
    fileType: 'Term Test',
    grade: 12,
    term: 1,
  ),
  StudyResource(
    id: 'res-term-ol-math-10-1',
    level: StudyLevel.ol,
    subjectId: 'ol_maths',
    subjectName: 'Mathematics',
    category: ResourceCategory.papers,
    title: 'Grade 10 · 1st Term Test — Perimeter, Algebraic Fractions & Indices',
    summary: 'Grade 10 1st Term Paper I & II covering Fractions, Pythagoras’ Theorem, and Congruent Triangles.',
    content: '''Grade 10 First Term — Mathematics

Part A Quick Drills:
• Simplify (2x / 3) + (x − 1) / 6
• Find sector arc length s = (θ / 360) × 2πr
• Prove triangle congruence (SAS / AAS).''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-11T10:00:00Z',
    fileType: 'Term Test',
    grade: 10,
    term: 1,
  ),
  StudyResource(
    id: 'res-term-ol-math-11-2',
    level: StudyLevel.ol,
    subjectId: 'ol_maths',
    subjectName: 'Mathematics',
    category: ResourceCategory.papers,
    title: 'Grade 11 · 2nd Term Test — Trigonometry, Matrices & Probability',
    summary: 'Grade 11 2nd Term Paper II covering Heights & Distances, Cyclic Quadrilaterals, and Tree Diagrams.',
    content: '''Grade 11 Second Term — Mathematics

1. Elevation angle from point A to tower top is 38°; find height to nearest metre.
2. Construct tangent to circle and prove alternate segment angle equality.''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-10T10:00:00Z',
    fileType: 'Term Test',
    grade: 11,
    term: 2,
  ),
  StudyResource(
    id: 'res-term-ol-sci-10-2',
    level: StudyLevel.ol,
    subjectId: 'ol_science',
    subjectName: 'Science',
    category: ResourceCategory.papers,
    title: 'Grade 10 · 2nd Term Test — Chemical Bonding, Motion & Plant Tissues',
    summary: 'Grade 10 2nd Term Science Paper I & II with structured answers on ionic/covalent bonds and velocity-time graphs.',
    content: '''Grade 10 Second Term — Science

1. Draw Lewis dot-cross diagrams for NaCl and CH₄.
2. Calculate acceleration from a v-t graph with uniform slope from 0 to 15 m s⁻¹ in 5 s (a = 3 m s⁻²).''',
    uploadedBy: 'Do at it Term Bank',
    ownerId: 'system',
    createdAt: '2026-11-09T10:00:00Z',
    fileType: 'Term Test',
    grade: 10,
    term: 2,
  ),
];

const List<StudyBookmark> seedBookmarks = [
  StudyBookmark(
    id: 'bm-1',
    title: 'DOE Official G.C.E. A/L Past Papers Archive',
    url: 'https://www.doenets.lk',
    subject: 'General',
    platform: 'Article',
    createdAt: '2026-11-20T10:00:00Z',
  ),
  StudyBookmark(
    id: 'bm-2',
    title: 'MIT OpenCourseWare — Classical Mechanics Lectures',
    url: 'https://ocw.mit.edu',
    subject: 'Physics',
    platform: 'YouTube',
    createdAt: '2026-11-22T14:00:00Z',
  ),
];
