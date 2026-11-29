import React, { useState } from 'react';
import HeaderAd from './HeaderAd'; 
import { 
  FaTimes, FaDownload, FaLock, FaCloudDownloadAlt, 
  FaYoutube, FaInstagram, FaTiktok, FaFacebook, FaLink, FaCheckCircle, FaExclamationTriangle 
} from 'react-icons/fa';

const Downloader = ({ onClose }) => {
  const [url, setUrl] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadResult, setDownloadResult] = useState(null);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    if (!url) return alert("Please paste a URL first!");
    
    setIsDownloading(true);
    setError('');
    setDownloadResult(null);

    try {
      let finalDownloadUrl = "";

      // 🎯 TikTok සඳහා විශේෂිත (No Watermark) API එක
      if (url.includes("tiktok.com")) {
        const response = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`);
        const data = await response.json();
        if (data.data && data.data.play) {
          finalDownloadUrl = data.data.play; // Watermark නැති වීඩියෝව
        } else {
          throw new Error("TikTok video not found or private.");
        }
      } 
      
      // 🎯 YouTube, FB, Insta සඳහා Cobalt API + CORS Proxy
      else {
        // CORS bypass කිරීමට proxy එකක් භාවිතා කරමු
        const proxyUrl = "https://corsproxy.io/?";
        const targetApi = "https://api.cobalt.tools/api/json";
        
        const response = await fetch(proxyUrl + encodeURIComponent(targetApi), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({
            url: url,
            videoQuality: '720',
          })
        });

        const data = await response.json();
        if (data.url) {
          finalDownloadUrl = data.url;
        } else {
          throw new Error("Could not extract media link.");
        }
      }

      setDownloadResult(finalDownloadUrl);
    } catch (err) {
      console.error(err);
      setError("Server is heavy. Please try again or use another link.");
    } finally {
      setIsDownloading(false);
    }
  };

  const triggerDownload = () => {
    if (downloadResult) {
      // නව window එකක විවෘත කිරීම (Download ආරම්භ වේ)
      window.open(downloadResult, '_blank');
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 md:p-10 animate-in fade-in zoom-in duration-300">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-2xl" onClick={onClose}></div>

      <div className="relative w-full max-w-4xl h-[85vh] bg-[#0f172a]/90 border border-white/10 rounded-[50px] shadow-2xl flex flex-col overflow-hidden text-white">
        
        {/* Header Area */}
        <div className="w-full p-5 flex justify-between items-center border-b border-white/5 bg-white/5 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.4)]">
              <FaDownload className="text-white text-xl" />
            </div>
            <div>
              <h3 className="font-black uppercase italic text-sm tracking-widest leading-none">Media Extraction</h3>
              <p className="text-[8px] text-emerald-400 font-bold mt-1 uppercase tracking-widest flex items-center gap-1">
                <FaLock size={8}/> No Watermark Technology
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-12 h-12 bg-white/5 hover:bg-rose-600 rounded-2xl transition-all flex items-center justify-center border border-white/10 active:scale-90">
            <FaTimes size={20} />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 p-6 md:p-12 overflow-y-auto custom-scrollbar flex flex-col items-center">
          
          <div className="text-center mb-10">
            <h2 className="text-4xl md:text-7xl font-black italic uppercase leading-none tracking-tighter drop-shadow-2xl">
              HD <span className="text-emerald-500">PRO</span> PORTAL
            </h2>
            <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.6em] mt-4 italic">Powered by EduX Tech</p>
          </div>

          {/* Social Icons Indicators */}
          <div className="flex gap-8 mb-12 opacity-40">
            <FaTiktok size={30} className="hover:text-cyan-400 transition-colors" />
            <FaYoutube size={30} className="hover:text-red-600 transition-colors" />
            <FaFacebook size={30} className="hover:text-blue-600 transition-colors" />
            <FaInstagram size={30} className="hover:text-pink-600 transition-colors" />
          </div>

          {/* Input Box Area */}
          <div className="w-full max-w-2xl relative mb-10">
            <div className="absolute inset-y-0 left-6 flex items-center text-emerald-500">
              <FaLink size={20} />
            </div>
            <input 
              type="text" 
              placeholder="Paste link (TikTok, YouTube, etc.)" 
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-black/40 border-2 border-white/10 rounded-full py-7 pl-16 pr-8 text-sm font-bold focus:outline-none focus:border-emerald-500 transition-all shadow-inner"
            />
          </div>

          {/* Download Button Logic */}
          {!downloadResult && (
            <button 
              onClick={handleDownload}
              disabled={isDownloading}
              className={`flex items-center gap-4 px-20 py-7 rounded-full font-black uppercase tracking-widest text-[11px] transition-all shadow-2xl active:scale-95 ${
                isDownloading ? 'bg-slate-800 opacity-50' : 'bg-emerald-500 hover:bg-emerald-400 text-white'
              }`}
            >
              {isDownloading ? (
                <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : <FaCloudDownloadAlt size={24} />}
              {isDownloading ? 'Processing Link...' : 'Fetch Media'}
            </button>
          )}

          {/* Download Success Display */}
          {downloadResult && (
            <div className="animate-in zoom-in duration-500 flex flex-col items-center">
              <div className="w-24 h-24 bg-emerald-500 rounded-full flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(16,185,129,0.4)]">
                <FaCheckCircle size={50} />
              </div>
              <button 
                onClick={triggerDownload}
                className="px-24 py-7 rounded-full bg-white text-black font-black uppercase text-xs tracking-widest hover:bg-emerald-500 hover:text-white transition-all shadow-2xl"
              >
                Save Without Watermark
              </button>
              <button onClick={() => setDownloadResult(null)} className="mt-8 text-[10px] font-black opacity-30 hover:opacity-100 uppercase underline tracking-widest">Download another video</button>
            </div>
          )}

          {error && (
            <div className="mt-8 flex items-center gap-3 text-rose-500 bg-rose-500/10 px-8 py-4 rounded-3xl border border-rose-500/20 animate-bounce">
              <FaExclamationTriangle />
              <span className="text-[10px] font-black uppercase tracking-widest">{error}</span>
            </div>
          )}

          {/* Informative Grid */}
          <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-10 w-full max-w-4xl text-center border-t border-white/5 pt-16">
            <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-emerald-500 italic">No Watermark</h4>
                <p className="text-[9px] opacity-30 font-bold tracking-tighter">TikTok videos are fully processed to remove all brand logos.</p>
            </div>
            <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-emerald-500 italic">Unlimited Space</h4>
                <p className="text-[9px] opacity-30 font-bold tracking-tighter">Download as many videos as you want without any restrictions.</p>
            </div>
            <div className="space-y-2">
                <h4 className="text-[10px] font-black uppercase text-emerald-500 italic">Fast Extraction</h4>
                <p className="text-[9px] opacity-30 font-bold tracking-tighter">Links are fetched directly from social servers for max speed.</p>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Downloader;