import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { doc, updateDoc, arrayUnion, arrayRemove, collection, onSnapshot } from "firebase/firestore";
import { FaCamera, FaTimes, FaCheck, FaCrown, FaUserShield, FaEdit, FaUserMinus } from "react-icons/fa";

const GroupSettings = ({ user, groupData, onClose }) => {
  const [newName, setNewName] = useState(groupData.name);
  const [memberDetails, setMemberDetails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hoveredMember, setHoveredMember] = useState(null);

  const isOwner = groupData.ownerEmail === user.email;
  const isAdmin = groupData.admins?.includes(user.uid) || isOwner;
  const [activeSubTab, setActiveSubTab] = useState(isAdmin ? "settings" : "members");

  // සාමාජිකයන්ගේ දත්ත Real-time ලබා ගැනීම
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "users"), (snap) => {
      const users = snap.docs.map(d => d.data());
      const filtered = users.filter(u => groupData.members.includes(u.uid));
      setMemberDetails(filtered);
    });
    return () => unsub();
  }, [groupData.members]);

  // Profile.js හි ඇති Image Compression Logic එක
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
        callback(canvas.toDataURL('image/jpeg', 0.6));
      };
    };
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLoading(true);
    compressImage(file, async (base64) => {
      await updateDoc(doc(db, "groups", groupData.id), { photoURL: base64 });
      setLoading(false);
    });
  };

  const handleUpdateName = async () => {
    if (!newName.trim() || newName === groupData.name) return;
    await updateDoc(doc(db, "groups", groupData.id), { name: newName });
    alert("Name updated!");
  };

  const toggleAdmin = async (mUid, currentIsAdmin) => {
    if (!isOwner) return;
    const groupRef = doc(db, "groups", groupData.id);
    if (currentIsAdmin) {
      await updateDoc(groupRef, { admins: arrayRemove(mUid) });
    } else {
      await updateDoc(groupRef, { admins: arrayUnion(mUid) });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-2xl z-[300] flex items-center justify-center p-4 animate-in fade-in zoom-in duration-300">
      <div className="bg-white/95 w-full max-w-md rounded-[55px] shadow-2xl border border-white overflow-hidden flex flex-col max-h-[85vh]">
        
        {/* Navigation Tabs */}
        <div className="p-8 pb-2 flex justify-between items-center bg-white/50">
          <div className="flex gap-6">
            {isAdmin && (
              <button onClick={() => setActiveSubTab("settings")} className={`text-[10px] font-black uppercase tracking-[0.2em] ${activeSubTab === 'settings' ? 'text-blue-500' : 'text-black/20'}`}>Settings</button>
            )}
            <button onClick={() => setActiveSubTab("members")} className={`text-[10px] font-black uppercase tracking-[0.2em] ${activeSubTab === 'members' ? 'text-blue-500' : 'text-black/20'}`}>Members</button>
          </div>
          <button onClick={onClose} className="p-2 bg-black text-white rounded-full"><FaTimes size={14}/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-10 pt-6 space-y-8 custom-scrollbar">
          
          {activeSubTab === "settings" && isAdmin ? (
            <div className="space-y-8">
              {/* Photo Edit */}
              <div className="flex flex-col items-center">
                <div className="relative group w-36 h-36">
                  <div className="w-full h-full rounded-full bg-pink-500 border-4 border-white shadow-2xl overflow-hidden flex items-center justify-center text-white text-5xl font-black italic">
                    {loading ? "..." : (groupData.photoURL ? <img src={groupData.photoURL} className="w-full h-full object-cover" alt=""/> : groupData.name[0])}
                  </div>
                  <label className="absolute inset-0 bg-black/40 rounded-full flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all cursor-pointer">
                    <FaCamera size={24}/><span className="text-[8px] font-black mt-1 uppercase tracking-widest">Edit</span>
                    <input type="file" className="hidden" onChange={handlePhotoUpload} accept="image/*" />
                  </label>
                </div>
              </div>

              {/* Name Edit */}
              <div className="relative group space-y-2">
                <p className="text-[9px] font-black uppercase tracking-widest text-black/30 ml-4">Edit Group Name</p>
                <div className="flex gap-2">
                  <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} className="flex-1 bg-black/5 rounded-[22px] py-4 px-6 font-bold text-black outline-none border-2 border-transparent focus:border-blue-500" />
                  <button onClick={handleUpdateName} className="bg-black text-white px-6 rounded-[22px]"><FaCheck/></button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-[9px] font-black uppercase tracking-widest text-black/30 ml-4">Members ({memberDetails.length})</p>
              <div className="space-y-3">
                {memberDetails.map((m) => {
                  const mIsAdmin = groupData.admins?.includes(m.uid);
                  const mIsOwner = groupData.ownerEmail === m.email;

                  return (
                    <div 
                      key={m.uid} 
                      className="relative flex items-center justify-between bg-black/5 p-3 px-5 rounded-[30px] group transition-all"
                      onMouseEnter={() => setHoveredMember(m.uid)}
                      onMouseLeave={() => setHoveredMember(null)}
                    >
                      <div className="flex items-center gap-4 text-left">
                        <img src={m.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${m.displayName}`} className="w-10 h-10 rounded-full border-2 border-white shadow-sm" alt=""/>
                        <div>
                           <div className="flex items-center gap-1">
                              <p className="text-xs font-black uppercase tracking-tighter">{m.displayName}</p>
                              {mIsOwner && <FaCrown className="text-yellow-500 text-[10px]" />}
                              {mIsAdmin && !mIsOwner && <FaUserShield className="text-blue-500 text-[10px]" />}
                           </div>
                           <p className="text-[8px] font-bold text-black/30 uppercase">{mIsOwner ? "Owner" : (mIsAdmin ? "Admin" : "Member")}</p>
                        </div>
                      </div>

                      {/* Bubble Action for Owner Only */}
                      {isOwner && !mIsOwner && hoveredMember === m.uid && (
                        <div 
                          className="absolute right-6 top-[-25px] bg-black text-white text-[8px] font-black px-4 py-2 rounded-full shadow-2xl animate-in fade-in slide-in-from-bottom-2 uppercase tracking-widest cursor-pointer hover:bg-blue-500 transition-all z-20"
                          onClick={() => toggleAdmin(m.uid, mIsAdmin)}
                        >
                          {mIsAdmin ? "Remove Admin" : "Make Admin"}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="p-8 bg-black/5">
          <button onClick={onClose} className="w-full py-5 bg-black text-white rounded-[25px] font-black text-[10px] uppercase tracking-[0.3em] active:scale-95 transition-all">Done</button>
        </div>
      </div>
    </div>
  );
};

export default GroupSettings;
