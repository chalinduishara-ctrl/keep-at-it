import React, { useState } from 'react';

const Calculator = () => {
  const [val, setVal] = useState("");
  const btns = [1, 2, 3, "+", 4, 5, 6, "-", 7, 8, 9, "*", "C", 0, "=", "/"];

  const click = (b) => {
    if (b === "=") setVal(eval(val).toString());
    else if (b === "C") setVal("");
    else setVal(val + b);
  };

  return (
    <div className="max-w-xs mx-auto bg-white rounded-[40px] p-8 shadow-2xl border border-pink-100 animate-in zoom-in duration-300">
      <div className="bg-slate-900 text-white p-8 rounded-3xl mb-6 text-right text-4xl font-mono shadow-inner h-24 flex items-center justify-end">{val || "0"}</div>
      <div className="grid grid-cols-4 gap-3">
        {btns.map(b => (
          <button key={b} onClick={() => click(b)} className="h-14 bg-pink-50 rounded-2xl font-bold text-pink-600 hover:bg-pink-500 hover:text-white transition shadow-sm">{b}</button>
        ))}
      </div>
    </div>
  );
};
export default Calculator;
