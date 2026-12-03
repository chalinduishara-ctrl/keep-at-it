import React, { useState } from 'react';
import {
  BookOpen,
  MessageSquare,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  UserX,
  Users,
} from 'lucide-react';
import type {
  PeerScholar,
  SocialPost,
  StoryItem,
  StudyGroup,
  StudyResource,
} from '../types/edux';

interface AdminOverviewProps {
  currentAdminUid: string;
  peers: PeerScholar[];
  resources: StudyResource[];
  posts: SocialPost[];
  stories: StoryItem[];
  groups: StudyGroup[];
  onDeleteResource: (id: string) => void;
  onDeletePost: (id: string) => void;
  onDeleteStory: (id: string) => void;
  onDeleteGroup: (id: string) => void;
  onDeleteScholarData: (uid: string) => Promise<void> | void;
  onOpenAppRelease?: () => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  currentAdminUid,
  peers,
  resources,
  posts,
  stories,
  groups,
  onDeleteResource,
  onDeletePost,
  onDeleteStory,
  onDeleteGroup,
  onDeleteScholarData,
  onOpenAppRelease,
}) => {
  const onlineScholars = peers.filter((p) => p.isOnline).length + 1;
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const handleConfirmScholarDelete = async (uid: string) => {
    setBusyUid(uid);
    try {
      await Promise.resolve(onDeleteScholarData(uid));
    } finally {
      setBusyUid(null);
      setConfirmTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Admin Moderation Console
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Full moderation controls for notes, papers, posts, stories, study groups, and scholar records
              </p>
            </div>
          </div>

          {onOpenAppRelease && (
            <button
              type="button"
              onClick={onOpenAppRelease}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-2 shadow-sm shadow-sky-600/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Manage APK Release</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 min-[340px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {peers.length + 1}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Public Scholars ({onlineScholars} online)
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10">
            <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {resources.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Study Materials</p>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10">
            <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {posts.length + stories.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {posts.length} Posts · {stories.length} Stories
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {groups.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">All Study Groups</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Study Materials (anonymous metadata only) */}
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Library Notes &amp; Papers
          </h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {resources.map((res) => {
              const key = `res:${res.id}`;
              return (
                <div
                  key={res.id}
                  className="p-3 sm:p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{res.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {res.level.toUpperCase()} · {res.subjectName} · {res.fileType}
                    </p>
                  </div>
                  {!res.id.startsWith('res-') && (
                    confirmTarget === key ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteResource(res.id);
                            setConfirmTarget(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(key)}
                        aria-label={`Remove ${res.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Community Posts */}
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Community Posts</h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {posts.map((post) => {
              const key = `post:${post.id}`;
              return (
                <div
                  key={post.id}
                  className="p-3 sm:p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{post.userName}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{post.text}</p>
                  </div>
                  {!post.id.startsWith('post-') && (
                    confirmTarget === key ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeletePost(post.id);
                            setConfirmTarget(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(key)}
                        aria-label={`Remove post by ${post.userName}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              );
            })}
            {posts.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No live community posts.</p>
            )}
          </div>
        </section>

        {/* 24h Study Stories */}
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Active 24h Stories ({stories.length})
          </h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {stories.map((story) => {
              const key = `story:${story.id}`;
              return (
                <div
                  key={story.id}
                  className="p-3 sm:p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{story.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {story.userName} · {story.caption}
                    </p>
                  </div>
                  {!story.id.startsWith('story-') && (
                    confirmTarget === key ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteStory(story.id);
                            setConfirmTarget(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(key)}
                        aria-label={`Remove story ${story.title}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              );
            })}
            {stories.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No active stories.</p>
            )}
          </div>
        </section>

        {/* All Study Groups */}
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            All Study Groups ({groups.length})
          </h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {groups.map((grp) => {
              const key = `grp:${grp.id}`;
              return (
                <div
                  key={grp.id}
                  className="p-3 sm:p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{grp.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono">
                      ID: {grp.displayId} · {grp.subject} · {grp.members.length} members
                    </p>
                  </div>
                  {!grp.id.startsWith('grp-') && (
                    confirmTarget === key ? (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteGroup(grp.id);
                            setConfirmTarget(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(key)}
                        aria-label={`Delete study group ${grp.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              );
            })}
            {groups.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No study groups found.</p>
            )}
          </div>
        </section>
      </div>

      {/* Scholars Directory & Moderation Cleanup */}
      <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <UserX className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            Registered Scholars Moderation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Remove a scholar&apos;s cloud workspace, profile, posts, stories, and personal records (shared library materials stay anonymized).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto custom-scrollbar">
          {peers.map((peer) => {
            const key = `peer:${peer.uid}`;
            const isSelf = peer.uid === currentAdminUid;
            const isBusy = busyUid === peer.uid;
            return (
              <div
                key={peer.uid}
                className="p-3 sm:p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{peer.displayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {peer.stream} · {peer.totalStudyMinutes}m
                  </p>
                </div>
                {!isSelf && (
                  confirmTarget === key ? (
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleConfirmScholarDelete(peer.uid)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmTarget(null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(key)}
                      aria-label={`Delete scholar data for ${peer.displayName}`}
                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )
                )}
              </div>
            );
          })}
          {peers.length === 0 && (
            <p className="md:col-span-2 text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No public scholar records to moderate.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

