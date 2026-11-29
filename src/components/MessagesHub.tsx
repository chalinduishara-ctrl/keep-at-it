import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Settings as SettingsIcon,
  Shield,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatThread, PeerScholar, StudyGroup, UserProfile } from '../types/edux';
import { formatTimerSeconds } from '../utils/studyStats';
import { ScholarAvatar } from './ScholarAvatar';

interface MessagesHubProps {
  profile: UserProfile;
  peers: PeerScholar[];
  chats: ChatThread[];
  groups: StudyGroup[];
  activeChatMessages?: ChatMessage[];
  activeGroupMessages?: ChatMessage[];
  onSelectChat?: (chatId: string | null) => void;
  onSelectGroup?: (groupId: string | null) => void;
  onStartDirectChat?: (peer: PeerScholar) => Promise<string>;
  onSendDirectMessage: (chatId: string, text: string) => void;
  onSendGroupMessage: (groupId: string, text: string) => void;
  onCreateGroup: (name: string, subject: string) => StudyGroup | Promise<StudyGroup>;
  onJoinGroupByCode: (code: string) => boolean | Promise<boolean>;
  onUpdateGroupName: (groupId: string, name: string) => void;
  onToggleGroupAdmin: (groupId: string, memberUid: string) => void;
}

export const MessagesHub: React.FC<MessagesHubProps> = ({
  profile,
  peers,
  chats,
  groups,
  activeChatMessages,
  activeGroupMessages,
  onSelectChat,
  onSelectGroup,
  onStartDirectChat,
  onSendDirectMessage,
  onSendGroupMessage,
  onCreateGroup,
  onJoinGroupByCode,
  onUpdateGroupName,
  onToggleGroupAdmin,
}) => {
  const [tab, setTab] = useState<'personal' | 'groups'>('personal');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(chats[0]?.id ?? null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(groups[0]?.id ?? null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [draft, setDraft] = useState('');
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSubject, setNewGroupSubject] = useState('Physics');
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');

  // Call overlay state (live working duration timer!)
  const [activeCall, setActiveCall] = useState<{ peerName: string; mode: 'voice' | 'video' } | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeChat = chats.find((c) => c.id === selectedChatId) ?? null;
  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null;
  const currentChatMessages = activeChatMessages ?? activeChat?.messages ?? [];
  const currentGroupMessages = activeGroupMessages ?? activeGroup?.messages ?? [];

  useEffect(() => {
    if (!selectedChatId && chats.length > 0) {
      setSelectedChatId(chats[0].id);
    }
  }, [chats, selectedChatId]);

  useEffect(() => {
    if (!selectedGroupId && groups.length > 0) {
      setSelectedGroupId(groups[0].id);
    }
  }, [groups, selectedGroupId]);

  useEffect(() => {
    onSelectChat?.(tab === 'personal' ? selectedChatId : null);
  }, [tab, selectedChatId, onSelectChat]);

  useEffect(() => {
    onSelectGroup?.(tab === 'groups' ? selectedGroupId : null);
  }, [tab, selectedGroupId, onSelectGroup]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentChatMessages.length, currentGroupMessages.length, tab]);

  useEffect(() => {
    if (!activeCall) {
      setCallSeconds(0);
      return;
    }
    const id = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeCall]);

  const filteredChats = chats.filter((c) =>
    c.peerName.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const availablePeersToChat = peers.filter(
    (p) =>
      !chats.some((c) => c.peerId === p.uid) &&
      p.displayName.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const getPeerPhoto = (uid: string): string | undefined => {
    if (uid === profile.uid) return profile.photoURL;
    return peers.find((p) => p.uid === uid)?.photoURL;
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (tab === 'personal' && activeChat) {
      onSendDirectMessage(activeChat.id, draft.trim());
    } else if (tab === 'groups' && activeGroup) {
      onSendGroupMessage(activeGroup.id, draft.trim());
    }
    setDraft('');
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    const found = await onJoinGroupByCode(joinCode.trim().toUpperCase());
    if (!found) {
      setJoinError('No study group matched that code.');
    } else {
      setJoinError('');
      setJoinCode('');
      setSelectedGroupId(joinCode.trim().toUpperCase());
      setMobileThreadOpen(true);
    }
  };

  const handleCreateGroupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const created = await onCreateGroup(newGroupName.trim(), newGroupSubject);
    setSelectedGroupId(created.id);
    setMobileThreadOpen(true);
    setNewGroupName('');
    setShowCreateGroup(false);
  };

  const callFormatted = formatTimerSeconds(callSeconds);

  return (
    <div className="glass-surface rounded-2xl sm:rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px] md:h-[74vh]">
      {/* Left Conversations List (hidden on mobile when a thread is open) */}
      <aside
        className={`${
          mobileThreadOpen ? 'hidden md:flex' : 'flex'
        } md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200/80 dark:border-slate-700/60 flex-col bg-white/40 dark:bg-slate-900/45 min-h-0`}
      >
        <div className="p-4 space-y-3 border-b border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">Messages</h1>
            {tab === 'groups' && (
              <button
                type="button"
                onClick={() => setShowCreateGroup(true)}
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New Group
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-sky-50/90 dark:bg-slate-800/80 border border-sky-200/80 dark:border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setTab('personal');
                setMobileThreadOpen(false);
              }}
              className={`min-h-[40px] py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'personal' ? 'bg-white dark:bg-slate-900 text-sky-800 dark:text-sky-300 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Personal
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('groups');
                setMobileThreadOpen(false);
              }}
              className={`min-h-[40px] py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'groups' ? 'bg-white dark:bg-slate-900 text-sky-800 dark:text-sky-300 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Study Groups
            </button>
          </div>

          {tab === 'personal' ? (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search study peers..."
                aria-label="Search study peers"
                className="w-full min-h-[40px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl py-2 pl-9 pr-3 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          ) : (
            <form onSubmit={handleJoinGroup} className="space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Enter Group ID (e.g. PHY26A)"
                  aria-label="Join group by ID"
                  className="flex-1 min-h-[40px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2 text-base sm:text-xs font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Join
                </button>
              </div>
              {joinError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{joinError}</p>}
            </form>
          )}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {tab === 'personal' ? (
            <>
              {filteredChats.map((chat) => {
                const lastMsg = chat.messages[chat.messages.length - 1];
                const isSelected = selectedChatId === chat.id;
                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      setSelectedChatId(chat.id);
                      setMobileThreadOpen(true);
                    }}
                    className={`w-full min-h-[56px] text-left p-3 rounded-2xl flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70'
                        : 'hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <ScholarAvatar name={chat.peerName} photoURL={getPeerPhoto(chat.peerId)} size="md" online={chat.isOnline} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{chat.peerName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {lastMsg ? lastMsg.text : 'Start a conversation'}
                      </p>
                    </div>
                  </button>
                );
              })}
              {availablePeersToChat.length > 0 && onStartDirectChat && (
                <div className="pt-3 mt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Start New Chat
                  </p>
                  {availablePeersToChat.map((peer) => (
                    <button
                      key={peer.uid}
                      type="button"
                      onClick={async () => {
                        const chatId = await onStartDirectChat(peer);
                        setSelectedChatId(chatId);
                        setMobileThreadOpen(true);
                      }}
                      className="w-full min-h-[52px] text-left p-2.5 rounded-2xl flex items-center gap-3 hover:bg-white/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <ScholarAvatar name={peer.displayName} photoURL={peer.photoURL} size="sm" online={peer.isOnline} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{peer.displayName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{peer.stream}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {filteredChats.length === 0 && availablePeersToChat.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400 p-4 text-center">
                  No direct conversations yet. Other signed-in scholars will appear here automatically.
                </p>
              )}
            </>
          ) : (
            groups.map((group) => {
              const isSelected = selectedGroupId === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => {
                    setSelectedGroupId(group.id);
                    setMobileThreadOpen(true);
                  }}
                  className={`w-full min-h-[56px] text-left p-3 rounded-2xl flex items-center gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70'
                      : 'hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{group.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                      ID: {group.displayId} · {group.members.length} members
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Active Conversation (full-width on mobile when thread is open) */}
      <section
        className={`${
          mobileThreadOpen ? 'flex' : 'hidden md:flex'
        } md:col-span-8 flex-col bg-white/30 dark:bg-slate-950/25 min-h-[540px] md:min-h-0`}
      >
        {tab === 'personal' && activeChat ? (
          <>
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-2 sm:gap-3 bg-white/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Back to conversations list"
                  className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <ScholarAvatar name={activeChat.peerName} photoURL={getPeerPhoto(activeChat.peerId)} size="md" online={activeChat.isOnline} />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{activeChat.peerName}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {activeChat.isOnline ? 'Online' : 'Offline'} · {activeChat.peerStream}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveCall({ peerName: activeChat.peerName, mode: 'voice' })}
                  aria-label={`Start voice call with ${activeChat.peerName}`}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCall({ peerName: activeChat.peerName, mode: 'video' })}
                  aria-label={`Start video call with ${activeChat.peerName}`}
                  className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
              {currentChatMessages.map((msg) => {
                const mine = msg.senderId === profile.uid;
                return (
                  <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        mine
                          ? 'bg-sky-600 text-white rounded-br-sm'
                          : 'bg-white dark:bg-slate-900/90 border border-sky-100 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                      }`}
                    >
                      <p>{msg.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : tab === 'groups' && activeGroup ? (
          <>
            <div className="px-4 sm:px-5 py-3 border-b border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-2 sm:gap-3 bg-white/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Back to study groups list"
                  className="md:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{activeGroup.name}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    ID: {activeGroup.displayId} · {activeGroup.subject} · {activeGroup.members.length} members
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGroupNameInput(activeGroup.name);
                  setShowGroupSettings(true);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                Group Info
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
              {currentGroupMessages.map((msg) => {
                const mine = msg.senderId === profile.uid;
                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    {!mine && <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 ml-1">{msg.senderName}</span>}
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        mine
                          ? 'bg-sky-600 text-white rounded-br-sm'
                          : 'bg-white dark:bg-slate-900/90 border border-sky-100 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                      }`}
                    >
                      <p>{msg.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select a conversation or study group</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Collaborate on past papers and revision notes in real time.</p>
          </div>
        )}

        {(activeChat || activeGroup) && (
          <form onSubmit={handleSend} className="p-3 sm:p-4 border-t border-slate-200/80 dark:border-slate-700/60 bg-white/60 dark:bg-slate-900/60 flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a message..."
              aria-label="Write a message"
              className="flex-1 min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        )}
      </section>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateGroupSubmit} className="glass-surface-strong w-full max-w-md rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Create Study Group</h3>
              <button type="button" onClick={() => setShowCreateGroup(false)} aria-label="Close" className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label htmlFor="grp-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Group Name</label>
              <input
                id="grp-name"
                type="text"
                required
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="e.g., A/L Chemistry Organic Circle"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="grp-sub" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Primary Subject</label>
              <input
                id="grp-sub"
                type="text"
                value={newGroupSubject}
                onChange={(e) => setNewGroupSubject(e.target.value)}
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateGroup(false)} className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">Cancel</button>
              <button type="submit" className="min-h-[40px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer">Create Group</button>
            </div>
          </form>
        </div>
      )}

      {/* Group Settings Modal */}
      {showGroupSettings && activeGroup && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-surface-strong w-full max-w-md rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Group Settings · {activeGroup.displayId}</h3>
              <button type="button" onClick={() => setShowGroupSettings(false)} aria-label="Close" className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                aria-label="Group name"
                className="flex-1 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 text-base sm:text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (groupNameInput.trim()) onUpdateGroupName(activeGroup.id, groupNameInput.trim());
                }}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer"
              >
                Rename
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Members ({activeGroup.members.length})</p>
              {activeGroup.members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between p-2.5 rounded-xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/60">
                  <div className="flex items-center gap-2.5">
                    <ScholarAvatar name={m.name} size="sm" />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{m.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.role}</p>
                    </div>
                  </div>
                  {activeGroup.ownerId === profile.uid && m.uid !== profile.uid && (
                    <button
                      type="button"
                      onClick={() => onToggleGroupAdmin(activeGroup.id, m.uid)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Shield className="w-3 h-3" />
                      {m.role === 'Admin' ? 'Remove Admin' : 'Make Admin'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Active Call Overlay */}
      {activeCall && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-slate-900/70 dark:bg-slate-950/80 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="glass-surface-strong w-full max-w-sm rounded-3xl p-8 text-center space-y-6">
            <div className="flex justify-center">
              <ScholarAvatar name={activeCall.peerName} size="xl" online />
            </div>
            <div>
              <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 uppercase tracking-wider">
                {activeCall.mode === 'video' ? 'Study Video Session' : 'Study Voice Call'}
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 mt-1">{activeCall.peerName}</h3>
              <p data-testid="call-timer" className="text-sm font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                {callFormatted.minutes}:{callFormatted.seconds}
              </p>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setCallMuted((m) => !m)}
                aria-label={callMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-12 h-12 rounded-2xl border flex items-center justify-center cursor-pointer ${
                  callMuted
                    ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-500'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {callMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveCall(null)}
                aria-label="End call"
                className="w-14 h-12 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
