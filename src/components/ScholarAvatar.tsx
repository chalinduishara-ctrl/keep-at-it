import React, { useEffect, useState } from 'react';
import { sanitizePhotoUrl } from '../lib/validation';

interface ScholarAvatarProps {
  name: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs rounded-lg',
  md: 'w-10 h-10 text-sm rounded-xl',
  lg: 'w-14 h-14 text-lg rounded-2xl',
  xl: 'w-20 h-20 text-2xl rounded-2xl',
};

const BG_PALETTES = [
  'bg-sky-100 dark:bg-sky-500/20 text-sky-700 dark:text-sky-200 border-sky-200 dark:border-sky-400/30',
  'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border-indigo-200 dark:border-indigo-400/30',
  'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-400/30',
  'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-400/30',
  'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'DA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashName(name: string): number {
  let sum = 0;
  for (let i = 0; i < name.length; i++) {
    sum += name.charCodeAt(i);
  }
  return sum % BG_PALETTES.length;
}

export const ScholarAvatar: React.FC<ScholarAvatarProps> = ({
  name,
  photoURL,
  size = 'md',
  online,
}) => {
  const [imgError, setImgError] = useState(false);
  const safePhoto = sanitizePhotoUrl(photoURL);
  const palette = BG_PALETTES[hashName(name)];

  useEffect(() => {
    setImgError(false);
  }, [safePhoto]);

  return (
    <div className="relative inline-flex shrink-0">
      {safePhoto && !imgError ? (
        <img
          src={safePhoto}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${SIZE_CLASSES[size]} border border-sky-200/80 dark:border-white/15 object-cover select-none`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size]} ${palette} border font-display font-bold flex items-center justify-center select-none`}
          aria-hidden="true"
        >
          {getInitials(name)}
        </div>
      )}
      {online && (
        <span
          title="Online"
          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
        />
      )}
    </div>
  );
};
