import React, { useState, useEffect, useRef } from 'react';
import { db } from '../firebase'; 
import { doc, onSnapshot, updateDoc, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { FaCamera, FaHeart, FaPlus, FaTrophy, FaMedal, FaClock, FaFire } from 'react-icons/fa';

const Profile = ({ user }) => {
  const [userData, setUserData] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]); // Leaderboard State
  const fileInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [activeSlot, setActiveSlot] = useState(null);

  // User ගේ දත්ත ලබා ගැනීම
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
      if (docSnap.exists()) setUserData(docSnap.data());
    });
    return () => unsub();
  }, [user]);

  // Leaderboard දත්ත ලබා ගැනීම (Top 5)
  useEffect(() => {
    const fetchLeaderboard = async () => {
      const q = query(
        collection(db, "users"),
        orderBy("totalStudyMinutes", "desc"),
        limit(5)
      );
      const querySnapshot = await getDocs(q);
      const leaders = [];
      querySnapshot.forEach((doc) => {
        leaders.push({ id: doc.id, ...doc.data() });
      });
      setLeaderboard(leaders);
    };
    fetchLeaderboard();
  }, []);

  // Image compression logic
  const compressImage = (file, callback) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 400;
        const scale = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.5));
      };
    };
  };

  const handleProfilePic = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    compressImage(file, async (base64) => {
      await updateDoc(doc(db, "users", user.uid), { photoURL: base64 });
      setUploading(false);
    });
  };

  const handleGalleryUpload = (e) => {
    const file = e.target.files[0];
    if (!file || activeSlot === null) return;
    compressImage(file, async (base64) => {
      let newGallery = userData.gallery || Array(6).fill(null);
      newGallery[activeSlot] = { url: base64, likes: [] };
      await updateDoc(doc(db, "users", user.uid), { gallery: newGallery });
      setActiveSlot(null);
    });
  };

  const photoURL = userData?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${userData?.displayName}`;

  return (
    <div className="max-w-6xl mx-auto mt-6 p-4 space-y-8">
      
      {/* --- PROFILE MAIN CARD --- */}
      <div className="bg-white/40 backdrop-blur-3xl rounded-[60px] p-6 md:p-10 border border-white/50 shadow-2xl relative overflow-hidden">
        <h2 className="text-center text-slate-400 font-black tracking-[0.5em] mb-10 uppercase text-xs">Profile Workspace</h2>

        <div className="flex flex-col md:flex-row items-center justify-between gap-10">
          {/* Left Gallery */}
          <div className="hidden md:flex flex-col gap-4">
            {[0, 1, 2].map(i => (
              <div key={i} onClick={() => { setActiveSlot(i); galleryInputRef.current.click(); }} className="w-20 h-20 bg-white/50 rounded-3xl border-2 border-dashed border-black/5 flex items-center justify-center overflow-hidden cursor-pointer hover:scale-105 transition-all">
                {userData?.gallery?.[i] ? <img src={userData.gallery[i].url} className="w-full h-full object-cover" alt="" /> : <FaPlus className="text-black/10" />}
              </div>
            ))}
          </div>

          {/* Center Info */}
          <div className="flex flex-col items-center">
            <div className="relative w-40 h-40 md:w-48 md:h-48 mb-6 group cursor-pointer" onClick={() => fileInputRef.current.click()}>
              <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500 to-pink-500 rounded-[60px] rotate-6 opacity-20 group-hover:rotate-12 transition-all"></div>
              <div className="relative w-full h-full rounded-[55px] overflow-hidden border-4 border-white shadow-2xl">
                <img src={photoURL} className={`w-full h-full object-cover ${uploading ? 'opacity-50' : ''}`} alt="" />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-white font-black text-[10px] uppercase tracking-widest">Change</div>
              </div>
            </div>
            
            <h1 className="text-3xl font-black text-slate-800 tracking-tighter">{userData?.displayName}</h1>
            <p className="text-pink-500 font-bold text-xs mb-8 italic">{userData?.email}</p>

            <div className="flex gap-4">
              <div className="bg-white/80 p-3 px-6 rounded-[25px] shadow-sm text-center min-w-[100px]">
                <p className="text-xl font-black text-slate-800">{userData?.totalStudyMinutes || 0}</p>
                <p className="text-[8px] font-black text-black/40 uppercase tracking-widest">Study Mins</p>
              </div>
              <div className="bg-white/80 p-3 px-6 rounded-[25px] shadow-sm text-center min-w-[100px]">
                <p className="text-xl font-black text-slate-800">{userData?.followers?.length || 0}</p>
                <p className="text-[8px] font-black text-black/40 uppercase tracking-widest">Followers</p>
              </div>
            </div>
          </div>

          {/* Right Gallery */}
          <div className="hidden md:flex flex-col gap-4">
            {[3, 4, 5].map(i => (
              <div key={i} onClick={() => { setActiveSlot(i); galleryInputRef.current.click(); }} className="w-20 h-20 bg-white/50 rounded-3xl border-2 border-dashed border-black/5 flex items-center justify-center overflow-hidden cursor-pointer hover:scale-105 transition-all">
                {userData?.gallery?.[i] ? <img src={userData.gallery[i].url} className="w-full h-full object-cover" alt="" /> : <FaPlus className="text-black/10" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* --- LEADERBOARD SECTION --- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Study Leaderboard Card */}
        <div className="bg-white/40 backdrop-blur-3xl rounded-[50px] p-8 border border-white/50 shadow-2xl">
           <div className="flex items-center justify-between mb-8">
              <h3 className="text-slate-800 font-black uppercase tracking-widest italic flex items-center gap-3">
                <FaTrophy className="text-amber-500 text-2xl" /> Study Leaders
              </h3>
              <span className="text-[10px] bg-amber-500/20 text-amber-600 px-3 py-1 rounded-full font-black uppercase">Top 5</span>
           </div>

           <div className="space-y-4">
              {leaderboard.map((leader, index) => (
                <div key={leader.id} className={`flex items-center justify-between p-4 rounded-[25px] transition-all border ${leader.id === user.uid ? 'bg-orange-500/10 border-orange-500/20 scale-[1.02]' : 'bg-white/50 border-white/20'}`}>
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 flex items-center justify-center font-black italic text-slate-400">
                      {index === 0 ? <FaMedal className="text-amber-500 text-xl" /> : index === 1 ? <FaMedal className="text-slate-400 text-xl" /> : index === 2 ? <FaMedal className="text-orange-700 text-xl" /> : index + 1}
                    </div>
                    <img src={leader.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${leader.displayName}`} className="w-10 h-10 rounded-2xl object-cover border-2 border-white shadow-sm" alt="" />
                    <div>
                      <p className="text-sm font-black text-slate-800 truncate max-w-[120px] md:max-w-full">{leader.displayName}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1">
                        <FaFire className={index === 0 ? "text-orange-500" : "text-slate-300"} /> Academic Streak
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black text-slate-800 leading-none">{leader.totalStudyMinutes || 0}</p>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Minutes</p>
                  </div>
                </div>
              ))}
              
              {leaderboard.length === 0 && (
                <p className="text-center text-slate-400 py-10 font-bold italic">No rankings yet. Start studying!</p>
              )}
           </div>
        </div>

        {/* Info/Stats Card (Optional) */}
        <div className="bg-gradient-to-br from-indigo-600 to-purple-700 rounded-[50px] p-8 text-white shadow-2xl flex flex-col justify-center relative overflow-hidden">
            <div className="relative z-10">
              <FaClock className="text-white/20 text-[120px] absolute -right-10 -bottom-10 rotate-12" />
              <h3 className="text-3xl font-black italic uppercase leading-tight mb-4">Your Study<br/>Performance</h3>
              <p className="text-white/70 text-sm font-medium leading-relaxed mb-6">You have completed <span className="text-amber-400 font-bold">{(userData?.totalStudyMinutes / 30).toFixed(0)} sessions</span>. Keep pushing to reach the top of the leaderboard!</p>
              <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-amber-400 animate-pulse" style={{ width: `${Math.min((userData?.totalStudyMinutes / 1000) * 100, 100)}%` }}></div>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] mt-3 opacity-50">Progress to Next Level</p>
            </div>
        </div>

      </div>

      <input type="file" ref={fileInputRef} className="hidden" onChange={handleProfilePic} />
      <input type="file" ref={galleryInputRef} className="hidden" onChange={handleGalleryUpload} />
    </div>
  );
};

export default Profile;