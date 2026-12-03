import React from 'react';
import { BookOpen, MessageSquare, Shield, Smartphone, Trash2, Users } from 'lucide-react';
import type { PeerScholar, SocialPost, StudyGroup, StudyResource } from '../types/edux';

interface AdminOverviewProps {
  peers: PeerScholar[];
  resources: StudyResource[];
  posts: SocialPost[];
  groups: StudyGroup[];
  onDeleteResource: (id: string) => void;
  onDeletePost: (id: string) => void;
  onOpenAppRelease?: () => void;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  peers,
  resources,
  posts,
  groups,
  onDeleteResource,
  onDeletePost,
  onOpenAppRelease,
}) => {
  const onlineScholars = peers.filter((p) => p.isOnline).length + 1;

  return (
    <div className="space-y-6">
      <section className="glass-surface rounded-3xl p-6 md:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/20 border border-sky-200 dark:border-sky-400/30 text-sky-700 dark:text-sky-300 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Admin Moderation Console
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live Firestore academic counts and content moderation tools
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
              {posts.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Community Posts</p>
          </div>
          <div className="p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 mb-2" />
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
              {groups.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Joined Study Groups</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-surface rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Library Uploads</h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {resources.map((res) => (
              <div
                key={res.id}
                className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{res.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {res.level.toUpperCase()} · {res.subjectName} · {res.uploadedBy}
                  </p>
                </div>
                {!res.id.startsWith('res-') && (
                  <button
                    type="button"
                    onClick={() => onDeleteResource(res.id)}
                    aria-label={`Remove ${res.title}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="glass-surface rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Community Posts</h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
            {posts.map((post) => (
              <div
                key={post.id}
                className="p-3.5 rounded-2xl bg-sky-50/75 dark:bg-slate-800/45 border border-sky-200/80 dark:border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{post.userName}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{post.text}</p>
                </div>
                {!post.id.startsWith('post-') && (
                  <button
                    type="button"
                    onClick={() => onDeletePost(post.id)}
                    aria-label={`Remove post by ${post.userName}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
