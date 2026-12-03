import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/location.dart';
import '../utils/responsive.dart';
import '../utils/study_stats.dart';
import '../widgets/edux_ui.dart';
import '../widgets/scholar_avatar.dart';

class MessagesHubScreen extends StatefulWidget {
  final UserProfile profile;
  final List<PeerScholar> peers;
  final List<ChatThread> chats;
  final List<StudyGroup> groups;
  final List<ChatMessage> activeChatMessages;
  final List<ChatMessage> activeGroupMessages;
  final bool isAdmin;
  final String? pendingChatId;
  final VoidCallback? onClearPendingChat;
  final ValueChanged<String?> onSelectChat;
  final ValueChanged<String?> onSelectGroup;
  final Future<String> Function(PeerScholar peer) onStartDirectChat;
  final void Function(String chatId, String text) onSendDirectMessage;
  final void Function(String groupId, String text) onSendGroupMessage;
  final Future<StudyGroup> Function(String name, String subject) onCreateGroup;
  final Future<bool> Function(String code) onJoinGroupByCode;
  final void Function(String groupId, String name) onUpdateGroupName;
  final void Function(String groupId, String memberUid) onToggleGroupAdmin;
  final ValueChanged<String>? onDeleteGroup;
  final ValueChanged<String>? onDeleteDirectChat;
  final void Function(bool isGroup, String parentId, String messageId)? onDeleteMessage;
  final ValueChanged<String>? onToggleFollow;
  final void Function({
    double? approxLat,
    double? approxLng,
    String? locationLabel,
  })? onUpdateLocation;

  const MessagesHubScreen({
    super.key,
    required this.profile,
    required this.peers,
    required this.chats,
    required this.groups,
    required this.activeChatMessages,
    required this.activeGroupMessages,
    this.isAdmin = false,
    this.pendingChatId,
    this.onClearPendingChat,
    required this.onSelectChat,
    required this.onSelectGroup,
    required this.onStartDirectChat,
    required this.onSendDirectMessage,
    required this.onSendGroupMessage,
    required this.onCreateGroup,
    required this.onJoinGroupByCode,
    required this.onUpdateGroupName,
    required this.onToggleGroupAdmin,
    this.onDeleteGroup,
    this.onDeleteDirectChat,
    this.onDeleteMessage,
    this.onToggleFollow,
    this.onUpdateLocation,
  });

  @override
  State<MessagesHubScreen> createState() => _MessagesHubScreenState();
}

class _MessagesHubScreenState extends State<MessagesHubScreen> {
  bool _isGroupsTab = false;
  String? _selectedChatId;
  String? _selectedGroupId;
  bool _mobileThreadOpen = false;
  String _joinError = '';
  String? _confirmDeleteChatId;

  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _joinCodeCtrl = TextEditingController();
  final TextEditingController _draftCtrl = TextEditingController();
  final ScrollController _msgScrollCtrl = ScrollController();

  @override
  void initState() {
    super.initState();
    if (widget.pendingChatId != null && widget.pendingChatId!.isNotEmpty) {
      _isGroupsTab = false;
      _selectedChatId = widget.pendingChatId;
      _mobileThreadOpen = true;
    } else {
      _selectedChatId = widget.chats.firstOrNull?.id;
    }
    _selectedGroupId = widget.groups.firstOrNull?.id;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.onSelectChat(_isGroupsTab ? null : _selectedChatId);
      widget.onSelectGroup(_isGroupsTab ? _selectedGroupId : null);
      if (widget.pendingChatId != null) {
        widget.onClearPendingChat?.call();
      }
    });
  }

  @override
  void didUpdateWidget(covariant MessagesHubScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.pendingChatId != null &&
        widget.pendingChatId!.isNotEmpty &&
        widget.pendingChatId != oldWidget.pendingChatId) {
      _isGroupsTab = false;
      _selectedChatId = widget.pendingChatId;
      _mobileThreadOpen = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.onSelectChat(_selectedChatId);
        widget.onSelectGroup(null);
        widget.onClearPendingChat?.call();
      });
      return;
    }
    if (_selectedChatId == null && widget.chats.isNotEmpty) {
      _selectedChatId = widget.chats.first.id;
      if (!_isGroupsTab) {
        WidgetsBinding.instance.addPostFrameCallback((_) => widget.onSelectChat(_selectedChatId));
      }
    }
    if (_selectedGroupId == null && widget.groups.isNotEmpty) {
      _selectedGroupId = widget.groups.first.id;
      if (_isGroupsTab) {
        WidgetsBinding.instance.addPostFrameCallback((_) => widget.onSelectGroup(_selectedGroupId));
      }
    }
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _joinCodeCtrl.dispose();
    _draftCtrl.dispose();
    _msgScrollCtrl.dispose();
    super.dispose();
  }

  String? _peerPhoto(String uid) {
    if (uid == widget.profile.uid) return widget.profile.photoURL;
    return widget.peers.where((p) => p.uid == uid).firstOrNull?.photoURL;
  }

  Future<void> _openChatWithPeer(PeerScholar peer) async {
    final id = await widget.onStartDirectChat(peer);
    if (!mounted) return;
    setState(() {
      _isGroupsTab = false;
      _selectedChatId = id;
      _mobileThreadOpen = true;
    });
    widget.onSelectChat(id);
    widget.onSelectGroup(null);
  }

  void _sendMessage() {
    final txt = _draftCtrl.text.trim();
    if (txt.isEmpty) return;
    if (!_isGroupsTab && _selectedChatId != null) {
      widget.onSendDirectMessage(_selectedChatId!, txt);
    } else if (_isGroupsTab && _selectedGroupId != null) {
      widget.onSendGroupMessage(_selectedGroupId!, txt);
    }
    _draftCtrl.clear();
  }

  Future<void> _joinGroup() async {
    final code = _joinCodeCtrl.text.trim().toUpperCase();
    if (code.isEmpty) return;
    final ok = await widget.onJoinGroupByCode(code);
    if (!mounted) return;
    if (!ok) {
      setState(() => _joinError = 'No study group matched that code.');
    } else {
      setState(() {
        _joinError = '';
        _selectedGroupId = code;
        _mobileThreadOpen = true;
      });
      _joinCodeCtrl.clear();
      widget.onSelectGroup(code);
    }
  }

  void _openPeerProfileModal({
    required String uid,
    required String displayName,
    String? stream,
    bool? isOnline,
    String? locationLabel,
  }) {
    final livePeer = widget.peers.where((p) => p.uid == uid).firstOrNull;
    final resolvedName = livePeer?.displayName ?? displayName;
    final resolvedStream = livePeer?.stream ?? stream ?? 'G.C.E. Scholar';
    final resolvedOnline = livePeer?.isOnline ?? isOnline ?? false;
    final resolvedBio = (livePeer != null && livePeer.bio.isNotEmpty)
        ? livePeer.bio
        : 'Active O/L & A/L scholar collaborating on Do at it.';
    final resolvedMinutes = livePeer?.totalStudyMinutes ?? 0;
    final resolvedSessions = livePeer?.sessionsCompleted ?? 0;
    final resolvedFollowers = livePeer?.followersCount ?? 0;
    final resolvedLocationLabel = livePeer?.locationLabel ?? locationLabel;

    final hasBothCoords = widget.profile.approxLat != null &&
        widget.profile.approxLng != null &&
        livePeer?.approxLat != null &&
        livePeer?.approxLng != null;
    final distanceKm = hasBothCoords
        ? calculateDistanceKm(
            widget.profile.approxLat!,
            widget.profile.approxLng!,
            livePeer!.approxLat!,
            livePeer.approxLng!,
          )
        : null;
    final distLabel = formatDistanceLabel(distanceKm, resolvedLocationLabel);
    final isSelf = uid == widget.profile.uid;
    final activeChatPeerId =
        widget.chats.where((c) => c.id == _selectedChatId).firstOrNull?.peerId;
    final isAlreadyActiveChat = !_isGroupsTab && activeChatPeerId == uid;

    EduxGlassDialog.show<void>(
      context,
      title: 'Scholar Info',
      subtitle: resolvedStream,
      icon: Icons.person_outline_rounded,
      maxWidth: 440,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final isFollowing = widget.profile.following.contains(uid);
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  ScholarAvatar(
                    name: resolvedName,
                    photoURL: livePeer?.photoURL ?? _peerPhoto(uid),
                    size: ScholarAvatarSize.xl,
                    online: resolvedOnline,
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          resolvedName,
                          style: EduxText.display(
                            fontSize: 18,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(6),
                                color: resolvedOnline
                                    ? EduxColors.emerald400.withOpacity(isDark ? 0.18 : 0.14)
                                    : (isDark ? EduxColors.slate800 : EduxColors.slate100),
                              ),
                              child: Text(
                                resolvedOnline ? 'Online' : 'Offline',
                                style: EduxText.mono(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  color: resolvedOnline
                                      ? (isDark ? EduxColors.emerald400 : EduxColors.emerald600)
                                      : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                                ),
                              ),
                            ),
                            if (distLabel.isNotEmpty) ...[
                              const SizedBox(width: 8),
                              Flexible(
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.location_on_outlined,
                                      size: 13,
                                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                    ),
                                    const SizedBox(width: 3),
                                    Flexible(
                                      child: Text(
                                        distLabel,
                                        overflow: TextOverflow.ellipsis,
                                        style: EduxText.body(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w600,
                                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  color: isDark ? EduxColors.slate950.withOpacity(0.55) : EduxColors.sky50,
                  border: Border.all(
                    color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'About',
                      style: EduxText.body(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      resolvedBio,
                      style: EduxText.body(
                        fontSize: 13,
                        height: 1.45,
                        color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _ScholarStatTile(
                      label: 'Study Time',
                      value: formatStudyHours(resolvedMinutes),
                      isDark: isDark,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _ScholarStatTile(
                      label: 'Sessions',
                      value: '$resolvedSessions',
                      isDark: isDark,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _ScholarStatTile(
                      label: 'Followers',
                      value: '$resolvedFollowers',
                      isDark: isDark,
                    ),
                  ),
                ],
              ),
              if (!isSelf) ...[
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (widget.onToggleFollow != null)
                      EduxSecondaryButton(
                        onPressed: () {
                          widget.onToggleFollow!(uid);
                          setModalState(() {});
                        },
                        icon: isFollowing ? Icons.check_rounded : Icons.person_add_alt_1_rounded,
                        label: isFollowing ? 'Following' : 'Follow',
                        height: 42,
                      ),
                    if (!isAlreadyActiveChat)
                      EduxPrimaryButton(
                        onPressed: () async {
                          final peerObj = livePeer ??
                              PeerScholar(
                                uid: uid,
                                displayName: resolvedName,
                                photoURL: _peerPhoto(uid),
                                stream: resolvedStream,
                                bio: resolvedBio,
                                totalStudyMinutes: resolvedMinutes,
                                sessionsCompleted: resolvedSessions,
                                isOnline: resolvedOnline,
                                followersCount: resolvedFollowers,
                                mutualCount: 0,
                                locationLabel: resolvedLocationLabel,
                              );
                          Navigator.of(ctx).pop();
                          await _openChatWithPeer(peerObj);
                        },
                        icon: Icons.chat_bubble_outline_rounded,
                        label: 'Message',
                        height: 42,
                      ),
                    EduxSecondaryButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        _openCallOverlay(resolvedName, false);
                      },
                      icon: Icons.phone_outlined,
                      label: 'Voice',
                      height: 42,
                    ),
                    EduxSecondaryButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        _openCallOverlay(resolvedName, true);
                      },
                      icon: Icons.videocam_outlined,
                      label: 'Video',
                      height: 42,
                    ),
                  ],
                ),
              ],
            ],
          );
        },
      ),
      actions: [
        EduxSecondaryButton(
          onPressed: () => Navigator.of(context).pop(),
          label: 'Close',
        ),
      ],
    );
  }

  void _openPeopleDirectoryModal() {
    final peopleCtrl = TextEditingController();
    var localLabel = widget.profile.locationLabel ?? '';
    var localLat = widget.profile.approxLat;
    var localLng = widget.profile.approxLng;

    EduxGlassDialog.show<void>(
      context,
      title: 'Scholars on Do at it',
      subtitle: 'Search signed-in peers or match nearby scholars by town',
      icon: Icons.people_outline_rounded,
      maxWidth: 520,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final effectiveProfile = (localLat == null || localLng == null)
              ? widget.profile.copyWith(clearLocation: true)
              : widget.profile.copyWith(
                  approxLat: localLat,
                  approxLng: localLng,
                  locationLabel: localLabel,
                );
          final ranked = rankPeersForChat(widget.peers, effectiveProfile, peopleCtrl.text);
          final nearby = ranked.where((e) => e.isNearby).toList();
          final others = ranked.where((e) => !e.isNearby).toList();

          final hubNames = sriLankaStudyHubs.map((h) => h.label).toList();
          if (localLabel.isNotEmpty && !hubNames.contains(localLabel)) {
            hubNames.insert(0, localLabel);
          }

          Widget buildPeerRow(RankedPeer entry) {
            final peer = entry.peer;
            final dist = formatDistanceLabel(entry.distanceKm, peer.locationLabel);
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                color: isDark
                    ? EduxColors.slate950.withOpacity(0.58)
                    : Colors.white.withOpacity(0.92),
                border: Border.all(
                  color: entry.isNearby
                      ? (isDark
                          ? EduxColors.emerald400.withOpacity(0.32)
                          : const Color(0xFFA7F3D0))
                      : (isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100),
                ),
              ),
              child: InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: () async {
                  Navigator.of(ctx).pop();
                  await _openChatWithPeer(peer);
                },
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  child: Row(
                    children: [
                      GestureDetector(
                        onTap: () {
                          Navigator.of(ctx).pop();
                          _openPeerProfileModal(
                            uid: peer.uid,
                            displayName: peer.displayName,
                            stream: peer.stream,
                            isOnline: peer.isOnline,
                            locationLabel: peer.locationLabel,
                          );
                        },
                        child: ScholarAvatar(
                          name: peer.displayName,
                          photoURL: peer.photoURL,
                          online: peer.isOnline,
                        ),
                      ),
                      const SizedBox(width: 11),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              peer.displayName,
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.body(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: isDark ? Colors.white : EduxColors.slate900,
                              ),
                            ),
                            Text(
                              dist.isNotEmpty ? '${peer.stream} · $dist' : peer.stream,
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.body(
                                fontSize: 11.5,
                                color: entry.isNearby
                                    ? (isDark ? EduxColors.emerald400 : EduxColors.emerald600)
                                    : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Icon(
                        Icons.chat_bubble_outline_rounded,
                        size: 17,
                        color: isDark ? EduxColors.sky300 : EduxColors.sky600,
                      ),
                    ],
                  ),
                ),
              ),
            );
          }

          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: peopleCtrl,
                onChanged: (_) => setModalState(() {}),
                decoration: InputDecoration(
                  hintText: 'Search by name, stream, or town...',
                  prefixIcon: const Icon(Icons.search_rounded, size: 18),
                  suffixIcon: peopleCtrl.text.isNotEmpty
                      ? IconButton(
                          onPressed: () {
                            peopleCtrl.clear();
                            setModalState(() {});
                          },
                          icon: const Icon(Icons.close_rounded, size: 17),
                        )
                      : null,
                ),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  color: isDark
                      ? EduxColors.slate950.withOpacity(0.55)
                      : EduxColors.sky50.withOpacity(0.9),
                  border: Border.all(
                    color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.location_on_outlined,
                          size: 15,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            localLabel.isNotEmpty
                                ? 'Study Area: $localLabel (~5 km grid)'
                                : 'Choose your Sri Lanka district for nearby suggestions',
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.body(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    LayoutBuilder(
                      builder: (context, lc) {
                        final areaDrop = EduxDropdown<String>(
                          value: localLabel,
                          isExpanded: true,
                          items: [
                            const DropdownMenuItem(
                              value: '',
                              child: Text('Select study area...'),
                            ),
                            ...hubNames.map(
                              (label) => DropdownMenuItem(value: label, child: Text(label)),
                            ),
                          ],
                          onChanged: (val) {
                            if (val == null || val.isEmpty) return;
                            final hub = sriLankaStudyHubs.where((h) => h.label == val).firstOrNull;
                            if (hub == null) return;
                            setModalState(() {
                              localLabel = hub.label;
                              localLat = coarsenCoordinate(hub.lat);
                              localLng = coarsenCoordinate(hub.lng);
                            });
                            widget.onUpdateLocation?.call(
                              approxLat: coarsenCoordinate(hub.lat),
                              approxLng: coarsenCoordinate(hub.lng),
                              locationLabel: hub.label,
                            );
                          },
                        );
                        final clearBtn = EduxSecondaryButton(
                          onPressed: () {
                            setModalState(() {
                              localLabel = '';
                              localLat = null;
                              localLng = null;
                            });
                            widget.onUpdateLocation?.call(
                              approxLat: null,
                              approxLng: null,
                              locationLabel: null,
                            );
                          },
                          label: 'Clear',
                          height: 46,
                        );
                        if (localLabel.isNotEmpty && lc.maxWidth < 330) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              areaDrop,
                              const SizedBox(height: 8),
                              Align(
                                alignment: Alignment.centerRight,
                                child: clearBtn,
                              ),
                            ],
                          );
                        }
                        return Row(
                          children: [
                            Expanded(child: areaDrop),
                            if (localLabel.isNotEmpty) ...[
                              const SizedBox(width: 8),
                              clearBtn,
                            ],
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (ranked.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 22),
                  child: Text(
                    'No scholars matched your search yet.',
                    textAlign: TextAlign.center,
                    style: EduxText.body(
                      fontSize: 13,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                )
              else ...[
                if (nearby.isNotEmpty) ...[
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      'Nearby Study Peers (${nearby.length})',
                      style: EduxText.body(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                      ),
                    ),
                  ),
                  ...nearby.map(buildPeerRow),
                  if (others.isNotEmpty) const SizedBox(height: 8),
                ],
                if (others.isNotEmpty) ...[
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text(
                      nearby.isNotEmpty ? 'Other Registered Scholars' : 'Registered Scholars (${others.length})',
                      style: EduxText.body(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                  ),
                  ...others.map(buildPeerRow),
                ],
              ],
            ],
          );
        },
      ),
      actions: [
        EduxSecondaryButton(
          onPressed: () => Navigator.of(context).pop(),
          label: 'Done',
        ),
      ],
    ).then((_) => peopleCtrl.dispose());
  }

  void _openCreateGroupModal() {
    final nameCtrl = TextEditingController();
    final defaultSub = buildOrderedSubjectNames(
      widget.profile.selectedSubjects,
      widget.profile.studyLevel,
      extraFallbacks: const ['General'],
    ).first;
    final subCtrl = TextEditingController(text: defaultSub);
    EduxGlassDialog.show<void>(
      context,
      title: 'Create Study Group',
      subtitle: 'Collaborate on past papers and shared notes',
      icon: Icons.groups_rounded,
      maxWidth: 460,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: nameCtrl,
            decoration: const InputDecoration(
              labelText: 'Group Name',
              hintText: 'e.g., A/L Chemistry Organic Circle',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: subCtrl,
            decoration: const InputDecoration(
              labelText: 'Primary Subject',
            ),
          ),
        ],
      ),
      actions: [
        EduxSecondaryButton(
          onPressed: () => Navigator.of(context).pop(),
          label: 'Cancel',
        ),
        EduxPrimaryButton(
          onPressed: () async {
            if (nameCtrl.text.trim().isEmpty) return;
            final grp = await widget.onCreateGroup(nameCtrl.text.trim(), subCtrl.text.trim());
            if (!mounted) return;
            Navigator.of(context).pop();
            setState(() {
              _isGroupsTab = true;
              _selectedGroupId = grp.id;
              _mobileThreadOpen = true;
            });
            widget.onSelectGroup(grp.id);
          },
          icon: Icons.add_rounded,
          label: 'Create Group',
        ),
      ],
    ).then((_) {
      nameCtrl.dispose();
      subCtrl.dispose();
    });
  }

  void _openGroupSettings(StudyGroup group) {
    final renameCtrl = TextEditingController(text: group.name);
    var confirmDeleteGroup = false;
    final canDeleteGroup = (group.ownerId == widget.profile.uid || widget.isAdmin) &&
        widget.onDeleteGroup != null &&
        !group.id.startsWith('grp-');
    EduxGlassDialog.show<void>(
      context,
      title: 'Group Settings',
      subtitle: 'Code: ${group.displayId} · ${group.subject}',
      icon: Icons.tune_rounded,
      maxWidth: 480,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, lc) {
                  final nameField = TextField(
                    controller: renameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Group Name',
                    ),
                  );
                  final renameBtn = EduxPrimaryButton(
                    onPressed: () {
                      if (renameCtrl.text.trim().isNotEmpty) {
                        widget.onUpdateGroupName(group.id, renameCtrl.text.trim());
                      }
                    },
                    label: 'Rename',
                    fullWidth: lc.maxWidth < 310,
                    height: 46,
                  );
                  if (lc.maxWidth < 310) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        nameField,
                        const SizedBox(height: 8),
                        renameBtn,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(child: nameField),
                      const SizedBox(width: 8),
                      renameBtn,
                    ],
                  );
                },
              ),
              const SizedBox(height: 18),
              Text(
                'Members (${group.members.length})',
                style: EduxText.body(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 8),
              ...group.members.map((m) {
                final canManage =
                    group.ownerId == widget.profile.uid && m.uid != widget.profile.uid;
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: isDark
                        ? EduxColors.slate950.withOpacity(0.6)
                        : EduxColors.sky50.withOpacity(0.75),
                    border: Border.all(
                      color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100,
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(10),
                          onTap: () {
                            Navigator.of(ctx).pop();
                            _openPeerProfileModal(
                              uid: m.uid,
                              displayName: m.name,
                            );
                          },
                          child: Row(
                            children: [
                              ScholarAvatar(
                                name: m.name,
                                photoURL: _peerPhoto(m.uid),
                                size: ScholarAvatarSize.sm,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      m.name,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? Colors.white : EduxColors.slate900,
                                      ),
                                    ),
                                    Text(
                                      m.role,
                                      style: EduxText.mono(
                                        fontSize: 11,
                                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (canManage)
                        EduxSecondaryButton(
                          onPressed: () {
                            widget.onToggleGroupAdmin(group.id, m.uid);
                            Navigator.of(ctx).pop();
                          },
                          label: m.role == 'Admin' ? 'Remove Admin' : 'Make Admin',
                          height: 36,
                        ),
                    ],
                  ),
                );
              }),
              if (canDeleteGroup) ...[
                const SizedBox(height: 10),
                Divider(
                  color: isDark
                      ? Colors.white.withOpacity(0.10)
                      : EduxColors.sky200.withOpacity(0.75),
                ),
                const SizedBox(height: 10),
                if (confirmDeleteGroup)
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 4,
                    children: [
                      Text(
                        'Delete study group & all messages?',
                        style: EduxText.body(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                        ),
                      ),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          TextButton(
                            onPressed: () {
                              widget.onDeleteGroup!(group.id);
                              Navigator.of(ctx).pop();
                              setState(() {
                                _selectedGroupId = null;
                                _mobileThreadOpen = false;
                              });
                            },
                            child: Text(
                              'Confirm',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                              ),
                            ),
                          ),
                          TextButton(
                            onPressed: () => setModalState(() => confirmDeleteGroup = false),
                            child: const Text('Cancel'),
                          ),
                        ],
                      ),
                    ],
                  )
                else
                  Align(
                    alignment: Alignment.centerLeft,
                    child: EduxSecondaryButton(
                      onPressed: () => setModalState(() => confirmDeleteGroup = true),
                      icon: Icons.delete_outline_rounded,
                      label: 'Delete Study Group',
                      accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                      height: 40,
                    ),
                  ),
              ],
            ],
          );
        },
      ),
      actions: [
        EduxSecondaryButton(
          onPressed: () => Navigator.of(context).pop(),
          label: 'Done',
        ),
      ],
    ).then((_) => renameCtrl.dispose());
  }

  void _openCallOverlay(String peerName, bool isVideo) {
    var seconds = 0;
    var muted = false;
    Timer? callTimer;

    EduxGlassDialog.show<void>(
      context,
      title: isVideo ? 'Study Video Session' : 'Study Voice Call',
      subtitle: 'End-to-end scholar study room',
      icon: isVideo ? Icons.videocam_rounded : Icons.phone_in_talk_rounded,
      maxWidth: 400,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          callTimer ??= Timer.periodic(const Duration(seconds: 1), (_) {
            if (!ctx.mounted) return;
            setModalState(() => seconds += 1);
          });
          final fmt = formatTimerSeconds(seconds);
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 6),
              ScholarAvatar(name: peerName, size: ScholarAvatarSize.xl, online: true),
              const SizedBox(height: 16),
              Text(
                isVideo ? 'Live Video Study Room' : 'Live Voice Study Call',
                style: EduxText.body(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: isDark ? EduxColors.sky300 : EduxColors.sky600,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                peerName,
                style: EduxText.display(
                  fontSize: 22,
                  color: isDark ? Colors.white : EduxColors.slate900,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                '${fmt.minutes}:${fmt.seconds}',
                style: EduxText.mono(
                  fontSize: 16,
                  color: isDark ? EduxColors.slate300 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 22),
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 12,
                runSpacing: 10,
                children: [
                  EduxSecondaryButton(
                    onPressed: () => setModalState(() => muted = !muted),
                    icon: muted ? Icons.mic_off_rounded : Icons.mic_rounded,
                    label: muted ? 'Muted' : 'Mic On',
                    height: 44,
                  ),
                  FilledButton.icon(
                    onPressed: () {
                      callTimer?.cancel();
                      Navigator.of(ctx).pop();
                    },
                    style: FilledButton.styleFrom(
                      backgroundColor: EduxColors.rose600,
                      foregroundColor: Colors.white,
                      minimumSize: const Size(0, 44),
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                    ),
                    icon: const Icon(Icons.call_end_rounded, size: 17),
                    label: Text(
                      'End Call',
                      style: EduxText.body(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          );
        },
      ),
    ).then((_) => callTimer?.cancel());
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    final mq = MediaQuery.sizeOf(context);
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final compact = EduxResponsive.isCompactPhone(mq.width);
    final ultraNarrow = EduxResponsive.isUltraNarrow(mq.width);
    final double minHubHeight = math.min<double>(
      300.0,
      math.max<double>(220.0, mq.height - bottomInset - 96.0),
    );
    final double availH = mq.height - bottomInset - (compact ? 116.0 : 140.0);
    final double hubHeight = availH.clamp(minHubHeight, 760.0).toDouble();

    final q = _searchCtrl.text.trim().toLowerCase();
    final filteredChats = widget.chats.where((c) {
      if (q.isEmpty) return true;
      final preview = c.messages.isNotEmpty ? c.messages.last.text.toLowerCase() : '';
      return c.peerName.toLowerCase().contains(q) ||
          c.peerStream.toLowerCase().contains(q) ||
          preview.contains(q);
    }).toList();

    final filteredGroups = widget.groups.where((g) {
      if (q.isEmpty) return true;
      return g.name.toLowerCase().contains(q) ||
          g.subject.toLowerCase().contains(q) ||
          g.displayId.toLowerCase().contains(q);
    }).toList();

    final rankedNearby = rankPeersForChat(widget.peers, widget.profile, q)
        .where((entry) =>
            entry.isNearby && !widget.chats.any((c) => c.peerId == entry.peer.uid))
        .take(5)
        .toList();

    final activeChat = widget.chats.where((c) => c.id == _selectedChatId).firstOrNull;
    final activeGroup = widget.groups.where((g) => g.id == _selectedGroupId).firstOrNull;

    return GlassSurface(
      borderRadius: 24,
      child: SizedBox(
        height: hubHeight,
        child: LayoutBuilder(
          builder: (context, c) {
            final isSplit = c.maxWidth >= 740;

            final listPane = Container(
              decoration: BoxDecoration(
                border: isSplit
                    ? Border(
                        right: BorderSide(
                          color: isDark
                              ? Colors.white.withOpacity(0.10)
                              : EduxColors.sky200.withOpacity(0.75),
                        ),
                      )
                    : null,
              ),
              child: Column(
                children: [
                  // WhatsApp-style top search bar + People/New action, compact Personal|Study Groups below
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 10),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        LayoutBuilder(
                          builder: (context, lc) {
                            final searchInput = TextField(
                              controller: _searchCtrl,
                              onChanged: (_) => setState(() {}),
                              decoration: InputDecoration(
                                hintText: _isGroupsTab
                                    ? 'Search study groups...'
                                    : 'Search scholars, streams or towns...',
                                prefixIcon: const Icon(Icons.search_rounded, size: 17),
                                suffixIcon: q.isNotEmpty
                                    ? IconButton(
                                        onPressed: () {
                                          _searchCtrl.clear();
                                          setState(() {});
                                        },
                                        icon: const Icon(Icons.close_rounded, size: 16),
                                      )
                                    : null,
                                isDense: true,
                              ),
                            );
                            final actionBtn = !_isGroupsTab
                                ? EduxSecondaryButton(
                                    onPressed: _openPeopleDirectoryModal,
                                    icon: Icons.people_outline_rounded,
                                    label: 'People',
                                    fullWidth: lc.maxWidth < 290,
                                    height: 42,
                                  )
                                : EduxPrimaryButton(
                                    onPressed: _openCreateGroupModal,
                                    icon: Icons.add_rounded,
                                    label: 'New',
                                    fullWidth: lc.maxWidth < 290,
                                    height: 42,
                                  );
                            if (lc.maxWidth < 290) {
                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  searchInput,
                                  const SizedBox(height: 8),
                                  actionBtn,
                                ],
                              );
                            }
                            return Row(
                              children: [
                                Expanded(child: searchInput),
                                const SizedBox(width: 8),
                                actionBtn,
                              ],
                            );
                          },
                        ),
                        const SizedBox(height: 10),
                        EduxSegmentedControl<bool>(
                          expand: true,
                          value: _isGroupsTab,
                          options: [
                            EduxSegmentOption(
                              value: false,
                              label: 'Personal',
                              icon: Icons.person_outline_rounded,
                              badge: widget.chats.isNotEmpty ? '${widget.chats.length}' : null,
                            ),
                            EduxSegmentOption(
                              value: true,
                              label: 'Study Groups',
                              icon: Icons.groups_outlined,
                              badge: widget.groups.isNotEmpty ? '${widget.groups.length}' : null,
                            ),
                          ],
                          onChanged: (val) {
                            setState(() {
                              _isGroupsTab = val;
                              _mobileThreadOpen = false;
                            });
                            widget.onSelectChat(_isGroupsTab ? null : _selectedChatId);
                            widget.onSelectGroup(_isGroupsTab ? _selectedGroupId : null);
                          },
                        ),
                        if (_isGroupsTab) ...[
                          const SizedBox(height: 10),
                          LayoutBuilder(
                            builder: (context, lc) {
                              final codeField = TextField(
                                controller: _joinCodeCtrl,
                                textCapitalization: TextCapitalization.characters,
                                decoration: const InputDecoration(
                                  hintText: 'Group ID (e.g. PHY26A)',
                                  isDense: true,
                                ),
                              );
                              final joinBtn = EduxPrimaryButton(
                                onPressed: _joinGroup,
                                label: 'Join',
                                fullWidth: lc.maxWidth < 260,
                                height: 42,
                              );
                              if (lc.maxWidth < 260) {
                                return Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    codeField,
                                    const SizedBox(height: 8),
                                    joinBtn,
                                  ],
                                );
                              }
                              return Row(
                                children: [
                                  Expanded(child: codeField),
                                  const SizedBox(width: 8),
                                  joinBtn,
                                ],
                              );
                            },
                          ),
                          if (_joinError.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.only(top: 5),
                              child: Text(
                                _joinError,
                                style: EduxText.body(
                                  fontSize: 11.5,
                                  color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                ),
                              ),
                            ),
                        ],
                      ],
                    ),
                  ),

                  Expanded(
                    child: Stack(
                      children: [
                        ListView(
                          padding: const EdgeInsets.fromLTRB(10, 0, 10, 74),
                          children: [
                            if (!_isGroupsTab) ...[
                              if (rankedNearby.isNotEmpty) ...[
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(8, 4, 8, 6),
                                  child: Text(
                                    'NEARBY STUDY PEERS',
                                    style: EduxText.mono(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                      color: isDark
                                          ? EduxColors.emerald400
                                          : EduxColors.emerald600,
                                      letterSpacing: 0.9,
                                    ),
                                  ),
                                ),
                                ...rankedNearby.map((entry) {
                                  final peer = entry.peer;
                                  final dist = formatDistanceLabel(
                                      entry.distanceKm, peer.locationLabel);
                                  return Padding(
                                    padding: const EdgeInsets.only(bottom: 4),
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(14),
                                      onTap: () => _openChatWithPeer(peer),
                                      child: Padding(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 10, vertical: 8),
                                        child: Row(
                                          children: [
                                            ScholarAvatar(
                                              name: peer.displayName,
                                              photoURL: peer.photoURL,
                                              size: ScholarAvatarSize.sm,
                                              online: peer.isOnline,
                                            ),
                                            const SizedBox(width: 10),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    peer.displayName,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: EduxText.body(
                                                      fontSize: 13,
                                                      fontWeight: FontWeight.w700,
                                                      color: isDark
                                                          ? Colors.white
                                                          : EduxColors.slate900,
                                                    ),
                                                  ),
                                                  Text(
                                                    dist.isNotEmpty
                                                        ? '${peer.stream} · $dist'
                                                        : peer.stream,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: EduxText.body(
                                                      fontSize: 11,
                                                      color: isDark
                                                          ? EduxColors.emerald400
                                                          : EduxColors.emerald600,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            Icon(
                                              Icons.chat_bubble_outline_rounded,
                                              size: 16,
                                              color: isDark
                                                  ? EduxColors.sky300
                                                  : EduxColors.sky600,
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  );
                                }),
                                Padding(
                                  padding: const EdgeInsets.symmetric(vertical: 6),
                                  child: Divider(
                                    height: 1,
                                    color: isDark
                                        ? Colors.white.withOpacity(0.08)
                                        : EduxColors.sky100,
                                  ),
                                ),
                              ],
                              if (filteredChats.isEmpty)
                                Padding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 14, vertical: 28),
                                  child: Column(
                                    children: [
                                      Text(
                                        'No conversations yet. Tap People to find scholars or match nearby peers.',
                                        textAlign: TextAlign.center,
                                        style: EduxText.body(
                                          fontSize: 12.5,
                                          color: isDark
                                              ? EduxColors.slate400
                                              : EduxColors.slate500,
                                        ),
                                      ),
                                      const SizedBox(height: 12),
                                      EduxPrimaryButton(
                                        onPressed: _openPeopleDirectoryModal,
                                        icon: Icons.people_outline_rounded,
                                        label: 'Find Scholars',
                                        height: 40,
                                      ),
                                    ],
                                  ),
                                )
                              else
                                ...filteredChats.map((chat) {
                                  final selected = chat.id == _selectedChatId;
                                  return Padding(
                                    padding: const EdgeInsets.only(bottom: 6),
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(14),
                                      onTap: () {
                                        setState(() {
                                          _selectedChatId = chat.id;
                                          _mobileThreadOpen = true;
                                        });
                                        widget.onSelectChat(chat.id);
                                      },
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 10, vertical: 10),
                                        decoration: BoxDecoration(
                                          borderRadius: BorderRadius.circular(14),
                                          color: selected
                                              ? (isDark
                                                  ? EduxColors.sky500.withOpacity(0.16)
                                                  : EduxColors.sky50)
                                              : Colors.transparent,
                                          border: Border.all(
                                            color: selected
                                                ? (isDark
                                                    ? EduxColors.sky400.withOpacity(0.38)
                                                    : EduxColors.sky200)
                                                : Colors.transparent,
                                          ),
                                        ),
                                        child: Row(
                                          children: [
                                            GestureDetector(
                                              onTap: () => _openPeerProfileModal(
                                                uid: chat.peerId,
                                                displayName: chat.peerName,
                                                stream: chat.peerStream,
                                                isOnline: chat.isOnline,
                                                locationLabel: chat.peerLocationLabel,
                                              ),
                                              child: ScholarAvatar(
                                                name: chat.peerName,
                                                photoURL: _peerPhoto(chat.peerId),
                                                online: chat.isOnline,
                                              ),
                                            ),
                                            const SizedBox(width: 11),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Row(
                                                    mainAxisAlignment:
                                                        MainAxisAlignment.spaceBetween,
                                                    children: [
                                                      Expanded(
                                                        child: Text(
                                                          chat.peerName,
                                                          overflow: TextOverflow.ellipsis,
                                                          style: EduxText.body(
                                                            fontSize: 13.5,
                                                            fontWeight: FontWeight.w700,
                                                            color: isDark
                                                                ? Colors.white
                                                                : EduxColors.slate900,
                                                          ),
                                                        ),
                                                      ),
                                                      if (chat.lastMessageAt != null)
                                                        Text(
                                                          formatRelativeTime(
                                                              chat.lastMessageAt!),
                                                          style: EduxText.mono(
                                                            fontSize: 10,
                                                            color: isDark
                                                                ? EduxColors.slate400
                                                                : EduxColors.slate500,
                                                          ),
                                                        ),
                                                    ],
                                                  ),
                                                  const SizedBox(height: 1),
                                                  Text(
                                                    chat.messages.isNotEmpty
                                                        ? chat.messages.last.text
                                                        : 'Start a conversation',
                                                    maxLines: 1,
                                                    overflow: TextOverflow.ellipsis,
                                                    style: EduxText.body(
                                                      fontSize: 12,
                                                      color: isDark
                                                          ? EduxColors.slate400
                                                          : EduxColors.slate500,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  );
                                }),
                            ] else
                              ...filteredGroups.map((grp) {
                                final selected = grp.id == _selectedGroupId;
                                return Padding(
                                  padding: const EdgeInsets.only(bottom: 6),
                                  child: InkWell(
                                    borderRadius: BorderRadius.circular(14),
                                    onTap: () {
                                      setState(() {
                                        _selectedGroupId = grp.id;
                                        _mobileThreadOpen = true;
                                      });
                                      widget.onSelectGroup(grp.id);
                                    },
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 10, vertical: 10),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(14),
                                        color: selected
                                            ? (isDark
                                                ? EduxColors.sky500.withOpacity(0.16)
                                                : EduxColors.sky50)
                                            : Colors.transparent,
                                        border: Border.all(
                                          color: selected
                                              ? (isDark
                                                  ? EduxColors.sky400.withOpacity(0.38)
                                                  : EduxColors.sky200)
                                              : Colors.transparent,
                                        ),
                                      ),
                                      child: Row(
                                        children: [
                                          Container(
                                            width: 40,
                                            height: 40,
                                            decoration: BoxDecoration(
                                              color: EduxColors.indigo600
                                                  .withOpacity(isDark ? 0.25 : 0.12),
                                              borderRadius: BorderRadius.circular(12),
                                            ),
                                            child: Icon(
                                              Icons.groups_rounded,
                                              size: 19,
                                              color: isDark
                                                  ? EduxColors.indigo400
                                                  : EduxColors.indigo600,
                                            ),
                                          ),
                                          const SizedBox(width: 11),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  grp.name,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: EduxText.body(
                                                    fontSize: 13.5,
                                                    fontWeight: FontWeight.w700,
                                                    color: isDark
                                                        ? Colors.white
                                                        : EduxColors.slate900,
                                                  ),
                                                ),
                                                Text(
                                                  'ID: ${grp.displayId} · ${grp.members.length} members',
                                                  overflow: TextOverflow.ellipsis,
                                                  style: EduxText.mono(
                                                    fontSize: 11,
                                                    color: isDark
                                                        ? EduxColors.slate400
                                                        : EduxColors.slate500,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                );
                              }),
                          ],
                        ),
                        if (!_isGroupsTab)
                          Positioned(
                            right: 14,
                            bottom: 14,
                            child: Tooltip(
                              message: 'Find scholars & nearby peers',
                              child: FloatingActionButton.small(
                                heroTag: 'do_at_it_people_fab',
                                onPressed: _openPeopleDirectoryModal,
                                backgroundColor: primary,
                                foregroundColor:
                                    Theme.of(context).colorScheme.onPrimary,
                                child: const Icon(Icons.person_add_alt_1_rounded,
                                    size: 19),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            );

            final msgs =
                !_isGroupsTab ? widget.activeChatMessages : widget.activeGroupMessages;

            final threadPane = Column(
              children: [
                if (!_isGroupsTab && activeChat != null) ...[
                  Container(
                    padding: EdgeInsets.symmetric(
                      horizontal: compact ? 10 : 14,
                      vertical: compact ? 8 : 10,
                    ),
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: isDark
                              ? Colors.white.withOpacity(0.10)
                              : EduxColors.sky200.withOpacity(0.75),
                        ),
                      ),
                    ),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Row(
                          children: [
                            if (!isSplit)
                              IconButton(
                                onPressed: () => setState(() => _mobileThreadOpen = false),
                                visualDensity: compact ? VisualDensity.compact : null,
                                constraints: compact
                                    ? const BoxConstraints(minWidth: 34, minHeight: 34)
                                    : null,
                                padding: compact ? const EdgeInsets.all(4) : null,
                                icon: const Icon(Icons.arrow_back_rounded),
                              ),
                            Expanded(
                              child: InkWell(
                                borderRadius: BorderRadius.circular(12),
                                onTap: () => _openPeerProfileModal(
                                  uid: activeChat.peerId,
                                  displayName: activeChat.peerName,
                                  stream: activeChat.peerStream,
                                  isOnline: activeChat.isOnline,
                                  locationLabel: activeChat.peerLocationLabel,
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 4, vertical: 2),
                                  child: Row(
                                    children: [
                                      ScholarAvatar(
                                        name: activeChat.peerName,
                                        photoURL: _peerPhoto(activeChat.peerId),
                                        size: compact
                                            ? ScholarAvatarSize.sm
                                            : ScholarAvatarSize.md,
                                        online: activeChat.isOnline,
                                      ),
                                      SizedBox(width: compact ? 8 : 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              activeChat.peerName,
                                              overflow: TextOverflow.ellipsis,
                                              style: EduxText.display(
                                                fontSize: compact ? 14 : 15,
                                                color: isDark
                                                    ? Colors.white
                                                    : EduxColors.slate900,
                                              ),
                                            ),
                                            Text(
                                              '${activeChat.isOnline ? 'Online' : 'Offline'} · ${activeChat.peerStream}${activeChat.peerLocationLabel != null && activeChat.peerLocationLabel!.isNotEmpty ? ' · ${activeChat.peerLocationLabel}' : ''}',
                                              overflow: TextOverflow.ellipsis,
                                              style: EduxText.body(
                                                fontSize: 11,
                                                color: activeChat.isOnline
                                                    ? (isDark
                                                        ? EduxColors.emerald400
                                                        : EduxColors.emerald600)
                                                    : (isDark
                                                        ? EduxColors.slate400
                                                        : EduxColors.slate500),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            IconButton(
                              tooltip: 'Scholar info',
                              visualDensity: compact ? VisualDensity.compact : null,
                              constraints: compact
                                  ? const BoxConstraints(minWidth: 32, minHeight: 32)
                                  : null,
                              padding: compact ? const EdgeInsets.all(4) : null,
                              onPressed: () => _openPeerProfileModal(
                                uid: activeChat.peerId,
                                displayName: activeChat.peerName,
                                stream: activeChat.peerStream,
                                isOnline: activeChat.isOnline,
                                locationLabel: activeChat.peerLocationLabel,
                              ),
                              icon: const Icon(Icons.info_outline_rounded, size: 19),
                            ),
                            IconButton(
                              visualDensity: compact ? VisualDensity.compact : null,
                              constraints: compact
                                  ? const BoxConstraints(minWidth: 32, minHeight: 32)
                                  : null,
                              padding: compact ? const EdgeInsets.all(4) : null,
                              onPressed: () =>
                                  _openCallOverlay(activeChat.peerName, false),
                              icon: const Icon(Icons.phone_outlined, size: 19),
                            ),
                            IconButton(
                              visualDensity: compact ? VisualDensity.compact : null,
                              constraints: compact
                                  ? const BoxConstraints(minWidth: 32, minHeight: 32)
                                  : null,
                              padding: compact ? const EdgeInsets.all(4) : null,
                              onPressed: () =>
                                  _openCallOverlay(activeChat.peerName, true),
                              icon: const Icon(Icons.videocam_outlined, size: 20),
                            ),
                            if (widget.onDeleteDirectChat != null &&
                                !activeChat.id.startsWith('chat-'))
                              IconButton(
                                tooltip: 'Delete conversation',
                                visualDensity: compact ? VisualDensity.compact : null,
                                constraints: compact
                                    ? const BoxConstraints(minWidth: 32, minHeight: 32)
                                    : null,
                                padding: compact ? const EdgeInsets.all(4) : null,
                                onPressed: () => setState(() {
                                  _confirmDeleteChatId =
                                      _confirmDeleteChatId == activeChat.id
                                          ? null
                                          : activeChat.id;
                                }),
                                icon: Icon(
                                  Icons.delete_outline_rounded,
                                  size: 19,
                                  color: isDark
                                      ? EduxColors.rose400
                                      : EduxColors.rose600,
                                ),
                              ),
                          ],
                        ),
                        if (widget.onDeleteDirectChat != null &&
                            !activeChat.id.startsWith('chat-') &&
                            _confirmDeleteChatId == activeChat.id) ...[
                          const SizedBox(height: 6),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(10),
                              color: isDark
                                  ? EduxColors.rose600.withOpacity(0.16)
                                  : const Color(0xFFFFF1F2),
                              border: Border.all(
                                color: isDark
                                    ? EduxColors.rose400.withOpacity(0.35)
                                    : const Color(0xFFFECDD3),
                              ),
                            ),
                            child: Wrap(
                              alignment: WrapAlignment.spaceBetween,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              spacing: 6,
                              runSpacing: 2,
                              children: [
                                Text(
                                  'Delete this conversation?',
                                  style: EduxText.body(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: isDark
                                        ? const Color(0xFFFECDD3)
                                        : const Color(0xFFBE123C),
                                  ),
                                ),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    TextButton(
                                      onPressed: () {
                                        widget.onDeleteDirectChat!(activeChat.id);
                                        setState(() {
                                          _selectedChatId = null;
                                          _mobileThreadOpen = false;
                                          _confirmDeleteChatId = null;
                                        });
                                      },
                                      child: Text(
                                        'Confirm',
                                        style: TextStyle(
                                          fontWeight: FontWeight.w700,
                                          color: isDark
                                              ? EduxColors.rose400
                                              : EduxColors.rose600,
                                        ),
                                      ),
                                    ),
                                    TextButton(
                                      onPressed: () => setState(
                                          () => _confirmDeleteChatId = null),
                                      child: const Text('Cancel'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ] else if (_isGroupsTab && activeGroup != null) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: isDark
                              ? Colors.white.withOpacity(0.10)
                              : EduxColors.sky200.withOpacity(0.75),
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        if (!isSplit)
                          IconButton(
                            onPressed: () => setState(() => _mobileThreadOpen = false),
                            icon: const Icon(Icons.arrow_back_rounded),
                          ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                activeGroup.name,
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.display(
                                  fontSize: 15,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                              Text(
                                'ID: ${activeGroup.displayId} · ${activeGroup.subject} · ${activeGroup.members.length} members',
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.mono(
                                  fontSize: 11,
                                  color: isDark
                                      ? EduxColors.slate400
                                      : EduxColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ),
                        EduxSecondaryButton(
                          onPressed: () => _openGroupSettings(activeGroup),
                          icon: Icons.settings_outlined,
                          label: 'Info',
                          height: 36,
                        ),
                      ],
                    ),
                  ),
                ],

                Expanded(
                  child: ((_isGroupsTab && activeGroup == null) ||
                          (!_isGroupsTab && activeChat == null))
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.all(24),
                            child: Text(
                              'Select a conversation or study group to collaborate in real time.',
                              textAlign: TextAlign.center,
                              style: EduxText.body(
                                fontSize: 13.5,
                                color: isDark
                                    ? EduxColors.slate400
                                    : EduxColors.slate500,
                              ),
                            ),
                          ),
                        )
                      : ListView.builder(
                          controller: _msgScrollCtrl,
                          padding: const EdgeInsets.all(16),
                          itemCount: msgs.length,
                          itemBuilder: (_, idx) {
                            final msg = msgs[idx];
                            final mine = msg.senderId == widget.profile.uid;
                            final canDeleteMsg = (mine ||
                                    widget.isAdmin ||
                                    (_isGroupsTab &&
                                        activeGroup != null &&
                                        activeGroup.ownerId == widget.profile.uid)) &&
                                widget.onDeleteMessage != null &&
                                msg.id != 'preview';
                            return Align(
                              alignment: mine
                                  ? Alignment.centerRight
                                  : Alignment.centerLeft,
                              child: Container(
                                margin: const EdgeInsets.only(bottom: 10),
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 14, vertical: 10),
                                constraints: BoxConstraints(
                                  maxWidth: math.min(360.0, mq.width * 0.78),
                                ),
                                decoration: BoxDecoration(
                                  color: mine
                                      ? primary
                                      : (isDark
                                          ? EduxColors.slate950.withOpacity(0.75)
                                          : Colors.white),
                                  borderRadius: BorderRadius.only(
                                    topLeft: const Radius.circular(16),
                                    topRight: const Radius.circular(16),
                                    bottomLeft: Radius.circular(mine ? 16 : 4),
                                    bottomRight: Radius.circular(mine ? 4 : 16),
                                  ),
                                  border: mine
                                      ? null
                                      : Border.all(
                                          color: isDark
                                              ? Colors.white.withOpacity(0.10)
                                              : EduxColors.sky100,
                                        ),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (!mine && _isGroupsTab)
                                      Padding(
                                        padding: const EdgeInsets.only(bottom: 3),
                                        child: InkWell(
                                          onTap: () => _openPeerProfileModal(
                                            uid: msg.senderId,
                                            displayName: msg.senderName,
                                          ),
                                          child: Text(
                                            msg.senderName,
                                            style: EduxText.body(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w700,
                                              color: isDark
                                                  ? EduxColors.sky300
                                                  : EduxColors.sky600,
                                            ),
                                          ),
                                        ),
                                      ),
                                    Text(
                                      msg.text,
                                      style: EduxText.body(
                                        fontSize: 13.5,
                                        height: 1.4,
                                        color: mine
                                            ? Theme.of(context)
                                                .colorScheme
                                                .onPrimary
                                            : (isDark
                                                ? EduxColors.slate100
                                                : EduxColors.slate900),
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          formatRelativeTime(msg.createdAt),
                                          style: EduxText.mono(
                                            fontSize: 9.5,
                                            fontWeight: FontWeight.w600,
                                            color: mine
                                                ? Theme.of(context)
                                                    .colorScheme
                                                    .onPrimary
                                                    .withOpacity(0.75)
                                                : EduxColors.slate400,
                                          ),
                                        ),
                                        if (canDeleteMsg) ...[
                                          const SizedBox(width: 8),
                                          InkWell(
                                            borderRadius: BorderRadius.circular(6),
                                            onTap: () {
                                              final parentId = _isGroupsTab
                                                  ? activeGroup!.id
                                                  : activeChat!.id;
                                              widget.onDeleteMessage!(
                                                _isGroupsTab,
                                                parentId,
                                                msg.id,
                                              );
                                            },
                                            child: Padding(
                                              padding: const EdgeInsets.all(2),
                                              child: Icon(
                                                Icons.delete_outline_rounded,
                                                size: 13,
                                                color: mine
                                                    ? Theme.of(context)
                                                        .colorScheme
                                                        .onPrimary
                                                        .withOpacity(0.82)
                                                    : (isDark
                                                        ? EduxColors.rose400
                                                        : EduxColors.rose600),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),

                if ((!_isGroupsTab && activeChat != null) ||
                    (_isGroupsTab && activeGroup != null))
                  Container(
                    padding: EdgeInsets.all(compact ? 10 : 12),
                    decoration: BoxDecoration(
                      border: Border(
                        top: BorderSide(
                          color: isDark
                              ? Colors.white.withOpacity(0.10)
                              : EduxColors.sky200.withOpacity(0.75),
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _draftCtrl,
                            onSubmitted: (_) => _sendMessage(),
                            decoration: const InputDecoration(
                              hintText: 'Write a message...',
                              isDense: true,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        if (ultraNarrow)
                          IconButton.filled(
                            onPressed: _sendMessage,
                            style: IconButton.styleFrom(
                              backgroundColor: primary,
                              foregroundColor:
                                  Theme.of(context).colorScheme.onPrimary,
                              minimumSize: const Size(42, 42),
                            ),
                            tooltip: 'Send',
                            icon: const Icon(Icons.send_rounded, size: 18),
                          )
                        else
                          EduxPrimaryButton(
                            onPressed: _sendMessage,
                            icon: Icons.send_rounded,
                            label: 'Send',
                            height: 44,
                          ),
                      ],
                    ),
                  ),
              ],
            );

            if (isSplit) {
              return Row(
                children: [
                  SizedBox(width: 320, child: listPane),
                  Expanded(child: threadPane),
                ],
              );
            }

            return _mobileThreadOpen ? threadPane : listPane;
          },
        ),
      ),
    );
  }
}

class _ScholarStatTile extends StatelessWidget {
  final String label;
  final String value;
  final bool isDark;

  const _ScholarStatTile({
    required this.label,
    required this.value,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: isDark ? EduxColors.slate950.withOpacity(0.55) : EduxColors.sky50,
        border: Border.all(
          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            overflow: TextOverflow.ellipsis,
            style: EduxText.body(
              fontSize: 10.5,
              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            overflow: TextOverflow.ellipsis,
            style: EduxText.mono(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: isDark ? Colors.white : EduxColors.slate900,
            ),
          ),
        ],
      ),
    );
  }
}
