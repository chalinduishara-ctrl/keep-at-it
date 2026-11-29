import React, { useState, useEffect } from 'react';

const RightSidebar = () => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <aside className="w-96 bg-gradient-to-b from-white to-pink-50 p-8 border-l border-slate-100 flex flex-col gap-10 relative">
      <div>
        <h2 className="text-8xl font-black text-slate-900 leading-none">{time.getDate()}</h2>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-pink-500">{time.toLocaleString('en-US', { month: 'long' })}</span>
          <span className="text-xl font-light text-slate-400">{time.getFullYear()}</span>
        </div>
        <p className="text-4xl font-mono font-bold mt-4 text-slate-700">{time.toLocaleTimeString()}</p>
      </div>

      <div className="bg-white/60 backdrop-blur-xl rounded-[40px] p-6 border border-white shadow-2xl">
        <div className="grid grid-cols-7 gap-2 text-center text-[10px] font-bold text-pink-500 mb-4">
          {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map(d => <div key={d}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-2 text-center">
          {Array.from({ length: 31 }, (_, i) => (
            <div key={i} className={`p-2 rounded-lg text-xs font-bold ${i + 1 === time.getDate() ? 'bg-pink-500 text-white shadow-lg' : 'text-slate-400'}`}>{i + 1}</div>
          ))}
        </div>
      </div>
      <div className="p-6 bg-red-500 rounded-[30px] text-white shadow-xl">
          <h4 className="font-bold italic">Quick Tips!</h4>
          <p className="text-xs opacity-80 mt-2 font-light">"Success is the sum of small efforts repeated day in and day out."</p>
      </div>
    </aside>
  );
};
export default RightSidebar;
