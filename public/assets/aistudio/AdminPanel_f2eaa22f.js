import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { FaUsers, FaSignal, FaServer, FaMicrochip, FaShieldAlt, FaDatabase } from "react-icons/fa";

const AdminPanel = () => {
  const [totalUsers, setTotalUsers] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState(0);
  const [totalGroups, setTotalGroups] = useState(0);
  
  // Backend එකෙන් එන දත්ත සඳහා States
  const [serverStats, setServerStats] = useState({ 
    cpuLoad: 0, 
    ramUsage: 0, 
    uptime: 0,
    storageUsed: 0,
    storageTotal: 0,
    storageUsagePercent: 0
  });

  useEffect(() => {
    // 1. Firestore Data (Real-time)
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => setTotalUsers(snap.size));
    const qOnline = query(collection(db, "users"), where("isOnline", "==", true));
    const unsubOnline = onSnapshot(qOnline, (snap) => setOnlineUsers(snap.size));
    const unsubGroups = onSnapshot(collection(db, "groups"), (snap) => setTotalGroups(snap.size));

    // 2. Backend එකෙන් සැබෑ සර්වර් තොරතුරු ලබා ගැනීම (සෑම තත්පර 10කට වරක්ම)
    const fetchServerStats = async () => {
      try {
        const response = await fetch("https://backend-production-4f9e0.up.railway.app/api/admin/stats");
        const data = await response.json();
        setServerStats(data);
      } catch (error) {
        console.error("Backend stats fetch failed", error);
      }
    };

    fetchServerStats();
    const interval = setInterval(fetchServerStats, 10000); // 10s refresh

    return () => { 
      unsubUsers(); unsubOnline(); unsubGroups(); 
      clearInterval(interval); 
    };
  }, []);

  return (
    <div className="w-full h-full p-8 animate-in fade-in duration-700">
      <div className="mb-10 text-left">
        <h2 className="text-5xl font-black italic text-slate-800 tracking-tighter uppercase">INFRASTRUCTURE CONTROL</h2>
        <p className="text-[10px] font-black text-pink-600 uppercase tracking-[0.4em] mt-2 opacity-80 italic">Connected to: RAILWAY-US-CENTRAL | API STATUS: ONLINE</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Total Users */}
        <div className="bg-white/40 backdrop-blur-2xl p-8 rounded-[40px] border border-white/50 shadow-xl flex flex-col items-center hover:scale-105 transition-all">
          <div className="w-16 h-16 bg-blue-500/10 rounded-3xl flex items-center justify-center text-blue-600 mb-4 shadow-inner">
            <FaUsers size={30} />
          </div>
          <h3 className="text-5xl font-black text-slate-800 tracking-tighter">{totalUsers}</h3>
          <p className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-2">Total Accounts</p>
        </div>

        {/* Server RAM Usage */}
        <div className="bg-white/40 backdrop-blur-2xl p-8 rounded-[40px] border border-white/50 shadow-xl flex flex-col items-center hover:scale-105 transition-all">
          <div className="w-16 h-16 bg-pink-500/10 rounded-3xl flex items-center justify-center text-pink-600 mb-4 shadow-inner">
            <FaMicrochip size={28} />
          </div>
          <h3 className="text-5xl font-black text-slate-800 tracking-tighter">{serverStats.ramUsage}%</h3>
          <p className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-2">Server RAM Used</p>
        </div>

        {/* Server CPU Load */}
        <div className="bg-white/40 backdrop-blur-2xl p-8 rounded-[40px] border border-white/50 shadow-xl flex flex-col items-center hover:scale-105 transition-all">
          <div className="w-16 h-16 bg-orange-500/10 rounded-3xl flex items-center justify-center text-orange-600 mb-4 shadow-inner">
            <FaServer size={24} />
          </div>
          <h3 className="text-5xl font-black text-slate-800 tracking-tighter">{serverStats.cpuLoad}%</h3>
          <p className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-2">CPU Core Load</p>
        </div>

        {/* Online Now */}
        <div className="bg-white/40 backdrop-blur-2xl p-8 rounded-[40px] border border-white/50 shadow-xl flex flex-col items-center hover:scale-105 transition-all">
          <div className="w-16 h-16 bg-green-500/10 rounded-3xl flex items-center justify-center text-green-500 mb-4 shadow-inner">
            <FaSignal size={28} className="animate-pulse" />
          </div>
          <h3 className="text-5xl font-black text-slate-800 tracking-tighter">{onlineUsers}</h3>
          <p className="text-[10px] font-bold text-black/40 uppercase tracking-widest mt-2">Active Sessions</p>
        </div>

      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
        <div className="lg:col-span-2 bg-white/20 backdrop-blur-3xl p-10 rounded-[50px] border border-white/40 shadow-2xl">
           <h4 className="text-2xl font-black text-slate-800 italic uppercase mb-8 tracking-tighter">System Health Analytics</h4>
           
           <div className="space-y-8">
              {/* RAM Usage Visualizer */}
              <div>
                <div className="flex justify-between mb-3 px-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700">Real-time Memory Consumption</span>
                    <span className="text-[11px] font-black text-pink-600">{serverStats.ramUsage}%</span>
                </div>
                <div className="w-full h-4 bg-black/5 rounded-full overflow-hidden p-1 border border-white/50">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-pink-500 rounded-full transition-all duration-1000" style={{ width: `${serverStats.ramUsage}%` }}></div>
                </div>
              </div>

              {/* Project Storage Usage Visualizer (අලුත්ම Backend එකට අනුව MB වලින්) */}
              <div>
                <div className="flex justify-between mb-3 px-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                      <FaDatabase size={10}/> Project Storage (Quota)
                    </span>
                    <span className="text-[11px] font-black text-blue-600">
                      {serverStats.storageUsed} MB / {serverStats.storageTotal} MB
                    </span>
                </div>
                <div className="w-full h-4 bg-black/5 rounded-full overflow-hidden p-1 border border-white/50">
                    <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-1000" style={{ width: `${serverStats.storageUsagePercent}%` }}></div>
                </div>
              </div>

              <div className="pt-6 border-t border-black/5 flex gap-10">
                 <div>
                    <p className="text-[9px] font-bold text-black/30 uppercase mb-1">App Uptime</p>
                    <p className="text-xl font-black text-slate-800 tracking-tighter uppercase">{serverStats.uptime} Mins</p>
                 </div>
                 <div>
                    <p className="text-[9px] font-bold text-black/30 uppercase mb-1">Total Groups</p>
                    <p className="text-xl font-black text-slate-800 tracking-tighter uppercase">{totalGroups}</p>
                 </div>
              </div>
           </div>
        </div>

        {/* Security Card */}
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-10 rounded-[50px] shadow-2xl flex flex-col justify-between text-white relative overflow-hidden">
            <div className="absolute top-[-20px] right-[-20px] w-40 h-40 bg-blue-500/20 rounded-full blur-3xl"></div>
            <div className="relative z-10">
                <FaShieldAlt size={50} className="mb-6 text-blue-400 opacity-80" />
                <h4 className="text-3xl font-black italic leading-none mb-4 uppercase tracking-tighter">Infrastructure <br/> Security</h4>
                <div className="space-y-2 mt-6">
                    <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div><p className="text-[9px] font-bold uppercase opacity-60">Firewall: ACTIVE</p></div>
                    <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div><p className="text-[9px] font-bold uppercase opacity-60">DDOS Mitigation: ON</p></div>
                </div>
            </div>
            <button className="bg-white/10 hover:bg-white/20 backdrop-blur-md py-4 rounded-3xl text-[10px] font-black uppercase tracking-[0.2em] transition-all border border-white/10 mt-10">
                System Scan
            </button>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
