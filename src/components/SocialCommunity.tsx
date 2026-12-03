import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Send,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AL_SUBJECTS, OL_SUBJECTS } from '../data/seedData';
import { BLUEPRINT_LIMITS, sanitizeImageDataUrl } from '../lib/validation';
import type { PeerScholar, PostComment, SocialPost, StoryItem, UserProfile } from '../types/edux';
import { ScholarAvatar } from './ScholarAvatar';

interface SocialCommunityProps {
  profile: UserProfile;
  isAdmin?: boolean;
  posts: SocialPost[];
  stories: StoryItem[];
  peers: PeerScholar[];
  postCommentsMap?: Record<string, PostComment[]>;
  onSelectPostComments?: (postId: string) => void;
  onCreatePost: (post: SocialPost) => void;
  onDeletePost?: (postId: string) => void;
  onDeleteComment?: (postId: string, commentId: string) => void;
  onToggleLike: (postId: string) => void;
  onToggleBookmarkPost: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onCreateStory: (story: StoryItem) => void;
  onDeleteStory?: (storyId: string) => void;
  onMarkStoryViewed?: (storyId: string) => void;
  onToggleFollow: (peerId: string) => void;
  onMessagePeer?: (peer: PeerScholar) => void;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const SocialCommunity: React.FC<SocialCommunityProps> = ({
  profile,
  isAdmin = false,
  posts,
  stories,
  peers,
  postCommentsMap,
  onSelectPostComments,
  onCreatePost,
  onDeletePost,
  onDeleteComment,
  onToggleLike,
  onToggleBookmarkPost,
  onAddComment,
  onCreateStory,
  onDeleteStory,
  onMarkStoryViewed,
  onToggleFollow,
  onMessagePeer,
}) => {
  const subjectTagOptions = useMemo(() => {
    const allCatalog = profile.studyLevel === 'ol'
      ? [...OL_SUBJECTS, ...AL_SUBJECTS]
      : [...AL_SUBJECTS, ...OL_SUBJECTS];
    const selectedNames = (profile.selectedSubjects ?? [])
      .map((id) => allCatalog.find((s) => s.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    const levelNames = (profile.studyLevel === 'ol' ? OL_SUBJECTS : AL_SUBJECTS).map((s) => s.name);
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const name of [...selectedNames, ...levelNames, 'O/L General', 'General']) {
      if (!seen.has(name)) {
        seen.add(name);
        ordered.push(name);
      }
    }
    return ordered;
  }, [profile.selectedSubjects, profile.studyLevel]);

  const [postText, setPostText] = useState('');
  const [subjectTag, setSubjectTag] = useState(() => subjectTagOptions[0] ?? 'General');
  const [postImage, setPostImage] = useState<string | undefined>(undefined);
  const [postError, setPostError] = useState('');

  useEffect(() => {
    const first = subjectTagOptions[0];
    if (first && (!subjectTagOptions.includes(subjectTag) || subjectTag === 'Physics')) {
      setSubjectTag(first);
    }
  }, [subjectTagOptions]);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [activeStory, setActiveStory] = useState<StoryItem | null>(null);
  const [storyPlaying, setStoryPlaying] = useState(true);
  const [storyProgress, setStoryProgress] = useState(0);
  const [showAddStory, setShowAddStory] = useState(false);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [selectedPeer, setSelectedPeer] = useState<PeerScholar | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    if (!activeStory || !storyPlaying) return;
    const timer = window.setInterval(() => {
      setStoryProgress((prev) => {
        if (prev >= 100) {
          setActiveStory(null);
          return 0;
        }
        return prev + 2;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [activeStory, storyPlaying]);

  useEffect(() => {
    if (!activeStory && !showAddStory && !selectedPeer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedPeer) setSelectedPeer(null);
        else if (showAddStory) setShowAddStory(false);
        else if (activeStory) setActiveStory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStory, showAddStory, selectedPeer]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2500);
  };

  const getAvatarPhoto = (uid: string): string | undefined => {
    if (uid === profile.uid) return profile.photoURL;
    return peers.find((p) => p.uid === uid)?.photoURL;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPostError('Please choose a valid image file (PNG, JPG, or WebP).');
      return;
    }

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setPostError('Could not process image in this browser.');
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let quality = 0.78;
      let compressed = canvas.toDataURL('image/jpeg', quality);
      while (compressed.length > BLUEPRINT_LIMITS.maxPostImageLength - 5000 && quality > 0.35) {
        quality -= 0.12;
        compressed = canvas.toDataURL('image/jpeg', quality);
      }

      if (compressed.length > BLUEPRINT_LIMITS.maxPostImageLength) {
        setPostError('Image is still too large after compression. Choose a smaller study photo.');
        return;
      }
      setPostError('');
      setPostImage(compressed);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setPostError('Unable to read the selected image.');
    };
    img.src = objectUrl;
  };

  const handleSubmitPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && !postImage) {
      setPostError('Write a study insight or attach an image before posting.');
      return;
    }
    onCreatePost({
      id: `post-${Date.now()}`,
      userId: profile.uid,
      userName: profile.displayName,
      userStream: profile.stream,
      subjectTag,
      text: postText.trim(),
      imageDataUrl: postImage,
      likes: [],
      bookmarkedBy: [],
      comments: [],
      createdAt: new Date().toISOString(),
    });
    setPostText('');
    setPostImage(undefined);
    setPostError('');
  };

  const handleSubmitStory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyTitle.trim()) return;
    onCreateStory({
      id: `story-${Date.now()}`,
      userId: profile.uid,
      userName: profile.displayName,
      userStream: profile.stream,
      title: storyTitle.trim(),
      caption: storyCaption.trim() || 'Sharing a live study update.',
      accent: 'sky',
      viewers: [],
      createdAt: new Date().toISOString(),
    });
    setStoryTitle('');
    setStoryCaption('');
    setShowAddStory(false);
    showToast('Study story published for 24 hours.');
  };

  const handleReshareStory = (story: StoryItem) => {
    onCreateStory({
      id: `story-reshare-${Date.now()}`,
      userId: profile.uid,
      userName: profile.displayName,
      userStream: profile.stream,
      title: `Reshared: ${story.title}`,
      caption: `Originally shared by ${story.userName} — ${story.caption}`,
      accent: story.accent,
      viewers: [],
      createdAt: new Date().toISOString(),
    });
    setActiveStory(null);
    showToast(`Reshared ${story.userName}'s study story.`);
  };

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 glass-surface-strong rounded-2xl px-4 py-3 text-xs font-semibold text-slate-900 dark:text-slate-100 shadow-lg text-center sm:text-left">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          Scholar Community
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Share revision breakthroughs, 24-hour study updates, and connect with peer learners.
        </p>

        {/* Stories Strip */}
        <div className="mt-5 flex items-center gap-4 overflow-x-auto pb-2 custom-scrollbar">
          <button
            type="button"
            onClick={() => setShowAddStory(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
          >
            <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-sky-400 dark:border-sky-500/70 bg-sky-50/70 dark:bg-sky-950/50 group-hover:bg-sky-100 dark:group-hover:bg-sky-900/50 flex items-center justify-center text-sky-700 dark:text-sky-300 transition-colors">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Your Story</span>
          </button>

          {stories.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => {
                setStoryProgress(0);
                setStoryPlaying(true);
                setActiveStory(story);
                if (!story.viewers.includes(profile.uid)) {
                  onMarkStoryViewed?.(story.id);
                }
              }}
              className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
            >
              <div className="p-0.5 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 group-hover:scale-105 transition-transform">
                <div className="bg-white dark:bg-slate-900 p-0.5 rounded-[14px]">
                  <ScholarAvatar name={story.userName} photoURL={getAvatarPhoto(story.userId)} size="lg" />
                </div>
              </div>
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 max-w-[72px] truncate">
                {story.userId === profile.uid ? 'You' : story.userName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Two-Column Feed + Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Create Post Card */}
          <form onSubmit={handleSubmitPost} className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-start gap-3">
              <ScholarAvatar name={profile.displayName} photoURL={profile.photoURL} size="md" />
              <div className="flex-1 space-y-3">
                <textarea
                  value={postText}
                  onChange={(e) => {
                    setPostText(e.target.value);
                    if (postError) setPostError('');
                  }}
                  rows={3}
                  placeholder={`Share a study tip, question, or summary, ${profile.displayName.split(' ')[0]}...`}
                  aria-label="Create a study post"
                  className="w-full bg-white/85 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 resize-none"
                />

                {(() => {
                  const safePostImage = sanitizeImageDataUrl(postImage);
                  return safePostImage ? (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 max-h-60">
                      <img src={safePostImage} alt="Uploaded study attachment" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setPostImage(undefined)}
                        aria-label="Remove attached image"
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : null;
                })()}

                {postError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{postError}</p>}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                      <ImageIcon className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      Photo
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                    <select
                      value={subjectTag}
                      onChange={(e) => setSubjectTag(e.target.value)}
                      aria-label="Post subject"
                      className="min-h-[40px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-base sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none"
                    >
                      {subjectTagOptions.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm shadow-sky-600/20 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Publish Post
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Posts Feed */}
          <div className="space-y-4">
            {posts.map((post) => {
              const liked = post.likes.includes(profile.uid);
              const bookmarked = post.bookmarkedBy.includes(profile.uid);
              const commentsOpen = Boolean(expandedComments[post.id]);
              const activeComments = postCommentsMap?.[post.id] ?? post.comments;
              const isPostOwner = post.userId === profile.uid;
              return (
                <article key={post.id} className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ScholarAvatar name={post.userName} photoURL={getAvatarPhoto(post.userId)} size="md" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{post.userName}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {post.userStream} · {post.subjectTag} · {formatRelativeTime(post.createdAt)}
                        </p>
                      </div>
                    </div>
                    {(isPostOwner || isAdmin) && onDeletePost && !post.id.startsWith('post-') && (
                      confirmDeletePostId === post.id ? (
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeletePost(post.id);
                              setConfirmDeletePostId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(null)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePostId(post.id)}
                          aria-label="Delete post"
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>

                  {post.text && (
                    <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">{post.text}</p>
                  )}

                  {(() => {
                    const safePostVisual = sanitizeImageDataUrl(post.imageDataUrl);
                    return safePostVisual ? (
                      <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900">
                        <img src={safePostVisual} alt="Study post visual" className="w-full max-h-80 object-cover" />
                      </div>
                    ) : null;
                  })()}

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleLike(post.id)}
                        className={`min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                          liked ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${liked ? 'fill-rose-600 dark:fill-rose-400' : ''}`} />
                        <span className="font-mono tabular-nums">{post.likes.length}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const nextOpen = !expandedComments[post.id];
                          setExpandedComments((prev) => ({ ...prev, [post.id]: nextOpen }));
                          if (nextOpen) {
                            onSelectPostComments?.(post.id);
                          }
                        }}
                        className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        <span className="font-mono tabular-nums">{activeComments.length}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleBookmarkPost(post.id)}
                      aria-label={bookmarked ? 'Remove bookmark' : 'Save post'}
                      className={`min-w-[40px] min-h-[40px] rounded-xl inline-flex items-center justify-center cursor-pointer ${
                        bookmarked ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-sky-600 dark:fill-sky-400' : ''}`} />
                    </button>
                  </div>

                  {commentsOpen && (
                    <div className="pt-3 border-t border-slate-200/60 dark:border-slate-700/60 space-y-3">
                      {activeComments.map((c) => {
                        const canDeleteComment =
                          (c.userId === profile.uid || isPostOwner || isAdmin) &&
                          Boolean(onDeleteComment) &&
                          !post.id.startsWith('post-') &&
                          !c.id.startsWith('c-');
                        return (
                          <div key={c.id} className="flex items-start gap-2.5 bg-white/70 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/60 dark:border-slate-700/60">
                            <ScholarAvatar name={c.userName} photoURL={getAvatarPhoto(c.userId)} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {c.userName}{' '}
                                <span className="font-normal text-slate-400 dark:text-slate-500 ml-1">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                              </p>
                              <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">{c.text}</p>
                            </div>
                            {canDeleteComment && (
                              <button
                                type="button"
                                onClick={() => onDeleteComment?.(post.id, c.id)}
                                aria-label="Delete comment"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = (commentInputs[post.id] ?? '').trim();
                          if (!val) return;
                          onAddComment(post.id, val);
                          setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={commentInputs[post.id] ?? ''}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Write a helpful reply..."
                          aria-label="Write a comment"
                          className="flex-1 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          Reply
                        </button>
                      </form>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        {/* Peer Recommendations Sidebar */}
        <aside className="lg:col-span-4 glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Study Peers</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Scholars in related O/L and A/L streams</p>
          </div>

          <div className="space-y-3">
            {peers.map((peer) => {
              const isFollowing = profile.following.includes(peer.uid);
              return (
                <div
                  key={peer.uid}
                  className="p-3 rounded-2xl bg-white/65 dark:bg-slate-900/55 border border-slate-200/70 dark:border-slate-700/60 flex flex-wrap min-[380px]:flex-nowrap items-center justify-between gap-2.5 sm:gap-3"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedPeer(peer)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <ScholarAvatar name={peer.displayName} photoURL={peer.photoURL} size="md" online={peer.isOnline} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate hover:text-sky-700 dark:hover:text-sky-300">
                        {peer.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {peer.stream} · {peer.totalStudyMinutes}m
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFollow(peer.uid)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                      isFollowing
                        ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800/70'
                        : 'bg-sky-600 text-white hover:bg-sky-700'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>
              );
            })}
            {peers.length === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No public scholars online yet. Invite classmates to sign in with Google!
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Story Viewer Modal */}
      {activeStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Study story viewer"
          onClick={() => setActiveStory(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl overflow-x-hidden">
            <div className="p-4 border-b border-slate-200/80 dark:border-slate-700/70 space-y-3">
              <div className="h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-100" style={{ width: `${storyProgress}%` }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ScholarAvatar name={activeStory.userName} photoURL={getAvatarPhoto(activeStory.userId)} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{activeStory.userName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {activeStory.userStream} · {formatRelativeTime(activeStory.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setStoryPlaying((p) => !p)}
                    aria-label={storyPlaying ? 'Pause story' : 'Play story'}
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {storyPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReshareStory(activeStory)}
                    aria-label="Reshare story"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  {(activeStory.userId === profile.uid || isAdmin) &&
                    onDeleteStory &&
                    !activeStory.id.startsWith('story-') && (
                      confirmDeleteStoryId === activeStory.id ? (
                        <div className="inline-flex items-center gap-1 mr-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteStory(activeStory.id);
                              setConfirmDeleteStoryId(null);
                              setActiveStory(null);
                              showToast('Story deleted.');
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteStoryId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setStoryPlaying(false);
                            setConfirmDeleteStoryId(activeStory.id);
                          }}
                          aria-label="Delete story"
                          className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteStoryId(null);
                      setActiveStory(null);
                    }}
                    aria-label="Close story viewer"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="p-8 bg-gradient-to-br from-sky-50 via-white to-indigo-50 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/60 text-center space-y-3 min-h-[260px] flex flex-col items-center justify-center">
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">{activeStory.title}</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 max-w-xs leading-relaxed">{activeStory.caption}</p>
              <p className="text-xs font-mono text-slate-400 dark:text-slate-500 pt-4">
                {activeStory.viewers.length + 1} views
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add Story Modal */}
      {showAddStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-story-title"
          onClick={() => setShowAddStory(false)}
          className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form onSubmit={handleSubmitStory} onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="add-story-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Publish 24h Study Story
              </h3>
              <button
                type="button"
                onClick={() => setShowAddStory(false)}
                aria-label="Close add story modal"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="story-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Topic Headline
              </label>
                <input
                id="story-title"
                type="text"
                required
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                placeholder="e.g., Finished Optics Revision"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="story-caption" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Note or Milestone
              </label>
              <textarea
                id="story-caption"
                rows={3}
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                placeholder="Share what you accomplished today..."
                className="w-full bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddStory(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
              >
                Publish Story
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Peer Profile Modal */}
      {selectedPeer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="peer-modal-title"
          onClick={() => setSelectedPeer(null)}
          className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3.5">
                <ScholarAvatar name={selectedPeer.displayName} photoURL={selectedPeer.photoURL} size="lg" online={selectedPeer.isOnline} />
                <div>
                  <h3 id="peer-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {selectedPeer.displayName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{selectedPeer.stream}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPeer(null)}
                aria-label="Close scholar profile"
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{selectedPeer.bio}</p>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Study Minutes</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedPeer.totalStudyMinutes} min
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Followers</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedPeer.followersCount}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFollow(selectedPeer.uid)}
                className={`flex-1 min-h-[42px] py-2.5 px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  profile.following.includes(selectedPeer.uid)
                    ? 'bg-sky-50 dark:bg-slate-800 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-slate-700'
                    : 'bg-sky-600 hover:bg-sky-700 text-white'
                }`}
              >
                {profile.following.includes(selectedPeer.uid) ? 'Following Scholar' : 'Follow Scholar'}
              </button>
              {onMessagePeer && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedPeer;
                    setSelectedPeer(null);
                    onMessagePeer(target);
                  }}
                  className="flex-1 min-h-[42px] py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Message
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
