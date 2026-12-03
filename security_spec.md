# EduX Security Specification (Phase 0)

## 1. Core Data Invariants
1. **Verified Identity Gate**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **PII Isolation (Split Collection)**: Private user details (`email`, `timetable`, `bookmarks`, `settings`) live strictly in `/users/{uid}` (readable/writable only by `uid` or verified admin). Public peer discovery and leaderboard cards live in `/publicProfiles/{uid}` with zero email or private fields.
3. **Strict Ownership & Immutability**: `uid`, `ownerId`, `userId`, `senderId`, and `createdAt` are immutable after document creation and strictly equal to `request.auth.uid` and `request.time`, except for explicit resource anonymization (`ownerId: "community"`, `uploadedBy: "Do at it Community"`) or self-removal from study groups on account deletion.
4. **Master Gate Subcollections**: Comments require an existing parent post; direct messages require membership in `chats/{chatId}.participants`; group messages require membership in `groups/{groupId}.memberIds`. Admins (`isAdmin()`) have full moderation read/delete access across all collections and subcollections.
5. **Anti-Update-Gap & Bounded Arrays**: All mutations pass `isValid[Entity](incoming())`, enforce strict `keys().hasAll(...)` + `keys().hasOnly(...)` on create, `diff().affectedKeys().hasOnly(...)` on update, and cap strings/arrays to prevent Denial-of-Wallet resource exhaustion.
6. **Self-Service Account Deletion & Open Library Access**: Verified users can delete their own `/users/{uid}`, `/publicProfiles/{uid}`, tasks, posts (+ comments), stories, 1:1 chats (+ messages), owned study groups (+ messages), and remove themselves from joined study groups. Shared notes & past papers remain universally accessible to all verified scholars with neutral community attribution (zero uploader PII).
7. **Play Store Terms & Privacy Consent Integrity**: `/users/{uid}` records `termsAccepted` (bool), `termsAcceptedAt` (server `request.time` timestamp), and `termsVersion` (bounded string) strictly inside the private owner-only workspace document, enforcing temporal integrity (`termsAcceptedAt == request.time` whenever written).

## 2. The "Dirty Dozen" Rejected Payloads
1. **Unverified Admin Email Spoof**: Token has `email: "chiliduishara@gmail.com"` with `email_verified: false` -> `PERMISSION_DENIED`.
2. **Cross-Tenant User Read**: User A calls `getDoc(/users/userB)` to steal PII/email -> `PERMISSION_DENIED`.
3. **Ghost Field / Shadow Write**: Create `/users/userA` with `{ ..., isAdmin: true, role: "owner" }` -> `PERMISSION_DENIED` (`hasOnly` rejects unknown keys).
4. **UID Spoofing on Task**: User A creates `/tasks/t1` with `{ uid: "userB", ... }` -> `PERMISSION_DENIED`.
5. **Blanket Unfiltered Task List**: User A queries `/tasks` without `where("uid", "==", userA)` -> `PERMISSION_DENIED`.
6. **Timestamp Forgery**: Create `/resources/r1` with client-supplied past `createdAt` -> `PERMISSION_DENIED` (`createdAt == request.time`).
7. **Unauthorized Resource Delete**: User A deletes User B's `/resources/r2` -> `PERMISSION_DENIED`.
8. **Orphan Comment Injection**: Create `/posts/nonexistent/comments/c1` -> `PERMISSION_DENIED` (`exists()` parent gate fails).
9. **Post Content Hijack via Like**: User B updates `/posts/p1` changing `text` alongside `likes` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['likes', 'bookmarkedBy'])`).
10. **Non-Participant Chat Snooping**: User C reads `/chats/userA_userB/messages/m1` -> `PERMISSION_DENIED`.
11. **Group Owner Hijack**: Member B updates `/groups/GRP1` changing `ownerId` or `admins` -> `PERMISSION_DENIED`.
12. **Oversized Payload / ID Poisoning**: Document ID > 128 chars or containing `/..$` or `content.size() > 15000` -> `PERMISSION_DENIED`.
