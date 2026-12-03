import { type User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import { INITIAL_WORKSPACE_STATE } from '../data/seedData';
import { CURRENT_TERMS_VERSION } from '../data/legalPolicy';
import type {
  AppSettings,
  ChatMessage,
  ChatThread,
  PeerScholar,
  PostComment,
  SocialPost,
  StoryItem,
  StudyBookmark,
  StudyGroup,
  StudyResource,
  StudyTask,
  TimetableSlot,
  UserProfile,
} from '../types/edux';
import { isScholarEffectivelyOnline, parsePresenceTimestampMs } from '../utils/presence';
import { normalizeThemeMode } from '../utils/theme';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BLUEPRINT_LIMITS,
  buildDeterministicChatId,
  isValidBlueprintId,
  normalizePriority,
  sanitizeAge,
  sanitizeBoundedText,
  sanitizeCoordinate,
  sanitizeGrade,
  sanitizeImageDataUrl,
  sanitizeLocationLabel,
  sanitizePhotoUrl,
  sanitizeSafeHttpUrl,
  sanitizeSelectedSubjects,
  sanitizeStudyLevel,
  sanitizeTerm,
  sanitizeTermsVersion,
} from './validation';
import {
  decryptForChat,
  decryptForUser,
  encryptForChat,
  encryptForUser,
  extractResourceAttachmentKey,
} from './cryptoVault';

async function encryptTimetableMap(
  timetable: Record<string, TimetableSlot>
): Promise<Record<string, TimetableSlot>> {
  const entries = Object.entries(timetable).slice(0, 105);
  const encryptedEntries = await Promise.all(
    entries.map(async ([slotId, slot]) => {
      const [subject, room, timeLabel] = await Promise.all([
        encryptForUser(sanitizeBoundedText(slot.subject ?? '', 120)),
        encryptForUser(sanitizeBoundedText(slot.room ?? '', 80)),
        encryptForUser(sanitizeBoundedText(slot.timeLabel ?? '', 60)),
      ]);
      return [
        slotId,
        {
          ...slot,
          subject,
          room,
          timeLabel,
        },
      ] as const;
    })
  );
  return Object.fromEntries(encryptedEntries);
}

async function decryptTimetableMap(raw: unknown): Promise<Record<string, TimetableSlot>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, TimetableSlot>);
  const decryptedEntries = await Promise.all(
    entries.map(async ([slotId, slot]) => {
      if (!slot || typeof slot !== 'object') return [slotId, slot] as const;
      const [subject, room, timeLabel] = await Promise.all([
        decryptForUser(slot.subject, ''),
        decryptForUser(slot.room, ''),
        decryptForUser(slot.timeLabel, ''),
      ]);
      return [
        slotId,
        {
          ...slot,
          subject,
          room,
          timeLabel,
        },
      ] as const;
    })
  );
  return Object.fromEntries(decryptedEntries);
}

async function encryptBookmarksArray(bookmarks: StudyBookmark[]): Promise<StudyBookmark[]> {
  return Promise.all(
    bookmarks.slice(0, BLUEPRINT_LIMITS.maxBookmarks).map(async (bm) => {
      const safeTitle = sanitizeBoundedText(bm.title, 120);
      const safeUrl = sanitizeSafeHttpUrl(bm.url) ?? 'https://www.doenets.lk';
      const safeSubject = sanitizeBoundedText(bm.subject || 'General', 60);
      const [title, url, subject] = await Promise.all([
        encryptForUser(safeTitle),
        encryptForUser(safeUrl),
        encryptForUser(safeSubject),
      ]);
      return {
        ...bm,
        title,
        url,
        subject,
      };
    })
  );
}

async function decryptBookmarksArray(raw: unknown): Promise<StudyBookmark[]> {
  if (!Array.isArray(raw)) return [];
  return Promise.all(
    raw.map(async (bm: Record<string, unknown>) => {
      const [title, rawDecryptedUrl, subject] = await Promise.all([
        decryptForUser(bm?.title, ''),
        decryptForUser(bm?.url, 'https://www.doenets.lk'),
        decryptForUser(bm?.subject, 'General'),
      ]);
      return {
        id: typeof bm?.id === 'string' ? bm.id : '',
        title,
        url: sanitizeSafeHttpUrl(rawDecryptedUrl) ?? 'https://www.doenets.lk',
        subject: subject || 'General',
        platform:
          bm?.platform === 'YouTube' ||
          bm?.platform === 'Drive PDF' ||
          bm?.platform === 'Article' ||
          bm?.platform === 'Other'
            ? bm.platform
            : 'Other',
        createdAt: typeof bm?.createdAt === 'string' ? bm.createdAt : new Date().toISOString(),
      };
    })
  );
}

async function encryptGalleryArray(
  gallery: UserProfile['gallery']
): Promise<UserProfile['gallery']> {
  return Promise.all(
    gallery.slice(0, BLUEPRINT_LIMITS.maxGallery).map(async (item) => {
      const [title, caption] = await Promise.all([
        encryptForUser(sanitizeBoundedText(item.title ?? '', 80)),
        encryptForUser(sanitizeBoundedText(item.caption ?? '', 200)),
      ]);
      return {
        ...item,
        title,
        caption,
      };
    })
  );
}

async function decryptGalleryArray(raw: unknown): Promise<UserProfile['gallery']> {
  if (!Array.isArray(raw)) return [];
  return Promise.all(
    raw.map(async (item: Record<string, unknown>) => {
      const [title, caption] = await Promise.all([
        decryptForUser(item?.title, ''),
        decryptForUser(item?.caption, ''),
      ]);
      return {
        id: typeof item?.id === 'string' ? item.id : '',
        title,
        caption,
        likes: Array.isArray(item?.likes) ? item.likes : [],
        dataUrl: sanitizeImageDataUrl(typeof item?.dataUrl === 'string' ? item.dataUrl : undefined),
      };
    })
  );
}

const COMMUNITY_EPOCH = Timestamp.fromDate(new Date('2020-01-01T00:00:00.000Z'));

let serverClockOffsetMs = 0;
let lastPresenceWriteLocalMs = 0;

export function getServerAdjustedNowMs(): number {
  return Date.now() + serverClockOffsetMs;
}

function toNullableIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return undefined;
}

function maybeCalibrateServerClock(hasPendingWrites: boolean, serverUpdatedAt: unknown): void {
  if (hasPendingWrites) return;
  const now = Date.now();
  if (now - lastPresenceWriteLocalMs > 15_000) return;
  const iso = toNullableIsoString(serverUpdatedAt);
  const serverMs = parsePresenceTimestampMs(iso);
  if (serverMs !== null) {
    serverClockOffsetMs = serverMs - now;
  }
}

function isWebWindowActiveAndOnline(): boolean {
  const visible = typeof document === 'undefined' ? true : document.visibilityState === 'visible';
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  return visible && online;
}

function toIsoString(val: unknown): string {
  return toNullableIsoString(val) ?? new Date().toISOString();
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export interface LiveWorkspaceData {
  profile: UserProfile;
  timetable: Record<string, TimetableSlot>;
  bookmarks: StudyBookmark[];
  settings: AppSettings;
}

export async function ensureUserWorkspace(firebaseUser: User): Promise<void> {
  const uid = firebaseUser.uid;
  if (!isValidBlueprintId(uid)) {
    throw new Error('Invalid authenticated user identifier.');
  }

  const userPath = `users/${uid}`;
  const publicPath = `publicProfiles/${uid}`;
  const userRef = doc(db, 'users', uid);
  const publicRef = doc(db, 'publicProfiles', uid);

  const displayName = sanitizeBoundedText(
    firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Do at it Scholar',
    BLUEPRINT_LIMITS.maxDisplayNameLength
  );
  const email = sanitizeBoundedText(firebaseUser.email || '', BLUEPRINT_LIMITS.maxEmailLength);
  const photoURL = sanitizePhotoUrl(firebaseUser.photoURL);

  try {
    const snap = await getDoc(userRef);
    const pubSnap = await getDoc(publicRef);
    const batch = writeBatch(db);

    if (!snap.exists()) {
      const seedProfile = INITIAL_WORKSPACE_STATE.profile;
      const [encryptedBio, encryptedTimetable, encryptedBookmarks, encryptedSeedTasks] =
        await Promise.all([
          encryptForUser(seedProfile.bio, BLUEPRINT_LIMITS.maxBioLength),
          encryptTimetableMap(INITIAL_WORKSPACE_STATE.timetable),
          encryptBookmarksArray(INITIAL_WORKSPACE_STATE.bookmarks),
          Promise.all(
            INITIAL_WORKSPACE_STATE.tasks.slice(0, 3).map(async (t) => ({
              ...t,
              encryptedText: await encryptForUser(
                sanitizeBoundedText(t.text, BLUEPRINT_LIMITS.maxTaskTextLength),
                BLUEPRINT_LIMITS.maxTaskTextLength
              ),
            }))
          ),
        ]);

      batch.set(userRef, {
        uid,
        displayName,
        email,
        photoURL,
        studyLevel: 'al',
        selectedSubjects: [],
        onboardingCompleted: false,
        termsAccepted: false,
        stream: seedProfile.stream,
        bio: encryptedBio,
        totalStudyMinutes: 0,
        sessionsCompleted: 0,
        streakDays: 1,
        following: [],
        gallery: [],
        timetable: encryptedTimetable,
        bookmarks: encryptedBookmarks,
        settings: INITIAL_WORKSPACE_STATE.settings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Seed starter tasks for brand-new user so workspace feels ready immediately
      encryptedSeedTasks.forEach((t, idx) => {
        const taskRef = doc(db, 'tasks', makeDocId(`seed${idx}`));
        batch.set(taskRef, {
          uid,
          text: t.encryptedText,
          subject: sanitizeBoundedText(t.subject, BLUEPRINT_LIMITS.maxSubjectLength),
          priority: normalizePriority(t.priority),
          completed: Boolean(t.completed),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const activeNow = isWebWindowActiveAndOnline();

      batch.set(publicRef, {
        uid,
        displayName,
        photoURL,
        stream: seedProfile.stream,
        bio: seedProfile.bio,
        totalStudyMinutes: 0,
        sessionsCompleted: 0,
        followersCount: 0,
        isOnline: activeNow,
        publicProfile: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      batch.update(userRef, {
        displayName: sanitizeBoundedText(data.displayName || displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
        photoURL: photoURL || sanitizePhotoUrl(data.photoURL),
        updatedAt: serverTimestamp(),
      });

      const activeNow = isWebWindowActiveAndOnline();
      if (!pubSnap.exists()) {
        const decryptedBio = await decryptForUser(data.bio, '');
        batch.set(publicRef, {
          uid,
          displayName: sanitizeBoundedText(data.displayName || displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
          photoURL: photoURL || sanitizePhotoUrl(data.photoURL),
          stream: sanitizeBoundedText(data.stream || 'A/L Physical Science', BLUEPRINT_LIMITS.maxStreamLength),
          bio: sanitizeBoundedText(decryptedBio, BLUEPRINT_LIMITS.maxBioLength),
          totalStudyMinutes: Number(data.totalStudyMinutes) || 0,
          sessionsCompleted: Number(data.sessionsCompleted) || 0,
          followersCount: 0,
          isOnline: Boolean(data.settings?.publicProfile ?? true) && Boolean(data.settings?.showOnlineStatus ?? true) && activeNow,
          publicProfile: Boolean(data.settings?.publicProfile ?? true),
          updatedAt: serverTimestamp(),
        });
      } else {
        const isPublic = Boolean(data.settings?.publicProfile ?? true);
        const showOnline = Boolean(data.settings?.showOnlineStatus ?? true);
        batch.update(publicRef, {
          isOnline: isPublic && showOnline && activeNow,
          publicProfile: isPublic,
          photoURL: photoURL || sanitizePhotoUrl(data.photoURL),
          updatedAt: serverTimestamp(),
        });
      }
    }

    lastPresenceWriteLocalMs = Date.now();
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath || publicPath);
  }
}

export async function setScholarPresenceInDb(uid: string, online: boolean): Promise<void> {
  if (!isValidBlueprintId(uid)) return;
  lastPresenceWriteLocalMs = Date.now();
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      isOnline: Boolean(online),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore on transient network loss or signout teardown
  }
}

export async function setScholarOffline(uid: string): Promise<void> {
  return setScholarPresenceInDb(uid, false);
}

export function subscribeUserWorkspace(
  uid: string,
  onChange: (data: LiveWorkspaceData) => void
): Unsubscribe {
  const path = `users/${uid}`;
  let snapshotSeq = 0;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const seq = ++snapshotSeq;
      const d = snap.data();
      maybeCalibrateServerClock(snap.metadata.hasPendingWrites, d.updatedAt);
      const rawSettings = (d.settings ?? {}) as Partial<AppSettings>;
      const settings: AppSettings = {
        ...INITIAL_WORKSPACE_STATE.settings,
        ...rawSettings,
        themeMode: normalizeThemeMode(rawSettings.themeMode),
      };
      const approxLat = sanitizeCoordinate(d.approxLat, -90, 90);
      const approxLng = sanitizeCoordinate(d.approxLng, -180, 180);
      const locationLabel = sanitizeLocationLabel(d.locationLabel);

      void (async () => {
        const [bio, gallery, timetable, bookmarks] = await Promise.all([
          decryptForUser(d.bio, ''),
          decryptGalleryArray(d.gallery),
          decryptTimetableMap(d.timetable),
          decryptBookmarksArray(d.bookmarks),
        ]);
        if (seq !== snapshotSeq) return;

        onChange({
          profile: {
            uid: d.uid ?? uid,
            displayName: d.displayName ?? 'Do at it Scholar',
            email: d.email ?? '',
            photoURL: sanitizePhotoUrl(d.photoURL),
            age: sanitizeAge(d.age),
            studyLevel: d.studyLevel === 'ol' ? 'ol' : d.studyLevel === 'al' ? 'al' : undefined,
            selectedSubjects: sanitizeSelectedSubjects(d.selectedSubjects),
            onboardingCompleted: Boolean(d.onboardingCompleted),
            termsAccepted: Boolean(d.termsAccepted),
            termsAcceptedAt: toNullableIsoString(d.termsAcceptedAt),
            termsVersion: sanitizeTermsVersion(d.termsVersion),
            stream: d.stream ?? 'A/L Physical Science',
            bio,
            totalStudyMinutes: Number(d.totalStudyMinutes) || 0,
            sessionsCompleted: Number(d.sessionsCompleted) || 0,
            streakDays: Number(d.streakDays) || 1,
            followers: [],
            following: Array.isArray(d.following) ? d.following : [],
            ...(approxLat !== undefined ? { approxLat } : {}),
            ...(approxLng !== undefined ? { approxLng } : {}),
            ...(locationLabel !== undefined ? { locationLabel } : {}),
            gallery,
          },
          timetable,
          bookmarks,
          settings,
        });
      })();
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribePublicProfiles(
  currentUid: string,
  onChange: (peers: PeerScholar[]) => void
): Unsubscribe {
  const path = 'publicProfiles';
  const q = query(
    collection(db, path),
    where('publicProfile', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const adjustedNowMs = getServerAdjustedNowMs();
      const list: PeerScholar[] = [];
      snap.docs.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.uid === currentUid) {
          maybeCalibrateServerClock(docSnap.metadata.hasPendingWrites, d.updatedAt);
          return;
        }
        const approxLat = sanitizeCoordinate(d.approxLat, -90, 90);
        const approxLng = sanitizeCoordinate(d.approxLng, -180, 180);
        const locationLabel = sanitizeLocationLabel(d.locationLabel);
        const rawOnline = Boolean(d.isOnline);
        const lastSeenAt =
          toNullableIsoString(d.updatedAt) ??
          (docSnap.metadata.hasPendingWrites ? new Date(adjustedNowMs).toISOString() : undefined);
        const effectiveOnline = isScholarEffectivelyOnline({
          isOnlineFlag: rawOnline,
          lastSeenAt,
          nowMs: adjustedNowMs,
        });
        list.push({
          uid: d.uid,
          displayName: d.displayName ?? 'Scholar',
          photoURL: sanitizePhotoUrl(d.photoURL),
          stream: d.stream ?? 'G.C.E. Scholar',
          bio: d.bio ?? '',
          totalStudyMinutes: Number(d.totalStudyMinutes) || 0,
          sessionsCompleted: Number(d.sessionsCompleted) || 0,
          isOnline: effectiveOnline,
          rawIsOnline: rawOnline,
          lastSeenAt,
          followersCount: Number(d.followersCount) || 0,
          mutualCount: 0,
          ...(approxLat !== undefined ? { approxLat } : {}),
          ...(approxLng !== undefined ? { approxLng } : {}),
          ...(locationLabel !== undefined ? { locationLabel } : {}),
        });
      });
      list.sort((a, b) => b.totalStudyMinutes - a.totalStudyMinutes);
      onChange(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeTasks(
  uid: string,
  onChange: (tasks: StudyTask[]) => void
): Unsubscribe {
  const path = 'tasks';
  const q = query(collection(db, path), where('uid', '==', uid), limit(50));
  let snapshotSeq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const seq = ++snapshotSeq;
      void (async () => {
        const items: StudyTask[] = await Promise.all(
          snap.docs.map(async (docSnap) => {
            const d = docSnap.data();
            const text = await decryptForUser(d.text, 'Encrypted study task');
            return {
              id: docSnap.id,
              text,
              subject: d.subject ?? 'General',
              priority: normalizePriority(d.priority),
              completed: Boolean(d.completed),
              createdAt: toIsoString(d.createdAt),
            };
          })
        );
        if (seq !== snapshotSeq) return;
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        onChange(items);
      })();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeResources(onChange: (resources: StudyResource[]) => void): Unsubscribe {
  const path = 'resources';
  const q = query(
    collection(db, path),
    where('level', 'in', ['ol', 'al']),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: StudyResource[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const grade = sanitizeGrade(d.grade);
        const term = sanitizeTerm(d.term);
        return {
          id: docSnap.id,
          level: d.level === 'ol' ? 'ol' : 'al',
          subjectId: d.subjectId ?? 'al_physics',
          subjectName: d.subjectName ?? 'Physics',
          category: d.category === 'papers' ? 'papers' : 'notes',
          title: d.title ?? '',
          summary: d.summary ?? '',
          content: d.content ?? '',
          uploadedBy: d.uploadedBy ?? 'Do at it Scholar',
          ownerId: d.ownerId ?? '',
          createdAt: toIsoString(d.createdAt),
          fileType: d.fileType ?? 'PDF Note',
          fileName: d.fileName,
          ...(grade !== undefined ? { grade } : {}),
          ...(term !== undefined ? { term } : {}),
        };
      });
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePosts(onChange: (posts: SocialPost[]) => void): Unsubscribe {
  const path = 'posts';
  const q = query(
    collection(db, path),
    where('createdAt', '>=', COMMUNITY_EPOCH),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialPost[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: d.userId ?? '',
          userName: d.userName ?? 'Scholar',
          userStream: d.userStream ?? 'G.C.E. Scholar',
          subjectTag: d.subjectTag ?? 'General',
          text: d.text ?? '',
          imageDataUrl: sanitizeImageDataUrl(typeof d.imageDataUrl === 'string' ? d.imageDataUrl : undefined),
          likes: Array.isArray(d.likes) ? d.likes : [],
          bookmarkedBy: Array.isArray(d.bookmarkedBy) ? d.bookmarkedBy : [],
          comments: [],
          createdAt: toIsoString(d.createdAt),
        };
      });
      onChange(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePostComments(
  postId: string,
  onChange: (comments: PostComment[]) => void
): Unsubscribe {
  const path = `posts/${postId}/comments`;
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    where('createdAt', '>=', COMMUNITY_EPOCH),
    orderBy('createdAt', 'asc'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const comments: PostComment[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: d.userId ?? '',
          userName: d.userName ?? 'Scholar',
          text: d.text ?? '',
          createdAt: toIsoString(d.createdAt),
        };
      });
      onChange(comments);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeStories(onChange: (stories: StoryItem[]) => void): Unsubscribe {
  const path = 'stories';
  const dayMs = 24 * 60 * 60 * 1000;
  const recentCutoff = Timestamp.fromDate(new Date(Date.now() - dayMs));
  const effectiveCutoff =
    recentCutoff.toMillis() > COMMUNITY_EPOCH.toMillis() ? recentCutoff : COMMUNITY_EPOCH;
  const q = query(
    collection(db, path),
    where('createdAt', '>=', effectiveCutoff),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const minCreatedMs = Date.now() - dayMs;
      const stories: StoryItem[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.userId ?? '',
            userName: d.userName ?? 'Scholar',
            userStream: d.userStream ?? 'G.C.E. Scholar',
            title: d.title ?? '',
            caption: d.caption ?? '',
            accent: d.accent ?? 'sky',
            viewers: Array.isArray(d.viewers) ? d.viewers : [],
            createdAt: toIsoString(d.createdAt),
          };
        })
        .filter((s) => {
          const ts = Date.parse(s.createdAt);
          return Number.isNaN(ts) || ts >= minCreatedMs;
        });
      onChange(stories);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeDirectChats(
  uid: string,
  onChange: (threads: ChatThread[]) => void
): Unsubscribe {
  const path = 'chats';
  const q = query(collection(db, path), where('participants', 'array-contains', uid), limit(25));
  let snapshotSeq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const seq = ++snapshotSeq;
      void (async () => {
        const threads: ChatThread[] = await Promise.all(
          snap.docs.map(async (docSnap) => {
            const d = docSnap.data();
            const participants: string[] = Array.isArray(d.participants) ? d.participants : [];
            const peerId = participants.find((id) => id !== uid) ?? uid;
            const names = (d.participantNames ?? {}) as Record<string, string>;
            const streams = (d.participantStreams ?? {}) as Record<string, string>;
            const updatedIso = toIsoString(d.updatedAt);
            const decryptedPreview = d.lastMessageText
              ? await decryptForChat(docSnap.id, peerId, d.lastMessageText, 'Encrypted message')
              : '';
            return {
              id: docSnap.id,
              peerId,
              peerName: names[peerId] ?? 'Scholar',
              peerStream: streams[peerId] ?? 'Study Peer',
              lastMessageAt: updatedIso,
              isOnline: false,
              messages: decryptedPreview
                ? [
                    {
                      id: 'preview',
                      senderId: peerId,
                      senderName: names[peerId] ?? 'Scholar',
                      text: decryptedPreview,
                      createdAt: updatedIso,
                    },
                  ]
                : [],
            };
          })
        );
        if (seq !== snapshotSeq) return;
        threads.sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''));
        onChange(threads);
      })();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeChatMessages(
  chatId: string,
  peerId: string,
  onChange: (messages: ChatMessage[]) => void
): Unsubscribe {
  const path = `chats/${chatId}/messages`;
  const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'), limit(60));
  let snapshotSeq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const seq = ++snapshotSeq;
      void (async () => {
        const messages: ChatMessage[] = await Promise.all(
          snap.docs.map(async (docSnap) => {
            const d = docSnap.data();
            const text = await decryptForChat(chatId, peerId, d.text, 'Encrypted message');
            return {
              id: docSnap.id,
              senderId: d.senderId ?? '',
              senderName: d.senderName ?? 'Scholar',
              text,
              createdAt: toIsoString(d.createdAt),
            };
          })
        );
        if (seq !== snapshotSeq) return;
        onChange(messages);
      })();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeGroups(
  uid: string,
  onChange: (groups: StudyGroup[]) => void
): Unsubscribe {
  const path = 'groups';
  const q = query(collection(db, path), where('memberIds', 'array-contains', uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const groups: StudyGroup[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          displayId: d.displayId ?? docSnap.id,
          name: d.name ?? 'Study Group',
          subject: d.subject ?? 'General',
          ownerId: d.ownerId ?? '',
          admins: Array.isArray(d.admins) ? d.admins : [],
          members: Array.isArray(d.members) ? d.members : [],
          messages: [],
          createdAt: toIsoString(d.createdAt),
        };
      });
      onChange(groups);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllGroupsForAdmin(
  onChange: (groups: StudyGroup[]) => void
): Unsubscribe {
  const path = 'groups';
  const q = query(collection(db, path), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const groups: StudyGroup[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          displayId: d.displayId ?? docSnap.id,
          name: d.name ?? 'Study Group',
          subject: d.subject ?? 'General',
          ownerId: d.ownerId ?? '',
          admins: Array.isArray(d.admins) ? d.admins : [],
          members: Array.isArray(d.members) ? d.members : [],
          messages: [],
          createdAt: toIsoString(d.createdAt),
        };
      });
      groups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(groups);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeGroupMessages(
  groupId: string,
  onChange: (messages: ChatMessage[]) => void
): Unsubscribe {
  const path = `groups/${groupId}/messages`;
  const q = query(collection(db, 'groups', groupId, 'messages'), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const messages: ChatMessage[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          senderId: d.senderId ?? '',
          senderName: d.senderName ?? 'Scholar',
          text: d.text ?? '',
          createdAt: toIsoString(d.createdAt),
        };
      });
      onChange(messages);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// --- Firestore Write Operations (Blueprint & Rules Synchronized) ---

export async function createTaskInDb(
  uid: string,
  task: Pick<StudyTask, 'text' | 'subject' | 'priority'>
): Promise<void> {
  const cleanText = sanitizeBoundedText(task.text, BLUEPRINT_LIMITS.maxTaskTextLength);
  if (!cleanText) return;
  const id = makeDocId('task');
  const path = `tasks/${id}`;
  try {
    const encryptedText = await encryptForUser(cleanText, BLUEPRINT_LIMITS.maxTaskTextLength);
    await setDoc(doc(db, 'tasks', id), {
      uid,
      text: encryptedText,
      subject: sanitizeBoundedText(task.subject || 'General', BLUEPRINT_LIMITS.maxSubjectLength),
      priority: normalizePriority(task.priority),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTaskInDb(taskId: string, nextCompleted: boolean): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      completed: nextCompleted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskInDb(
  taskId: string,
  patch: Partial<Pick<StudyTask, 'text' | 'subject' | 'priority' | 'completed'>>
): Promise<void> {
  const path = `tasks/${taskId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.text !== undefined) {
    const cleanText = sanitizeBoundedText(patch.text, BLUEPRINT_LIMITS.maxTaskTextLength);
    if (!cleanText) return;
    updatePayload.text = await encryptForUser(cleanText, BLUEPRINT_LIMITS.maxTaskTextLength);
  }
  if (patch.subject !== undefined) {
    updatePayload.subject = sanitizeBoundedText(
      patch.subject || 'General',
      BLUEPRINT_LIMITS.maxSubjectLength
    );
  }
  if (patch.priority !== undefined) {
    updatePayload.priority = normalizePriority(patch.priority);
  }
  if (patch.completed !== undefined) {
    updatePayload.completed = Boolean(patch.completed);
  }
  try {
    await updateDoc(doc(db, 'tasks', taskId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTaskInDb(taskId: string): Promise<void> {
  const path = `tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCompletedTasksInDb(completedTaskIds: string[]): Promise<void> {
  const validIds = completedTaskIds.filter((id) => isValidBlueprintId(id)).slice(0, 50);
  if (validIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    validIds.forEach((taskId) => {
      batch.delete(doc(db, 'tasks', taskId));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'tasks');
  }
}

export async function saveTimetableMapInDb(
  uid: string,
  timetable: Record<string, TimetableSlot>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const encryptedTimetable = await encryptTimetableMap(timetable);
    await updateDoc(doc(db, 'users', uid), {
      timetable: encryptedTimetable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createResourceInDb(
  uid: string,
  resource: Omit<StudyResource, 'id' | 'ownerId' | 'createdAt'>
): Promise<void> {
  const id = makeDocId('res');
  const path = `resources/${id}`;
  const payload: Record<string, unknown> = {
    level: resource.level === 'ol' ? 'ol' : 'al',
    subjectId: sanitizeBoundedText(resource.subjectId, BLUEPRINT_LIMITS.maxSubjectIdLength),
    subjectName: sanitizeBoundedText(resource.subjectName, BLUEPRINT_LIMITS.maxSubjectLength),
    category: resource.category === 'papers' ? 'papers' : 'notes',
    title: sanitizeBoundedText(resource.title, BLUEPRINT_LIMITS.maxResourceTitleLength),
    summary: sanitizeBoundedText(resource.summary, BLUEPRINT_LIMITS.maxResourceSummaryLength),
    content: sanitizeBoundedText(resource.content, BLUEPRINT_LIMITS.maxResourceContentLength),
    uploadedBy: 'Do at it Community',
    ownerId: uid,
    fileType: resource.fileType,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (resource.fileName) {
    payload.fileName = sanitizeBoundedText(resource.fileName, BLUEPRINT_LIMITS.maxFileNameLength);
  }
  const cleanGrade = sanitizeGrade(resource.grade);
  const cleanTerm = sanitizeTerm(resource.term);
  if (cleanGrade !== undefined) {
    payload.grade = cleanGrade;
  }
  if (cleanTerm !== undefined) {
    payload.term = cleanTerm;
  }
  try {
    await setDoc(doc(db, 'resources', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteResourceInDb(resourceId: string): Promise<void> {
  const path = `resources/${resourceId}`;
  try {
    await deleteDoc(doc(db, 'resources', resourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function logStudyMinutesInDb(
  uid: string,
  addedMinutes: number,
  completeSession: boolean
): Promise<void> {
  const safeMins = Math.max(0, Math.min(360, Math.round(addedMinutes)));
  const sessionInc = completeSession ? 1 : 0;
  const userPath = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      totalStudyMinutes: increment(safeMins),
      sessionsCompleted: increment(sessionInc),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      totalStudyMinutes: increment(safeMins),
      sessionsCompleted: increment(sessionInc),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateProfileInDb(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'stream'
      | 'bio'
      | 'age'
      | 'studyLevel'
      | 'selectedSubjects'
      | 'onboardingCompleted'
      | 'termsAccepted'
      | 'termsVersion'
    >
  >
): Promise<void> {
  const userPath = `users/${uid}`;
  const userPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const pubPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };

  if (patch.displayName !== undefined) {
    const clean = sanitizeBoundedText(patch.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength);
    if (clean) {
      userPatch.displayName = clean;
      pubPatch.displayName = clean;
    }
  }
  if (patch.stream !== undefined) {
    const clean = sanitizeBoundedText(patch.stream, BLUEPRINT_LIMITS.maxStreamLength);
    if (clean) {
      userPatch.stream = clean;
      pubPatch.stream = clean;
    }
  }
  if (patch.bio !== undefined) {
    const clean = sanitizeBoundedText(patch.bio, BLUEPRINT_LIMITS.maxBioLength);
    userPatch.bio = await encryptForUser(clean, BLUEPRINT_LIMITS.maxBioLength);
    pubPatch.bio = clean;
  }
  if (patch.age !== undefined) {
    const cleanAge = sanitizeAge(patch.age);
    if (cleanAge !== undefined) {
      userPatch.age = cleanAge;
    }
  }
  if (patch.studyLevel !== undefined) {
    userPatch.studyLevel = sanitizeStudyLevel(patch.studyLevel);
  }
  if (patch.selectedSubjects !== undefined) {
    userPatch.selectedSubjects = sanitizeSelectedSubjects(patch.selectedSubjects);
  }
  if (patch.onboardingCompleted !== undefined) {
    userPatch.onboardingCompleted = Boolean(patch.onboardingCompleted);
  }
  if (patch.termsAccepted === true) {
    userPatch.termsAccepted = true;
    userPatch.termsAcceptedAt = serverTimestamp();
    userPatch.termsVersion =
      sanitizeTermsVersion(patch.termsVersion) ?? CURRENT_TERMS_VERSION;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), userPatch);
    if (Object.keys(pubPatch).length > 1) {
      batch.update(doc(db, 'publicProfiles', uid), pubPatch);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateUserLocationInDb(
  uid: string,
  location: { approxLat?: number; approxLng?: number; locationLabel?: string } | null
): Promise<void> {
  const userPath = `users/${uid}`;
  const cleanLat = location ? sanitizeCoordinate(location.approxLat, -90, 90) : undefined;
  const cleanLng = location ? sanitizeCoordinate(location.approxLng, -180, 180) : undefined;
  const cleanLabel = location ? sanitizeLocationLabel(location.locationLabel) : undefined;

  const patch: Record<string, unknown> = {
    approxLat: cleanLat !== undefined ? cleanLat : deleteField(),
    approxLng: cleanLng !== undefined ? cleanLng : deleteField(),
    locationLabel: cleanLabel !== undefined ? cleanLabel : deleteField(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), patch);
    batch.update(doc(db, 'publicProfiles', uid), patch);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function addGalleryItemInDb(
  uid: string,
  currentGallery: UserProfile['gallery'],
  title: string,
  caption: string
): Promise<void> {
  const path = `users/${uid}`;
  const nextItem = {
    id: makeDocId('gal'),
    title: sanitizeBoundedText(title, 80),
    caption: sanitizeBoundedText(caption, 200),
    likes: [],
  };
  const nextGallery = [nextItem, ...currentGallery].slice(0, BLUEPRINT_LIMITS.maxGallery);
  try {
    const encryptedGallery = await encryptGalleryArray(nextGallery);
    await updateDoc(doc(db, 'users', uid), {
      gallery: encryptedGallery,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSettingsInDb(uid: string, nextSettings: AppSettings): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      settings: nextSettings,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', uid), {
      publicProfile: Boolean(nextSettings.publicProfile),
      isOnline: Boolean(nextSettings.publicProfile && nextSettings.showOnlineStatus),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveBookmarksInDb(uid: string, bookmarks: StudyBookmark[]): Promise<void> {
  const path = `users/${uid}`;
  try {
    const encryptedBookmarks = await encryptBookmarksArray(bookmarks);
    await updateDoc(doc(db, 'users', uid), {
      bookmarks: encryptedBookmarks,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPostInDb(
  uid: string,
  profile: UserProfile,
  data: { text: string; subjectTag: string; imageDataUrl?: string }
): Promise<void> {
  const id = makeDocId('post');
  const path = `posts/${id}`;
  const cleanImage = sanitizeImageDataUrl(data.imageDataUrl);
  const payload: Record<string, unknown> = {
    userId: uid,
    userName: sanitizeBoundedText(profile.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
    userStream: sanitizeBoundedText(profile.stream, BLUEPRINT_LIMITS.maxStreamLength),
    subjectTag: sanitizeBoundedText(data.subjectTag || 'General', BLUEPRINT_LIMITS.maxSubjectLength),
    text: sanitizeBoundedText(data.text, BLUEPRINT_LIMITS.maxPostTextLength),
    likes: [],
    bookmarkedBy: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanImage) {
    payload.imageDataUrl = cleanImage;
  }
  try {
    await setDoc(doc(db, 'posts', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function togglePostLikeInDb(postId: string, uid: string, currentlyLiked: boolean): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      likes: currentlyLiked ? arrayRemove(uid) : arrayUnion(uid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePostBookmarkInDb(
  postId: string,
  uid: string,
  currentlyBookmarked: boolean
): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await updateDoc(doc(db, 'posts', postId), {
      bookmarkedBy: currentlyBookmarked ? arrayRemove(uid) : arrayUnion(uid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePostInDb(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    const commentsSnap = await getDocs(
      query(collection(db, 'posts', postId, 'comments'), where('createdAt', '>=', COMMUNITY_EPOCH))
    );
    await commitOpsInChunks(
      commentsSnap.docs.map((cDoc) => (batch) => {
        batch.delete(cDoc.ref);
      })
    );
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteCommentInDb(postId: string, commentId: string): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addCommentInDb(
  postId: string,
  uid: string,
  userName: string,
  text: string
): Promise<void> {
  const commentId = makeDocId('cmt');
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await setDoc(doc(db, 'posts', postId, 'comments', commentId), {
      userId: uid,
      userName: sanitizeBoundedText(userName, BLUEPRINT_LIMITS.maxDisplayNameLength),
      text: sanitizeBoundedText(text, BLUEPRINT_LIMITS.maxCommentTextLength),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStoryInDb(
  uid: string,
  profile: UserProfile,
  story: { title: string; caption: string; accent: StoryItem['accent'] }
): Promise<void> {
  const id = makeDocId('story');
  const path = `stories/${id}`;
  try {
    await setDoc(doc(db, 'stories', id), {
      userId: uid,
      userName: sanitizeBoundedText(profile.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
      userStream: sanitizeBoundedText(profile.stream, BLUEPRINT_LIMITS.maxStreamLength),
      title: sanitizeBoundedText(story.title, BLUEPRINT_LIMITS.maxStoryTitleLength),
      caption: sanitizeBoundedText(story.caption, BLUEPRINT_LIMITS.maxStoryCaptionLength),
      accent: story.accent,
      viewers: [],
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markStoryViewedInDb(storyId: string, uid: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      viewers: arrayUnion(uid),
    });
  } catch {
    // Non-critical if already viewed or removed
  }
}

export async function deleteStoryInDb(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleFollowPeerInDb(
  currentUid: string,
  peerUid: string,
  currentlyFollowing: boolean
): Promise<void> {
  if (!isValidBlueprintId(peerUid) || currentUid === peerUid) return;
  const path = `users/${currentUid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', currentUid), {
      following: currentlyFollowing ? arrayRemove(peerUid) : arrayUnion(peerUid),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicProfiles', peerUid), {
      followersCount: increment(currentlyFollowing ? -1 : 1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureDirectChatInDb(
  currentUser: UserProfile,
  peer: { uid: string; displayName: string; stream: string }
): Promise<string> {
  const chatId = buildDeterministicChatId(currentUser.uid, peer.uid);
  const path = `chats/${chatId}`;
  const chatRef = doc(db, 'chats', chatId);
  try {
    const snap = await getDoc(chatRef);
    if (!snap.exists()) {
      const participants = [currentUser.uid, peer.uid].sort();
      await setDoc(chatRef, {
        participants,
        participantNames: {
          [currentUser.uid]: sanitizeBoundedText(currentUser.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
          [peer.uid]: sanitizeBoundedText(peer.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
        },
        participantStreams: {
          [currentUser.uid]: sanitizeBoundedText(currentUser.stream, BLUEPRINT_LIMITS.maxStreamLength),
          [peer.uid]: sanitizeBoundedText(peer.stream, BLUEPRINT_LIMITS.maxStreamLength),
        },
        lastMessageText: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendDirectMessageInDb(
  chatId: string,
  peerId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const cleanText = sanitizeBoundedText(text, BLUEPRINT_LIMITS.maxChatMessageLength);
  if (!cleanText) return;
  const msgId = makeDocId('msg');
  const path = `chats/${chatId}/messages/${msgId}`;
  try {
    const [encryptedMessage, encryptedPreview] = await Promise.all([
      encryptForChat(chatId, peerId, cleanText, BLUEPRINT_LIMITS.maxChatMessageLength),
      encryptForChat(chatId, peerId, cleanText.slice(0, 120), 500),
    ]);
    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', chatId, 'messages', msgId), {
      senderId,
      senderName: sanitizeBoundedText(senderName, BLUEPRINT_LIMITS.maxDisplayNameLength),
      text: encryptedMessage,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'chats', chatId), {
      lastMessageText: encryptedPreview,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createGroupInDb(
  owner: UserProfile,
  name: string,
  subject: string
): Promise<StudyGroup> {
  const generateCode = () =>
    Math.random().toString(36).substring(2, 8).toUpperCase().padEnd(6, 'X').slice(0, 6);

  let displayId = generateCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const existing = await getDoc(doc(db, 'groups', displayId));
      if (!existing.exists()) break;
      displayId = generateCode();
    } catch {
      break;
    }
  }

  const path = `groups/${displayId}`;
  const cleanName = sanitizeBoundedText(name, BLUEPRINT_LIMITS.maxGroupNameLength);
  const cleanSubject = sanitizeBoundedText(subject || 'General', BLUEPRINT_LIMITS.maxSubjectLength);
  const ownerName = sanitizeBoundedText(owner.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength);
  const members = [{ uid: owner.uid, name: ownerName, role: 'Owner' as const }];

  try {
    await setDoc(doc(db, 'groups', displayId), {
      displayId,
      name: cleanName,
      subject: cleanSubject,
      ownerId: owner.uid,
      admins: [owner.uid],
      memberIds: [owner.uid],
      members,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: displayId,
      displayId,
      name: cleanName,
      subject: cleanSubject,
      ownerId: owner.uid,
      admins: [owner.uid],
      members,
      messages: [],
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinGroupByCodeInDb(code: string, user: UserProfile): Promise<boolean> {
  const cleanCode = code.trim().toUpperCase();
  if (!BLUEPRINT_LIMITS.groupCodePattern.test(cleanCode) || cleanCode.length < 4 || cleanCode.length > 12) {
    return false;
  }
  const path = `groups/${cleanCode}`;
  const groupRef = doc(db, 'groups', cleanCode);
  try {
    const snap = await getDoc(groupRef);
    if (!snap.exists()) return false;
    const d = snap.data();
    const existingIds: string[] = Array.isArray(d.memberIds) ? d.memberIds : [];
    if (existingIds.includes(user.uid)) return true;
    const existingMembers = Array.isArray(d.members) ? d.members : [];
    await updateDoc(groupRef, {
      memberIds: arrayUnion(user.uid),
      members: [
        ...existingMembers,
        {
          uid: user.uid,
          name: sanitizeBoundedText(user.displayName, BLUEPRINT_LIMITS.maxDisplayNameLength),
          role: 'Member',
        },
      ],
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameGroupInDb(groupId: string, newName: string): Promise<void> {
  const clean = sanitizeBoundedText(newName, BLUEPRINT_LIMITS.maxGroupNameLength);
  if (!clean) return;
  const path = `groups/${groupId}`;
  try {
    await updateDoc(doc(db, 'groups', groupId), {
      name: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleGroupAdminInDb(groupId: string, group: StudyGroup, memberUid: string): Promise<void> {
  const path = `groups/${groupId}`;
  const isAdmin = group.admins.includes(memberUid);
  const nextAdmins = isAdmin ? group.admins.filter((id) => id !== memberUid) : [...group.admins, memberUid];
  const nextMembers = group.members.map((m) =>
    m.uid === memberUid ? { ...m, role: isAdmin ? ('Member' as const) : ('Admin' as const) } : m
  );
  try {
    await updateDoc(doc(db, 'groups', groupId), {
      admins: nextAdmins,
      members: nextMembers,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendGroupMessageInDb(
  groupId: string,
  senderId: string,
  senderName: string,
  text: string
): Promise<void> {
  const cleanText = sanitizeBoundedText(text, BLUEPRINT_LIMITS.maxChatMessageLength);
  if (!cleanText) return;
  const msgId = makeDocId('gmsg');
  const path = `groups/${groupId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'groups', groupId, 'messages', msgId), {
      senderId,
      senderName: sanitizeBoundedText(senderName, BLUEPRINT_LIMITS.maxDisplayNameLength),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

type BatchOp = (batch: WriteBatch) => void;

async function commitOpsInChunks(ops: BatchOp[], chunkSize = 400): Promise<void> {
  for (let i = 0; i < ops.length; i += chunkSize) {
    const chunk = ops.slice(i, i + chunkSize);
    if (chunk.length === 0) continue;
    const batch = writeBatch(db);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
}

export async function deleteDirectMessageInDb(chatId: string, messageId: string): Promise<void> {
  const path = `chats/${chatId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'chats', chatId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteDirectChatInDb(chatId: string): Promise<void> {
  const path = `chats/${chatId}`;
  try {
    const msgsSnap = await getDocs(collection(db, 'chats', chatId, 'messages'));
    await commitOpsInChunks(
      msgsSnap.docs.map((mDoc) => (batch) => {
        batch.delete(mDoc.ref);
      })
    );
    await deleteDoc(doc(db, 'chats', chatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteGroupMessageInDb(groupId: string, messageId: string): Promise<void> {
  const path = `groups/${groupId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteGroupInDb(groupId: string): Promise<void> {
  const path = `groups/${groupId}`;
  try {
    const msgsSnap = await getDocs(collection(db, 'groups', groupId, 'messages'));
    await commitOpsInChunks(
      msgsSnap.docs.map((mDoc) => (batch) => {
        batch.delete(mDoc.ref);
      })
    );
    await deleteDoc(doc(db, 'groups', groupId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function cascadeDeleteUserFirestoreData(
  targetUid: string,
  options: {
    deleteUploadedResources: boolean;
    onDeleteR2File?: (fileKey: string) => Promise<void>;
  }
): Promise<void> {
  if (!isValidBlueprintId(targetUid)) {
    throw new Error('Invalid user identifier.');
  }

  const subcollectionOps: BatchOp[] = [];
  const rootOps: BatchOp[] = [];
  const r2KeysToDelete: string[] = [];

  const [tasksSnap, postsSnap, storiesSnap, chatsSnap, groupsSnap, resourcesSnap] = await Promise.all([
    getDocs(query(collection(db, 'tasks'), where('uid', '==', targetUid))),
    getDocs(query(collection(db, 'posts'), where('createdAt', '>=', COMMUNITY_EPOCH))),
    getDocs(query(collection(db, 'stories'), where('createdAt', '>=', COMMUNITY_EPOCH))),
    getDocs(query(collection(db, 'chats'), where('participants', 'array-contains', targetUid))),
    getDocs(query(collection(db, 'groups'), where('memberIds', 'array-contains', targetUid))),
    getDocs(query(collection(db, 'resources'), where('level', 'in', ['ol', 'al']))),
  ]);

  tasksSnap.docs.forEach((d) => {
    rootOps.push((batch) => batch.delete(d.ref));
  });

  const userPosts = postsSnap.docs.filter((d) => d.data().userId === targetUid);
  await Promise.all(
    userPosts.map(async (pDoc) => {
      const commentsSnap = await getDocs(
        query(collection(db, 'posts', pDoc.id, 'comments'), where('createdAt', '>=', COMMUNITY_EPOCH))
      );
      commentsSnap.docs.forEach((cDoc) => {
        subcollectionOps.push((batch) => batch.delete(cDoc.ref));
      });
      rootOps.push((batch) => batch.delete(pDoc.ref));
    })
  );

  storiesSnap.docs
    .filter((d) => d.data().userId === targetUid)
    .forEach((d) => {
      rootOps.push((batch) => batch.delete(d.ref));
    });

  await Promise.all(
    chatsSnap.docs.map(async (cDoc) => {
      const msgsSnap = await getDocs(collection(db, 'chats', cDoc.id, 'messages'));
      msgsSnap.docs.forEach((mDoc) => {
        subcollectionOps.push((batch) => batch.delete(mDoc.ref));
      });
      rootOps.push((batch) => batch.delete(cDoc.ref));
    })
  );

  await Promise.all(
    groupsSnap.docs.map(async (gDoc) => {
      const d = gDoc.data();
      if (d.ownerId === targetUid) {
        const msgsSnap = await getDocs(collection(db, 'groups', gDoc.id, 'messages'));
        msgsSnap.docs.forEach((mDoc) => {
          subcollectionOps.push((batch) => batch.delete(mDoc.ref));
        });
        rootOps.push((batch) => batch.delete(gDoc.ref));
      } else {
        const existingMemberIds: string[] = Array.isArray(d.memberIds) ? d.memberIds : [];
        const existingAdmins: string[] = Array.isArray(d.admins) ? d.admins : [];
        const existingMembers: Array<Record<string, unknown>> = Array.isArray(d.members) ? d.members : [];
        const nextMemberIds = existingMemberIds.filter((id) => id !== targetUid);
        const nextAdmins = existingAdmins.filter((id) => id !== targetUid);
        const nextMembers = existingMembers.filter((m) => m?.uid !== targetUid);
        if (
          nextMemberIds.length === existingMemberIds.length - 1 &&
          nextMembers.length === existingMembers.length - 1 &&
          nextMemberIds.length >= 1
        ) {
          rootOps.push((batch) =>
            batch.update(gDoc.ref, {
              memberIds: nextMemberIds,
              admins: nextAdmins.length > 0 ? nextAdmins : [d.ownerId],
              members: nextMembers,
              updatedAt: serverTimestamp(),
            })
          );
        }
      }
    })
  );

  resourcesSnap.docs
    .filter((d) => d.data().ownerId === targetUid)
    .forEach((rDoc) => {
      const d = rDoc.data();
      if (options.deleteUploadedResources) {
        const fileKey = extractResourceAttachmentKey(typeof d.content === 'string' ? d.content : '');
        if (fileKey) r2KeysToDelete.push(fileKey);
        rootOps.push((batch) => batch.delete(rDoc.ref));
      } else {
        rootOps.push((batch) =>
          batch.update(rDoc.ref, {
            ownerId: 'community',
            uploadedBy: 'Do at it Community',
            updatedAt: serverTimestamp(),
          })
        );
      }
    });

  if (options.onDeleteR2File && r2KeysToDelete.length > 0) {
    await Promise.all(
      r2KeysToDelete.map((key) => options.onDeleteR2File!(key).catch(() => undefined))
    );
  }

  // Phase 1: Delete subcollections first while parent docs still exist for security rules `get(...)`
  await commitOpsInChunks(subcollectionOps);

  // Phase 2: Delete parent documents + user profile docs
  rootOps.push((batch) => batch.delete(doc(db, 'publicProfiles', targetUid)));
  rootOps.push((batch) => batch.delete(doc(db, 'users', targetUid)));
  await commitOpsInChunks(rootOps);
}

export async function adminDeleteScholarDataInDb(
  targetUid: string,
  options?: {
    deleteUploadedResources?: boolean;
    onDeleteR2File?: (fileKey: string) => Promise<void>;
  }
): Promise<void> {
  try {
    await cascadeDeleteUserFirestoreData(targetUid, {
      deleteUploadedResources: options?.deleteUploadedResources ?? false,
      onDeleteR2File: options?.onDeleteR2File,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${targetUid}`);
  }
}

export async function deleteOwnAccountDataInDb(
  uid: string,
  options: {
    deleteUploadedResources: boolean;
    onDeleteR2File?: (fileKey: string) => Promise<void>;
  }
): Promise<void> {
  try {
    await cascadeDeleteUserFirestoreData(uid, options);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
