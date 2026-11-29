import React, { useState } from 'react';
import StatusSection from './StatusSection';
import SocialFeed from './SocialFeed';
import UserRecommendations from './UserRecommendations';
import { FaLayerGroup, FaRss, FaUserPlus } from 'react-icons/fa';

const SocialNetwork = ({ user }) => {
  // Mobile එකේදී පෙන්විය යුතු කොටස පාලනය කිරීමට (Default: feed)
  const [activeSubTab, setActiveSubTab] = useState('feed');

  // User තවම load වී නැතිනම් (Safety Check)
  if (!user) return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="w-full h-full flex flex-col gap-6 animate-in fade-in duration-700 overflow-hidden relative">
      
      {/* 1. Header Area */}
      <div className="flex justify-between items-center px-4 md:px-2 shrink-0">
        <div>
          <h2 className="text-3xl lg:text-5xl font-black italic text-white tracking-tighter uppercase leading-none drop-shadow-lg">
            Social Hub
          </h2>
          <p className="text-[10px] font-black text-pink-500 uppercase tracking-[0.4em] mt-2 opacity-80 italic">
            Network • Connect • Explore
          </p>
        </div>
      </div>

      {/* 2. Mobile Tab Selector (Mobile එකේදී පමණක් පෙනේ) */}
      <div className="flex lg:hidden bg-white/10 backdrop-blur-3xl p-2 rounded-[30px] border border-white/20 shadow-xl justify-between items-center z-[50] mx-4">
        <button 
          onClick={() => setActiveSubTab('status')}
          className={`flex-1 py-3 rounded-[22px] flex flex-col items-center gap-1 transition-all duration-300 ${activeSubTab === 'status' ? 'bg-pink-600 shadow-lg text-white scale-105' : 'text-white/40'}`}
        >
          <FaLayerGroup size={16} />
          <span className="text-[8px] font-black uppercase tracking-widest">Stories</span>
        </button>
        <button 
          onClick={() => setActiveSubTab('feed')}
          className={`flex-1 py-3 rounded-[22px] flex flex-col items-center gap-1 transition-all duration-300 ${activeSubTab === 'feed' ? 'bg-blue-600 shadow-lg text-white scale-105' : 'text-white/40'}`}
        >
          <FaRss size={16} />
          <span className="text-[8px] font-black uppercase tracking-widest">Feed</span>
        </button>
        <button 
          onClick={() => setActiveSubTab('explore')}
          className={`flex-1 py-3 rounded-[22px] flex flex-col items-center gap-1 transition-all duration-300 ${activeSubTab === 'explore' ? 'bg-purple-600 shadow-lg text-white scale-105' : 'text-white/40'}`}
        >
          <FaUserPlus size={16} />
          <span className="text-[8px] font-black uppercase tracking-widest">Explore</span>
        </button>
      </div>

      {/* 3. Main Content Area */}
      <div className="flex-1 grid grid-cols-12 gap-6 overflow-hidden relative px-2 md:px-0">
        
        {/* --- LEFT SIDE: Status & Feed (9 Columns on PC) --- */}
        <div className={`col-span-12 lg:col-span-9 flex flex-col gap-6 h-full overflow-hidden ${activeSubTab === 'explore' ? 'hidden lg:flex' : 'flex'}`}>
          
          {/* Bubble 1: Status Section (Stories) */}
          <div className={`h-[140px] md:h-[160px] shrink-0 ${activeSubTab === 'status' ? 'block' : 'hidden lg:block'}`}>
             <div className="h-full bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[40px] shadow-2xl overflow-hidden transition-all duration-500 hover:bg-white/10">
                <StatusSection user={user} />
             </div>
          </div>

          {/* Bubble 2: Social Feed */}
          <div className={`flex-1 overflow-y-auto no-scrollbar pb-10 ${activeSubTab === 'feed' ? 'block' : 'hidden lg:block'}`}>
             <div className="bg-transparent rounded-[50px]">
                <SocialFeed user={user} />
             </div>
          </div>

        </div>

        {/* --- RIGHT SIDE: Recommendations (3 Columns on PC) --- */}
        <div className={`col-span-12 lg:col-span-3 h-full pb-10 lg:pb-0 ${activeSubTab === 'explore' ? 'block' : 'hidden lg:block'}`}>
           <div className="h-full bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[45px] md:rounded-[55px] shadow-2xl overflow-hidden transition-all duration-500 hover:border-pink-500/20">
              <UserRecommendations user={user} />
           </div>
        </div>

      </div>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        
        /* Smooth scale animation for bubbles */
        @keyframes fadeInScale {
          from { opacity: 0; transform: scale(0.98); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-feed { animation: fadeInScale 0.5s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default SocialNetwork;
