import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { 
  collection, query, where, getDocs, doc, 
  onSnapshot, updateDoc, arrayUnion, arrayRemove, limit, getDoc 
} from "firebase/firestore";
import UserProfile from './UserProfile'; 

const UserRecommendations = () => {
  const [recommendations, setRecommendations] = useState([]);
  const [myFollowing, setMyFollowing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null); 

  // Admin බලතල පරීක්ෂාව
  const isAdmin = auth.currentUser?.email === 'chalinduishara@gmail.com';

  // 1. තමා දැනට Follow කරන අයගේ ලැයිස්තුව Real-time ලබා ගැනීම
  useEffect(() => {
    if (!auth.currentUser) return;
    const unsub = onSnapshot(doc(db, "users", auth.currentUser.uid), (doc) => {
      if (doc.exists()) {
        setMyFollowing(doc.data().following || []);
      }
    });
    return () => unsub();
  }, []);

  // 2. Real-time Network Analysis (Mutual Friends Logic)
  useEffect(() => {
    const generateNetworkSuggestions = async () => {
      if (!auth.currentUser) return;
      setLoading(true);

      const myUid = auth.currentUser.uid;
      let candidates = {}; // UID -> Mutual Friend Count

      try {
        // --- Logic: Friends of Friends (A -> B -> C) ---
        if (myFollowing.length > 0) {
          // වැඩි Performance එකක් සඳහා මුල් මිතුරන් 10 දෙනෙකුගේ Network එක බලමු
          const networkPeers = myFollowing.slice(0, 10);
          
          for (const peerUid of networkPeers) {
            const peerSnap = await getDoc(doc(db, "users", peerUid));
            if (peerSnap.exists()) {
              const peersNetwork = peerSnap.data().following || [];
              
              peersNetwork.forEach(candidateUid => {
                // තමාම නොවන සහ දැනටමත් Follow කර නැති අය පමණක් Candidates ලෙස ගනී
                if (candidateUid !== myUid && !myFollowing.includes(candidateUid)) {
                  candidates[candidateUid] = (candidates[candidateUid] || 0) + 1;
                }
              });
            }
          }
        }

        // --- Fallback: Network එක මදි නම් වෙනත් සැබෑ Users ලබා ගැනීම ---
        if (Object.keys(candidates).length < 5) {
          const allUsersSnap = await getDocs(query(collection(db, "users"), limit(20)));
          allUsersSnap.forEach(uDoc => {
            if (uDoc.id !== myUid && !myFollowing.includes(uDoc.id)) {
              candidates[uDoc.id] = (candidates[uDoc.id] || 0);
            }
          });
        }

        // Candidates ලැයිස්තුව Mutual count අනුව Sort කර දත්ත ලබා ගැනීම
        const sortedUids = Object.keys(candidates)
          .sort((a, b) => candidates[b] - candidates[a])
          .slice(0, 5);

        const finalUsers = await Promise.all(
          sortedUids.map(async (uid) => {
            const d = await getDoc(doc(db, "users", uid));
            if (d.exists()) {
              return { id: d.id, ...d.data(), mutualCount: candidates[uid] };
            }
            return null;
          })
        );

        setRecommendations(finalUsers.filter(u => u !== null && u.displayName));
      } catch (err) {
        console.error("Recommendation Error:", err);
      } finally {
        setLoading(false);
      }
    };

    generateNetworkSuggestions();
  }, [myFollowing]);

  // 3. Follow / Unfollow ක්‍රියාවලිය
  const toggleFollow = async (e, targetUser) => {
    e.stopPropagation(); // Profile එක Open වීම වැලැක්වීමට
    if (!auth.currentUser) return;

    const myUid = auth.currentUser.uid;
    const isFollowing = myFollowing.includes(targetUser.id);
    const myRef = doc(db, "users", myUid);
    const targetRef = doc(db, "users", targetUser.id);

    try {
      if (isFollowing) {
        await updateDoc(myRef, { following: arrayRemove(targetUser.id) });
        await updateDoc(targetRef, { followers: arrayRemove(myUid) });
      } else {
        await updateDoc(myRef, { following: arrayUnion(targetUser.id) });
        await updateDoc(targetRef, { followers: arrayUnion(myUid) });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="w-full h-full bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[40px] md:rounded-[50px] p-6 md:p-8 flex flex-col shadow-2xl overflow-hidden text-left relative">
      
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <h4 className="text-[10px] font-black text-white/50 uppercase tracking-[0.3em] italic">New Recommendations</h4>
        {loading && <div className="w-2 h-2 bg-pink-500 rounded-full animate-ping"></div>}
      </div>
      
      {/* Recommendations List */}
      <div className="flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2">
        {recommendations.length > 0 ? (
          recommendations.map((u) => (
            <div key={u.id} className="flex items-center justify-between group animate-in slide-in-from-right duration-500">
              
              {/* Clickable Profile Area */}
              <div 
                className="flex items-center gap-3 cursor-pointer group/item" 
                onClick={() => setSelectedUser(u)}
              >
                <div className="w-10 h-10 md:w-12 md:h-12 rounded-2xl bg-gradient-to-br from-white/10 to-transparent border border-white/10 overflow-hidden shadow-lg transition-transform group-hover/item:scale-110">
                  {u.photoURL ? (
                    <img src={u.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/40 font-black bg-white/5 uppercase">
                      {u.displayName?.[0]}
                    </div>
                  )}
                </div>
                <div className="text-left overflow-hidden">
                  <p className="text-[10px] font-black text-white uppercase italic truncate max-w-[80px] md:max-w-[120px] group-hover/item:text-pink-500 transition-colors">
                    {u.displayName}
                  </p>
                  <p className="text-[8px] font-bold text-white/20 uppercase tracking-tighter">
                    {u.mutualCount > 0 ? `${u.mutualCount} Mutual Connections` : (u.faculty || "EduX Student")}
                  </p>
                </div>
              </div>
              
              {/* Follow Button */}
              <button 
                onClick={(e) => toggleFollow(e, u)}
                className={`text-[8px] font-black px-4 py-2 rounded-xl uppercase tracking-widest transition-all active:scale-95 ${
                  myFollowing.includes(u.id) 
                  ? 'bg-white/10 text-white/40 border border-white/5' 
                  : 'bg-white text-black hover:bg-pink-600 hover:text-white shadow-xl shadow-white/5'
                }`}
              >
                {myFollowing.includes(u.id) ? 'Following' : 'Follow'}
              </button>
            </div>
          ))
        ) : !loading && (
          <div className="py-10 text-center opacity-20 text-[10px] font-black uppercase tracking-widest">
            Network is being analyzed...
          </div>
        )}
      </div>

      {/* Admin Status Box */}
      <div className="mt-auto pt-6 border-t border-white/5">
         <div className="bg-white/5 p-5 rounded-[25px] border border-white/5 shadow-inner">
            <p className="text-[8px] font-black uppercase text-pink-500 tracking-[0.2em] mb-2">
              {isAdmin ? "Admin Security Node" : "Network Insight"}
            </p>
            <p className="text-[9px] font-bold text-white/30 italic leading-relaxed">
              {isAdmin 
                ? "Bypass mode active: You have full network visibility and profile access." 
                : "Expanding your batch connections increases your priority in the network ecosystem."}
            </p>
         </div>
      </div>

      {/* --- Full-Screen Profile Portal --- */}
      {selectedUser && (
        <UserProfile 
          recipient={selectedUser} 
          user={auth.currentUser} 
          onClose={() => setSelectedUser(null)} 
        />
      )}

    </div>
  );
};

export default UserRecommendations;
