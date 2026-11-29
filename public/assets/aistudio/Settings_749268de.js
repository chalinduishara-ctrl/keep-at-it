import React, { useState, useEffect } from 'react';
import { 
  FaMoon, FaSun, FaUser, FaBell, FaLock, FaEye, FaPalette, 
  FaVolumeUp, FaGlobe, FaDatabase, FaShieldAlt, FaHistory 
} from 'react-icons/fa';

const Settings = ({ user }) => {
  // මුලින්ම localStorage එකේ තියෙන theme එක බලනවා
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  const [settings, setSettings] = useState({
    pushNotifications: true,
    emailAlerts: false,
    publicProfile: true,
    compactView: false,
    autoSave: true,
    soundEffects: true,
    twoFactor: false,
    lowDataMode: false,
    firstDayMonday: true,
    showOnlineStatus: true,
  });

  // Theme එක වෙනස් කරන function එක
  const toggleTheme = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    
    if (newDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const toggleSetting = (key) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const SettingRow = ({ icon, label, description, type, value, onChange }) => (
    <div className="flex items-center justify-between p-4 hover:bg-white/20 dark:hover:bg-white/5 rounded-3xl transition-all">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 bg-pink-500/10 text-pink-500 rounded-2xl flex items-center justify-center text-lg">
          {icon}
        </div>
        <div>
          <h4 className="text-sm font-black text-slate-800 dark:text-white transition-colors">{label}</h4>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-tight">{description}</p>
        </div>
      </div>
      {type === 'toggle' ? (
        <button 
          onClick={onChange}
          className={`w-12 h-6 rounded-full transition-all relative ${value ? 'bg-pink-500' : 'bg-slate-300 dark:bg-slate-700'}`}
        >
          <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${value ? 'left-7' : 'left-1'}`}></div>
        </button>
      ) : (
        <button className="text-slate-400 hover:text-pink-500 font-black text-xs uppercase tracking-widest">Manage</button>
      )}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto pb-10 animate-in fade-in duration-500">
      {/* Container - Light mode එකේදී සුදු පාටටත් Dark mode එකේදී තද නිල් පාටටත් පෙනේ */}
      <div className="bg-white/40 dark:bg-slate-900/60 backdrop-blur-3xl rounded-[50px] p-6 md:p-10 shadow-2xl border border-white/20 transition-all duration-500">
        
        {/* Header */}
        <div className="mb-10">
          <h2 className="text-3xl font-black italic text-slate-800 dark:text-white tracking-tighter uppercase">System Settings</h2>
          <p className="text-pink-600 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest mt-1">Configure your DashBurd experience</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          {/* Section 1: Appearance */}
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-pink-500 font-black text-[10px] uppercase tracking-[0.3em] mb-2 px-2">
              <FaPalette /> Appearance
            </h3>
            <div className="bg-white/20 dark:bg-black/20 rounded-[35px] p-2 border border-white/10">
              <SettingRow 
                icon={darkMode ? <FaMoon /> : <FaSun />} 
                label="Dark Mode" 
                description="Sakura Light vs Deep Dark"
                type="toggle"
                value={darkMode}
                onChange={toggleTheme}
              />
              <SettingRow icon={<FaEye />} label="Compact View" description="Less padding, more content" type="toggle" value={settings.compactView} onChange={() => toggleSetting('compactView')} />
              <SettingRow icon={<FaPalette />} label="Accent Color" description="Pink Sakura" type="manage" />
            </div>
          </div>

          {/* Section 2: Notifications */}
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-purple-500 font-black text-[10px] uppercase tracking-[0.3em] mb-2 px-2">
              <FaBell /> Notifications
            </h3>
            <div className="bg-white/20 dark:bg-black/20 rounded-[35px] p-2 border border-white/10">
              <SettingRow icon={<FaBell />} label="Push Alerts" description="Instant system notifications" type="toggle" value={settings.pushNotifications} onChange={() => toggleSetting('pushNotifications')} />
              <SettingRow icon={<FaVolumeUp />} label="Sound Effects" description="Interface audio feedback" type="toggle" value={settings.soundEffects} onChange={() => toggleSetting('soundEffects')} />
            </div>
          </div>

          {/* Section 3: Privacy */}
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-blue-500 font-black text-[10px] uppercase tracking-[0.3em] mb-2 px-2">
              <FaShieldAlt /> Privacy
            </h3>
            <div className="bg-white/20 dark:bg-black/20 rounded-[35px] p-2 border border-white/10">
              <SettingRow icon={<FaUser />} label="Public Profile" description="Visible to other students" type="toggle" value={settings.publicProfile} onChange={() => toggleSetting('publicProfile')} />
              <SettingRow icon={<FaLock />} label="Two-Factor" description="Extra account security" type="toggle" value={settings.twoFactor} onChange={() => toggleSetting('twoFactor')} />
            </div>
          </div>

          {/* Section 4: Data */}
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-orange-500 font-black text-[10px] uppercase tracking-[0.3em] mb-2 px-2">
              <FaDatabase /> Data
            </h3>
            <div className="bg-white/20 dark:bg-black/20 rounded-[35px] p-2 border border-white/10">
              <SettingRow icon={<FaHistory />} label="Auto-Save" description="Real-time document backup" type="toggle" value={settings.autoSave} onChange={() => toggleSetting('autoSave')} />
              <SettingRow icon={<FaDatabase />} label="Low Data" description="Optimize image loading" type="toggle" value={settings.lowDataMode} onChange={() => toggleSetting('lowDataMode')} />
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="mt-12 flex justify-end gap-4 border-t border-white/10 pt-8">
          <button className="px-8 py-3 rounded-2xl font-black text-[10px] text-slate-500 dark:text-white/30 hover:text-pink-500 transition-all uppercase tracking-widest">Reset</button>
          <button className="px-10 py-3 bg-slate-900 dark:bg-pink-600 text-white rounded-2xl font-black text-[10px] shadow-xl transition-all uppercase tracking-widest active:scale-95">Save Changes</button>
        </div>

      </div>
    </div>
  );
};

export default Settings;
