import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom'; // Portal සඳහා අවශ්‍යයි
import { FaPlay, FaPause, FaVolumeUp, FaVolumeMute, FaTimes, FaEye, FaShare } from 'react-icons/fa';
import { db, auth } from '../firebase';
import { doc, updateDoc, arrayUnion, serverTimestamp, addDoc, collection } from "firebase/firestore";

const StatusPlayer = ({ status, onClose }) => {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const progressInterval = useRef(null);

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

  useEffect(() => {
    if (status.userId !== auth.currentUser?.uid) {
      updateDoc(doc(db, "stories", status.id), { viewers: arrayUnion(auth.currentUser.uid) });
    }
  }, [status.id]);

  useEffect(() => {
    if (!isPlaying) { clearInterval(progressInterval.current); return; }
    if (status.type === 'image') {
      progressInterval.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) { clearInterval(progressInterval.current); onClose(); return 100; }
          return prev + (100 / 150);
        });
      }, 100);
    }
    return () => clearInterval(progressInterval.current);
  }, [isPlaying, onClose]);

  const togglePlay = () => {
    if (status.type === 'video' && videoRef.current) isPlaying ? videoRef.current.pause() : videoRef.current.play();
    setIsPlaying(!isPlaying);
  };

  const handleReshare = async (e) => {
    e.stopPropagation(); // Video එක play/pause වීම වැලැක්වීමට
    if (status.userId === auth.currentUser?.uid) return;
    try {
      await addDoc(collection(db, "notifications"), {
        type: "reshare_request",
        fromId: auth.currentUser.uid,
        fromName: auth.currentUser.displayName || "User",
        toId: status.userId,
        statusId: status.id,
        mediaUrl: status.mediaUrl,
        mediaType: status.type,
        message: "wants to reshare your status.",
        isApproved: "pending",
        createdAt: serverTimestamp(),
      });
      alert("Reshare request sent to owner! 🚀");
    } catch (err) { alert("Error sending request"); }
  };

  // --- PORTAL UI START ---
  const playerUI = (
    <div className="fixed inset-0 z-[999999] bg-black/95 flex flex-col items-center justify-center animate-in fade-in duration-300">
      
      {/* Top Controls */}
      <div className="absolute top-0 w-full p-6 bg-gradient-to-b from-black to-transparent z-[1000001]">
        <div className="w-full h-[3px] bg-white/20 rounded-full overflow-hidden mb-6">
          <div className="h-full bg-white transition-all duration-100 ease-linear" style={{ width: `${progress}%` }}></div>
        </div>

        <div className="flex justify-between items-center px-4">
          <div className="flex items-center gap-4">
            <img src={status.userPhoto} className="w-12 h-12 rounded-full border-2 border-white/20 object-cover" alt="" />
            <div className="text-left">
              <h4 className="text-base font-black text-white italic tracking-tight uppercase">
                {status.userId === auth.currentUser?.uid ? "You" : status.userName}
              </h4>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">{getTimeAgo(status.createdAt)}</p>
            </div>
          </div>

          <div className="flex items-center gap-8 text-white/80">
            <button onClick={togglePlay} className="hover:text-white transition-transform active:scale-90">
                {isPlaying ? <FaPause size={22}/> : <FaPlay size={22}/>}
            </button>
            <button onClick={() => setIsMuted(!isMuted)} className="hover:text-white transition-transform active:scale-90">
                {isMuted ? <FaVolumeMute size={24}/> : <FaVolumeUp size={24}/>}
            </button>
            
            {/* DIRECT RESHARE ARROW */}
            <button 
              onClick={handleReshare} 
              className="text-white/40 hover:text-pink-500 transition-all active:scale-125"
              title="Reshare Request"
            >
              <FaShare size={24}/>
            </button>
            
            <button onClick={onClose} className="ml-4 bg-white/10 hover:bg-rose-600 p-2.5 rounded-full transition-all">
                <FaTimes size={24}/>
            </button>
          </div>
        </div>
      </div>

      {/* Media Content */}
      <div className="w-full h-full flex items-center justify-center" onClick={togglePlay}>
        {status.type === 'video' ? (
          <video 
            ref={videoRef}
            src={status.mediaUrl} 
            autoPlay 
            muted={isMuted}
            playsInline
            onTimeUpdate={() => setProgress((videoRef.current.currentTime/videoRef.current.duration)*100)}
            onEnded={onClose}
            className="max-h-[90vh] max-w-full object-contain shadow-2xl rounded-lg"
          />
        ) : (
          <img src={status.mediaUrl} className="max-h-[90vh] max-w-full object-contain shadow-2xl rounded-lg" alt="" />
        )}
      </div>

      {/* Bottom Views */}
      <div className="absolute bottom-10 flex flex-col items-center gap-2 text-white/30 animate-pulse">
        <FaEye size={24} />
        <span className="text-xs font-black uppercase tracking-[0.5em]">{status.viewers?.length || 0} VIEWS</span>
      </div>
    </div>
  );

  // ReactDOM.createPortal භාවිතා කර මුළු screen එකටම අදාළ body එකට render කරයි
  return ReactDOM.createPortal(playerUI, document.body);
};

export default StatusPlayer;
