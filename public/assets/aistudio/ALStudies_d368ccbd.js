import React, { useState, useEffect } from 'react';
import { 
  FaBookOpen, FaFileAlt, FaCalculator, FaMicroscope, 
  FaGlobeAmericas, FaLaptopCode, FaArrowLeft, FaCloudUploadAlt, 
  FaFilePdf, FaTrash, FaCircleNotch, FaTimes, FaExternalLinkAlt, FaGlobe, FaFlask, FaChartBar, FaPalette, FaTools
} from 'react-icons/fa';
import { db, auth } from '../firebase';
import { 
  collection, addDoc, serverTimestamp, onSnapshot, query, 
  where, orderBy, deleteDoc, doc 
} from "firebase/firestore";
import TodoAd from './ads/TodoAd';

const ALStudies = () => {
  const [viewState, setViewState] = useState('categories'); // categories -> subjects -> resources
  const [activeCategory, setActiveCategory] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState([]);

  const WORKER_URL = "https://r2-video-uploader.chalinduishara.workers.dev";
  const R2_DOMAIN = "https://pub-98e8f6facc664485b7995e96064e6c00.r2.dev";

  // A/L විෂයන් ලැයිස්තුව
  const subjects = [
    { id: 'physics', name: 'Physics', icon: <FaFlask />, color: 'from-purple-600 to-indigo-700' },
    { id: 'combined_maths', name: 'Combined Maths', icon: <FaCalculator />, color: 'from-blue-600 to-cyan-700' },
    { id: 'biology', name: 'Biology', icon: <FaMicroscope />, color: 'from-emerald-600 to-teal-700' },
    { id: 'chemistry', name: 'Chemistry', icon: <FaFlask />, color: 'from-rose-600 to-pink-700' },
    { id: 'accounting', name: 'Accounting', icon: <FaChartBar />, color: 'from-amber-600 to-orange-700' },
    { id: 'ict', name: 'ICT', icon: <FaLaptopCode />, color: 'from-slate-700 to-slate-900' },
    { id: 'econ', name: 'Economics', icon: <FaGlobeAmericas />, color: 'from-indigo-600 to-blue-800' },
    { id: 'art', name: 'Arts', icon: <FaPalette />, color: 'from-fuchsia-600 to-purple-800' },
    { id: 'tech', name: 'Technology', icon: <FaTools />, color: 'from-orange-600 to-red-800' },
  ];

  // 1. REAL-TIME DATA FETCHING
  useEffect(() => {
    if (viewState !== 'resources' || !selectedSubject || !activeCategory) return;

    const q = query(
      collection(db, "community_resources"),
      where("subjectId", "==", selectedSubject.id),
      where("category", "==", activeCategory)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      const sortedData = data.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setItems(sortedData);
    });

    return () => unsub();
  }, [viewState, selectedSubject, activeCategory]);

  // 2. UPLOAD LOGIC (R2 + Database)
  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !auth.currentUser) return;

    setUploading(true);
    try {
      const displayTitle = file.name.split('.').slice(0, -1).join('.').toUpperCase();
      const uniqueName = `al_${Date.now()}_${auth.currentUser.uid}_${file.name.replace(/\s/g, '_')}`;
      
      const res = await fetch(`${WORKER_URL}/?file=${uniqueName}`, { method: 'PUT', body: file });
      if (!res.ok) throw new Error("Worker Error");

      await addDoc(collection(db, "community_resources"), {
        subjectId: selectedSubject.id,
        category: activeCategory,
        userId: auth.currentUser.uid,
        title: displayTitle,
        mediaUrl: `${R2_DOMAIN}/${uniqueName}`,
        fileName: uniqueName,
        uploadedBy: auth.currentUser.displayName || "EduX Scholar",
        createdAt: serverTimestamp(),
      });
    } catch (err) { alert("Upload Failed!"); }
    finally { setUploading(false); }
  };

  return (
    <div className="w-full h-full min-h-screen text-white font-sans">
      
      {/* LEVEL 1: NOTES OR PAPERS */}
      {viewState === 'categories' && (
        <div className="flex flex-col items-center justify-center pt-20 animate-in zoom-in duration-700">
           <h1 className="text-6xl md:text-8xl font-black italic uppercase tracking-tighter mb-16">
             A/L <span className="text-purple-600">WORKSPACE</span>
           </h1>
           <div className="flex flex-wrap justify-center gap-16 md:gap-24">
              <div onClick={() => { setActiveCategory('notes'); setViewState('subjects'); }} className="group cursor-pointer flex flex-col items-center gap-8">
                 <div className="w-48 h-48 md:w-64 md:h-64 bg-gradient-to-br from-purple-500 to-indigo-700 rounded-[50px] flex items-center justify-center shadow-[0_30px_60px_rgba(147,51,234,0.3)] transition-all duration-500 group-hover:scale-105 group-hover:-translate-y-4 border border-white/20">
                    <FaBookOpen size={80} />
                 </div>
                 <span className="text-xl font-black uppercase tracking-[0.5em] italic text-white/40 group-hover:text-purple-500 transition-colors">Study Notes</span>
              </div>
              <div onClick={() => { setActiveCategory('papers'); setViewState('subjects'); }} className="group cursor-pointer flex flex-col items-center gap-8">
                 <div className="w-48 h-48 md:w-64 md:h-64 bg-gradient-to-br from-fuchsia-500 to-purple-800 rounded-[50px] flex items-center justify-center shadow-[0_30px_60px_rgba(192,38,211,0.3)] transition-all duration-500 group-hover:scale-105 group-hover:-translate-y-4 border border-white/20">
                    <FaFileAlt size={80} />
                 </div>
                 <span className="text-xl font-black uppercase tracking-[0.5em] italic text-white/40 group-hover:text-fuchsia-500 transition-colors">Past Papers</span>
              </div>
           </div>
        </div>
      )}

      {/* LEVEL 2: SUBJECTS GRID */}
      {viewState === 'subjects' && (
        <div className="p-6 md:p-10 animate-in slide-in-from-bottom-10 duration-500">
           <button onClick={() => setViewState('categories')} className="flex items-center gap-2 text-white/40 hover:text-white mb-10 uppercase text-[10px] font-black italic tracking-widest transition-all">
             <FaArrowLeft /> Back to Main
           </button>
           <h2 className="text-4xl md:text-6xl font-black italic uppercase tracking-tighter mb-12">
             Select <span className="text-purple-500">{activeCategory}</span> Subject
           </h2>
           <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-10">
              {subjects.map(sub => (
                <div key={sub.id} onClick={() => { setSelectedSubject(sub); setViewState('resources'); }} className="group flex flex-col items-center gap-4 cursor-pointer">
                  <div className={`w-28 h-28 md:w-40 md:h-40 bg-gradient-to-br ${sub.color} rounded-[40px] flex items-center justify-center shadow-2xl transition-all duration-500 group-hover:scale-110 group-hover:-translate-y-3 border border-white/10`}>
                     <span className="text-4xl md:text-6xl">{sub.icon}</span>
                  </div>
                  <span className="text-[11px] font-black uppercase text-white/50 tracking-widest italic group-hover:text-white">{sub.name}</span>
                </div>
              ))}
           </div>
        </div>
      )}

      {/* LEVEL 3: RESOURCE WORKSPACE (Individual Window) */}
      {viewState === 'resources' && selectedSubject && (
        <div className="fixed inset-0 z-[2000000] bg-[#020617] flex flex-col animate-in fade-in duration-300">
           
           {/* HEADER */}
           <div className="w-full bg-black py-4 px-6 md:px-12 border-b border-white/5 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-4">
                 <div className="bg-purple-600 p-2.5 rounded-[15px] shadow-lg"><FaBookOpen size={16}/></div>
                 <div>
                    <h3 className="text-white font-black uppercase text-[10px] tracking-widest italic leading-none">A/L Workspace</h3>
                    <span className="text-white/30 text-[8px] font-bold uppercase tracking-tighter italic">{selectedSubject.name} • {activeCategory}</span>
                 </div>
              </div>
              <div className="hidden lg:block w-[300px] h-[50px]"><TodoAd /></div>
              <button onClick={() => setViewState('subjects')} className="bg-rose-600 hover:bg-rose-500 text-white px-6 py-2 rounded-xl flex items-center gap-3 transition-all active:scale-95 border border-white/10">
                 <span className="text-[10px] font-black uppercase italic tracking-widest">Back</span>
                 <FaTimes size={16} />
              </button>
           </div>

           {/* WORKSPACE CONTENT */}
           <div className="flex-1 overflow-y-auto p-6 lg:p-16 custom-scrollbar bg-[#020617]">
              
              {/* UPLOAD TRIGGER */}
              <div className="max-w-7xl mx-auto mb-16">
                 <label className="w-full md:w-[480px] bg-white/5 border border-white/10 p-7 rounded-[40px] flex items-center gap-6 cursor-pointer hover:bg-white/10 transition-all group relative overflow-hidden shadow-2xl shadow-purple-900/10">
                    <input type="file" hidden onChange={handleUpload} disabled={uploading} />
                    <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-700 rounded-[30px] flex items-center justify-center text-white shadow-2xl transition-all group-hover:scale-105">
                       {uploading ? <FaCircleNotch className="animate-spin text-3xl" /> : <FaCloudUploadAlt size={38} />}
                    </div>
                    <div>
                       <h4 className="text-white font-black uppercase text-sm tracking-widest italic leading-tight">
                         {uploading ? "Publishing..." : "Upload Library"}
                       </h4>
                       <p className="text-white/20 text-[9px] font-bold uppercase tracking-tighter italic">Share to public database</p>
                    </div>
                 </label>
              </div>

              {/* COMMUNITY GRID */}
              <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-32">
                 {items.map(item => {
                    const isOwner = auth.currentUser?.uid === item.userId;
                    return (
                       <div key={item.id} className={`relative bg-[#0f172a]/40 border ${isOwner ? 'border-purple-500/30 shadow-2xl shadow-purple-900/10' : 'border-white/5'} p-8 rounded-[45px] backdrop-blur-md group transition-all hover:-translate-y-2`}>
                          {isOwner && <div className="absolute -top-3 right-10 bg-purple-600 text-[8px] font-black text-white px-4 py-1.5 rounded-full uppercase tracking-widest italic shadow-lg">Yours</div>}
                          <div className="flex items-center gap-5 mb-8">
                             <div className="w-16 h-16 bg-purple-600 rounded-[22px] flex items-center justify-center text-white shadow-lg"><FaFilePdf size={28}/></div>
                             <div className="flex-1 overflow-hidden">
                                <h4 className="text-white font-black text-lg uppercase truncate mb-1 leading-none tracking-tight">{item.title}</h4>
                                <p className="text-white/20 text-[9px] font-bold uppercase italic flex items-center gap-2"><FaGlobe /> Shared By {item.uploadedBy}</p>
                             </div>
                          </div>
                          <div className="flex items-center gap-3">
                             <a href={item.mediaUrl} target="_blank" rel="noreferrer" className="flex-1 bg-white/5 hover:bg-white/10 text-white/40 hover:text-white py-4 rounded-[22px] text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 border border-white/5">View Resource <FaExternalLinkAlt size={12}/></a>
                             {isOwner && (
                                <button onClick={async () => { if(window.confirm("Delete?")) await deleteDoc(doc(db, "community_resources", item.id)) }} className="w-14 h-14 bg-rose-600/10 hover:bg-rose-600 text-rose-600 hover:text-white rounded-[22px] flex items-center justify-center transition-all border border-rose-600/20"><FaTrash size={16}/></button>
                             )}
                          </div>
                       </div>
                    );
                 })}
              </div>

              {items.length === 0 && !uploading && (
                 <div className="text-center py-40 opacity-10">
                    <p className="text-white font-black uppercase tracking-[0.8em] italic text-xs">Community Library is empty</p>
                 </div>
              )}
           </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default ALStudies;