# Security Summary

**Reviewed Files**: 31
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Bookmark Link Validation | `src/lib/validation.ts`, `src/lib/eduxFirestore.ts`, `src/components/AcademicLibrary.tsx` | 61, 251, 460 | Non-HTTP schemes such as `file:///etc/passwd` or `javascript:123` could slip past the `https://` fallback prefix or be rendered directly from Firestore bookmarks without re-checking. | Medium | Fixed | Explicitly rejected any non-`http:`/`https:` scheme prefix in `sanitizeSafeHttpUrl`, sanitized bookmarks on read in `subscribeUserWorkspace`, and gated `<a href>` rendering in `AcademicLibrary.tsx`. |
| Image Data URL Hardening | `src/lib/validation.ts`, `src/lib/eduxFirestore.ts`, `src/components/SocialCommunity.tsx`, `src/components/ProfileView.tsx` | 80, 246, 368, 250 | `sanitizeImageDataUrl` allowed any `data:image/*` prefix (including SVG payloads) and post/gallery images were not re-validated on Firestore reads. | Medium | Fixed | Restricted `sanitizeImageDataUrl` to base64 `png`, `jpeg`, `jpg`, `webp`, and `gif` data URLs, and sanitized gallery/post images on both Firestore read and UI render. |
| Private Profile Follower Update | `firestore.rules` | 291 | Another signed-in user could increment or decrement `followersCount` on a `publicProfiles` document even if `publicProfile` was set to `false`. | Low | Fixed | Added `existing().publicProfile == true` to the follower counter update rule in `firestore.rules`. |
| Group Join Role Enforcement | `firestore.rules` | 441 | A user joining a study group by invite code could append a member object without server-enforced `uid` and `role == 'Member'` checks. | Medium | Fixed | Required `incoming().members[existing().members.size()].uid == request.auth.uid` and `role == 'Member'` on self-join updates. |
| Direct Chat Participant Check | `firestore.rules` | 395 | Direct chat creation checked `request.auth.uid in incoming().participants` without blocking identical or invalid participant IDs. | Low | Fixed | Enforced `isValidId` on both participants and `participants[0] != participants[1]` when creating a chat thread. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Zero Hardcoded Credentials | `backend/config.ts`, `.env.example`, `backend/lib/apkReleaseStore.ts`, `backend/lib/resourceFileStore.ts` | Cloudflare R2 credentials (`R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`) and `DATA_ENCRYPTION_KEY` are strictly read and regex-validated from server-side `process.env` with zero hardcoded keys or fallback secrets. |
| Selective Database Encryption | `backend/routes/api.ts`, `src/lib/cryptoVault.ts`, `src/lib/eduxFirestore.ts` | Private user records (`users/{uid}` bio/timetable/bookmarks/gallery, `tasks/{taskId}` text, and 1:1 `chats` messages) are encrypted client-side via Web Crypto AES-256-GCM using server-derived per-user/per-chat HMAC-SHA256 keys held in memory only (`no-store`), sparing server CPU while leaving public past papers, notes, and APK installers unencrypted. |
| R2 Study Material & APK Uploads | `backend/lib/apkReleaseStore.ts`, `backend/lib/resourceFileStore.ts`, `backend/routes/api.ts` | Both APK releases (admin-only, ZIP magic bytes) and study files (authenticated users, 25 MB max, strict allowlist + magic bytes check, traversal confinement) upload cleanly to Cloudflare R2; study file deletions enforce owner-UID or admin verification. |
| Private PII Isolation | `firestore.rules` | Personal emails, ages, tasks, timetables, bookmarks, and settings live under `/users/{uid}` and `/tasks/{taskId}`, readable only by the verified owner or admin. Public profiles under `/publicProfiles/{uid}` contain zero PII and hide when `publicProfile` is `false`. |
| XSS & Code Execution | `src/components/*`, `src/utils/calculator.ts` | Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` sinks exist anywhere in the codebase. React escapes all user text automatically, and the scientific calculator uses a strict recursive-descent token parser. |
| Backend Auth & Origin Lock | `backend/middleware/auth.ts`, `backend/middleware/security.ts`, `backend/middleware/rateLimit.ts` | Protected `/api/v1/*` endpoints verify Firebase ID tokens with `email_verified === true`, enforce bounded per-UID/IP sliding-window rate limits, set `no-store` / `no-referrer` privacy headers, and block unauthorized cross-origin requests without wildcard CORS. |
| External Rule Deployment | `firestore.rules` | Rules are verified locally and ready, and must be published to the user's `keep-atit` Firebase project (`firebase deploy --only firestore:rules` or Firebase Console Rules tab) for live enforcement. |

---

## PoC Verification

### 1. Unsafe Bookmark Scheme Injection (`javascript:123` / `file:///etc/passwd`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe URL Handling in Bookmarks |
| Impact | Medium |
| Affected File | `src/lib/validation.ts:61`, `src/lib/eduxFirestore.ts:255`, `src/components/AcademicLibrary.tsx:460` |
| Test Scenario | Submitting or reading a bookmark URL containing `javascript:123` or `file:///etc/passwd`. |

#### How It Was Fixed
`sanitizeSafeHttpUrl` now checks for any explicit URI scheme prefix before normalizing missing protocols, immediately returning `null` for anything other than `http://` or `https://`. The same check is applied when reading bookmarks from Firestore and before rendering the external link element.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `javascript:123` or `file:///etc/passwd` enters `handleAddBookmarkSubmit` or `subscribeUserWorkspace` | Passed to `sanitizeSafeHttpUrl` |
| 2 | Regex `/^[a-z][a-z0-9+.-]*:/i` matches scheme and `!/^https?:\/\//i` triggers early return | Returns `null` |
| 3 | `AcademicLibrary.tsx:460` checks `const safeHref = sanitizeSafeHttpUrl(bm.url)` | Unsafe link is not rendered |

#### Conclusion
**Fix Verified** - Only `http://` and `https://` URLs can be stored or rendered as clickable bookmark links.

---

### 2. SVG Data URL Upload (`data:image/svg+xml;base64,...`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Image Data URI Validation |
| Impact | Medium |
| Affected File | `src/lib/validation.ts:80`, `src/lib/eduxFirestore.ts:246,368` |
| Test Scenario | Attempting to save or render a post or gallery snapshot with `data:image/svg+xml;base64,AAAA`. |

#### How It Was Fixed
`sanitizeImageDataUrl` now enforces a strict base64 raster format allowlist (`png`, `jpeg`, `jpg`, `webp`, `gif`) and enforces the `maxPostImageLength` cap on both write and read paths.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `data:image/svg+xml;base64,AAAA` enters `createPostInDb` or `subscribePosts` | Passed to `sanitizeImageDataUrl` |
| 2 | `SAFE_IMAGE_DATA_URL_PATTERN` rejects `svg+xml` MIME type | Returns `undefined` |
| 3 | `SocialCommunity.tsx` and `ProfileView.tsx` omit the `<img>` element when sanitized value is `undefined` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-raster image data URLs such as SVG cannot be persisted or rendered in posts or study snapshots.

---

### 3. Group Join Role Escalation Attempt (`role: "Admin"`)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Field Constraint on Self-Join Update |
| Impact | Medium |
| Affected File | `firestore.rules:441-451` |
| Test Scenario | A signed-in user joining a group via code crafts an update appending `{ uid: "<otherOrOwnUid>", role: "Admin" }` to `members`. |

#### How It Was Fixed
Added explicit rule assertions requiring the appended `members` entry to match `request.auth.uid` and strictly have `role == 'Member'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Update targets `/groups/{groupId}` modifying `memberIds`, `members`, and `updatedAt` | Enters self-join rule branch |
| 2 | Rule evaluates `incoming().members[existing().members.size()].uid == request.auth.uid && incoming().members[existing().members.size()].role == 'Member'` | Evaluates to `false` for spoofed UID or `Admin` role |
| 3 | Firestore security engine rejects the write | **Handled Safely** |

#### Conclusion
**Fix Verified** - Users joining via invite code can only append themselves with the standard `Member` role.
