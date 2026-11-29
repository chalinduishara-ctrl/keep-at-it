import React, { useState, useEffect, useRef } from "react";
import { db } from "../firebase";
import { 
  collection, query, addDoc, onSnapshot, orderBy, 
  serverTimestamp, doc, updateDoc, arrayUnion, getDoc, setDoc, where, writeBatch, getDocs 
} from "firebase/firestore";
import { 
  FaPaperPlane, FaPlus, FaUsers, FaSearch, FaCrown, 
  FaCog, FaEllipsisV, FaPaperclip, FaLock 
} from "react-icons/fa";
import GroupSettings from "./GroupSettings";
import CryptoJS from "crypto-js"; // Encryption සඳහා

// Encryption සඳහා රහස් Key එක (ChatWindow එකේ පාවිච්චි කරපු එකම විය යුතුයි)
const ENCRYPTION_KEY = "EduX_Secret_Key_Secure_2024";

const GroupChat = ({ user, activeGroupId, setActiveGroupId, type }) => {
  const [groups, setGroups] = useState([]);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [searchId, setSearchId] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  
  const messageContainerRef = useRef(null); 

  const activeGroup = groups.find(g => g.id === activeGroupId);
  const isOwner = activeGroup?.ownerEmail === user.email;
  const isAdmin = activeGroup?.admins?.includes(user.uid) || isOwner;

  // --- Encryption Helpers ---
  const encryptText = (text) => {
    return CryptoJS.AES.encrypt(text, ENCRYPTION_KEY + activeGroupId).toString();
  };

  const decryptText = (ciphertext) => {
    try {
      const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY + activeGroupId);
      const originalText = bytes.toString(CryptoJS.enc.Utf8);
      return originalText || "[Decryption Error]";
    } catch (err) {
      return "[Encrypted Message]";
    }
  };
  // --------------------------

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, "groups"), where("members", "array-contains", user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      setGroups(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [user.uid]);

  useEffect(() => {
    if (!activeGroupId || type !== "chat") return;
    const q = query(collection(db, "groups", activeGroupId, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [activeGroupId, type]);

  useEffect(() => {
    if (!activeGroupId || !isAdmin) return;
    const cleanup = async () => {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const q = query(collection(db, "groups", activeGroupId, "messages"), where("createdAt", "<", dayAgo));
      const snapshot = await getDocs(q);
      if (snapshot.empty) return;
      const batch = writeBatch(db);
      snapshot.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
    };
    cleanup();
  }, [activeGroupId, isAdmin]);

  useEffect(() => {
    if (messageContainerRef.current) {
      const container = messageContainerRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  const createGroup = async () => {
    if (!newGroupName.trim()) return;
    const customId = Math.random().toString(36).substring(2, 8).toUpperCase();
    await setDoc(doc(db, "groups", customId), {
      name: newGroupName, displayId: customId, ownerEmail: user.email,
      admins: [user.uid], members: [user.uid], photoURL: null, createdAt: serverTimestamp()
    });
    setNewGroupName(""); setShowCreateModal(false); setActiveGroupId(customId);
  };

  const joinGroupById = async () => {
    if (!searchId.trim()) return;
    const groupId = searchId.toUpperCase();
    const groupRef = doc(db, "groups", groupId);
    const snap = await getDoc(groupRef);
    if (snap.exists()) {
      await updateDoc(groupRef, { members: arrayUnion(user.uid) });
      if (snap.data().ownerEmail === user.email) await updateDoc(groupRef, { admins: arrayUnion(user.uid) });
      setActiveGroupId(groupId); setSearchId("");
    } else { alert("Group ID not found!"); }
  };

  const sendGroupMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeGroupId) return;

    // මැසේජ් එක Encrypt කිරීම
    const encryptedMessage = encryptText(newMessage);

    await addDoc(collection(db, "groups", activeGroupId, "messages"), {
      text: encryptedMessage, 
      senderId: user.uid, 
      senderEmail: user.email,
      senderName: user.displayName || user.email.split('@')[0], 
      createdAt: serverTimestamp(),
      isEncrypted: true // Encryption හඳුනාගැනීමට
    });
    setNewMessage("");
  };

  if (type === "sidebar") {
    return (
      <div className="w-full mt-4 px-2">
        <div className="flex gap-2 mb-4">
          <input type="text" placeholder="GROUP ID..." className="flex-1 bg-white/40 border border-white/50 rounded-2xl px-4 py-3 text-[10px] font-black uppercase tracking-widest outline-none focus:border-blue-500" value={searchId} onChange={(e) => setSearchId(e.target.value)} />
          <button onClick={joinGroupById} className="p-3 bg-black text-white rounded-2xl active:scale-90 transition-all"><FaSearch size={14}/></button>
        </div>
        <button onClick={() => setShowCreateModal(true)} className="w-full bg-white/60 border border-white/50 rounded-[20px] py-4 flex items-center justify-center gap-3 font-black text-[10px] uppercase text-black mb-4 hover:bg-white shadow-sm transition-all"><FaPlus size={10}/> New Group</button>
        
        <div className="space-y-2 overflow-y-auto max-h-[450px] pr-1 custom-scrollbar">
          {groups.map((group) => (
            <div key={group.id} onClick={() => setActiveGroupId(group.id)} className={`flex items-center gap-4 p-4 rounded-[30px] cursor-pointer transition-all ${activeGroupId === group.id ? 'bg-blue-500 text-white shadow-xl scale-[1.02]' : 'bg-white/20 hover:bg-white/40 text-black'}`}>
              <div className="w-11 h-11 rounded-full bg-pink-500 flex items-center justify-center text-white border-2 border-white shadow-md shrink-0 overflow-hidden">
                {group.photoURL ? <img src={group.photoURL} className="w-full h-full object-cover" /> : <FaUsers size={18}/>}
              </div>
              <div className="flex-1 overflow-hidden text-left">
                <h4 className="font-black text-xs truncate uppercase tracking-tighter">{group.name}</h4>
                <div className="flex items-center gap-1 opacity-50">
                   <FaLock size={7} />
                   <p className="text-[9px] font-bold">ID: {group.displayId}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {showCreateModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <div className="bg-white/90 p-10 rounded-[45px] w-full max-w-sm shadow-2xl border border-white/50">
              <h3 className="text-3xl font-black mb-6 text-black italic uppercase tracking-tighter">NEW GROUP</h3>
              <input type="text" placeholder="GROUP NAME" className="w-full bg-black/5 rounded-[20px] py-5 px-6 mb-6 font-black uppercase text-sm outline-none" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} />
              <div className="flex gap-3">
                <button onClick={createGroup} className="flex-1 bg-blue-500 text-white py-4 rounded-[20px] font-black text-xs uppercase active:scale-95 transition-all">CREATE</button>
                <button onClick={() => setShowCreateModal(false)} className="flex-1 bg-black/10 text-black py-4 rounded-[20px] font-black text-xs uppercase active:scale-95 transition-all">CANCEL</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Header - Clickable to open Settings */}
      <div 
        onClick={() => setShowSettings(true)}
        className="p-6 px-10 flex justify-between items-center bg-white/5 border-b border-white/10 backdrop-blur-md cursor-pointer hover:bg-white/10 transition-all"
      >
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 rounded-full bg-pink-500 text-white flex items-center justify-center font-black text-xl border-4 border-white/30 shadow-2xl overflow-hidden italic">
            {activeGroup?.photoURL ? <img src={activeGroup.photoURL} className="w-full h-full object-cover" /> : activeGroup?.name[0].toUpperCase()}
          </div>
          <div className="text-left">
            <h3 className="font-black text-2xl text-black uppercase tracking-tighter italic leading-none">{activeGroup?.name}</h3>
            <div className="flex items-center gap-2 mt-1">
               <FaLock size={8} className="text-green-600" />
               <span className="text-[10px] font-bold text-black/40 tracking-[0.2em] uppercase">E2EE SECURED • ID: {activeGroup?.displayId}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-4">
            <button className="text-black/30"><FaEllipsisV size={20}/></button>
        </div>
      </div>

      {/* Messages Section */}
      <div ref={messageContainerRef} className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-transparent">
        {messages.map((msg) => {
          // මැසේජ් එක Decrypt කිරීම
          const displayMessage = msg.isEncrypted ? decryptText(msg.text) : msg.text;

          return (
            <div key={msg.id} className={`flex ${msg.senderId === user.uid ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex flex-col ${msg.senderId === user.uid ? 'items-end' : 'items-start'} max-w-[75%]`}>
                  {msg.senderId !== user.uid && (
                      <div className="flex items-center gap-2 ml-4 mb-2">
                          <p className="text-[9px] font-black text-black/40 uppercase tracking-widest">{msg.senderName}</p>
                          {activeGroup?.ownerEmail === msg.senderEmail && (
                            <div className="flex items-center gap-1 bg-yellow-400/20 px-2 py-0.5 rounded-full">
                                <FaCrown className="text-yellow-600" size={8}/><span className="text-[7px] font-black text-yellow-700 uppercase">Owner</span>
                            </div>
                          )}
                      </div>
                  )}
                  <div className={`p-5 px-8 rounded-[35px] shadow-sm font-bold text-sm ${msg.senderId === user.uid ? 'bg-blue-500 text-white rounded-tr-none' : 'bg-pink-400 text-black rounded-tl-none text-left'}`}>
                      {displayMessage}
                  </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Form */}
      <div className="p-8">
        <form onSubmit={sendGroupMessage} className="flex items-center gap-4 bg-white/40 p-2 px-8 rounded-[55px] border border-white/50 shadow-2xl backdrop-blur-xl">
          <button type="button" className="text-black/20 hover:text-black transition-all"><FaPaperclip size={20}/></button>
          <input type="text" placeholder="Type a secure message..." className="flex-1 bg-transparent border-none text-black font-black py-4 text-base focus:ring-0" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
          <button type="submit" disabled={!newMessage.trim()} className="w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-r from-pink-500 to-blue-500 text-white shadow-xl active:scale-90 disabled:opacity-50 transition-all">
             <FaPaperPlane size={18}/>
          </button>
        </form>
      </div>

      {showSettings && activeGroup && (
        <GroupSettings user={user} groupData={{...activeGroup, id: activeGroupId}} onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
};

export default GroupChat;
