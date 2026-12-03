import React, { useMemo, useState } from 'react';
import { AlertTriangle, Award, Check, Edit3, LogOut, Plus, Trash2, Trophy, X } from 'lucide-react';
import { AL_STREAM_OPTIONS, AL_SUBJECTS, DEFAULT_OL_SUBJECT_IDS, OL_SUBJECTS } from '../data/seedData';
import type { PeerScholar, StudyLevel, UserProfile } from '../types/edux';
import { buildStudyLeaderboard } from '../utils/studyStats';
import { sanitizeImageDataUrl } from '../lib/validation';
import { ScholarAvatar } from './ScholarAvatar';

interface ProfileViewProps {
  profile: UserProfile;
  peers: PeerScholar[];
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onAddGalleryItem: (title: string, caption: string, dataUrl?: string) => void;
  onSignOut?: () => void;
  onDeleteAccount?: (options: { deleteUploadedResources: boolean }) => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  peers,
  onUpdateProfile,
  onAddGalleryItem,
  onSignOut,
  onDeleteAccount,
}) => {
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [ageInput, setAgeInput] = useState<number>(profile.age ?? 18);
  const [levelInput, setLevelInput] = useState<StudyLevel>(profile.studyLevel ?? 'al');
  const [streamInput, setStreamInput] = useState(profile.stream);
  const [subjectsInput, setSubjectsInput] = useState<string[]>(profile.selectedSubjects ?? []);
  const [bioInput, setBioInput] = useState(profile.bio);
  const [savedNotice, setSavedNotice] = useState(false);

  const [showAddGallery, setShowAddGallery] = useState(false);
  const [galleryTitle, setGalleryTitle] = useState('');
  const [galleryCaption, setGalleryCaption] = useState('');
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deleteUploadedNotes, setDeleteUploadedNotes] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const leaderboard = useMemo(
    () => buildStudyLeaderboard(profile, peers, 6),
    [profile, peers]
  );

  const levelGoalMinutes = 600;
  const progressPercent = Math.min(100, Math.round((profile.totalStudyMinutes / levelGoalMinutes) * 100));

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    onUpdateProfile({
      displayName: nameInput.trim(),
      age: ageInput,
      studyLevel: levelInput,
      stream: levelInput === 'ol' ? 'G.C.E. O/L' : streamInput.trim() || profile.stream,
      selectedSubjects: subjectsInput,
      bio: bioInput.trim(),
      onboardingCompleted: true,
    });
    setEditing(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCreateGallery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryTitle.trim()) return;
    onAddGalleryItem(galleryTitle.trim(), galleryCaption.trim() || 'Study milestone');
    setGalleryTitle('');
    setGalleryCaption('');
    setShowAddGallery(false);
  };

  return (
    <div className="space-y-6">
      {/* Profile Card */}
      <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <ScholarAvatar name={profile.displayName} photoURL={profile.photoURL} size="xl" online />
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {profile.stream}
                {profile.age ? ` · Age ${profile.age}` : ''}
                {profile.email ? ` · ${profile.email}` : ''}
              </p>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight truncate">
                {profile.displayName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">{profile.bio}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
            {savedNotice && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 mr-2">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.displayName);
                setAgeInput(profile.age ?? 18);
                setLevelInput(profile.studyLevel ?? 'al');
                setStreamInput(profile.stream);
                setSubjectsInput(profile.selectedSubjects ?? []);
                setBioInput(profile.bio);
                setEditing(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Profile
            </button>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            )}
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-6 sm:mt-8 pt-5 sm:pt-6 border-t border-slate-200/70 dark:border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Study Minutes</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {profile.totalStudyMinutes}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Focus Sessions</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {profile.sessionsCompleted}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Followers</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {profile.followers.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Following</p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {profile.following.length}
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Leaderboard & Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Leaderboard */}
        <section className="lg:col-span-7 glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 dark:border-slate-700/60">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Study Leaderboard</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ranked by verified focus minutes</p>
              </div>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Top {leaderboard.length}</span>
          </div>

          <div className="space-y-2.5">
            {leaderboard.map((entry) => (
              <div
                key={entry.uid}
                className={`p-3.5 rounded-2xl border flex items-center justify-between gap-4 ${
                  entry.isCurrentUser
                    ? 'bg-sky-50/80 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800/70'
                    : 'bg-white/65 dark:bg-slate-900/55 border-slate-200/70 dark:border-slate-700/60'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-6 text-center font-mono text-sm font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    {entry.rank}
                  </span>
                  <ScholarAvatar
                    name={entry.displayName}
                    photoURL={
                      entry.isCurrentUser
                        ? profile.photoURL
                        : peers.find((p) => p.uid === entry.uid)?.photoURL
                    }
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {entry.displayName}
                      {entry.isCurrentUser ? ' (You)' : ''}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{entry.stream}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {entry.totalStudyMinutes} min
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Study Gallery & Next Milestone */}
        <section className="lg:col-span-5 glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Award className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Scholar Milestone</h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              You have completed <span className="font-mono font-semibold">{profile.totalStudyMinutes}</span> of{' '}
              <span className="font-mono font-semibold">{levelGoalMinutes}</span> minutes toward the Gold Scholar tier.
            </p>
            <div className="mt-3 h-2.5 bg-sky-100 dark:bg-slate-800 rounded-full overflow-hidden border border-sky-200/70 dark:border-slate-700/80">
              <div
                className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">{progressPercent}% achieved</p>
          </div>

          <div className="pt-5 border-t border-slate-200/70 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Study Desk &amp; Note Snapshots</h3>
              <button
                type="button"
                onClick={() => setShowAddGallery(true)}
                className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              {profile.gallery.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-white/75 dark:bg-slate-900/60 overflow-hidden p-3 space-y-1.5"
                >
                  {(() => {
                    const safeDataUrl = sanitizeImageDataUrl(item.dataUrl);
                    return safeDataUrl ? (
                      <img
                        src={safeDataUrl}
                        alt={item.title}
                        className="w-full h-24 object-cover rounded-xl mb-2"
                      />
                    ) : null;
                  })()}
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{item.caption}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {onDeleteAccount && (
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-rose-200/70 dark:border-rose-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Delete Account &amp; Personal Data
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Permanently delete your account, profile, tasks, timetable, and messages. Shared study notes can optionally remain anonymously.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmInput('');
              setDeleteUploadedNotes(false);
              setDeleteError('');
              setShowDeleteAccountModal(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-xs font-semibold text-rose-700 dark:text-rose-300 inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </button>
        </section>
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={handleSaveProfile} className="glass-surface-strong w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Edit Scholar Profile</h3>
              <button type="button" onClick={() => setEditing(false)} aria-label="Close" className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-3">
              <div className="min-[380px]:col-span-2">
                <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                <input
                  id="prof-name"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="prof-age" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Age</label>
                <input
                  id="prof-age"
                  type="number"
                  min={10}
                  max={60}
                  value={ageInput}
                  onChange={(e) => setAgeInput(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Exam Level</span>
              <div className="grid grid-cols-2 gap-2">
                {(['ol', 'al'] as StudyLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setLevelInput(lvl);
                      if (lvl === 'ol') {
                        setSubjectsInput(DEFAULT_OL_SUBJECT_IDS);
                      } else {
                        const preset = AL_STREAM_OPTIONS.find((s) => s.label === streamInput) ?? AL_STREAM_OPTIONS[0];
                        setStreamInput(preset.label);
                        setSubjectsInput(preset.defaultSubjectIds);
                      }
                    }}
                    className={`min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer ${
                      levelInput === lvl
                        ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 text-white dark:text-slate-950'
                        : 'bg-white dark:bg-slate-900/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {lvl === 'ol' ? 'G.C.E. O/L' : 'G.C.E. A/L'}
                  </button>
                ))}
              </div>
            </div>

            {levelInput === 'al' && (
              <div>
                <label htmlFor="prof-stream" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">A/L Stream</label>
                <select
                  id="prof-stream"
                  value={streamInput}
                  onChange={(e) => {
                    const nextStream = e.target.value;
                    setStreamInput(nextStream);
                    const preset = AL_STREAM_OPTIONS.find((s) => s.label === nextStream);
                    if (preset) setSubjectsInput(preset.defaultSubjectIds);
                  }}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
                >
                  {AL_STREAM_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.label}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Your {levelInput.toUpperCase()} Subjects
              </span>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                {(levelInput === 'ol' ? OL_SUBJECTS : AL_SUBJECTS).map((sub) => {
                  const picked = subjectsInput.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() =>
                        setSubjectsInput((prev) =>
                          prev.includes(sub.id) ? prev.filter((id) => id !== sub.id) : [...prev, sub.id]
                        )
                      }
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left text-xs truncate cursor-pointer ${
                        picked
                          ? 'bg-sky-600 dark:bg-sky-500 border-sky-600 text-white dark:text-slate-950 font-semibold'
                          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {sub.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Study Bio</label>
              <textarea
                id="prof-bio"
                rows={3}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className="w-full bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">Cancel</button>
              <button type="submit" className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Add Gallery Snapshot Modal */}
      {showAddGallery && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateGallery} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Add Study Snapshot</h3>
              <button type="button" onClick={() => setShowAddGallery(false)} aria-label="Close" className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="gal-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Title</label>
              <input
                id="gal-title"
                type="text"
                required
                value={galleryTitle}
                onChange={(e) => setGalleryTitle(e.target.value)}
                placeholder="e.g., Chemistry Lab Notes"
                className="w-full bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="gal-cap" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Caption</label>
              <input
                id="gal-cap"
                type="text"
                value={galleryCaption}
                onChange={(e) => setGalleryCaption(e.target.value)}
                placeholder="Summary of your note or setup"
                className="w-full bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddGallery(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer">Save Milestone</button>
            </div>
          </form>
        </div>
      )}
      {showDeleteAccountModal && onDeleteAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-delete-account-title"
          onClick={() => !deletingAccount && setShowDeleteAccountModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (deleteConfirmInput.trim().toUpperCase() !== 'DELETE' || deletingAccount) return;
              setDeletingAccount(true);
              setDeleteError('');
              try {
                await onDeleteAccount({ deleteUploadedResources: deleteUploadedNotes });
              } catch (err) {
                setDeleteError(
                  err instanceof Error ? err.message : 'Unable to delete account right now. Please sign in again and retry.'
                );
                setDeletingAccount(false);
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-4 border border-rose-200/80 dark:border-rose-500/30"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="profile-delete-account-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Delete Your Account
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    All your personal workspace records will be permanently removed
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                aria-label="Close"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-sky-50/80 dark:bg-slate-900/65 border border-sky-200/80 dark:border-slate-700/70 cursor-pointer">
              <input
                type="checkbox"
                checked={deleteUploadedNotes}
                onChange={(e) => setDeleteUploadedNotes(e.target.checked)}
                disabled={deletingAccount}
                className="mt-0.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                Also delete my uploaded notes &amp; past papers from the shared library (if unchecked, they stay anonymously for everyone).
              </span>
            </label>

            <div>
              <label htmlFor="prof-delete-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Type <span className="font-mono text-rose-600 dark:text-rose-400">DELETE</span> to confirm
              </label>
              <input
                id="prof-delete-confirm"
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                disabled={deletingAccount}
                placeholder="DELETE"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 text-sm font-mono uppercase text-slate-900 dark:text-slate-100"
              />
            </div>

            {deleteError && (
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700/60 rounded-xl px-3 py-2">
                {deleteError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteAccountModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingAccount || deleteConfirmInput.trim().toUpperCase() !== 'DELETE'}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                {deletingAccount ? 'Deleting Account...' : 'Delete Permanently'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
