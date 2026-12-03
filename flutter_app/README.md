# Do at it Scholar Workspace — Flutter Edition

Full Flutter port of the **Do at it** Smart Study & Scholar Workspace (`keep-atit`), preserving the Light/Dark Glassmorphism UI, 3D Page-by-Page Assembling Book Animation, O/L & A/L Library, Term Tests Bank, Scientific Calculator, Focus Timer, Weekly Timetable, Study Progress Analytics, Scholar Community, WhatsApp-style Direct/Group Messaging, Profile & Leaderboard, and Admin Console.

## Quick Setup (Run Locally)

1. Ensure Flutter SDK (3.24+ / Dart 3.3+) is installed.
2. Inside this folder (`flutter_app/`), generate native platform folders (Android / iOS / Web / Desktop):
   ```bash
   flutter create . --project-name do_at_it --org lk.doatit.keepatit
   flutter pub get
   ```
   - Ensure the generated app display name is **`Do at it`** (`android:label="Do at it"` in `android/app/src/main/AndroidManifest.xml`, and `CFBundleDisplayName` / `CFBundleName` set to `Do at it` in `ios/Runner/Info.plist`).
   - Add storage permissions for in-app PDF & study note downloads in `android/app/src/main/AndroidManifest.xml` (inside `<manifest>`):
     ```xml
     <uses-permission android:name="android.permission.INTERNET" />
     <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
     <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
     ```
     (Do NOT add `MANAGE_EXTERNAL_STORAGE`; Android 13+ uses scoped storage automatically without triggering Google Play sensitive-permission rejections.)
3. Configure native Firebase & Google Sign-In:
   - Run `flutterfire configure --project=keep-atit` (or add `google-services.json` under `android/app/` and `GoogleService-Info.plist` under `ios/Runner/`).
   - For Android Google Sign-In, register your debug/release SHA-1 fingerprint in Firebase Console → Project Settings → Your Apps (`keep-atit`).
   - For Web Google Sign-In, the preconfigured `DefaultFirebaseOptions.web` matches `keep-atit` directly.
4. Launch the app:
   ```bash
   flutter run
   ```

## Connected Cloud Services
- **Firebase Project**: `keep-atit` (Firestore `(default)` database + Firebase Authentication)
- **Backend API**: `https://keep-at-it.onrender.com` (`/api/health`, `/api/v1/session`, `/api/v1/catalog`, `/api/v1/affirmations`, `/api/v1/focus/validate`)
