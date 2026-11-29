import React, { useState } from 'react';
import { FaBookOpen, FaFileAlt, FaCalculator, FaMicroscope, FaGlobeAmericas, FaHistory, FaLanguage, FaLaptopCode, FaArrowLeft } from 'react-icons/fa';
import OLResourceWorkspace from './OLResourceWorkspace';

const OLStudies = () => {
  const [view, setView] = useState('main'); // main, subjects
  const [category, setCategory] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);

  const subjects = [
    { id: 'maths', name: 'Mathematics', icon: <FaCalculator />, color: 'from-blue-500 to-indigo-600' },
    { id: 'science', name: 'Science', icon: <FaMicroscope />, color: 'from-emerald-500 to-teal-600' },
    { id: 'sinhala', name: 'Sinhala', icon: <FaBookOpen />, color: 'from-orange-500 to-rose-600' },
    { id: 'english', name: 'English', icon: <FaLanguage />, color: 'from-purple-500 to-fuchsia-600' },
    { id: 'history', name: 'History', icon: <FaHistory />, color: 'from-amber-600 to-red-700' },
    { id: 'ict', name: 'ICT', icon: <FaLaptopCode />, color: 'from-slate-700 to-slate-900' },
  ];

  return (
    <div className="w-full h-full min-h-screen">
      
      {/* 1. MAIN UI (Exact like your screenshot) */}
      {view === 'main' && (
        <div className="flex flex-col items-center justify-center pt-20 animate-in fade-in duration-700">
           <h1 className="text-6xl md:text-8xl font-black text-white italic uppercase tracking-tighter mb-16">
             O/L <span className="text-orange-600">WORKSPACE</span>
           </h1>

           <div className="flex flex-wrap justify-center gap-16 md:gap-24">
              {/* STUDY NOTES BUTTON */}
              <div onClick={() => { setCategory('notes'); setView('subjects'); }} className="group cursor-pointer flex flex-col items-center gap-8">
                 <div className="w-48 h-48 md:w-64 md:h-64 bg-gradient-to-br from-orange-500 to-red-600 rounded-[50px] flex items-center justify-center text-white shadow-[0_30px_60px_rgba(234,88,12,0.3)] transition-all duration-500 group-hover:scale-105 group-hover:-translate-y-4 border border-white/20">
                    <FaBookOpen size={80} className="group-hover:rotate-6 transition-transform" />
                 </div>
                 <span className="text-xl font-black uppercase tracking-[0.5em] italic text-white/40 group-hover:text-orange-500 transition-colors">Study Notes</span>
              </div>

              {/* PAST PAPERS BUTTON */}
              <div onClick={() => { setCategory('papers'); setView('subjects'); }} className="group cursor-pointer flex flex-col items-center gap-8">
                 <div className="w-48 h-48 md:w-64 md:h-64 bg-gradient-to-br from-blue-500 to-indigo-700 rounded-[50px] flex items-center justify-center text-white shadow-[0_30px_60px_rgba(37,99,235,0.3)] transition-all duration-500 group-hover:scale-105 group-hover:-translate-y-4 border border-white/20">
                    <FaFileAlt size={80} className="group-hover:rotate-6 transition-transform" />
                 </div>
                 <span className="text-xl font-black uppercase tracking-[0.5em] italic text-white/40 group-hover:text-blue-500 transition-colors">Past Papers</span>
              </div>
           </div>
        </div>
      )}

      {/* 2. SUBJECT SELECTION */}
      {view === 'subjects' && !selectedSubject && (
        <div className="p-6 md:p-10 animate-in slide-in-from-bottom-10 duration-500">
           <button onClick={() => setView('main')} className="flex items-center gap-2 text-white/40 hover:text-white mb-10 uppercase text-[10px] font-black italic tracking-widest transition-all">
             <FaArrowLeft /> Back to Main
           </button>
           <h2 className="text-4xl md:text-6xl font-black text-white italic uppercase tracking-tighter mb-12">
             Select <span className={category === 'notes' ? 'text-orange-500' : 'text-blue-500'}>{category}</span> Subject
           </h2>
           
           <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-10">
              {subjects.map(sub => (
                <div key={sub.id} onClick={() => setSelectedSubject(sub)} className="group flex flex-col items-center gap-4 cursor-pointer">
                  <div className={`w-28 h-28 md:w-40 md:h-40 bg-gradient-to-br ${sub.color} rounded-[40px] flex items-center justify-center text-white shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-3 border border-white/10`}>
                     <span className="text-4xl md:text-6xl">{sub.icon}</span>
                  </div>
                  <span className="text-[11px] font-black uppercase text-white/50 tracking-widest italic group-hover:text-white transition-colors">{sub.name}</span>
                </div>
              ))}
           </div>
        </div>
      )}

      {/* 3. RESOURCE WORKSPACE (Individual Subject Window) */}
      {selectedSubject && (
        <OLResourceWorkspace 
          subject={selectedSubject} 
          category={category} 
          onClose={() => setSelectedSubject(null)} 
        />
      )}
    </div>
  );
};

export default OLStudies;