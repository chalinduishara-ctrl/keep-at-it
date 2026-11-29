import React, { useState, useEffect, useRef } from 'react';
import { FaPlay, FaPause, FaUndo, FaTimes, FaFire, FaTrophy, FaSync } from 'react-icons/fa';
import { db } from '../firebase'; 
import { doc, updateDoc, increment, collection, addDoc, serverTimestamp } from "firebase/firestore";

const StudyTimer = ({ user, onClose }) => {
  const INITIAL_TIME = 30 * 60; // 30 Minutes
  const [seconds, setSeconds] = useState(INITIAL_TIME);
  const [isActive, setIsActive] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  
  // 🎯 විනාඩියක් පිරුණු බව දැනගැනීමට භාවිතා කරන counter එක
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    let interval = null;
    if (isActive && seconds > 0) {
      interval = setInterval(() => {
        setSeconds((s) => s - 1);
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (seconds === 0) {
      handleComplete();
    }
    return () => clearInterval(interval);
  }, [isActive, seconds]);

  // 🎯 සෑම තත්පර 60කට වරක්ම දත්ත Database එකට යැවීම
  useEffect(() => {
    if (elapsedSeconds >= 60) {
      saveProgressToDB(1); // විනාඩි 1ක් එකතු කරන්න
      setElapsedSeconds(0); // Counter එක reset කරන්න
    }
  }, [elapsedSeconds]);

  const saveProgressToDB = async (minutesToAdd) => {
    if (!user) return;
    setIsSyncing(true);
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        totalStudyMinutes: increment(minutesToAdd),
        lastStudyTime: serverTimestamp()
      });
      console.log(`${minutesToAdd} min(s) synced to leaderboard.`);
    } catch (err) {
      console.error("Sync Error:", err);
    } finally {
      setTimeout(() => setIsSyncing(false), 2000);
    }
  };

  const handleComplete = async () => {
    setIsActive(false);
    setIsFinished(true);
    // අවසාන වශයෙන් ඉතිරි වූ තත්පර තිබේ නම් (උදා: තත්පර 30කට වඩා) එයත් සුරැකීම
    if (elapsedSeconds > 30) {
       saveProgressToDB(1);
    }
    
    if (user) {
      await addDoc(collection(db, "studySessions"), {
        userId: user.uid,
        duration: 30,
        completedAt: serverTimestamp(),
      });
    }
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sc = s % 60;
    return { m: m.toString().padStart(2, '0'), s: sc.toString().padStart(2, '0') };
  };

  const time = formatTime(seconds);
  const progress = ((INITIAL_TIME - seconds) / INITIAL_TIME) * 100;

  return (
    <div className="fixed inset-0 z-[2000000] bg-[#020617] flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in duration-500">
      
      {/* ❌ Close Button */}
      <button 
        onClick={() => {
            // වැසීමට පෙර අවසන් තත්පර කිහිපය විනාඩියකට ආසන්න නම් එය save කිරීම
            if (elapsedSeconds >= 45) saveProgressToDB(1);
            onClose();
        }}
        className="absolute top-8 right-8 w-12 h-12 rounded-2xl bg-white/5 hover:bg-rose-600 border border-white/10 flex items-center justify-center text-white transition-all active:scale-90 z-[2000001]"
      >
        <FaTimes size={20} />
      </button>

      {/* Sync Indicator */}
      {isSyncing && (
        <div className="absolute top-10 flex items-center gap-2 text-emerald-500 text-[10px] font-black uppercase tracking-widest animate-pulse">
            <FaSync className="animate-spin" /> Syncing Progress...
        </div>
      )}

      {/* Background Neon Elements */}
      <div className={`absolute w-[300px] h-[300px] md:w-[500px] md:h-[500px] rounded-full blur-[120px] transition-all duration-1000 ${isActive ? 'bg-orange-600/20' : 'bg-indigo-600/10'}`}></div>

      <div className="relative z-10 w-full max-w-lg flex flex-col items-center">
        
        {/* 🔥 Status Badge */}
        <div className="flex gap-3 mb-10">
          <div className="px-5 py-2 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-500 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2">
            <FaFire className={isActive ? "animate-pulse" : ""} /> Live Focus Mode
          </div>
        </div>

        {/* ⏲️ Digital Neon Timer Display */}
        <div className="flex items-center gap-6 md:gap-10">
           <div className="flex flex-col items-center">
              <span className="text-[100px] md:text-[160px] font-black leading-none text-white tabular-nums drop-shadow-[0_0_40px_rgba(255,255,255,0.2)]">
                {time.m}
              </span>
              <span className="text-xs font-bold text-white/20 uppercase tracking-[0.5em] mt-2">Minutes</span>
           </div>
           
           <span className="text-[80px] font-light text-white/10 -mt-10">:</span>
           
           <div className="flex flex-col items-center">
              <span className="text-[100px] md:text-[160px] font-black leading-none text-orange-500 tabular-nums drop-shadow-[0_0_40px_rgba(249,115,22,0.4)]">
                {time.s}
              </span>
              <span className="text-xs font-bold text-white/20 uppercase tracking-[0.5em] mt-2">Seconds</span>
           </div>
        </div>

        {/* 🔋 Progress Bar */}
        <div className="w-full h-2 bg-white/5 rounded-full mt-16 overflow-hidden border border-white/5 shadow-inner">
           <div 
             className="h-full bg-gradient-to-r from-orange-600 to-amber-400 transition-all duration-1000 ease-linear"
             style={{ width: `${progress}%` }}
           />
        </div>

        {/* 🎮 Controls */}
        {!isFinished ? (
          <div className="flex items-center gap-10 mt-20">
            <button 
              onClick={() => { 
                  setIsActive(false); 
                  setSeconds(INITIAL_TIME);
                  setElapsedSeconds(0);
              }}
              className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all active:scale-90"
            >
              <FaUndo size={20} />
            </button>

            <button 
              onClick={() => setIsActive(!isActive)}
              className={`w-24 h-24 rounded-[40px] flex items-center justify-center text-white transition-all duration-500 shadow-2xl active:scale-90 ${isActive ? 'bg-rose-600 ring-8 ring-rose-600/10' : 'bg-orange-600 ring-8 ring-orange-500/10'}`}
            >
              {isActive ? <FaPause size={32} /> : <FaPlay size={32} className="ml-2" />}
            </button>
            
            <div className="w-16 h-16"></div>
          </div>
        ) : (
          <div className="mt-20 flex flex-col items-center animate-bounce">
            <div className="w-20 h-20 bg-amber-500 rounded-full flex items-center justify-center text-white shadow-[0_0_40px_rgba(245,158,11,0.6)]">
               <FaTrophy size={40} />
            </div>
            <p className="text-white font-black mt-6 uppercase tracking-widest italic text-xl">Session Done!</p>
          </div>
        )}

      </div>
    </div>
  );
};

export default StudyTimer;