import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBeVBRaQ1h7gudjXwZxapaptMQjfikuxyQ",
  authDomain: "estudy-11fdd.firebaseapp.com", // estudy-11fdd.web.app ද භාවිතා කළ හැක
  projectId: "estudy-11fdd",
  storageBucket: "estudy-11fdd.appspot.com", // සාමාන්‍යයෙන් භාවිතා වන ආකාරය
  messagingSenderId: "171631211317",
  appId: "1:171631211317:web:fca3220c1e1f9c044f127c",
  measurementId: "G-PCXK84K3DK"
};

// Firebase App එක දැනටමත් Initialize වෙලාදැයි පරීක්ෂා කර Initialize කිරීම
// මින් "App already exists" යන Error එක මඟහැරේ.
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// සේවාවන් Initialize කිරීම
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

// Google login කිරීමේදී සැමවිටම account එක තේරීමට window එකක් පෙන්වීමට
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

// App instance එක default export ලෙස ලබාදීම (අවශ්‍ය නම් පමණක්)
export default app;
