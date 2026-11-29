import React, { useState, useEffect, useRef } from 'react';
import { FaHeart, FaComment, FaShare, FaEllipsisH, FaImage, FaPaperPlane, FaTrash, FaRegHeart, FaClock } from 'react-icons/fa';
import { db, auth } from '../firebase';
import { 
  collection, addDoc, serverTimestamp, onSnapshot, query, orderBy, 
  doc, updateDoc, arrayUnion, arrayRemove, deleteDoc, where, getDocs, writeBatch 
} from "firebase/firestore";
import UserProfile from './UserProfile';

const SocialFeed = ({ user }) => {
  const [posts, setPosts] = useState([]);
  const [postText, setPostText] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const fileInputRef = useRef(null);

  const WORKER_URL = "https://r2-video-uploader.chalinduishara.workers.dev";
  const R2_DOMAIN = "https://pub-98e8f6facc664485b7995e96064e6c00.r2.dev";

  // --- TIME AGO FUNCTION ---
  const getTimeAgo = (timestamp) => {
    if (!timestamp) return "Just now";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return "Just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + "m ago";
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + "h ago";
    return Math.floor(hours / 24) + "d ago";
  };

  // 1. පැය 24කට වඩා පැරණි පෝස්ට් පිරිසිදු කිරීම (Auto-delete Cleanup)
  useEffect(() => {
    const cleanupOldPosts = async () => {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const q = query(collection(db, "posts"), where("createdAt", "<", dayAgo));
      const snapshot = await getDocs(q);
      
      if (!snapshot.empty) {
        const batch = writeBatch(db);
        snapshot.docs.forEach((d) => {
          const data = d.data();
          if (data.imageName) {
            fetch(`${WORKER_URL}/?file=${data.imageName}`, { method: 'DELETE' }).catch(e => console.log(e));
          }
          batch.delete(d.ref);
        });
        await batch.commit();
      }
    };
    cleanupOldPosts();
  }, []);

  // 2. Real-time Posts ලබා ගැනීම
  useEffect(() => {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(db, "posts"), 
      where("createdAt", ">", dayAgo),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, []);

  // 3. Post එකක් Create කිරීම
  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postText.trim() && !imageFile) return;
    if (!user) return; // User නැතිනම් නවත්වන්න

    setUploading(true);
    try {
      let imageUrl = null;
      let imageName = null;

      if (imageFile) {
        imageName = `${Date.now()}_${user.uid}_${imageFile.name.replace(/\s/g, '_')}`;
        await fetch(`${WORKER_URL}/?file=${imageName}`, {
          method: 'PUT',
          body: imageFile
        });
        imageUrl = `${R2_DOMAIN}/${imageName}`;
      }

      await addDoc(collection(db, "posts"), {
        text: postText,
        imageUrl: imageUrl,
        imageName: imageName,
        userId: user.uid,
        userName: user.displayName || user.email?.split('@')[0],
        userPhoto: user.photoURL,
        likes: [],
        createdAt: serverTimestamp(),
      });

      setPostText("");
      setImageFile(null);
    } catch (err) {
      console.error(err);
      alert("Post failed!");
    } finally {
      setUploading(false);
    }
  };

  // User තවම ලැබී නැතිනම් Loading එකක් පෙන්වන්න
  if (!user) return <div className="p-10 text-center opacity-20 italic">Initializing Feed...</div>;

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-6 pb-32">
      
      {/* --- CREATE POST CARD --- */}
      <div className="bg-white/10 backdrop-blur-3xl rounded-[35px] border border-white/20 p-6 shadow-2xl">
         <div className="flex gap-4 items-start">
            <img 
              src={user?.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.uid}`} 
              className="w-12 h-12 rounded-2xl border-2 border-white/20 object-cover" 
              alt="" 
            />
            <div className="flex-1 flex flex-col gap-3">
               <textarea 
                 value={postText}
                 onChange={(e) => setPostText(e.target.value)}
                 placeholder={`What's on your mind, ${user?.displayName?.split(' ')[0] || 'friend'}?`} 
                 className="w-full bg-white/5 border-none rounded-2xl px-5 py-4 text-sm font-bold text-white placeholder:text-white/20 outline-none focus:ring-2 focus:ring-pink-500/50 transition-all resize-none h-24"
               />
               
               {imageFile && (
                 <div className="relative w-full h-48 rounded-2xl overflow-hidden border border-white/10">
                    <img src={URL.createObjectURL(imageFile)} className="w-full h-full object-cover" alt="" />
                    <button onClick={() => setImageFile(null)} className="absolute top-2 right-2 bg-rose-600 p-2 rounded-full text-white shadow-xl"><FaTrash size={12}/></button>
                 </div>
               )}

               <div className="flex justify-between items-center mt-2">
                  <button onClick={() => fileInputRef.current.click()} className="flex items-center gap-2 text-white/40 hover:text-pink-500 transition-colors font-black text-[10px] uppercase tracking-widest">
                    <FaImage size={20} /> Add Photo
                  </button>
                  <input type="file" ref={fileInputRef} hidden onChange={(e) => setImageFile(e.target.files[0])} accept="image/*" />
                  
                  <button 
                    onClick={handleCreatePost}
                    disabled={uploading || (!postText.trim() && !imageFile)}
                    className="bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white px-8 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all shadow-xl active:scale-95 flex items-center gap-2"
                  >
                    {uploading ? "Uploading..." : <><FaPaperPlane /> Post</>}
                  </button>
               </div>
            </div>
         </div>
      </div>

      {/* --- FEED POSTS --- */}
      <div className="flex flex-col gap-8">
        {posts.map((post) => (
          <PostCard 
            key={post.id} 
            post={post} 
            currentUser={user} 
            getTimeAgo={getTimeAgo}
            onProfileClick={(uid) => setSelectedUser({uid})} 
          />
        ))}
        {posts.length === 0 && (
          <div className="py-20 text-center opacity-20 text-xs font-black uppercase tracking-[0.5em]">No recent updates (24H Feed is empty)</div>
        )}
      </div>

      {/* Full-Screen Profile Portal */}
      {selectedUser && (
        <UserProfile recipient={selectedUser} user={user} onClose={() => setSelectedUser(null)} />
      )}
    </div>
  );
};

// --- POST CARD COMPONENT ---
const PostCard = ({ post, currentUser, getTimeAgo, onProfileClick }) => {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState([]);

  useEffect(() => {
    const q = query(collection(db, "posts", post.id, "comments"), orderBy("createdAt", "asc"));
    return onSnapshot(q, (snap) => {
      setComments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
  }, [post.id]);

  const handleLike = async () => {
    const postRef = doc(db, "posts", post.id);
    const isLiked = post.likes?.includes(currentUser?.uid);
    await updateDoc(postRef, {
      likes: isLiked ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid)
    });
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !currentUser) return;
    await addDoc(collection(db, "posts", post.id, "comments"), {
      text: commentText,
      userId: currentUser.uid,
      userName: currentUser.displayName || currentUser.email?.split('@')[0],
      userPhoto: currentUser.photoURL,
      createdAt: serverTimestamp(),
    });
    setCommentText("");
  };

  return (
    <div className="bg-white/5 backdrop-blur-3xl rounded-[40px] border border-white/10 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom duration-500">
      <div className="p-6 flex justify-between items-center">
        <div className="flex items-center gap-4 cursor-pointer group" onClick={() => onProfileClick(post.userId)}>
          <img src={post.userPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${post.userId}`} className="w-10 h-10 rounded-xl border border-white/10 group-hover:scale-110 transition-transform" alt="" />
          <div>
            <p className="text-xs font-black text-white uppercase italic group-hover:text-pink-500 transition-colors">{post.userName}</p>
            <div className="flex items-center gap-2 text-[8px] font-bold text-white/20 uppercase mt-0.5">
               <FaClock /> {getTimeAgo(post.createdAt)}
            </div>
          </div>
        </div>
        <FaEllipsisH className="text-white/20 cursor-pointer" />
      </div>

      <div className="px-8 pb-4 text-sm font-medium text-white/80 leading-relaxed italic">
        {post.text}
      </div>

      {post.imageUrl && (
        <div className="mx-4 mb-2 rounded-[30px] overflow-hidden border border-white/5 bg-black/20">
          <img src={post.imageUrl} className="w-full max-h-[550px] object-cover hover:scale-105 transition-transform duration-700" alt="" />
        </div>
      )}

      <div className="p-6 flex justify-between border-b border-white/5 bg-white/[0.02]">
        <div className="flex gap-8">
          <button onClick={handleLike} className="flex items-center gap-2 active:scale-90 transition-all">
            {post.likes?.includes(currentUser?.uid) ? <FaHeart className="text-pink-500" /> : <FaRegHeart className="text-white/20" />}
            <span className="text-[10px] font-black text-white">{post.likes?.length || 0}</span>
          </button>
          <button onClick={() => setShowComments(!showComments)} className="flex items-center gap-2 text-white/20 hover:text-blue-500 transition-all active:scale-90">
            <FaComment />
            <span className="text-[10px] font-black text-white">{comments.length}</span>
          </button>
        </div>
        <FaShare className="text-white/10 hover:text-white cursor-pointer transition-colors" />
      </div>

      {showComments && (
        <div className="bg-black/30 p-6 space-y-4 animate-in slide-in-from-top duration-300">
          <div className="space-y-4 max-h-60 overflow-y-auto custom-scrollbar px-2">
            {comments.map(c => (
              <div key={c.id} className="flex gap-3 items-start">
                <img src={c.userPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${c.userId}`} className="w-7 h-7 rounded-lg" alt="" />
                <div className="bg-white/5 rounded-2xl px-4 py-2 flex-1 border border-white/5">
                  <p className="text-[8px] font-black text-pink-500 uppercase italic">{c.userName}</p>
                  <p className="text-[11px] text-white/80">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Say something..." className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-pink-500" />
            <button type="submit" className="bg-blue-600 px-4 rounded-xl text-[9px] font-black uppercase text-white">Send</button>
          </form>
        </div>
      )}
    </div>
  );
};

export default SocialFeed;
