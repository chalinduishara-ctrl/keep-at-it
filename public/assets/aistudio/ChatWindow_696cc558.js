import React, { useState, useEffect, useRef } from "react";
import { db } from "../firebase";
import { collection, query, addDoc, onSnapshot, orderBy, serverTimestamp, doc, setDoc } from "firebase/firestore";
import { FaPaperclip, FaEllipsisV, FaPhone, FaVideo, FaPaperPlane, FaArrowLeft, FaShieldAlt } from "react-icons/fa";
import io from "socket.io-client";
import CryptoJS from "crypto-js";

const socket = io("https://backend-production-4f9e0.up.railway.app");
const ENCRYPTION_KEY = "EduX_Secret_Key_Secure_2024";

const ChatWindow = ({ user, currentUserData, recipient, chatId, onViewProfile, onBack, setActiveCall }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [liveRecipient, setLiveRecipient] = useState(null);
  const messageContainerRef = useRef(null);

  const encryptText = (text) => CryptoJS.AES.encrypt(text, ENCRYPTION_KEY + chatId).toString();
  const decryptText = (ciphertext) => {
    try {
      const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY + chatId);
      return bytes.toString(CryptoJS.enc.Utf8) || "[Encrypted]";
    } catch (err) { return "[Decryption Error]"; }
  };

  useEffect(() => {
    if (!recipient?.uid) return;
    const unsub = onSnapshot(doc(db, "users", recipient.uid), (docSnap) => {
      if (docSnap.exists()) setLiveRecipient(docSnap.data());
    });
    return () => unsub();
  }, [recipient]);

  useEffect(() => {
    if (!chatId) return;
    const q = query(collection(db, "chats", chatId, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, [chatId]);

  useEffect(() => {
    if (messageContainerRef.current) {
      messageContainerRef.current.scrollTop = messageContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !chatId || !recipient) return;

    const encryptedMessage = encryptText(newMessage);
    const msgData = { text: encryptedMessage, senderId: user.uid, createdAt: serverTimestamp(), isEncrypted: true };

    await addDoc(collection(db, "chats", chatId, "messages"), msgData);
    
    const summary = {
      lastMessage: encryptedMessage, 
      updatedAt: serverTimestamp(),
      lastSenderId: user.uid,
      isEncrypted: true,
      recipientId: recipient.uid,
      recipientName: liveRecipient?.displayName || recipient.username,
      recipientPhoto: liveRecipient?.photoURL || null,
      recipientEmail: liveRecipient?.email || recipient.email || null // Email එක මෙතනට වැදගත්
    };

    await setDoc(doc(db, "userChats", user.uid, "chats", chatId), summary, { merge: true });
    await setDoc(doc(db, "userChats", recipient.uid, "chats", chatId), {
      ...summary,
      recipientId: user.uid,
      recipientName: currentUserData?.displayName || user.displayName,
      recipientPhoto: currentUserData?.photoURL || null,
      recipientEmail: user.email 
    }, { merge: true });

    socket.emit("send_message", { ...msgData, chatId });
    setNewMessage("");
  };

  // 🖼️ Avatar Logic using Email
  const finalName = liveRecipient?.displayName || recipient.username || "User";
  const finalPhoto = liveRecipient?.photoURL || recipient.photoURL;
  const finalEmail = liveRecipient?.email || recipient.email || finalName; // Email as unique seed
  const fallbackAvatar = `https://api.dicebear.com/7.x/initials/svg?seed=${finalEmail}&backgroundColor=0ea5e9,ec4899`;

  return (
    <div className="flex flex-col h-full w-full bg-transparent overflow-hidden">
      <div className="p-4 md:px-8 flex justify-between items-center bg-white/5 backdrop-blur-3xl border-b border-white/10 shrink-0 z-10">
        <div className="flex items-center gap-3 md:gap-5">
          <button onClick={onBack} className="md:hidden p-2 text-slate-800 dark:text-white"><FaArrowLeft size={18} /></button>
          <div className="flex items-center gap-3 cursor-pointer group" onClick={onViewProfile}>
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl overflow-hidden border-2 border-white/20 bg-slate-300 shadow-md">
               <img 
                 src={finalPhoto && finalPhoto !== "" ? finalPhoto : fallbackAvatar} 
                 alt={finalName} 
                 className="w-full h-full object-cover"
                 onError={(e) => { e.target.src = fallbackAvatar; }}
               />
            </div>
            <div className="text-left overflow-hidden">
              <h3 className="font-black text-sm md:text-lg text-slate-800 dark:text-white truncate group-hover:underline">{finalName}</h3>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${liveRecipient?.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></div>
                <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest flex items-center gap-1">
                  {liveRecipient?.isOnline ? 'Online' : 'Offline'} • <FaShieldAlt size={8}/> E2EE
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-4 text-slate-600 dark:text-white/50">
          <button className="hover:text-blue-500 active:scale-90"><FaPhone size={18}/></button>
          <button className="hover:text-blue-500 active:scale-90"><FaVideo size={18}/></button>
        </div>
      </div>
      <div ref={messageContainerRef} className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 custom-scrollbar scroll-smooth">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.senderId === user.uid ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 px-6 rounded-[28px] text-sm font-bold shadow-lg ${msg.senderId === user.uid ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-tl-none border border-white/10'}`}>
              {msg.isEncrypted ? decryptText(msg.text) : msg.text}
            </div>
          </div>
        ))}
      </div>
      <div className="p-4 md:p-6 bg-transparent shrink-0">
        <form onSubmit={sendMessage} className="flex items-center gap-3 bg-white/60 dark:bg-white/10 p-2 px-5 rounded-[40px] border border-white/20 shadow-2xl backdrop-blur-2xl">
          <input type="text" placeholder="Type a secure message..." className="flex-1 bg-transparent border-none text-slate-800 dark:text-white font-bold py-3 text-sm placeholder:text-slate-400" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
          <button type="submit" disabled={!newMessage.trim()} className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xl active:scale-90 disabled:opacity-50"><FaPaperPlane size={16}/></button>
        </form>
      </div>
    </div>
  );
};

export default ChatWindow;