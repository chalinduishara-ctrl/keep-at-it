import React from 'react';
import { FaShieldAlt, FaGlobeAmericas, FaDatabase, FaGraduationCap } from 'react-icons/fa'; 

const Sidebar = ({ activeTab, setActiveTab, user }) => {
  const isAdmin = user?.email === 'chalinduishara@gmail.com';

  const menus = [
    // Dashboard වෙනුවට EduX
    { id: 'edux', label: 'EduX', icon: <FaGraduationCap className="w-5 h-5 md:w-6 md:h-6" /> },
    
    { id: 'chat', label: 'Chat', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 md:w-6 md:h-6"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg> },
    
    { id: 'profile', label: 'Profile', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 md:w-6 md:h-6"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg> },
    
    // අලුතින් එකතු කළ Backups
    { id: 'backups', label: 'Backups', icon: <FaDatabase className="w-5 h-5 md:w-6 md:h-6" /> },
    
    { id: 'settings', label: 'Settings', icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 md:w-6 md:h-6"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg> },
    
    { id: 'social', label: 'Social', icon: <FaGlobeAmericas className="w-5 h-5 md:w-6 md:h-6" /> }
  ];

  if (isAdmin) {
    menus.push({ id: 'adminpanel', label: 'Admin', icon: <FaShieldAlt className="w-5 h-5 md:w-6 md:h-6" /> });
  }

  return (
    <div className="fixed bottom-0 left-0 w-full h-auto md:relative md:h-[95vh] md:w-[90px] flex flex-row md:flex-col gap-4 z-[999] md:ml-4 md:my-[2.5vh]">
      
      <aside className="relative flex-1 bg-white/10 backdrop-blur-3xl border-t md:border border-white/30 rounded-t-[30px] md:rounded-[45px] shadow-2xl flex flex-row md:flex-col items-center justify-around md:justify-start md:py-10 py-3 w-full">
        
        <div className="absolute inset-0 pointer-events-none opacity-10 rounded-[45px] hidden md:block" 
             style={{ backgroundImage: `radial-gradient(circle, #fff 1px, transparent 1px)`, backgroundSize: '15px 15px' }}>
        </div>

        <nav className="flex flex-row md:flex-col gap-2 md:gap-8 relative z-20 w-full md:w-auto justify-around md:justify-center px-4 md:px-0">
          {menus.map((m) => (
            <div key={m.id} className="relative group flex items-center justify-center">
              
              <div className="absolute hidden md:flex left-[80px] px-5 py-2.5 bg-white/90 backdrop-blur-3xl text-slate-800 text-[11px] font-black uppercase tracking-widest rounded-[20px] shadow-2xl opacity-0 -translate-x-5 pointer-events-none transition-all duration-300 ease-out group-hover:opacity-100 group-hover:translate-x-0 border border-white/50 z-[9999] whitespace-nowrap items-center gap-3">
                 <div className="w-2 h-2 bg-pink-500 rounded-full animate-pulse"></div>
                 {m.label}
                 <div className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 bg-white/90 rotate-45 border-l border-b border-white/50"></div>
              </div>

              <button
                onClick={() => setActiveTab(m.id)}
                className={`relative p-2.5 md:p-3.5 rounded-[18px] md:rounded-[22px] transition-all duration-300 transform 
                  ${activeTab === m.id 
                    ? 'text-pink-600 bg-white shadow-xl scale-110 md:scale-125' 
                    : 'text-white/40 hover:text-white hover:bg-white/5 hover:scale-110'}`}
              >
                {m.icon}
                
                {activeTab === m.id && (
                  <>
                    <div className="hidden md:block absolute left-[-15px] top-1/2 -translate-y-1/2 w-1.5 h-6 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.8)]" />
                    <div className="md:hidden absolute top-[-8px] left-1/2 -translate-x-1/2 w-4 h-1 bg-white rounded-full" />
                  </>
                )}
              </button>
            </div>
          ))}
        </nav>
      </aside>

      <div className="hidden md:flex h-[95px] bg-white/10 backdrop-blur-2xl border border-white/30 rounded-[35px] shadow-lg flex-col items-center justify-center p-3 transition-all duration-500 hover:bg-white/20 relative group overflow-hidden">
        <span className="text-[7px] text-white/40 uppercase tracking-[0.3em] font-black mb-1 italic">Dev by</span>
        <p className="text-[9px] font-black text-white italic tracking-tighter leading-tight text-center opacity-70 group-hover:opacity-100 transition-opacity">
          M.L.C.I.K.<br/>HATHURUSINGHE
        </p>
      </div>
    </div>
  );
};

export default Sidebar;
