import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show defaultTargetPlatform, kIsWeb, TargetPlatform;

/// Pre-configured Firebase options matching project `keep-atit`.
/// Run `flutterfire configure --project=keep-atit` after creating native
/// Android/iOS runners if you want dedicated native App IDs.
class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) {
      return web;
    }
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      case TargetPlatform.macOS:
        return macos;
      case TargetPlatform.windows:
        return windows;
      case TargetPlatform.linux:
        return web;
      default:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyDYu3duNvuZQuF0s72o_Kv_j0JHCfjIeX0',
    appId: '1:988304381525:web:1b9226b73322906b9b26dc',
    messagingSenderId: '988304381525',
    projectId: 'keep-atit',
    authDomain: 'keep-atit.firebaseapp.com',
    storageBucket: 'keep-atit.firebasestorage.app',
    measurementId: 'G-BMZ7923K5L',
  );

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyDYu3duNvuZQuF0s72o_Kv_j0JHCfjIeX0',
    appId: '1:988304381525:web:1b9226b73322906b9b26dc',
    messagingSenderId: '988304381525',
    projectId: 'keep-atit',
    authDomain: 'keep-atit.firebaseapp.com',
    storageBucket: 'keep-atit.firebasestorage.app',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyDYu3duNvuZQuF0s72o_Kv_j0JHCfjIeX0',
    appId: '1:988304381525:web:1b9226b73322906b9b26dc',
    messagingSenderId: '988304381525',
    projectId: 'keep-atit',
    authDomain: 'keep-atit.firebaseapp.com',
    storageBucket: 'keep-atit.firebasestorage.app',
    iosBundleId: 'lk.doatit.keepatit',
  );

  static const FirebaseOptions macos = FirebaseOptions(
    apiKey: 'AIzaSyDYu3duNvuZQuF0s72o_Kv_j0JHCfjIeX0',
    appId: '1:988304381525:web:1b9226b73322906b9b26dc',
    messagingSenderId: '988304381525',
    projectId: 'keep-atit',
    authDomain: 'keep-atit.firebaseapp.com',
    storageBucket: 'keep-atit.firebasestorage.app',
    iosBundleId: 'lk.doatit.keepatit',
  );

  static const FirebaseOptions windows = FirebaseOptions(
    apiKey: 'AIzaSyDYu3duNvuZQuF0s72o_Kv_j0JHCfjIeX0',
    appId: '1:988304381525:web:1b9226b73322906b9b26dc',
    messagingSenderId: '988304381525',
    projectId: 'keep-atit',
    authDomain: 'keep-atit.firebaseapp.com',
    storageBucket: 'keep-atit.firebasestorage.app',
  );
}
