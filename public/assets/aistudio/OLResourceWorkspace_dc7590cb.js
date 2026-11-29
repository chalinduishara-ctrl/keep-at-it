import React, { useState, useEffect } from 'react';
import { 
  FaCloudUploadAlt, FaFilePdf, FaTrash, FaCircleNotch, 
  FaTimes, FaExternalLinkAlt, FaBookOpen, FaGlobe 
} from 'react-icons/fa';
import { db, auth } from '../firebase';
import { 
  collection, addDoc, serverTimestamp, onSnapshot, query, 
  where, orderBy, deleteDoc, doc, getDocs 
} from "firebase/firestore";
import TodoAd from './ads/TodoAd';

const OLResourceWorkspace = ({ subject, category, onClose }) => {
  const [uploading, setUploading] = useState(false);
  const [items, setItems] = useState([]);
  
  const WORKER_URL = "https://r2-video-uploader.chalinduishara.workers.dev";
  const R2_DOMAIN = "https://pub-98e8f6facc664485b7995e96064e6c00.r2.dev";

  // 1. දත්ත ලබා ගැනීම (Real-time Community Sync)
  useEffect(() => {
    // Subject ID එක String එකක් ලෙස පවතින බව තහවුරු කරගන්න
    const sId = String(subject?.id || "");
    const cat = String(category || "");

    if (!sId || !cat) return;

    console.log("Fetching for:", sId, cat);

    // සරල Query එකක් (Index ප්‍රශ්න මගහරවා ගැනීමට මුලින්ම orderBy නැතිව උත්සාහ කරමු)
    // දත්ත පෙනෙන්නට පටන් ගත් පසු අවශ්‍ය නම් orderBy නැවත එක් කළ හැක.
    const q = query(
      collection(db, "community_resources"),
      where("subjectId", "==", sId),
      where("category", "==", cat)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
      
      // දින වකවානු අනුව අතින් sort කිරීම (Index අවශ්‍ය නොවේ)
      const sortedData = data.sort((a, b) => {
        const timeA = a.createdAt?.seconds || 0;
        const timeB = b.createdAt?.seconds || 0;
        return timeB - timeA;
      });

      console.log("Items received:", sortedData.length);
      setItems(sortedData);
    }, (error) => {
      console.error("FIREBASE ERROR: ", error.message);
      alert("Database Error: Check Console for Index Link");
    });

    return () => unsubscribe();
  }, [subject, category]);

  // 2. Upload Logic
  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !auth.currentUser) return;

    setUploading(true);
    try {
      const displayTitle = file.name.split('.').slice(0, -1).join('.').toUpperCase();
      const uniqueFileName = `lib_${Date.now()}_${auth.currentUser.uid}_${file.name.replace(/\s/g, '_')}`;
      
      // Step A: Upload to Cloudflare R2
      const uploadRes = await fetch(`${WORKER_URL}/?file=${uniqueFileName}`, { 
        method: 'PUT', 
        body: file 
      });

      if (!uploadRes.ok) throw new Error("Cloudflare worker upload failed");

      // Step B: Database එකට සැබෑ දත්ත ඇතුළත් කිරීම
      const docData = {
        subjectId: String(subject.id),
        category: String(category),
        userId: auth.currentUser.uid,
        title: displayTitle,
        mediaUrl: `${R2_DOMAIN}/${uniqueFileName}`,
        fileName: uniqueFileName,
        uploadedBy: auth.currentUser.displayName || auth.currentUser.email.split('@')[0],
        createdAt: serverTimestamp(), // සර්වර් වෙලාව
      };

      await addDoc(collection(db, "community_resources"), docData);
      console.log("Successfully saved to Firestore");

    } catch (err) { 
      console.error(err);
      alert("Upload failed: " + err.message); 
    } finally { 
      setUploading(false); 
    }
  };

  return (
    <div className="fixed inset-0 z-[2000000] bg-[#020617] flex flex-col animate-in fade-in duration-300 overflow-hidden font-sans text-white">
      
      {/* HEADER */}
      <div className="w-full bg-black py-4 px-6 md:px-12 border-b border-white/5 flex justify-between items-center shrink-0">
         <div className="flex items-center gap-4">
            <div className="bg-orange-600 p-2.5 rounded-[15px] shadow-lg shadow-orange-600/20">
               <FaBookOpen size={16}/>
            </div>
            <div>
               <h3 className="text-white font-black uppercase text-[10px] tracking-widest italic leading-none">Community Library</h3>
               <span className="text-white/30 text-[8px] font-bold uppercase tracking-tighter italic">{subject?.name} • {category}</span>
            </div>
         </div>
         <div className="hidden lg:block w-[300px] h-[50px]"><TodoAd /></div>
         <button onClick={onClose} className="bg-rose-600 hover:bg-rose-500 text-white px-6 py-2 rounded-xl flex items-center gap-3 active:scale-95 transition-all">
            <span className="text-[10px] font-black uppercase italic tracking-widest">Exit</span>
            <FaTimes size={16} />
         </button>
      </div>

      {/* MAIN VIEW */}
      <div className="flex-1 overflow-y-auto p-6 lg:p-16 custom-scrollbar bg-[#020617]">
         
         {/* UPLOAD TRIGGER */}
         <div className="max-w-7xl mx-auto mb-16">
            <label className="w-full md:w-[450px] bg-white/5 border border-white/10 p-6 rounded-[35px] flex items-center gap-6 cursor-pointer hover:bg-white/10 transition-all group relative overflow-hidden">
               <input type="file" hidden onChange={handleUpload} disabled={uploading} />
               <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-red-600 rounded-[28px] flex items-center justify-center text-white shadow-2xl transition-transform group-hover:scale-105">
                  {uploading ? <FaCircleNotch className="animate-spin text-3xl" /> : <FaCloudUploadAlt size={35} />}
               </div>
               <div>
                  <h4 className="text-white font-black uppercase text-sm tracking-widest italic leading-tight">
                    {uploading ? "Publishing..." : "Upload Library"}
                  </h4>
                  <p className="text-white/20 text-[9px] font-bold uppercase tracking-tighter italic">Shared with everyone in community</p>
               </div>
            </label>
         </div>

         {/* ITEMS GRID */}
         <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-32">
            {items.map(item => {
               const isOwner = auth.currentUser?.uid === item.userId;
               return (
                  <div key={item.id} className={`relative bg-[#0f172a]/40 border ${isOwner ? 'border-orange-500/30 shadow-2xl shadow-orange-900/10' : 'border-white/5'} p-8 rounded-[45px] backdrop-blur-md group transition-all hover:-translate-y-2`}>
                     {isOwner && <div className="absolute -top-3 right-10 bg-orange-600 text-[8px] font-black text-white px-4 py-1.5 rounded-full uppercase tracking-widest italic shadow-lg">Yours</div>}
                     <div className="flex items-center gap-5 mb-8">
                        <div className="w-16 h-16 bg-orange-600 rounded-[22px] flex items-center justify-center text-white shadow-lg"><FaFilePdf size={28}/></div>
                        <div className="flex-1 overflow-hidden">
                           <h4 className="text-white font-black text-lg uppercase truncate mb-1 leading-none tracking-tight">{item.title}</h4>
                           <p className="text-white/20 text-[9px] font-bold uppercase italic flex items-center gap-2"><FaGlobe /> Shared By {item.uploadedBy}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-3">
                        <a href={item.mediaUrl} target="_blank" rel="noreferrer" className="flex-1 bg-white/5 hover:bg-white/10 text-white/40 hover:text-white py-4 rounded-[22px] text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-3 border border-white/5">View Resource <FaExternalLinkAlt size={12}/></a>
                        {isOwner && (
                           <button onClick={async () => { if(window.confirm("Delete this?")) await deleteDoc(doc(db, "community_resources", item.id)) }} className="w-14 h-14 bg-rose-600/10 hover:bg-rose-600 text-rose-600 hover:text-white rounded-[22px] flex items-center justify-center transition-all border border-rose-600/20"><FaTrash size={16}/></button>
                        )}
                     </div>
                  </div>
               );
            })}
         </div>

         {items.length === 0 && !uploading && (
            <div className="text-center py-40 opacity-10">
               <p className="text-white font-black uppercase tracking-[0.8em] italic text-xs">No resources shared here yet</p>
            </div>
         )}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.05); border-radius: 10px; }
      `}</style>
    </div>
  );
};

export default OLResourceWorkspace;