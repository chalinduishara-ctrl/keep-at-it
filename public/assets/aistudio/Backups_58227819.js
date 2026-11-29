import React, { useState } from 'react';
import HeaderAd from './HeaderAd'; // HeaderAd එක පාවිච්චි කරන ලදී
import Downloader from './Downloader';
import { FaCloudDownloadAlt, FaCloud } from 'react-icons/fa';

const Backups = () => {
  const [isDownloaderOpen, setIsDownloaderOpen] = useState(false);

  return (
    <div className="w-full h-full flex flex-col relative overflow-hidden bg-transparent">
      
      {/* 🎯 TOP BAR - Glass Look */}
      <div className="w-full p-3 md:px-8 flex flex-col md:flex-row justify-between items-center bg-white/10 backdrop-blur-2xl border-b border-white/20 sticky top-0 z-20 gap-3">
         <div className="flex items-center gap-3 shrink-0">
            <div className="p-2 bg-blue-500 rounded-xl shadow-lg">
               <FaCloud className="text-white text-xl" />
            </div>
            <h2 className="text-white font-black text-lg uppercase italic tracking-tighter">Backups</h2>
         </div>

         {/* Ad in Top Bar */}
         <div className="flex-1 flex justify-center min-w-[320px]">
            <HeaderAd />
         </div>

         <div className="hidden md:block w-[100px]"></div> {/* Spacer */}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 md:p-20 flex flex-col items-center justify-center text-center overflow-y-auto">
        <div className="w-32 h-32 bg-white/5 backdrop-blur-3xl rounded-[40px] border border-white/10 flex items-center justify-center mb-8 shadow-2xl">
           <span className="text-6xl animate-pulse">☁️</span>
        </div>
        
        <h2 className="text-4xl md:text-6xl font-black italic uppercase tracking-tighter text-white">Cloud Sync</h2>
        <p className="font-bold text-[10px] md:text-xs uppercase tracking-[0.4em] mt-4 text-pink-500 opacity-80">
          Syncing Feature Coming Soon
        </p>

        {/* 📥 Downloader Button */}
        <button 
          onClick={() => setIsDownloaderOpen(true)}
          className="mt-10 group flex items-center gap-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white px-8 py-4 rounded-[25px] transition-all shadow-2xl active:scale-95 border border-white/20"
        >
          <FaCloudDownloadAlt size={24} />
          <span className="font-black uppercase tracking-widest text-xs">Open Downloader</span>
        </button>
      </div>

      {/* 📺 Downloader Overlay Window */}
      {isDownloaderOpen && (
        <Downloader onClose={() => setIsDownloaderOpen(false)} />
      )}
    </div>
  );
};

export default Backups;