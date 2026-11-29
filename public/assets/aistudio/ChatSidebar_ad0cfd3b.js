import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, query, where, getDocs, doc, onSnapshot } from "firebase/firestore";
import { FaSearch, FaUserFriends, FaUser } from "react-icons/fa";
import GroupChat from "./GroupChat";

const SidebarItem = ({ chat, activeChatId, onClick }) => {
  const [liveUser, setLiveUser] = useState(null);

  useEffect(() => {
    if (!chat.recipientId) return;
    const unsub = onSnapshot(doc(db, "users", chat.recipientId), (docSnap) => {
      if (docSnap.exists()) setLiveUser(docSnap.data());
    });
    return () => unsub();
  }, [chat.recipientId]);

  const finalPhoto = liveUser?.photoURL || chat.recipientPhoto;
  const finalName = liveUser?.displayName || chat.recipientName || "User";
  const finalEmail = liveUser?.email || chat.recipientEmail || finalName; // Unique seed
  const isOnline = liveUser?.isOnline || false;

  const fallbackAvatar = `https://api.dicebear.com/7.x/initials/svg?seed=${finalEmail}&backgroundColor=0ea5e9,ec4899`;

  return (
    <div 
      onClick={() => onClick(finalPhoto, finalName)} 
      className={`flex items-center gap-4 p-3 mb-2 rounded-[25px] cursor-pointer transition-all duration-300 ${
        activeChatId === chat.id 
          ? 'bg-blue-600 text-white shadow-xl scale-[1.02]' 
          : 'bg-white/5 hover:bg-white/10 text-slate-800 dark:text-white border border-white/10'
      }`}
    >
      <div className="relative shrink-0">
        <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-white/20 bg-slate-200 shadow-md">
          <img 
            src={finalPhoto && finalPhoto !== "" ? finalPhoto : fallbackAvatar} 
            alt={finalName} 
            className="w-full h-full object-cover"
            onError={(e) => { e.target.src = fallbackAvatar; }} 
          />
        </div>
        {isOnline && <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full shadow-sm"></div>}
      </div>
      <div className="flex-1 overflow-hidden">
        <h4 className="font-black text-sm tracking-tight truncate">{finalName}</h4>
        <p className={`text-[10px] font-bold truncate ${activeChatId === chat.id ? 'text-white/80' : 'opacity-50 text-slate-500 dark:text-slate-400'}`}>
          {chat.lastMessage || "Start a conversation..."}
        </p>
      </div>
    </div>
  );
};

const ChatSidebar = ({ user, activeTab, setActiveTab, chatHistory, setChatId, setRecipient, chatId, activeGroupId, setActiveGroupId }) => {
  const [searchUsername, setSearchUsername] = useState("");

  const handleSearch = async () => {
    if (!searchUsername) return;
    const q = query(collection(db, "users"), where("displayName", "==", searchUsername.trim()));
    const querySnapshot = await getDocs(q);
    
    if (!querySnapshot.empty) {
      const targetUser = querySnapshot.docs[0].data();
      if (targetUser.uid === user.uid) return alert("You can't chat with yourself!");
      setRecipient({
        uid: targetUser.uid,
        username: targetUser.displayName,
        photoURL: targetUser.photoURL || null,
        email: targetUser.email // Email එක pass කිරීම වැදගත්
      });
      setChatId(user.uid > targetUser.uid ? user.uid + targetUser.uid : targetUser.uid + user.uid);
      setActiveTab("private");
    } else { alert("User not found!"); }
  };

  return (
    <div className="w-full h-full flex flex-col bg-transparent">
      <div className="p-5 pb-2">
        <h2 className="text-2xl font-black italic tracking-tighter text-slate-800 dark:text-white mb-4">Messages</h2>
        <div className="flex gap-2 mb-5 bg-black/5 dark:bg-white/5 p-1.5 rounded-2xl border border-white/10">
          <button onClick={() => setActiveTab("private")} className={`flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'private' ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-md' : 'text-slate-400'}`}><FaUser className="inline mr-2"/> Personal</button>
          <button onClick={() => setActiveTab("groups")} className={`flex-1 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${activeTab === 'groups' ? 'bg-black dark:bg-slate-700 text-white shadow-md' : 'text-slate-400'}`}><FaUserFriends className="inline mr-2"/> Groups</button>
        </div>
        <div className="relative group">
           <FaSearch size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
           <input type="text" placeholder="Find friends..." value={searchUsername} onChange={(e) => setSearchUsername(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSearch()} className="w-full bg-white/50 dark:bg-black/20 border-none rounded-2xl py-3 pl-12 pr-4 text-sm font-bold text-slate-800 dark:text-white placeholder:text-slate-400 outline-none shadow-inner" />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 pb-10 mt-2">
        {activeTab === "private" ? (
          chatHistory.map((chat) => (
            <SidebarItem 
              key={chat.id} 
              chat={chat} 
              activeChatId={chatId} 
              onClick={(livePhoto, liveName) => {
                setChatId(chat.id);
                setRecipient({ uid: chat.recipientId, username: liveName, photoURL: livePhoto, email: chat.recipientEmail });
              }} 
            />
          ))
        ) : (
          <GroupChat user={user} type="sidebar" activeGroupId={activeGroupId} setActiveGroupId={setActiveGroupId} />
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;