import React, { useState } from 'react';
import { auth, googleProvider, db } from '../firebase';
import { 
  signInWithPopup, 
  setPersistence, 
  browserLocalPersistence 
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

const Login = () => {
  const [loading, setLoading] = useState(false);

  // Firestore එකට User Data සේව් කිරීම
  const saveUserData = async (user) => {
    try {
      const userRef = doc(db, "users", user.uid);
      await setDoc(userRef, {
        uid: user.uid,
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        username: user.email.split('@')[0].toLowerCase(),
        isOnline: true,
        lastSeen: serverTimestamp(),
      }, { merge: true });
    } catch (error) {
      console.error("Firestore Error:", error);
    }
  };

  const handleLogin = async () => {
    setLoading(true);

    try {
      // ✅ වැදගත්ම කොටස: "Database is closing/hidden" error එක වැලැක්වීමට
      // Browser එකේ Local Storage එක පාවිච්චි කරන්න කියලා Firebase එකට කියනවා.
      await setPersistence(auth, browserLocalPersistence);

      // Login කිරීම
      const result = await signInWithPopup(auth, googleProvider);
      
      if (result?.user) {
        await saveUserData(result.user);
      }
    } catch (error) {
      console.error("Login Error:", error);
      
      // විශේෂ Error Handling
      if (error.code === 'auth/popup-blocked') {
        alert("ඔබේ Browser එකේ Popups block කර ඇත. කරුණාකර එය ඉවත් කර නැවත උත්සාහ කරන්න.");
      } else if (error.message.includes('Database is closing')) {
        alert("Browser එකේ දත්ත ගබඩා කිරීමේ දෝෂයකි. කරුණාකර Browser එක refresh කර නැවත උත්සාහ කරන්න.");
      } else {
        alert("Login දෝෂයකි: " + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-[#fce4ec] z-[9999] flex flex-col items-center justify-center">
        <div className="w-16 h-16 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 font-black text-pink-600 italic animate-pulse">Wait a moment...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fce4ec] flex items-center justify-center p-6 relative overflow-hidden select-none">
      
      {/* Decorative Background */}
      <div className="absolute top-[-5%] left-[-5%] w-64 h-64 bg-pink-200 rounded-full blur-3xl opacity-40"></div>
      <div className="absolute bottom-[-5%] right-[-5%] w-64 h-64 bg-rose-200 rounded-full blur-3xl opacity-40"></div>

      <div className="bg-white/70 backdrop-blur-2xl p-10 md:p-14 rounded-[55px] shadow-2xl text-center border border-white max-w-md w-full relative z-10 transition-all scale-100 active:scale-[0.98]">
        
        {/* Logo Section */}
        <div className="w-24 h-24 bg-gradient-to-tr from-pink-500 to-rose-400 rounded-[35px] shadow-2xl shadow-pink-200 mx-auto mb-8 flex items-center justify-center animate-bounce duration-[3000ms]">
            <span className="text-5xl">🚀</span>
        </div>
        
        <h1 className="text-4xl font-black mb-2 italic text-slate-800 tracking-tighter">DashBurd</h1>
        <p className="text-slate-400 font-bold text-[10px] mb-10 uppercase tracking-[0.3em]">Smart Study Hub</p>

        {/* Login Button */}
        <button 
          onClick={handleLogin}
          className="w-full bg-white border-2 border-slate-100 px-8 py-5 rounded-[30px] font-black text-slate-800 flex items-center justify-center gap-4 hover:shadow-xl transition-all active:scale-95 group border-b-4 border-b-pink-100"
        >
          <img 
            src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
            alt="google icon" 
            className="w-6 h-6 group-hover:rotate-12 transition-transform" 
          />
          Continue with Google
        </button>

        <p className="mt-10 text-[9px] text-slate-400 font-bold uppercase tracking-widest">
            Fast & Secure Login
        </p>
      </div>

      {/* CSS Animation Fixes */}
      <style>{`
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
};

export default Login;
