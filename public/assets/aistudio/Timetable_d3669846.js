import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { doc, setDoc, onSnapshot, getDoc } from "firebase/firestore";
import { FaPlus, FaSave, FaClock, FaMapMarkerAlt } from "react-icons/fa";

const Timetable = ({ user }) => {
  const [schedule, setSchedule] = useState({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [tempData, setTempData] = useState({ subject: "", room: "", time: "" });
  const [currentTime, setCurrentTime] = useState(new Date());

  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const hours = Array.from({ length: 15 }, (_, i) => i + 7); // 7 AM - 9 PM

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // දත්ත ලබා ගැනීම (Real-time Sync)
  useEffect(() => {
    if (!user?.uid) return;

    const docRef = doc(db, "timetables", user.uid);
    const unsub = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setSchedule(docSnap.data());
      } else {
        setSchedule({}); // දත්ත නැත්නම් හිස් කරන්න
      }
    }, (error) => {
      console.error("Error fetching timetable:", error);
    });

    return () => unsub();
  }, [user?.uid]);

  const openEditModal = (slotId) => {
    setEditingSlot(slotId);
    setTempData(schedule[slotId] || { subject: "", room: "", time: "" });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!user?.uid || !editingSlot) return;
    
    try {
      const docRef = doc(db, "timetables", user.uid);
      // කලින් තිබුණු ඔක්කොම දත්ත එක්ක අලුත් එක එකතු කරනවා
      const updatedSchedule = { ...schedule, [editingSlot]: tempData };
      
      await setDoc(docRef, updatedSchedule);
      setIsModalOpen(false);
    } catch (err) { 
      console.error("Save Error:", err);
      alert("දත්ත සුරැකීමට නොහැකි විය: " + err.message); 
    }
  };

  return (
    /* 
       ප්‍රධාන Container එක:
       - max-w-5xl: පළල සීමා කළා.
       - ml-auto/mx-auto: දකුණට හෝ මැදට ගැනීමට.
       - Sidebar එකට ඉඩ තැබීමට p-2 හෝ md:p-6 භාවිතා කළා.
    */
    <div className="w-full h-full flex flex-col items-center justify-start p-2 md:p-4 overflow-hidden animate-in fade-in duration-500">
      
      {/* Timetable Box - පළල අඩු කර දකුණට/මැදට කර ඇත */}
      <div className="w-full max-w-5xl h-full bg-[#0f172a]/80 backdrop-blur-2xl rounded-[30px] md:rounded-[40px] border border-white/10 shadow-2xl flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="p-4 md:p-6 flex justify-between items-center border-b border-white/5 bg-white/5 shrink-0">
          <div className="flex items-center gap-4">
             <div className="bg-pink-600 px-3 py-1 rounded-lg text-[10px] font-black text-white uppercase tracking-widest shadow-lg shadow-pink-500/20">
               Schedule
             </div>
             <div>
                <h2 className="text-lg md:text-2xl font-black text-white uppercase italic leading-none tracking-tighter">
                  Weekly Timetable
                </h2>
                <p className="text-[9px] text-white/30 font-bold uppercase tracking-[0.2em] mt-1">
                   {currentTime.toDateString()} | {currentTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </p>
             </div>
          </div>
        </div>

        {/* Scrollable Grid */}
        <div className="flex-1 overflow-auto custom-scrollbar">
          <div className="min-w-[700px] md:min-w-full">
            
            {/* Header: Days */}
            <div className="grid grid-cols-[60px_repeat(7,1fr)] sticky top-0 z-20 bg-[#0f172a] border-b border-white/10">
              <div className="p-3 text-[9px] font-black text-pink-500 text-center uppercase">TIME</div>
              {days.map(day => (
                <div key={day} className="p-3 text-center text-[9px] font-black text-white/50 border-l border-white/5 uppercase tracking-widest">
                  {day}
                </div>
              ))}
            </div>

            {/* Grid Body */}
            {hours.map(hour => (
              <div key={hour} className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-white/5">
                {/* Time Indicator */}
                <div className="flex items-center justify-center bg-white/5 border-r border-white/5 p-2">
                  <span className="text-[9px] font-bold text-white/20 italic">{hour}:00</span>
                </div>

                {/* Day Slots */}
                {days.map(day => {
                  const slotId = `${day}-${hour}`;
                  const data = schedule[slotId];
                  return (
                    <div 
                      key={slotId} 
                      onClick={() => openEditModal(slotId)}
                      className="min-h-[85px] md:min-h-[100px] p-1 border-l border-white/5 hover:bg-white/[0.02] cursor-pointer group transition-all"
                    >
                      {data?.subject ? (
                        <div className="h-full w-full bg-gradient-to-br from-pink-600 to-rose-800 rounded-xl p-2 text-white shadow-lg flex flex-col justify-between transform transition-transform hover:scale-[1.02]">
                          <h4 className="text-[9px] font-black uppercase italic leading-tight truncate">{data.subject}</h4>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[7px] font-bold opacity-80 flex items-center gap-1 truncate"><FaMapMarkerAlt size={6}/> {data.room}</span>
                            <span className="text-[7px] font-bold opacity-50 flex items-center gap-1"><FaClock size={6}/> {data.time || `${hour}:00`}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full w-full flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <FaPlus size={10} className="text-white/10" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Modal (Centered) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in zoom-in duration-200">
          <div className="bg-[#0f172a] border border-white/10 p-6 rounded-[30px] w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-black text-white italic uppercase mb-4 tracking-tighter">Edit Session</h3>
            <div className="space-y-3">
              <input type="text" placeholder="Subject" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-xs outline-none focus:border-pink-500" value={tempData.subject} onChange={(e) => setTempData({...tempData, subject: e.target.value})} />
              <input type="text" placeholder="Room / Link" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-xs outline-none focus:border-pink-500" value={tempData.room} onChange={(e) => setTempData({...tempData, room: e.target.value})} />
              <input type="text" placeholder="Time (e.g. 08:30)" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-xs outline-none focus:border-pink-500" value={tempData.time} onChange={(e) => setTempData({...tempData, time: e.target.value})} />
              
              <div className="pt-2 flex flex-col gap-2">
                <button onClick={handleSave} className="w-full bg-pink-600 py-3.5 rounded-xl text-[10px] font-black text-white uppercase tracking-widest hover:bg-pink-700 transition-all active:scale-95"><FaSave className="inline mr-2"/> Save Changes</button>
                <button onClick={() => setIsModalOpen(false)} className="w-full text-white/30 text-[9px] font-black uppercase hover:text-white">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; height: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default Timetable;
