import React, { useState, useEffect } from "react";
import ReactDOM from "react-dom"; // Full screen portal එක සඳහා අවශ්‍යයි
import { db } from "../firebase";
import { doc, onSnapshot, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { 
  FaTimes, FaLock, FaUserPlus, FaUserCheck, FaInfoCircle, FaHeart 
} from "react-icons/fa";

const UserProfile = ({ recipient, user, onClose }) => {
  const [userData, setUserData] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);

  // Admin පරීක්ෂාව
  const isAdmin = user?.email === 'chalinduishara@gmail.com';

  useEffect(() => {
    if (!recipient?.uid || !user?.uid) return;
    const unsub = onSnapshot(doc(db, "users", recipient.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserData(data);
        setIsFollowing(data.followers?.includes(user.uid) || false);
      }
    });
    return () => unsub();
  }, [recipient, user.uid]);

  const handleFollow = async () => {
    if (!recipient?.uid || !user?.uid) return;
    const recipientRef = doc(db, "users", recipient.uid);
    const currentUserRef = doc(db, "users", user.uid);
    try {
      if (isFollowing) {
        await updateDoc(recipientRef, { followers: arrayRemove(user.uid) });
        await updateDoc(currentUserRef, { following: arrayRemove(recipient.uid) });
      } else {
        await updateDoc(recipientRef, { followers: arrayUnion(user.uid) });
        await updateDoc(currentUserRef, { following: arrayUnion(recipient.uid) });
      }
    } catch (error) { console.error(error); }
  };

  const handleLike = async (index) => {
    if (!(isFollowing || isAdmin) || !userData) return;
    let newGallery = [...(userData.gallery || [])];
    const likes = newGallery[index].likes || [];
    if (likes.includes(user.uid)) {
      newGallery[index].likes = likes.filter(id => id !== user.uid);
    } else {
      newGallery[index].likes = [...likes, user.uid];
    }
    await updateDoc(doc(db, "users", recipient.uid), { gallery: newGallery });
  };

  if (!userData) return null;

  // --- PORTAL CONTENT (FULL SCREEN) ---
  const profileUI = (
    <div className="fixed inset-0 z-[999999] bg-slate-950/90 backdrop-blur-3xl flex items-center justify-center p-0 md:p-10 animate-in fade-in zoom-in duration-300 overflow-y-auto no-scrollbar">
      
      {/* Main Card Container */}
      <div className="relative w-full min-h-full md:min-h-0 md:max-w-6xl bg-white/5 backdrop-blur-md md:rounded-[60px] p-8 md:p-16 border-none md:border md:border-white/10 shadow-[0_0_100px_rgba(0,0,0,0.5)] flex flex-col md:flex-row items-center justify-between gap-12 overflow-y-visible">
        
        {/* Close Button - TOP RIGHT */}
        <button 
          onClick={onClose} 
          className="absolute top-8 right-8 w-14 h-14 flex items-center justify-center bg-white/10 hover:bg-rose-600 text-white rounded-2xl transition-all z-[1000000] shadow-2xl active:scale-90"
        >
          <FaTimes size={24} />
        </button>

        {/* --- LEFT SIDE GALLERY --- */}
        <div className="flex flex-row md:flex-col gap-5 order-3 md:order-1">
          {[0, 1, 2].map((i) => (
            <GallerySlot key={i} i={i} isFollowing={isFollowing} isAdmin={isAdmin} userData={userData} onLike={handleLike} userId={user.uid} />
          ))}
        </div>

        {/* --- CENTER INFO --- */}
        <div className="flex-1 flex flex-col items-center text-center order-1 md:order-2">
          <div className="relative w-48 h-48 md:w-64 md:h-64 mb-10 group">
            <div className="absolute inset-0 bg-gradient-to-tr from-pink-500 to-blue-600 rounded-[60px] rotate-12 opacity-30 group-hover:rotate-0 transition-all duration-500"></div>
            <div className="relative w-full h-full rounded-[55px] overflow-hidden border-4 border-white/20 shadow-2xl transform transition-transform group-hover:scale-105">
              {userData.photoURL ? (
                <img src={userData.photoURL} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-7xl font-black bg-slate-800 text-white italic">{userData.displayName ? userData.displayName[0] : "?"}</div>
              )}
            </div>
          </div>

          <h2 className="text-4xl md:text-6xl font-black text-white tracking-tighter mb-2 italic uppercase">{userData.displayName}</h2>
          <p className="text-pink-500 font-bold text-[10px] md:text-xs uppercase tracking-[0.5em] mb-8 bg-white/5 px-6 py-2 rounded-full border border-white/5">
            {userData.email}
          </p>

          <div className="flex gap-6 mb-10">
            <StatBox count={userData.followers?.length || 0} label="Followers" />
            <StatBox count={userData.following?.length || 0} label="Following" />
          </div>

          <button 
            onClick={handleFollow} 
            className={`w-full max-w-[320px] py-5 rounded-[25px] font-black uppercase tracking-widest flex items-center justify-center gap-4 transition-all shadow-2xl active:scale-95 text-xs ${isFollowing ? 'bg-white/10 text-white border border-white/20' : 'bg-white text-black hover:bg-pink-600 hover:text-white'}`}
          >
            {isFollowing ? <><FaUserCheck size={18} /> Following Network</> : <><FaUserPlus size={18} /> Connect Profile</>}
          </button>
          
          <div className="mt-10 flex items-center gap-3 text-white/30 font-bold italic text-sm md:text-base bg-black/20 p-4 rounded-3xl">
            <FaInfoCircle />
            <p>{userData.bio || "EduX Verified Academic Member"}</p>
          </div>
        </div>

        {/* --- RIGHT SIDE GALLERY --- */}
        <div className="flex flex-row md:flex-col gap-5 order-2 md:order-3">
          {[3, 4, 5].map((i) => (
            <GallerySlot key={i} i={i} isFollowing={isFollowing} isAdmin={isAdmin} userData={userData} onLike={handleLike} userId={user.uid} />
          ))}
        </div>

      </div>
    </div>
  );

  return ReactDOM.createPortal(profileUI, document.body);
};

// --- Helper Components ---
const StatBox = ({ count, label }) => (
  <div className="bg-white/5 backdrop-blur-md p-5 px-10 rounded-[35px] border border-white/10 shadow-xl">
    <p className="text-3xl font-black text-white leading-none italic">{count}</p>
    <p className="text-[9px] font-black text-white/30 uppercase mt-2 tracking-widest">{label}</p>
  </div>
);

const GallerySlot = ({ i, isFollowing, isAdmin, userData, onLike, userId }) => (
  <div className="w-20 h-20 md:w-32 md:h-32 bg-white/5 rounded-[30px] border-2 border-white/10 shadow-2xl overflow-hidden relative group">
    {!(isFollowing || isAdmin) ? (
      <div className="w-full h-full flex items-center justify-center bg-black/40 backdrop-blur-sm">
        <FaLock className="text-white/20" size={16} />
      </div>
    ) : userData.gallery?.[i] ? (
      <>
        <img src={userData.gallery[i].url} className="w-full h-full object-cover transition-transform group-hover:scale-110" alt="" />
        <button onClick={() => onLike(i)} className="absolute bottom-2 right-2 bg-white text-black p-2 rounded-xl flex items-center gap-1.5 shadow-2xl scale-75 group-hover:scale-100 transition-all border border-white">
          <FaHeart className={userData.gallery[i].likes?.includes(userId) ? "text-rose-500" : "text-black/20"} size={12} />
          <span className="text-[10px] font-black">{userData.gallery[i].likes?.length || 0}</span>
        </button>
      </>
    ) : (
      <div className="w-full h-full bg-white/5 flex items-center justify-center italic text-[8px] text-white/10 font-black">EMPTY</div>
    )}
  </div>
);

export default UserProfile;
