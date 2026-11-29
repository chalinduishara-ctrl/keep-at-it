import React from 'react';
import { db } from "../firebase"; 
import { doc, updateDoc, addDoc, collection, serverTimestamp, deleteDoc } from "firebase/firestore";
import { FaTimes, FaCheck, FaTrash } from 'react-icons/fa';

const Notification = ({ data, onAccept, onDecline, onClose }) => {

  // 1. Reshare Request එක Approve කිරීම (Yes)
  const approveReshare = async () => {
    try {
      // Notification එක 'approved' ලෙස update කිරීම
      await updateDoc(doc(db, "notifications", data.id), { 
        status: "approved",
        isApproved: "yes" 
      });

      // Status එක Request කරපු කෙනාගේ නමින් අලුතින් 'stories' collection එකට එකතු කිරීම
      await addDoc(collection(db, "stories"), {
        userId: data.fromId, // Request කළ පුද්ගලයා
        mediaUrl: data.mediaUrl,
        type: data.mediaType,
        createdAt: serverTimestamp(),
        isReshared: true,
        originalOwnerId: data.toId, // මුල් අයිතිකරු
        originalOwnerName: data.toName || "Original Owner",
        viewers: [],
        viewsCount: 0
      });

      alert("Reshare approved successfully!");
      if (onAccept) onAccept(); // UI එකෙන් notification එක අයින් කිරීමට
    } catch (err) {
      console.error("Error approving reshare:", err);
      alert("Something went wrong!");
    }
  };

  // 2. Reshare Request එක Decline කිරීම (No)
  const declineReshare = async () => {
    try {
      await updateDoc(doc(db, "notifications", data.id), { 
        status: "declined",
        isApproved: "no" 
      });
      alert("Reshare request declined.");
      if (onDecline) onDecline();
    } catch (err) {
      console.error(err);
    }
  };

  // 3. Notification එක මකා දැමීම (සාමාන්‍ය Notification එකක් නම්)
  const deleteNotification = async () => {
    try {
      await deleteDoc(doc(db, "notifications", data.id));
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="relative w-full bg-white/10 backdrop-blur-3xl p-5 md:p-6 rounded-[30px] md:rounded-[40px] border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex flex-col gap-4 animate-in slide-in-from-top duration-500">
      
      {/* Close Button (X) */}
      <button 
        onClick={onClose}
        className="absolute top-4 right-4 text-white/20 hover:text-white transition-colors"
      >
        <FaTimes size={16} />
      </button>

      {/* Header: User Info */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-gradient-to-tr from-pink-500 to-yellow-500 p-0.5">
            <div className="w-full h-full rounded-full bg-black flex items-center justify-center text-white font-black italic text-lg overflow-hidden">
              {data.fromPhoto ? (
                <img src={data.fromPhoto} alt="" className="w-full h-full object-cover" />
              ) : (
                <span>{data.fromName ? data.fromName[0] : "?"}</span>
              )}
            </div>
          </div>
          {/* Status Icon */}
          <div className="absolute -bottom-1 -right-1 bg-pink-600 w-5 h-5 rounded-full flex items-center justify-center border-2 border-black shadow-lg">
             <FaCheck size={8} className="text-white" />
          </div>
        </div>

        <div className="text-left flex-1">
          <h4 className="text-sm md:text-base font-black text-white italic leading-tight">
            {data.fromName}
          </h4>
          <p className="text-[10px] md:text-[11px] text-white/50 font-bold uppercase tracking-widest mt-0.5">
            {data.type === "reshare_request" ? "Sent a Reshare Request" : data.message}
          </p>
        </div>
      </div>

      {/* Content: මැසේජ් එක හෝ Request එකට අදාළ Buttons */}
      {data.type === "reshare_request" ? (
        <div className="flex gap-3 mt-2">
          <button 
            onClick={approveReshare} 
            className="flex-1 bg-pink-600 hover:bg-pink-700 text-white py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all active:scale-95 shadow-lg shadow-pink-600/20"
          >
            Approve (Yes)
          </button>
          <button 
            onClick={declineReshare} 
            className="flex-1 bg-white/5 hover:bg-white/10 text-white py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all border border-white/10 active:scale-95"
          >
            Decline (No)
          </button>
        </div>
      ) : (
        <div className="flex justify-end mt-2">
          <button 
            onClick={deleteNotification}
            className="text-[10px] font-black text-white/30 hover:text-rose-500 uppercase tracking-widest flex items-center gap-2 transition-colors"
          >
            <FaTrash size={10} /> Dismiss
          </button>
        </div>
      )}

      {/* 24H Indicator */}
      <div className="absolute bottom-4 right-6 pointer-events-none">
        <span className="text-[8px] font-black text-white/10 uppercase italic">EduX Secury</span>
      </div>
    </div>
  );
};

export default Notification;
