import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from './firebase'; 
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import Lottie from 'lottie-react';
import './App.css';

// Components
import Sidebar from './components/Sidebar';
import EduX from './components/EduX'; 
import Chat from './components/Chat';
import Profile from './components/Profile';
import Settings from './components/Settings'; 
import Login from './components/Login';
import Notification from './components/Notification';
import CallScreen from './components/CallScreen';
import AdminPanel from './components/AdminPanel';
import SocialNetwork from './components/SocialNetwork';
import Backups from './components/Backups';
import Timetable from './components/Timetable';
import HeaderAd from './components/HeaderAd';
import StudyTimer from './components/StudyTimer'; // ⏲️ අලුතින් එක් කළා

// 🐉 Flying Dragon Component
const FlyingDragon = () => {
  const dragonUrl = "https://assets9.lottiefiles.com/packages/lf20_5njp9vbg.json";
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-30 dark:opacity-10 transition-opacity duration-1000">
      <div className="absolute w-[300px] h-[300px] md:w-[500px] md:h-[500px] animate-dragon-fly">
        <Lottie animationData={null} path={dragonUrl} loop={true} />
      </div>
    </div>
  );
};

function App() {
  const [user, setUser] = useState(null); 
  const [activeTab, setActiveTab] = useState('edux'); 
  const [notification, setNotification] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isTimerActive, setIsTimerActive] = useState(false); // ⏲️ Study Timer State

  const scrollRef = useRef(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const userRef = doc(db, "users", user.uid);
    updateDoc(userRef, { isOnline: true, lastSeen: serverTimestamp() }).catch(err => console.error(err));

    const callQuery = query(collection(db, "calls"), where("receiverId", "==", user.uid), where("status", "==", "ringing"));
    const unsubCalls = onSnapshot(callQuery, (snap) => {
      if (!snap.empty) {
        const callDoc = snap.docs[0];
        setNotification({ id: callDoc.id, type: "call", ...callDoc.data() });
      } else {
        setNotification(prev => prev?.type === "call" ? null : prev);
      }
    });

    return () => {
      if (user) updateDoc(doc(db, "users", user.uid), { isOnline: false });
      unsubCalls();
    };
  }, [user]);

  if (loading) return (
    <div className="h-screen w-screen flex items-center justify-center bg-[#e0f2fe] dark:bg-[#020617]">
      <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  if (!user) return <Login />;
  
  const username = user.displayName || user.email?.split('@')[0];

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden flex flex-col md:flex-row app-bg font-sans select-none">
      
      {/* 🐉 Dragon Animation Background */}
      <FlyingDragon />

      {/* ⏲️ STUDY TIMER FULL SCREEN OVERLAY - unlocked mode */}
      {isTimerActive && (
        <StudyTimer 
          user={user} 
          onClose={() => setIsTimerActive(false)} 
        />
      )}

      {/* Notifications */}
      {notification && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100000] w-[92%] max-w-md">
           <Notification 
             data={notification} 
             onAccept={() => { setActiveCall(notification); setNotification(null); }} 
             onDecline={() => setNotification(null)} 
             onClose={() => setNotification(null)} 
           />
        </div>
      )}
      
      {activeCall && <CallScreen callData={activeCall} user={user} onEndCall={() => setActiveCall(null)} />}

      <aside className="relative z-[90] shrink-0 md:h-screen sidebar-fix">
        <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} user={user} />
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative z-10 pt-2 px-1 md:pt-4 md:px-4 pb-[80px] md:pb-4">
        
        {activeTab === 'edux' && (
          <header className="w-full mb-3 p-2 md:p-3 rounded-[20px] md:rounded-[30px] bg-white/30 dark:bg-black/20 backdrop-blur-[40px] border border-white/50 dark:border-white/10 shadow-xl flex flex-col md:flex-row justify-between items-center shrink-0">
            <div className="w-full flex md:hidden justify-between items-center px-2 mb-2">
                <div className="flex items-center gap-2">
                    <img src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${username}`} className="w-7 h-7 rounded-full border border-white/80" alt="u" />
                    <span className="text-[11px] font-black text-slate-800 dark:text-white truncate max-w-[120px]">Hi, {username}</span>
                </div>
                <button onClick={() => { updateDoc(doc(db, "users", user.uid), { isOnline: false }); signOut(auth); }} className="bg-pink-600 text-white px-3 py-1 rounded-lg text-[10px] font-black shadow-md">LOGOUT</button>
            </div>

            <div className="hidden md:flex shrink-0 items-center gap-3">
              <h2 className="text-lg font-black text-slate-800 dark:text-white italic leading-tight">Hi, {username}! 👋</h2>
              <img src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${username}`} className="w-10 h-10 rounded-lg border border-white/80" alt="u" />
            </div>

            <div className="flex justify-center items-center w-full md:w-auto py-1">
               <div className="w-[320px] min-h-[50px] flex items-center justify-center bg-black/5 dark:bg-white/5 rounded-2xl overflow-hidden border border-white/10">
                  <HeaderAd />
               </div>
            </div>

            <div className="hidden md:flex items-center shrink-0">
               <button onClick={() => { updateDoc(doc(db, "users", user.uid), { isOnline: false }); signOut(auth); }} className="bg-[#0f172a] dark:bg-pink-600 text-white px-5 py-2 rounded-xl text-[10px] font-black hover:scale-105 shadow-md">LOGOUT</button>
            </div>
          </header>
        )}

        <div className="flex-1 w-full relative overflow-hidden">
           <div ref={scrollRef} className="absolute inset-0 rounded-[35px] md:rounded-[55px] bg-white/25 dark:bg-black/15 backdrop-blur-[45px] border border-white/45 dark:border-white/10 shadow-2xl overflow-y-auto custom-scrollbar overflow-x-hidden scroll-smooth"> 
              <div className={`w-full min-h-full p-0 ${activeTab === 'social' ? 'social-centering-mode' : ''}`}>
                {activeTab === 'edux' && <EduX user={user} openTimer={() => setIsTimerActive(true)} />}
                {activeTab === 'chat' && <Chat user={user} setActiveCall={setActiveCall} setActiveTab={setActiveTab} />}
                {activeTab === 'profile' && <Profile user={user} />}
                {activeTab === 'settings' && <Settings user={user} />}
                {activeTab === 'social' && <SocialNetwork user={user} />}
                {activeTab === 'backups' && <Backups user={user} />}
                {activeTab === 'timetable' && <Timetable user={user} onClose={() => setActiveTab('edux')} />}
                {activeTab === 'adminpanel' && user.email === 'chalinduishara@gmail.com' && <AdminPanel />}
              </div>
           </div>
        </div>
      </main>

      <style>{`
        .app-bg { background: linear-gradient(135deg, #0ea5e9 0%, #e0f2fe 45%, #ec4899 100%); background-attachment: fixed; }
        .dark .app-bg { background: linear-gradient(135deg, #020617 0%, #0f172a 45%, #831843 100%); background-attachment: fixed; }
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.2); border-radius: 10px; }
        
        @keyframes dragon-fly {
          0% { transform: translate(-120%, 70vh) rotate(15deg) scale(0.6); }
          50% { transform: translate(40vw, 20vh) rotate(-5deg) scale(1); }
          100% { transform: translate(120vw, 40vh) rotate(10deg) scale(0.5); }
        }
        .animate-dragon-fly {
          animation: dragon-fly 30s linear infinite;
          filter: drop-shadow(0 0 30px rgba(14, 165, 233, 0.3));
        }

        @media (max-width: 768px) { 
          .sidebar-fix { position: fixed; bottom: 0; left: 0; width: 100%; height: 75px; z-index: 1000; padding: 5px; background: rgba(0,0,0,0.1); backdrop-blur: 20px; } 
          main { padding-bottom: 85px; } 
        }
      `}</style>
    </div>
  );
}

export default App;