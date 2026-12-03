import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileArchive,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  deleteAppReleaseApk,
  fetchAppReleaseStatus,
  getAppReleaseDownloadUrl,
  uploadAppReleaseApk,
} from '../lib/apiClient';
import type { AppReleaseInfo } from '../types/edux';

interface DownloadAppViewProps {
  isAdmin: boolean;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently updated';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const INSTALL_STEPS = [
  {
    num: '01.',
    title: 'Download the APK package',
    detail: 'Tap Download APK above to save the signed Android installer to your phone.',
  },
  {
    num: '02.',
    title: 'Allow Android package install',
    detail: 'Open the downloaded .apk file and allow your browser to install apps if prompted.',
  },
  {
    num: '03.',
    title: 'Sign in with Google',
    detail: 'Open Do at it and continue with your Google account to sync your timetable and notes.',
  },
] as const;

export const DownloadAppView: React.FC<DownloadAppViewProps> = ({ isAdmin }) => {
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Admin-only management states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [versionInput, setVersionInput] = useState('1.0.0');
  const [notesInput, setNotesInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAppReleaseStatus();
      setRelease(res.release);
      if (res.release?.version) {
        setVersionInput(res.release.version);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check Android app release.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleFileSelected = (file: File | null) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setSelectedFile(null);
      setErrorMsg('Please select a valid Android .apk file.');
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedFile || uploading) return;

    setUploading(true);
    setUploadPct(0);
    setErrorMsg('');
    setStatusMsg('');

    try {
      const res = await uploadAppReleaseApk(selectedFile, {
        version: versionInput.trim() || '1.0.0',
        releaseNotes: notesInput.trim(),
        onProgress: (pct) => setUploadPct(pct),
      });
      setRelease(res.release);
      setSelectedFile(null);
      setNotesInput('');
      setConfirmDelete(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setStatusMsg('Android APK uploaded and published for all scholars.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload APK.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || deleting) return;
    setDeleting(true);
    setErrorMsg('');
    setStatusMsg('');

    try {
      await deleteAppReleaseApk();
      setRelease(null);
      setConfirmDelete(false);
      setStatusMsg('Android APK release deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete APK.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadClick = () => {
    // Refresh metadata shortly after initiating browser download so download count stays current
    setTimeout(() => {
      void loadStatus();
    }, 1500);
  };

  const downloadUrl = getAppReleaseDownloadUrl();

  return (
    <div className="space-y-6">
      {/* Main Download App Card */}
      <section className="glass-surface-strong rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-5 border-b border-slate-200/75 dark:border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm shadow-sky-600/25">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Download App
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Official Android APK build for Do at it · Synced with your study workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadStatus()}
            disabled={loading}
            aria-label="Refresh APK release status"
            className="min-h-[40px] px-3.5 rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/85 dark:bg-slate-800/65 hover:bg-sky-50 dark:hover:bg-slate-800 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl px-4 py-3 border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 text-xs font-semibold flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="rounded-2xl px-4 py-3 border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMsg}</span>
          </div>
        )}

        {loading && !release ? (
          <div className="p-8 rounded-2xl bg-white/75 dark:bg-slate-900/50 border border-sky-100 dark:border-white/10 text-center text-sm text-slate-500 dark:text-slate-400">
            Checking latest Android release...
          </div>
        ) : release ? (
          <div className="rounded-2xl bg-white/85 dark:bg-slate-900/60 border border-sky-200/80 dark:border-white/12 p-4 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-400/25 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <FileArchive className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                      {release.fileName}
                    </h2>
                    <span className="font-mono tabular-nums text-xs font-bold text-sky-700 dark:text-sky-300">
                      v{release.version}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {formatFileSize(release.sizeBytes)} · Updated {formatDate(release.uploadedAt)} · {release.downloadCount} download{release.downloadCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  href={downloadUrl}
                  download={release.fileName}
                  onClick={handleDownloadClick}
                  className="min-h-[46px] px-5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm shadow-sky-600/25 transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Download APK</span>
                </a>

                {isAdmin && !confirmDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[46px] px-4 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete APK</span>
                  </button>
                )}
              </div>
            </div>

            {isAdmin && confirmDelete && (
              <div className="rounded-xl p-3.5 border border-rose-200 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-950/45 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                  Remove {release.fileName}? Users will no longer be able to download it until you upload a new APK.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="min-h-[36px] px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            )}

            {release.releaseNotes && (
              <div className="pt-3 border-t border-slate-200/75 dark:border-white/10">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Release Notes
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                  {release.releaseNotes}
                </p>
              </div>
            )}

            {release.sha256 && (
              <div className="pt-3 border-t border-slate-200/75 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Verified APK Checksum (SHA-256)
                </span>
                <code className="font-mono break-all text-slate-600 dark:text-slate-300">
                  {release.sha256}
                </code>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-white/80 dark:bg-slate-900/50 border border-sky-200/70 dark:border-white/10 p-6 sm:p-8 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/25 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto mb-3">
              <Smartphone className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              No Android APK uploaded yet
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              {isAdmin
                ? 'Upload your built app-release.apk file below so students can download and install it directly from this page.'
                : 'The administrator has not published an Android APK build yet. Please check back soon.'}
            </p>
          </div>
        )}

        {/* Quick Installation Guide */}
        <div className="divide-y divide-slate-200/80 dark:divide-white/10 border-t border-slate-200/80 dark:border-white/10 pt-2">
          {INSTALL_STEPS.map((step) => (
            <div key={step.num} className="py-3 flex items-baseline gap-3">
              <span className="font-mono tabular-nums text-xs font-bold text-sky-700 dark:text-sky-300 shrink-0">
                {step.num}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {step.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin-Only APK Upload / Replace Panel */}
      {isAdmin && (
        <section
          aria-label="Admin APK Publisher"
          className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 space-y-5"
        >
          <div className="flex items-center gap-3 pb-4 border-b border-slate-200/75 dark:border-white/10">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <UploadCloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {release ? 'Upload Replacement APK (Admin Only)' : 'Upload Android APK (Admin Only)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Only visible to the workspace administrator · Supports .apk files up to 150 MB
              </p>
            </div>
          </div>

          <form onSubmit={handleUpload} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor="apk-file-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Android APK File (.apk)
                </label>
                <input
                  id="apk-file-input"
                  ref={fileInputRef}
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  disabled={uploading}
                  onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                  className="w-full max-w-full overflow-hidden text-xs text-slate-700 dark:text-slate-200 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-sky-600 file:text-white hover:file:bg-sky-700 file:cursor-pointer rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/90 dark:bg-slate-900/70 p-2 cursor-pointer"
                />
                {selectedFile && (
                  <p className="text-xs font-mono text-sky-700 dark:text-sky-300">
                    Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="apk-version-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Version
                </label>
                <input
                  id="apk-version-input"
                  type="text"
                  value={versionInput}
                  disabled={uploading}
                  maxLength={32}
                  onChange={(e) => setVersionInput(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/90 dark:bg-slate-900/70 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="apk-notes-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Release Notes (Optional)
              </label>
              <textarea
                id="apk-notes-input"
                rows={2}
                maxLength={400}
                disabled={uploading}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="e.g., Fixed onboarding layout and updated Do at it Android UI."
                className="w-full px-3.5 py-2.5 rounded-xl border border-sky-200/90 dark:border-white/15 bg-white/90 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50 resize-y"
              />
            </div>

            {uploading && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-sky-700 dark:text-sky-300 font-mono tabular-nums">
                  <span>Uploading APK to server...</span>
                  <span>{uploadPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-150"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="min-h-[46px] px-5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center gap-2 shadow-sm shadow-sky-600/25 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <UploadCloud className="w-4 h-4" />
                <span>
                  {uploading
                    ? `Uploading (${uploadPct}%)...`
                    : release
                      ? 'Replace & Publish APK'
                      : 'Upload & Publish APK'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};
