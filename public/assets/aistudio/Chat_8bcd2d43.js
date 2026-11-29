import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, query, orderBy, onSnapshot, doc } from "firebase/firestore";
import { FaTimes, FaComments } from 'react-icons/fa';
import ChatSidebar from "./ChatSidebar"; 
import ChatWindow from "./ChatWindow";
import UserProfile from "./UserProfile";
import GroupChat from "./GroupChat";
import ChatAd from "./ads/ChatAd"; 

const Chat = ({ user, setActiveCall, setActiveTab }) => { 
  const [tab, setTab] = useState("private"); 
  const [recipient, setRecipient] = useState(null);
  const [chatId, setChatId] = useState(null);
  const [activeGroupId, setActiveGroupId] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [showProfile, setShowProfile] = useState(false);
  const [currentUserData, setCurrentUserData] = useState(null);

  // වත්මන් පරිශීලකයාගේ දත්ත (Profile Pic ඇතුළුව) ලබා ගැනීම
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
      if (docSnap.exists()) setCurrentUserData(docSnap.data());
    });
    return () => unsub();
  }, [user]);

  // Chat ඉතිහාසය ලබා ගැනීම
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, "userChats", user.uid, "chats"), orderBy("updatedAt", "desc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setChatHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [user]);

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-transparent font-sans">
      
      {/* --- HEADER --- */}
      <div className="w-full p-3 md:px-8 flex justify-between items-center bg-white/10 dark:bg-black/20 backdrop-blur-3xl border-b border-white/10 shrink-0 z-50">
        <div className="flex items-center gap-3 shrink-0 w-[150px] md:w-[200px]">
          <div className="bg-gradient-to-tr from-pink-600 to-rose-500 p-2 md:p-3 rounded-2xl shadow-lg">
            <FaComments className="text-white text-lg" />
          </div>
          <h2 className="text-xl md:text-2xl font-black italic text-slate-800 dark:text-white tracking-tighter uppercase leading-none">Chats</h2>
        </div>

        <ChatAd />

        <div className="shrink-0 w-[150px] md:w-[200px] flex justify-end">
          <button 
            onClick={() => setActiveTab('edux')} 
            className="group flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 md:py-3 rounded-2xl transition-all shadow-lg active:scale-90"
          >
            <span className="hidden md:block text-[10px] font-black uppercase tracking-tighter">Exit Chat</span>
            <FaTimes size={18} />
          </button>
        </div>
      </div>

      {/* --- MAIN CONTENT --- */}
      <div className="flex-1 w-full flex overflow-hidden relative">
        {/* Sidebar */}
        <div className={`h-full w-full md:w-[380px] border-r border-white/5 dark:border-white/10 transition-all ${(chatId || activeGroupId) ? 'hidden md:flex' : 'flex'}`}>
          <ChatSidebar 
            user={user} activeTab={tab} setActiveTab={setTab} chatHistory={chatHistory} 
            setChatId={(id) => { setChatId(id); setShowProfile(false); setActiveGroupId(null); }} 
            setRecipient={setRecipient} chatId={chatId} activeGroupId={activeGroupId} setActiveGroupId={setActiveGroupId} 
          />
        </div>

        {/* Chat Window */}
        <div className={`flex-1 h-full flex flex-col bg-transparent transition-all ${(chatId || activeGroupId) ? 'flex' : 'hidden md:flex'}`}>
          {tab === "private" ? (
            recipient ? (
              showProfile ? (
                <UserProfile recipient={recipient} user={user} onClose={() => setShowProfile(false)} />
              ) : (
                <ChatWindow 
                  user={user} 
                  currentUserData={currentUserData} 
                  recipient={recipient} 
                  chatId={chatId} 
                  setActiveCall={setActiveCall} 
                  onViewProfile={() => setShowProfile(true)} 
                  onBack={() => {setChatId(null); setRecipient(null);}} 
                />
              )
            ) : <DefaultView />
          ) : (
            activeGroupId ? (
              <GroupChat user={user} type="chat" activeGroupId={activeGroupId} setActiveGroupId={setActiveGroupId} onBack={() => setActiveGroupId(null)} />
            ) : <DefaultView />
          )}
        </div>
      </div>
    </div>
  );
};

const DefaultView = () => (
  <div className="flex-1 flex flex-col items-center justify-center opacity-[0.05] pointer-events-none select-none">
    <h1 className="text-[100px] md:text-[200px] font-black italic text-slate-900 dark:text-white uppercase -rotate-12">CHAT</h1>
  </div>
);

export default Chat;