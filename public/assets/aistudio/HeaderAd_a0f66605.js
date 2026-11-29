import React, { useEffect, useRef } from 'react';

const HeaderAd = () => {
  const adRef = useRef(null);

  useEffect(() => {
    // Component එක load වන සෑම විටම පැරණි content එක ඉවත් කර අලුතින් load කරයි
    if (adRef.current) {
      adRef.current.innerHTML = ''; 
      
      const atOptionsScript = document.createElement("script");
      atOptionsScript.type = "text/javascript";
      atOptionsScript.innerHTML = `
        atOptions = {
          'key' : 'e674e8833d5fe818c2f0f318f24c2fae',
          'format' : 'iframe',
          'height' : 50,
          'width' : 320,
          'params' : {}
        };
      `;
      adRef.current.appendChild(atOptionsScript);

      const invokeScript = document.createElement("script");
      invokeScript.type = "text/javascript";
      invokeScript.src = "https://www.highperformanceformat.com/e674e8833d5fe818c2f0f318f24c2fae/invoke.js";
      adRef.current.appendChild(invokeScript);
    }
  }, []);

  return (
    /* 🎯 'hidden md:flex' ඉවත් කර 'flex' සහ 'w-full' එක් කළා */
    <div className="flex w-full justify-center items-center overflow-hidden h-[60px] px-1">
      <div 
        ref={adRef} 
        className="w-[320px] h-[50px] bg-white/5 rounded-lg border border-white/10 flex items-center justify-center overflow-hidden shadow-sm"
      >
        {/* Ad එක මෙතැනට load වේ */}
      </div>
    </div>
  );
};

export default HeaderAd;
