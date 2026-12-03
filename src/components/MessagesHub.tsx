import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Flame,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Plus,
  Search,
  Send,
  Settings as SettingsIcon,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { ChatMessage, ChatThread, PeerScholar, StudyGroup, UserProfile } from '../types/edux';
import {
  calculateDistanceKm,
  coarsenCoordinate,
  findNearestStudyHub,
  formatDistanceLabel,
  rankPeersForChat,
  SRI_LANKA_STUDY_HUBS,
} from '../utils/location';
import { formatTimerSeconds } from '../utils/studyStats';
import { ScholarAvatar } from './ScholarAvatar';

interface MessagesHubProps {
  profile: UserProfile;
  isAdmin?: boolean;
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
  onDeleteGroup?: (groupId: string) => void;
  onDeleteDirectChat?: (chatId: string) => void;
  onDeleteMessage?: (kind: 'direct' | 'group', parentId: string, messageId: string) => void;
  onUpdateLocation?: (
    location: { approxLat?: number; approxLng?: number; locationLabel?: string } | null
  ) => void;
  onToggleFollow?: (peerUid: string) => void;
  initialSelectedChatId?: string | null;
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatChatListTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const MessagesHub: React.FC<MessagesHubProps> = ({
  profile,
  isAdmin = false,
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
  onDeleteGroup,
  onDeleteDirectChat,
  onDeleteMessage,
  onUpdateLocation,
  onToggleFollow,
  initialSelectedChatId,
}) => {
  const [tab, setTab] = useState<'personal' | 'groups'>('personal');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(initialSelectedChatId ?? chats[0]?.id ?? null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(groups[0]?.id ?? null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(initialSelectedChatId));

  // WhatsApp-style People / Registered Scholars Directory state
  const [showPeopleDirectory, setShowPeopleDirectory] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [peopleQuery, setPeopleQuery] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');

  // Group join/create/settings & delete confirmation state
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [draft, setDraft] = useState('');
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSubject, setNewGroupSubject] = useState('Physics');
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [confirmDeleteChatId, setConfirmDeleteChatId] = useState<string | null>(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState<string | null>(null);

  // Call overlay state
  const [activeCall, setActiveCall] = useState<{ peerName: string; mode: 'voice' | 'video' } | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);

  // Inspected peer profile modal state (WhatsApp-style Contact Info)
  const [inspectedPeerFallback, setInspectedPeerFallback] = useState<{
    uid: string;
    displayName: string;
    stream?: string;
    isOnline?: boolean;
    locationLabel?: string;
  } | null>(null);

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
  }, [currentChatMessages.length, currentGroupMessages.length, tab, selectedChatId, selectedGroupId]);

  useEffect(() => {
    if (!activeCall) {
      setCallSeconds(0);
      return;
    }
    const id = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeCall]);

  useEffect(() => {
    if (!initialSelectedChatId) return;
    setTab('personal');
    setSelectedChatId(initialSelectedChatId);
    setShowPeopleDirectory(false);
    setMobileThreadOpen(true);
  }, [initialSelectedChatId]);

  useEffect(() => {
    if (!showCreateGroup && !showGroupSettings && !inspectedPeerFallback && !activeCall && !showPeopleDirectory) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeCall) setActiveCall(null);
        else if (inspectedPeerFallback) setInspectedPeerFallback(null);
        else if (showGroupSettings) setShowGroupSettings(false);
        else if (showCreateGroup) setShowCreateGroup(false);
        else if (showPeopleDirectory) setShowPeopleDirectory(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateGroup, showGroupSettings, inspectedPeerFallback, activeCall, showPeopleDirectory]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.peerName.toLowerCase().includes(q) ||
        c.peerStream.toLowerCase().includes(q) ||
        (c.messages[c.messages.length - 1]?.text ?? '').toLowerCase().includes(q)
    );
  }, [chats, searchQuery]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.subject.toLowerCase().includes(q) ||
        g.displayId.toLowerCase().includes(q)
    );
  }, [groups, searchQuery]);

  const rankedPeers = useMemo(
    () => rankPeersForChat(peers, profile, peopleQuery),
    [peers, profile, peopleQuery]
  );

  const nearbyPeers = useMemo(
    () => rankedPeers.filter((entry) => entry.isNearby),
    [rankedPeers]
  );

  const otherPeers = useMemo(
    () => rankedPeers.filter((entry) => !entry.isNearby),
    [rankedPeers]
  );

  const getPeerPhoto = (uid: string): string | undefined => {
    if (uid === profile.uid) return profile.photoURL;
    return peers.find((p) => p.uid === uid)?.photoURL;
  };

  const inspectedPeerDetails = useMemo(() => {
    if (!inspectedPeerFallback) return null;
    const livePeer = peers.find((p) => p.uid === inspectedPeerFallback.uid);
    const hasBothCoords =
      typeof profile.approxLat === 'number' &&
      typeof profile.approxLng === 'number' &&
      typeof livePeer?.approxLat === 'number' &&
      typeof livePeer?.approxLng === 'number';
    const distanceKm = hasBothCoords
      ? calculateDistanceKm(
          profile.approxLat!,
          profile.approxLng!,
          livePeer!.approxLat!,
          livePeer!.approxLng!
        )
      : undefined;
    return {
      uid: inspectedPeerFallback.uid,
      displayName: livePeer?.displayName ?? inspectedPeerFallback.displayName,
      photoURL: livePeer?.photoURL,
      stream: livePeer?.stream ?? inspectedPeerFallback.stream ?? 'Do at it Scholar',
      bio: livePeer?.bio ?? '',
      totalStudyMinutes: livePeer?.totalStudyMinutes ?? 0,
      sessionsCompleted: livePeer?.sessionsCompleted ?? 0,
      followersCount: livePeer?.followersCount ?? 0,
      isOnline: livePeer?.isOnline ?? inspectedPeerFallback.isOnline ?? false,
      locationLabel: livePeer?.locationLabel ?? inspectedPeerFallback.locationLabel,
      distanceKm,
      livePeer,
    };
  }, [inspectedPeerFallback, peers, profile.approxLat, profile.approxLng]);

  const openPeerProfile = (fallback: {
    uid: string;
    displayName: string;
    stream?: string;
    isOnline?: boolean;
    locationLabel?: string;
  }) => {
    if (!fallback.uid || fallback.uid === profile.uid) return;
    setInspectedPeerFallback(fallback);
  };

  const handleOpenPeerChat = async (peer: PeerScholar) => {
    if (!onStartDirectChat) return;
    const chatId = await onStartDirectChat(peer);
    setTab('personal');
    setSelectedChatId(chatId);
    setShowPeopleDirectory(false);
    setMobileThreadOpen(true);
  };

  const handleDetectGpsLocation = () => {
    if (!onUpdateLocation) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNotice('GPS is unavailable here. Pick your town below to see nearby scholars.');
      return;
    }
    setLocatingGps(true);
    setLocationNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const approxLat = coarsenCoordinate(pos.coords.latitude);
        const approxLng = coarsenCoordinate(pos.coords.longitude);
        const nearestHub = findNearestStudyHub(approxLat, approxLng);
        onUpdateLocation({
          approxLat,
          approxLng,
          locationLabel: nearestHub?.label ?? 'Nearby Area',
        });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setLocationNotice('Location permission blocked. Select your district below instead.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  const handleSelectTown = (label: string) => {
    if (!onUpdateLocation) return;
    if (!label) {
      onUpdateLocation(null);
      return;
    }
    const hub = SRI_LANKA_STUDY_HUBS.find((h) => h.label === label);
    if (!hub) return;
    setLocationNotice('');
    onUpdateLocation({
      approxLat: hub.lat,
      approxLng: hub.lng,
      locationLabel: hub.label,
    });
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

  const renderPeerRow = (
    entry: (typeof rankedPeers)[number],
    badgeVariant: 'nearby' | 'standard'
  ) => {
    const { peer, distanceKm } = entry;
    const distText = formatDistanceLabel(distanceKm, peer.locationLabel);
    return (
      <button
        key={peer.uid}
        type="button"
        onClick={() => void handleOpenPeerChat(peer)}
        className="w-full min-h-[58px] text-left px-3 py-2.5 rounded-2xl flex items-center gap-3 hover:bg-white/85 dark:hover:bg-slate-800/70 border border-transparent hover:border-sky-200/70 dark:hover:border-slate-700/70 transition-colors cursor-pointer"
      >
        <ScholarAvatar name={peer.displayName} photoURL={peer.photoURL} size="md" online={peer.isOnline} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{peer.displayName}</p>
            {badgeVariant === 'nearby' ? (
              <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-100/90 dark:bg-sky-900/50 text-sky-800 dark:text-sky-300 text-[10px] font-semibold">
                <MapPin className="w-2.5 h-2.5" />
                {distText || 'Nearby'}
              </span>
            ) : (
              peer.locationLabel && (
                <span className="shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[96px]">
                  {peer.locationLabel}
                </span>
              )
            )}
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{peer.stream}</p>
            {peer.isOnline && (
              <span className="shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Online
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="glass-surface rounded-2xl sm:rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 h-full">
      {/* Left Sidebar: WhatsApp Chats List OR Registered Scholars Directory */}
      <aside
        className={`${
          mobileThreadOpen ? 'hidden md:flex' : 'flex'
        } md:col-span-4 relative border-b md:border-b-0 md:border-r border-sky-200/80 dark:border-slate-700/60 flex-col bg-sky-50/55 dark:bg-slate-900/50 min-h-0 h-full`}
      >
        {showPeopleDirectory ? (
          /* --- WhatsApp "New Chat / Registered Scholars" Directory --- */
          <>
            <div className="p-3 space-y-2.5 border-b border-sky-200/80 dark:border-slate-700/60 bg-sky-100/55 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setShowPeopleDirectory(false)}
                    aria-label="Back to chats"
                    className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                      Scholars on Do at it
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {peers.length} signed-in {peers.length === 1 ? 'peer' : 'peers'}
                    </p>
                  </div>
                </div>
                {profile.locationLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/70 border border-sky-200/80 dark:border-sky-800/70 text-[11px] font-semibold text-sky-800 dark:text-sky-300 shrink-0 max-w-full">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{profile.locationLabel}</span>
                    {onUpdateLocation && (
                      <button
                        type="button"
                        onClick={() => onUpdateLocation(null)}
                        aria-label="Clear saved location"
                        className="ml-0.5 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                )}
              </div>

              {/* Search People Input */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={peopleQuery}
                  onChange={(e) => setPeopleQuery(e.target.value)}
                  placeholder="Search scholars by name, stream, or town..."
                  aria-label="Search registered scholars"
                  className="w-full min-h-[38px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl py-1.5 pl-9 pr-3 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
                />
              </div>

              {/* Coarse Location Suggestion Controls */}
              <div className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDetectGpsLocation}
                  disabled={locatingGps}
                  className="min-h-[34px] px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200/80 dark:border-sky-800/70 text-sky-800 dark:text-sky-300 text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {locatingGps ? 'Locating...' : 'Nearby GPS'}
                </button>
                <select
                  aria-label="Select your town or district for nearby peer suggestions"
                  value={
                    SRI_LANKA_STUDY_HUBS.some((h) => h.label === profile.locationLabel)
                      ? profile.locationLabel
                      : ''
                  }
                  onChange={(e) => handleSelectTown(e.target.value)}
                  className="flex-1 min-w-0 min-h-[34px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value="">Or pick your district...</option>
                  {SRI_LANKA_STUDY_HUBS.map((hub) => (
                    <option key={hub.label} value={hub.label}>
                      {hub.label}
                    </option>
                  ))}
                </select>
              </div>
              {locationNotice && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">{locationNotice}</p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-3">
              {nearbyPeers.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 pt-1 text-xs font-bold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                    <MapPin className="w-3 h-3" />
                    Nearby Study Peers ({nearbyPeers.length})
                  </p>
                  {nearbyPeers.map((entry) => renderPeerRow(entry, 'nearby'))}
                </div>
              )}

              {otherPeers.length > 0 && (
                <div className="space-y-1">
                  <p className="px-3 pt-1 text-xs font-bold text-slate-400 dark:text-slate-500">
                    {nearbyPeers.length > 0 ? 'Other Registered Scholars' : 'Registered Scholars'} ({otherPeers.length})
                  </p>
                  {otherPeers.map((entry) => renderPeerRow(entry, 'standard'))}
                </div>
              )}

              {rankedPeers.length === 0 && (
                <div className="p-6 text-center space-y-1.5">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    No matching scholars found
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    Try another name, subject stream, or district.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          /* --- WhatsApp Main Chat List (Search FIRST at top, compact Personal/Groups underneath) --- */
          <>
            <div className="p-3 space-y-2 border-b border-sky-200/80 dark:border-slate-700/60 bg-sky-100/55 dark:bg-slate-900/65">
              {/* Row 1: Search Bar at the very top + People / New Group quick buttons */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tab === 'personal' ? 'Search chats...' : 'Search study groups...'}
                    aria-label={tab === 'personal' ? 'Search chats' : 'Search study groups'}
                    className="w-full min-h-[38px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl py-1.5 pl-9 pr-3 text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
                  />
                </div>
                {tab === 'personal' ? (
                  <button
                    type="button"
                    onClick={() => setShowPeopleDirectory(true)}
                    aria-label="View registered scholars and nearby peers"
                    title="Find People & Nearby Peers"
                    className="min-h-[38px] px-2.5 rounded-xl border border-sky-200/90 dark:border-white/15 bg-sky-50/90 dark:bg-slate-800/80 hover:bg-sky-100 dark:hover:bg-slate-800 text-sky-800 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <Users className="w-4 h-4" />
                    <span className="text-[11px]">People</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCreateGroup(true)}
                    aria-label="Create new study group"
                    className="min-h-[38px] px-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                )}
              </div>

              {/* Row 2: Compact Personal | Study Groups Switcher (unified Notes/Papers palette) */}
              <div className="grid grid-cols-2 p-0.5 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setTab('personal');
                    setMobileThreadOpen(false);
                  }}
                  className={`min-h-[32px] py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    tab === 'personal'
                      ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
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
                  className={`min-h-[32px] py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    tab === 'groups'
                      ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                  }`}
                >
                  Study Groups
                </button>
              </div>

              {tab === 'groups' && (
                <form onSubmit={handleJoinGroup} className="space-y-1 pt-0.5">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="Join with Group ID (e.g. PHY26A)"
                      aria-label="Join group by ID"
                      className="flex-1 min-h-[34px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-1 text-base sm:text-xs font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[34px] px-3 py-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Join
                    </button>
                  </div>
                  {joinError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{joinError}</p>}
                </form>
              )}
            </div>

            {/* Scrollable Active Conversations List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 pb-20 space-y-1">
              {tab === 'personal' ? (
                <>
                  {filteredChats.map((chat) => {
                    const lastMsg = chat.messages[chat.messages.length - 1];
                    const isSelected = selectedChatId === chat.id;
                    const previewTime = formatChatListTime(lastMsg?.createdAt ?? chat.lastMessageAt);
                    return (
                      <div
                        key={chat.id}
                        className={`w-full min-h-[60px] p-2.5 rounded-2xl flex items-center gap-3 transition-colors ${
                          isSelected
                            ? 'bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70'
                            : 'hover:bg-white/70 dark:hover:bg-slate-800/60 border border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            openPeerProfile({
                              uid: chat.peerId,
                              displayName: chat.peerName,
                              stream: chat.peerStream,
                              isOnline: chat.isOnline,
                              locationLabel: chat.peerLocationLabel,
                            })
                          }
                          aria-label={`View ${chat.peerName}'s profile`}
                          title={`View ${chat.peerName}'s profile`}
                          className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-sky-500/40 cursor-pointer"
                        >
                          <ScholarAvatar
                            name={chat.peerName}
                            photoURL={getPeerPhoto(chat.peerId)}
                            size="md"
                            online={chat.isOnline}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChatId(chat.id);
                            setMobileThreadOpen(true);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {chat.peerName}
                            </p>
                            {previewTime && (
                              <span className="shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
                                {previewTime}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {lastMsg ? lastMsg.text : 'Tap to start chatting'}
                          </p>
                        </button>
                      </div>
                    );
                  })}

                  {filteredChats.length === 0 && (
                    <div className="p-6 text-center space-y-3">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {chats.length === 0
                          ? 'No chats started yet. Find scholars nearby or search all peers.'
                          : 'No conversations matched your search.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPeopleDirectory(true)}
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <MessageSquarePlus className="w-4 h-4" />
                        Browse Scholars
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {filteredGroups.map((group) => {
                    const isSelected = selectedGroupId === group.id;
                    return (
                      <button
                        key={group.id}
                        type="button"
                        onClick={() => {
                          setSelectedGroupId(group.id);
                          setMobileThreadOpen(true);
                        }}
                        className={`w-full min-h-[60px] text-left p-2.5 rounded-2xl flex items-center gap-3 transition-colors cursor-pointer ${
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
                  })}

                  {filteredGroups.length === 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 p-5 text-center">
                      No study groups found. Create one or join with a group code above.
                    </p>
                  )}
                </>
              )}
            </div>

            {/* WhatsApp-style Floating New Chat / People Button on Personal Tab */}
            {tab === 'personal' && (
              <button
                type="button"
                onClick={() => setShowPeopleDirectory(true)}
                aria-label="Start new chat with a scholar"
                title="Browse Scholars & Nearby Peers"
                className="absolute bottom-4 right-4 w-12 h-12 rounded-2xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 shadow-lg shadow-sky-600/30 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer z-10"
              >
                <MessageSquarePlus className="w-5 h-5" />
              </button>
            )}
          </>
        )}
      </aside>

      {/* Right Active Conversation Thread */}
      <section
        className={`${
          mobileThreadOpen ? 'flex' : 'hidden md:flex'
        } md:col-span-8 flex-col bg-sky-50/35 dark:bg-slate-950/25 min-h-0 h-full`}
      >
        {tab === 'personal' && activeChat ? (
          <>
            <div className="border-b border-sky-200/80 dark:border-slate-700/60 bg-sky-100/55 dark:bg-slate-900/65 shrink-0">
              <div className="px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setMobileThreadOpen(false)}
                    aria-label="Back to conversations list"
                    className="md:hidden min-w-[38px] min-h-[38px] -ml-1 rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openPeerProfile({
                        uid: activeChat.peerId,
                        displayName: activeChat.peerName,
                        stream: activeChat.peerStream,
                        isOnline: activeChat.isOnline,
                        locationLabel: activeChat.peerLocationLabel,
                      })
                    }
                    aria-label={`View ${activeChat.peerName}'s profile details`}
                    title="Tap to view scholar profile"
                    className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 text-left rounded-2xl px-1.5 sm:px-2 py-1 -my-1 hover:bg-sky-50/80 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
                  >
                    <ScholarAvatar
                      name={activeChat.peerName}
                      photoURL={getPeerPhoto(activeChat.peerId)}
                      size="md"
                      online={activeChat.isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
                          {activeChat.peerName}
                        </h2>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300 shrink-0 transition-colors" />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {activeChat.isOnline ? 'Online' : 'Offline'} · {activeChat.peerStream}
                        {activeChat.peerLocationLabel ? ` · ${activeChat.peerLocationLabel}` : ''}
                      </p>
                    </div>
                  </button>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveCall({ peerName: activeChat.peerName, mode: 'voice' })}
                    aria-label={`Start voice call with ${activeChat.peerName}`}
                    className="p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCall({ peerName: activeChat.peerName, mode: 'video' })}
                    aria-label={`Start video call with ${activeChat.peerName}`}
                    className="p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  {onDeleteDirectChat && !activeChat.id.startsWith('chat-') && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteChatId((prev) =>
                          prev === activeChat.id ? null : activeChat.id
                        )
                      }
                      aria-label="Delete conversation"
                      title="Delete conversation"
                      className={`p-2 sm:p-2.5 rounded-xl border cursor-pointer ${
                        confirmDeleteChatId === activeChat.id
                          ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              {onDeleteDirectChat &&
                !activeChat.id.startsWith('chat-') &&
                confirmDeleteChatId === activeChat.id && (
                  <div className="px-3 sm:px-5 py-2 border-t border-rose-200/70 dark:border-rose-500/25 bg-rose-50/90 dark:bg-rose-950/45 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-200">
                      Delete this conversation?
                    </span>
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteDirectChat(activeChat.id);
                          setConfirmDeleteChatId(null);
                          setSelectedChatId(null);
                          setMobileThreadOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteChatId(null)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-2.5 custom-scrollbar">
              {currentChatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Say hello to {activeChat.peerName} to start your study conversation.
                  </p>
                </div>
              ) : (
                currentChatMessages.map((msg) => {
                  const mine = msg.senderId === profile.uid;
                  const canDeleteMsg =
                    (mine || isAdmin) && Boolean(onDeleteMessage) && msg.id !== 'preview';
                  const time = formatMessageTime(msg.createdAt);
                  return (
                    <div key={msg.id} className={`flex items-end gap-1.5 group ${mine ? 'justify-end' : 'justify-start'}`}>
                      {canDeleteMsg && mine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage?.('direct', activeChat.id, msg.id)}
                          aria-label="Delete message"
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div
                        className={`max-w-[80%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                          mine
                            ? 'bg-sky-600 text-white rounded-br-sm'
                            : 'bg-sky-50/90 dark:bg-slate-900/90 border border-sky-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                        }`}
                      >
                        <p className="break-words">{msg.text}</p>
                        {time && (
                          <p
                            className={`text-[10px] mt-1 text-right tabular-nums ${
                              mine ? 'text-sky-100/80' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {time}
                          </p>
                        )}
                      </div>
                      {canDeleteMsg && !mine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage?.('direct', activeChat.id, msg.id)}
                          aria-label="Delete message"
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : tab === 'groups' && activeGroup ? (
          <>
            <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-sky-200/80 dark:border-slate-700/60 flex items-center justify-between gap-2 sm:gap-3 bg-sky-100/55 dark:bg-slate-900/65 shrink-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Back to study groups list"
                  className="md:hidden min-w-[38px] min-h-[38px] -ml-1 rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0 flex-1">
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
                className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
                <span className="hidden min-[340px]:inline">Group Info</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-2.5 custom-scrollbar">
              {currentGroupMessages.map((msg) => {
                const mine = msg.senderId === profile.uid;
                const canDeleteMsg =
                  (mine || activeGroup.ownerId === profile.uid || isAdmin) &&
                  Boolean(onDeleteMessage) &&
                  msg.id !== 'preview';
                const time = formatMessageTime(msg.createdAt);
                return (
                  <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    {!mine && (
                      <button
                        type="button"
                        onClick={() =>
                          openPeerProfile({
                            uid: msg.senderId,
                            displayName: msg.senderName,
                          })
                        }
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline mb-1 ml-1 cursor-pointer"
                      >
                        {msg.senderName}
                      </button>
                    )}
                    <div className={`flex items-end gap-1.5 max-w-full ${mine ? 'justify-end' : 'justify-start'}`}>
                      {canDeleteMsg && mine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage?.('group', activeGroup.id, msg.id)}
                          aria-label="Delete group message"
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div
                        className={`max-w-[80%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                          mine
                            ? 'bg-sky-600 text-white rounded-br-sm'
                            : 'bg-sky-50/90 dark:bg-slate-900/90 border border-sky-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                        }`}
                      >
                        <p className="break-words">{msg.text}</p>
                        {time && (
                          <p
                            className={`text-[10px] mt-1 text-right tabular-nums ${
                              mine ? 'text-sky-100/80' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {time}
                          </p>
                        )}
                      </div>
                      {canDeleteMsg && !mine && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage?.('group', activeGroup.id, msg.id)}
                          aria-label="Delete group message"
                          className="p-1.5 rounded-lg text-slate-400 opacity-70 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/80 dark:border-sky-800/70 flex items-center justify-center text-sky-600 dark:text-sky-400">
              <MessageSquarePlus className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Select a conversation or find scholars
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Browse registered peers nearby or join an A/L &amp; O/L study group.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPeopleDirectory(true)}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Find Study Peers
            </button>
          </div>
        )}

        {(tab === 'personal' ? activeChat : activeGroup) && (
          <form
            onSubmit={handleSend}
            className="p-3 sm:p-3.5 border-t border-sky-200/80 dark:border-slate-700/60 bg-sky-100/55 dark:bg-slate-900/70 flex gap-2 shrink-0"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message..."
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
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        )}
      </section>

      {/* Create Group Modal */}
      {showCreateGroup && (
        <div role="dialog" aria-modal="true" onClick={() => setShowCreateGroup(false)} className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateGroupSubmit} onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-4">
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
        <div role="dialog" aria-modal="true" onClick={() => setShowGroupSettings(false)} className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-5 sm:p-6 space-y-5">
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
                <div key={m.uid} className="flex items-center justify-between p-2.5 rounded-xl bg-sky-50/80 dark:bg-slate-900/60 border border-sky-200/80 dark:border-slate-700/60">
                  <button
                    type="button"
                    disabled={m.uid === profile.uid}
                    onClick={() => {
                      setShowGroupSettings(false);
                      openPeerProfile({ uid: m.uid, displayName: m.name });
                    }}
                    className={`flex items-center gap-2.5 text-left min-w-0 ${
                      m.uid !== profile.uid ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
                    }`}
                  >
                    <ScholarAvatar name={m.name} photoURL={getPeerPhoto(m.uid)} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{m.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.role}</p>
                    </div>
                  </button>
                  {activeGroup.ownerId === profile.uid && m.uid !== profile.uid && (
                    <button
                      type="button"
                      onClick={() => onToggleGroupAdmin(activeGroup.id, m.uid)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Shield className="w-3 h-3" />
                      {m.role === 'Admin' ? 'Remove Admin' : 'Make Admin'}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {(activeGroup.ownerId === profile.uid || isAdmin) &&
              onDeleteGroup &&
              !activeGroup.id.startsWith('grp-') && (
                <div className="pt-4 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">Delete Study Group</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Permanently deletes this group and all messages.
                    </p>
                  </div>
                  {confirmDeleteGroupId === activeGroup.id ? (
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteGroup(activeGroup.id);
                          setConfirmDeleteGroupId(null);
                          setShowGroupSettings(false);
                          setSelectedGroupId(null);
                          setMobileThreadOpen(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteGroupId(null)}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteGroupId(activeGroup.id)}
                      className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Group
                    </button>
                  )}
                </div>
              )}
          </div>
        </div>
      )}

      {/* Scholar Profile Details Modal (WhatsApp Contact Info) */}
      {inspectedPeerDetails && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${inspectedPeerDetails.displayName} profile details`}
          onClick={() => setInspectedPeerFallback(null)}
          className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-md max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl overflow-x-hidden shadow-2xl border border-sky-200/80 dark:border-white/10">
            <div className="px-5 py-4 border-b border-sky-200/80 dark:border-slate-700/60 flex items-center justify-between bg-sky-100/55 dark:bg-slate-900/60">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                Scholar Info
              </h3>
              <button
                type="button"
                onClick={() => setInspectedPeerFallback(null)}
                aria-label="Close scholar profile"
                className="p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Avatar, Name & Status */}
              <div className="flex flex-col items-center text-center space-y-2.5">
                <ScholarAvatar
                  name={inspectedPeerDetails.displayName}
                  photoURL={inspectedPeerDetails.photoURL}
                  size="xl"
                  online={inspectedPeerDetails.isOnline}
                />
                <div className="space-y-1">
                  <h4 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {inspectedPeerDetails.displayName}
                  </h4>
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold ${
                        inspectedPeerDetails.isOnline
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          inspectedPeerDetails.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                      {inspectedPeerDetails.isOnline ? 'Online' : 'Offline'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200/80 dark:border-sky-800/60 font-semibold">
                      <BookOpen className="w-3 h-3" />
                      {inspectedPeerDetails.stream}
                    </span>
                  </div>
                  {(inspectedPeerDetails.locationLabel || inspectedPeerDetails.distanceKm !== undefined) && (
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center justify-center gap-1 pt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      {formatDistanceLabel(
                        inspectedPeerDetails.distanceKm,
                        inspectedPeerDetails.locationLabel
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Bio */}
              <div className="p-3.5 rounded-2xl bg-sky-50/80 dark:bg-slate-900/65 border border-sky-200/80 dark:border-slate-700/60">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-500 mb-1">
                  About
                </p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {inspectedPeerDetails.bio || 'Preparing for G.C.E. examinations on Do at it.'}
                </p>
              </div>

              {/* Study Stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 sm:p-3 rounded-2xl bg-sky-50/75 dark:bg-slate-900/70 border border-sky-200/70 dark:border-slate-700/60 text-center">
                  <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 mx-auto mb-1" />
                  <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {inspectedPeerDetails.totalStudyMinutes}m
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Study Time</p>
                </div>
                <div className="p-3 rounded-2xl bg-sky-50/75 dark:bg-slate-900/70 border border-sky-200/70 dark:border-slate-700/60 text-center">
                  <Flame className="w-4 h-4 text-amber-500 mx-auto mb-1" />
                  <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {inspectedPeerDetails.sessionsCompleted}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Sessions</p>
                </div>
                <div className="p-3 rounded-2xl bg-sky-50/75 dark:bg-slate-900/70 border border-sky-200/70 dark:border-slate-700/60 text-center">
                  <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mx-auto mb-1" />
                  <p className="text-base font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {inspectedPeerDetails.followersCount}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Followers</p>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onToggleFollow && (
                  <button
                    type="button"
                    onClick={() => onToggleFollow(inspectedPeerDetails.uid)}
                    className={`flex-1 min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      profile.following.includes(inspectedPeerDetails.uid)
                        ? 'bg-sky-50 dark:bg-slate-800 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-slate-700'
                        : 'bg-sky-600 hover:bg-sky-700 text-white'
                    }`}
                  >
                    {profile.following.includes(inspectedPeerDetails.uid) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        Follow
                      </>
                    )}
                  </button>
                )}

                {inspectedPeerDetails.livePeer && onStartDirectChat && activeChat?.peerId !== inspectedPeerDetails.uid && (
                  <button
                    type="button"
                    onClick={async () => {
                      const target = inspectedPeerDetails.livePeer!;
                      setInspectedPeerFallback(null);
                      await handleOpenPeerChat(target);
                    }}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Message
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const name = inspectedPeerDetails.displayName;
                    setInspectedPeerFallback(null);
                    setActiveCall({ peerName: name, mode: 'voice' });
                  }}
                  aria-label={`Voice call ${inspectedPeerDetails.displayName}`}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Voice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const name = inspectedPeerDetails.displayName;
                    setInspectedPeerFallback(null);
                    setActiveCall({ peerName: name, mode: 'video' });
                  }}
                  aria-label={`Video call ${inspectedPeerDetails.displayName}`}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  Video
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Call Overlay */}
      {activeCall && (
        <div role="dialog" aria-modal="true" onClick={() => setActiveCall(null)} className="fixed inset-0 z-50 bg-slate-900/70 dark:bg-slate-950/80 backdrop-blur-lg flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="glass-surface-strong w-full max-w-sm max-h-[90dvh] overflow-y-auto custom-scrollbar rounded-3xl p-6 sm:p-8 text-center space-y-6">
            <div className="flex justify-center">
              <ScholarAvatar name={activeCall.peerName} size="xl" online />
            </div>
            <div>
              <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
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
