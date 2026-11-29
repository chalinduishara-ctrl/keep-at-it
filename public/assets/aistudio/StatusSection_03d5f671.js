import React, { useState, useEffect, useRef } from 'react';
import { FaPlus, FaCircleNotch } from 'react-icons/fa';
import { db, auth } from '../firebase'; 
import { collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, doc, getDoc, where } from "firebase/firestore";
import StatusPlayer from './StatusPlayer';

const StatusSection = () => {
  const [stories, setStories] = useState([]);
  const [following, setFollowing] = useState([]);
  const [activeStatus, setActiveStatus] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!auth.currentUser) return;
    const userRef = doc(db, "users", auth.currentUser.uid);
    const unsub = onSnapshot(userRef, (doc) => {
      if (doc.exists()) setFollowing(doc.data().following || []);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!auth.currentUser) return;
    const timeLimit = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(collection(db, "stories"), where("createdAt", ">", timeLimit), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const allStories = await Promise.all(snapshot.docs.map(async (storyDoc) => {
        const data = storyDoc.data();
        if (data.userId !== auth.currentUser.uid && !following.includes(data.userId)) return null;
        const userSnap = await getDoc(doc(db, "users", data.userId));
        const userData = userSnap.exists() ? userSnap.data() : {};
        return { id: storyDoc.id, ...data, userName: userData.displayName, userPhoto: userData.photoURL };
      }));
      setStories(allStories.filter(s => s !== null));
    });
    return () => unsubscribe();
  }, [following]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !auth.currentUser) return;
    setUploading(true);
    try {
      const fileName = `${Date.now()}_${auth.currentUser.uid}_${file.name.replace(/\s/g, '_')}`;
      const uploadRes = await fetch(`https://r2-video-uploader.chalinduishara.workers.dev/?file=${fileName}`, { method: 'PUT', body: file });
      if (!uploadRes.ok) throw new Error("Upload Failed");

      await addDoc(collection(db, "stories"), {
        userId: auth.currentUser.uid,
        mediaUrl: `https://pub-98e8f6facc664485b7995e96064e6c00.r2.dev/${fileName}`,
        type: file.type.includes('video') ? 'video' : 'image',
        createdAt: serverTimestamp(),
        viewers: [],
        viewsCount: 0
      });
    } catch (err) { alert("Error uploading!"); }
    finally { setUploading(false); }
  };

  return (
    <div className="w-full h-24 flex items-center gap-5 px-6 overflow-x-auto no-scrollbar bg-white/5 backdrop-blur-xl rounded-[30px] border border-white/10">
      
      {/* Add Button */}
      <div onClick={() => fileInputRef.current.click()} className="flex flex-col items-center gap-1 cursor-pointer flex-shrink-0">
        <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center border-2 border-dashed border-pink-500/50">
          {uploading ? <FaCircleNotch className="animate-spin text-pink-500" /> : <FaPlus />}
        </div>
        <span className="text-[8px] font-black uppercase text-white/30 italic">Add</span>
        <input type="file" ref={fileInputRef} hidden onChange={handleUpload} accept="video/*,image/*" />
      </div>

      {/* Story Bubbles */}
      {stories.map(story => (
        <div key={story.id} onClick={() => setActiveStatus(story)} className="flex flex-col items-center gap-1 cursor-pointer flex-shrink-0">
          <div className="w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-pink-500 to-yellow-500 ring-2 ring-transparent hover:ring-white transition-all">
            <img src={story.userPhoto} className="w-full h-full rounded-full object-cover border-2 border-black" alt="" />
          </div>
          <span className="text-[8px] font-bold text-white/60 truncate w-14 text-center uppercase tracking-tighter italic">
            {story.userId === auth.currentUser?.uid ? "You" : story.userName.split(' ')[0]}
          </span>
        </div>
      ))}

      {/* Full Screen Player Portal */}
      {activeStatus && (
        <StatusPlayer 
            status={activeStatus} 
            onClose={() => setActiveStatus(null)} 
        />
      )}
    </div>
  );
};

export default StatusSection;
