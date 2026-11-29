import React, { useState, useEffect } from 'react';
import { db } from '../firebase';
import { 
  collection, addDoc, onSnapshot, query, where, 
  orderBy, deleteDoc, doc, updateDoc, serverTimestamp 
} from 'firebase/firestore';
import { FaTrash, FaCheckCircle, FaRegCircle, FaPlus } from 'react-icons/fa';

const TodoList = ({ user }) => {
  const [tasks, setTasks] = useState([]);
  const [input, setInput] = useState("");

  // 1. Database එකෙන් දත්ත ලබා ගැනීම
  useEffect(() => {
    // user පරීක්ෂා කිරීම
    if (!user || !user.uid) return;

    // Firestore Query එක සකස් කිරීම
    const q = query(
      collection(db, "tasks"), 
      where("uid", "==", user.uid),
      orderBy("createdAt", "desc") 
    );
    
    // Real-time listener එක ආරම්භ කිරීම
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => {
      console.error("Firestore Error:", error);
    });

    return () => unsubscribe();
  }, [user]); // මෙතනට 'user' ඇතුළත් කර Build warning එක ඉවත් කළා

  // 2. Task එකක් එකතු කිරීම
  const handleAdd = async (e) => {
    e.preventDefault();
    if (input.trim() && user) {
      try {
        await addDoc(collection(db, "tasks"), {
          text: input,
          uid: user.uid,
          completed: false,
          createdAt: serverTimestamp()
        });
        setInput("");
      } catch (err) {
        console.error("Error adding task:", err);
      }
    }
  };

  // 3. Task එකක් Complete/Incomplete කිරීම
  const toggleComplete = async (id, currentStatus) => {
    try {
      await updateDoc(doc(db, "tasks", id), {
        completed: !currentStatus
      });
    } catch (err) {
      console.error("Error updating task:", err);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white/60 backdrop-blur-2xl rounded-[50px] p-10 shadow-2xl border border-white">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h3 className="text-3xl font-black italic text-slate-800 tracking-tighter">Study Tasks</h3>
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mt-1">Manage your daily goals</p>
          </div>
          <div className="bg-pink-100 text-pink-500 px-4 py-2 rounded-2xl font-black text-xs">
            {tasks.length} Total
          </div>
        </div>

        {/* Input area */}
        <form onSubmit={handleAdd} className="flex gap-3 mb-10 bg-white/50 p-2 rounded-[30px] shadow-inner border border-white/50">
          <input 
            value={input} 
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 bg-transparent px-6 py-4 rounded-3xl outline-none font-bold text-slate-700 placeholder:text-slate-300" 
            placeholder="What needs to be done?" 
          />
          <button type="submit" className="bg-slate-900 text-white w-14 h-14 rounded-[22px] flex items-center justify-center hover:bg-pink-500 transition-all shadow-lg active:scale-95">
            <FaPlus />
          </button>
        </form>

        {/* Tasks List */}
        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
          {tasks.length > 0 ? (
            tasks.map(t => (
              <div 
                key={t.id} 
                className={`flex items-center gap-4 p-5 rounded-[30px] transition-all border border-white/50 ${t.completed ? 'bg-white/30 opacity-60' : 'bg-white shadow-sm hover:shadow-md'}`}
              >
                <button 
                  onClick={() => toggleComplete(t.id, t.completed)}
                  className={`text-2xl transition-colors ${t.completed ? 'text-green-400' : 'text-slate-200 hover:text-pink-300'}`}
                >
                  {t.completed ? <FaCheckCircle /> : <FaRegCircle />}
                </button>
                
                <span className={`flex-1 font-bold text-slate-700 ${t.completed ? 'line-through decoration-2' : ''}`}>
                  {t.text}
                </span>

                <button 
                  onClick={() => deleteDoc(doc(db, "tasks", t.id))}
                  className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-400 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all shadow-sm active:scale-90"
                >
                  <FaTrash size={12} />
                </button>
              </div>
            ))
          ) : (
            <div className="text-center py-10 opacity-20 font-black italic text-4xl">
              No tasks yet! 😴
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TodoList;
