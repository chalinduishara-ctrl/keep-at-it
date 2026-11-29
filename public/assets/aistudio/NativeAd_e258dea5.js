import React, { useEffect } from 'react';

const NativeAd = () => {
  useEffect(() => {
    // Adsterra script එක load කිරීම
    const script = document.createElement('script');
    script.src = "https://pl30767995.effectivecpmnetwork.com/788b30173a0184b515a5b79e017391ba/invoke.js";
    script.async = true;
    script.setAttribute('data-cfasync', 'false');

    // Script එක container එකට සම්බන්ධ කිරීම
    const container = document.getElementById('container-788b30173a0184b515a5b79e017391ba');
    if (container) {
      container.appendChild(script);
    }

    return () => {
      // Component එක අයින් වෙද්දී script එක ඉවත් කිරීම (Clean up)
      if (container) {
        container.innerHTML = '';
      }
    };
  }, []);

  return (
    <div className="w-full my-6 p-4 bg-white/10 dark:bg-black/20 backdrop-blur-xl rounded-[30px] border border-white/20 dark:border-white/5 shadow-xl overflow-hidden">
      {/* ඇඩ් එකට උඩින් පොඩියට Sponsored Content කියලා වැටෙනවා */}
      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-3 text-center opacity-50">
        Recommended For You
      </p>
      
      {/* Adsterra ඇඩ් එක මෙතන load වෙනවා */}
      <div id="container-788b30173a0184b515a5b79e017391ba"></div>
    </div>
  );
};

export default NativeAd;
