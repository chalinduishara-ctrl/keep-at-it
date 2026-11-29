import React, { useState, useEffect, useRef } from 'react';
import { FaCheckSquare, FaCalendarAlt, FaTimes, FaCalculator, FaBook, FaBookOpen, FaHourglassHalf } from 'react-icons/fa';

// Components
import TodoList from './TodoList';
import Timetable from './Timetable';
import Calculator from './Calculator'; 
import OLStudies from './OLStudies';
import ALStudies from './ALStudies';
import StudyTimer from './StudyTimer'; 

// Ads
import TodoAd from './ads/TodoAd';
import TimetableAd from './ads/TimetableAd';
import CalculatorAd from './ads/CalculatorAd';

const Dashboard = ({ user }) => {
  const [activeApp, setActiveApp] = useState(null);
  const username = user?.email ? user.email.split('@')[0] : "User";
  const scrollRef = useRef(null);

  useEffect(() => {
    if (activeApp && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeApp]);

  return (
    <div className="w-full h-full relative flex flex-col overflow-hidden">
      
      {/* 🎯 STUDY TIMER - FULL SCREEN OVERLAY */}
      {activeApp === 'timer' && (
        <StudyTimer 
          user={user} 
          onClose={() => setActiveApp(null)} 
        />
      )}

      {/* 🚀 OTHER APPS OVERLAY */}
      {activeApp && activeApp !== 'timer' && (
        <div className="fixed inset-0 z-[1000000] bg-[#020617] flex flex-col animate-in fade-in duration-300">
           <div className="w-full p-2 md:px-8 md:py-4 flex flex-col md:flex-row justify-between items-center border-b border-white/10 bg-black/80 backdrop-blur-2xl shrink-0 gap-2">
              <div className="w-full md:w-auto flex justify-between items-center px-2">
                 <div className="flex items-center gap-3">
                    <div className={`p-2 md:p-3 rounded-xl shadow-lg ${
                       activeApp === 'todo' ? 'bg-blue-600' : 
                       activeApp === 'timetable' ? 'bg-pink-600' : 
                       activeApp === 'calculator' ? 'bg-emerald-600' :
                       activeApp === 'ol' ? 'bg-orange-600' : 'bg-purple-600'
                    }`}>
                       {activeApp === 'todo' && <FaCheckSquare className="text-white text-lg" />}
                       {activeApp === 'timetable' && <FaCalendarAlt className="text-white text-lg" />}
                       {activeApp === 'calculator' && <FaCalculator className="text-white text-lg" />}
                       {activeApp === 'ol' && <FaBook className="text-white text-lg" />}
                       {activeApp === 'al' && <FaBookOpen className="text-white text-lg" />}
                    </div>
                    <h3 className="text-white font-black text-[10px] md:text-sm uppercase tracking-widest italic leading-none">
                       {activeApp === 'ol' ? 'O/L Workspace' : activeApp === 'al' ? 'A/L Workspace' : activeApp}
                    </h3>
                 </div>
                 <button onClick={() => setActiveApp(null)} className="md:hidden bg-rose-600 text-white p-2 rounded-xl active:scale-90"><FaTimes size={18} /></button>
              </div>

              <div className="flex-1 flex justify-center items-center min-w-[320px] min-h-[50px] py-1">
                 <div className="w-[320px] h-[50px] overflow-hidden flex justify-center items-center">
                    {(activeApp === 'todo' || activeApp === 'ol' || activeApp === 'al') && <TodoAd />}
                    {activeApp === 'timetable' && <TimetableAd />}
                    {activeApp === 'calculator' && <CalculatorAd />}
                 </div>
              </div>

              <button onClick={() => setActiveApp(null)} className="hidden md:flex items-center gap-3 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2 rounded-xl transition-all shadow-xl active:scale-90 shrink-0 uppercase text-[10px] font-black">
                Exit Workspace <FaTimes size={18} />
              </button>
           </div>

           <div ref={scrollRef} className="flex-1 w-full overflow-y-auto custom-scrollbar bg-[#0f172a]">
              <div className="w-full min-h-full p-4 md:p-10 max-w-[1500px] mx-auto pb-24 text-white">
                 {activeApp === 'todo' && <TodoList user={user} />}
                 {activeApp === 'timetable' && <Timetable user={user} />}
                 {activeApp === 'calculator' && <Calculator user={user} />}
                 {activeApp === 'ol' && <OLStudies />}
                 {activeApp === 'al' && <ALStudies />}
              </div>
           </div>
        </div>
      )}

      {/* 🏠 MAIN GRID VIEW */}
      <div className="w-full h-full flex flex-col">
        <div className="p-6 lg:p-10 pb-4">
          <header>
            <h1 className="text-4xl lg:text-7xl font-black text-slate-900 dark:text-white italic tracking-tighter uppercase leading-none">EduX Workspace</h1>
            <p className="text-pink-600 dark:text-pink-400 font-bold text-[11px] uppercase tracking-[0.3em] mt-3 opacity-90">Welcome Back, {username} 🎯</p>
          </header>
        </div>

        <div className="flex-1 p-6 lg:p-10 flex flex-wrap gap-8 lg:gap-14 items-start justify-center lg:justify-start overflow-y-auto custom-scrollbar pb-20">
          
          <div onClick={() => setActiveApp('todo')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-blue-500 to-indigo-700 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20"><FaCheckSquare size={40} /></div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-blue-500">Tasks</span>
          </div>

          {/* ⏲️ TIMER BUTTON */}
          <div onClick={() => setActiveApp('timer')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-amber-400 to-orange-600 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20 overflow-hidden relative">
               <div className="absolute inset-0 bg-white/10 animate-pulse opacity-0 group-hover:opacity-100 transition-opacity"></div>
               <FaHourglassHalf size={40} />
            </div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-orange-500">Focus Timer</span>
          </div>

          <div onClick={() => setActiveApp('ol')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-orange-400 to-red-600 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20"><FaBook size={40} /></div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-orange-500">O/L Studies</span>
          </div>

          <div onClick={() => setActiveApp('al')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-purple-500 to-fuchsia-800 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20"><FaBookOpen size={40} /></div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-purple-500">A/L Studies</span>
          </div>

          <div onClick={() => setActiveApp('timetable')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-pink-500 to-rose-700 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20"><FaCalendarAlt size={40} /></div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-pink-500">Schedule</span>
          </div>

          <div onClick={() => setActiveApp('calculator')} className="group flex flex-col items-center gap-4 cursor-pointer">
            <div className="w-24 h-24 lg:w-32 lg:h-32 bg-gradient-to-br from-emerald-500 to-teal-700 rounded-[35px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-2 border border-white/20"><FaCalculator size={40} /></div>
            <span className="text-[11px] font-black uppercase text-slate-800 dark:text-white/60 tracking-widest italic group-hover:text-emerald-500">Calculator</span>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;