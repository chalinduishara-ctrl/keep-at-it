import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/study_stats.dart';
import '../utils/validation.dart';
import '../widgets/edux_ui.dart';
import '../widgets/scholar_avatar.dart';

class SocialCommunityScreen extends StatefulWidget {
  final UserProfile profile;
  final List<SocialPost> posts;
  final List<StoryItem> stories;
  final List<PeerScholar> peers;
  final bool isAdmin;
  final Map<String, List<PostComment>> postCommentsMap;
  final ValueChanged<String> onSelectPostComments;
  final void Function({
    required String text,
    required String subjectTag,
    String? imageDataUrl,
  }) onCreatePost;
  final ValueChanged<String> onDeletePost;
  final void Function(String postId, String commentId)? onDeleteComment;
  final ValueChanged<String> onToggleLike;
  final ValueChanged<String> onToggleBookmarkPost;
  final void Function(String postId, String text) onAddComment;
  final void Function({
    required String title,
    required String caption,
    String accent,
  }) onCreateStory;
  final ValueChanged<String> onMarkStoryViewed;
  final ValueChanged<String>? onDeleteStory;
  final ValueChanged<String> onToggleFollow;
  final Future<void> Function(PeerScholar peer)? onMessagePeer;

  const SocialCommunityScreen({
    super.key,
    required this.profile,
    required this.posts,
    required this.stories,
    required this.peers,
    this.isAdmin = false,
    required this.postCommentsMap,
    required this.onSelectPostComments,
    required this.onCreatePost,
    required this.onDeletePost,
    this.onDeleteComment,
    required this.onToggleLike,
    required this.onToggleBookmarkPost,
    required this.onAddComment,
    required this.onCreateStory,
    required this.onMarkStoryViewed,
    this.onDeleteStory,
    required this.onToggleFollow,
    this.onMessagePeer,
  });

  @override
  State<SocialCommunityScreen> createState() => _SocialCommunityScreenState();
}

class _SocialCommunityScreenState extends State<SocialCommunityScreen> {
  final TextEditingController _postCtrl = TextEditingController();
  final Map<String, TextEditingController> _commentCtrls = {};
  final Set<String> _expandedPostIds = {};

  late String _subjectTag;
  String? _postImageDataUrl;
  String _postError = '';

  StoryItem? _activeStory;
  bool _storyPlaying = true;
  double _storyProgress = 0.0;
  Timer? _storyTimer;
  String? _confirmDeletePostId;

  List<String> get _subjectTagOptions => buildOrderedSubjectNames(
        widget.profile.selectedSubjects,
        widget.profile.studyLevel,
        extraFallbacks: const ['O/L General', 'General'],
      );

  @override
  void initState() {
    super.initState();
    _subjectTag = _subjectTagOptions.first;
  }

  @override
  void didUpdateWidget(covariant SocialCommunityScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final opts = _subjectTagOptions;
    if (!opts.contains(_subjectTag)) {
      _subjectTag = opts.first;
    }
  }

  @override
  void dispose() {
    _storyTimer?.cancel();
    _postCtrl.dispose();
    for (final c in _commentCtrls.values) {
      c.dispose();
    }
    super.dispose();
  }

  String? _avatarPhoto(String uid) {
    if (uid == widget.profile.uid) return widget.profile.photoURL;
    return widget.peers.where((p) => p.uid == uid).firstOrNull?.photoURL;
  }

  Future<void> _pickImage() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 960,
      maxHeight: 960,
      imageQuality: 72,
    );
    if (picked == null) return;
    final bytes = await picked.readAsBytes();
    final dataUrl = 'data:image/jpeg;base64,${base64Encode(bytes)}';
    if (dataUrl.length > BlueprintLimits.maxPostImageLength) {
      setState(() => _postError = 'Selected image is too large. Choose a smaller study photo.');
      return;
    }
    setState(() {
      _postImageDataUrl = dataUrl;
      _postError = '';
    });
  }

  void _publishPost() {
    final txt = _postCtrl.text.trim();
    if (txt.isEmpty && _postImageDataUrl == null) {
      setState(() => _postError = 'Write a study insight or attach an image before posting.');
      return;
    }
    widget.onCreatePost(
      text: txt,
      subjectTag: _subjectTag,
      imageDataUrl: _postImageDataUrl,
    );
    _postCtrl.clear();
    setState(() {
      _postImageDataUrl = null;
      _postError = '';
    });
  }

  void _openStoryViewer(StoryItem story) {
    if (!story.viewers.contains(widget.profile.uid)) {
      widget.onMarkStoryViewed(story.id);
    }
    _storyTimer?.cancel();
    _activeStory = story;
    _storyPlaying = true;
    _storyProgress = 0.0;

    var confirmDeleteStory = false;

    EduxGlassDialog.show<void>(
      context,
      title: story.userName,
      subtitle: '${story.userStream} · ${formatRelativeTime(story.createdAt)}',
      icon: Icons.auto_stories_rounded,
      maxWidth: 440,
      contentPadding: EdgeInsets.zero,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final canDeleteStory = (story.userId == widget.profile.uid || widget.isAdmin) &&
              !story.id.startsWith('story-') &&
              widget.onDeleteStory != null;
          _storyTimer ??= Timer.periodic(const Duration(milliseconds: 100), (timer) {
            if (!ctx.mounted || _activeStory == null || !_storyPlaying || confirmDeleteStory) return;
            final next = _storyProgress + 0.02;
            if (next >= 1.0) {
              timer.cancel();
              _storyTimer = null;
              _activeStory = null;
              Navigator.of(ctx).pop();
              return;
            }
            setModalState(() => _storyProgress = next);
          });

          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 12, 18, 12),
                child: Row(
                  children: [
                    ScholarAvatar(
                      name: story.userName,
                      photoURL: _avatarPhoto(story.userId),
                      size: ScholarAvatarSize.sm,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(99),
                        child: LinearProgressIndicator(
                          value: _storyProgress.clamp(0.0, 1.0),
                          minHeight: 5,
                          backgroundColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                          valueColor: AlwaysStoppedAnimation(
                            isDark ? EduxColors.sky400 : EduxColors.sky600,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    IconButton(
                      onPressed: () => setModalState(() => _storyPlaying = !_storyPlaying),
                      tooltip: _storyPlaying ? 'Pause' : 'Play',
                      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                      padding: const EdgeInsets.all(4),
                      icon: Icon(
                        _storyPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                        size: 19,
                      ),
                    ),
                    IconButton(
                      onPressed: () {
                        widget.onCreateStory(
                          title: 'Reshared: ${story.title}',
                          caption: 'Originally shared by ${story.userName} — ${story.caption}',
                          accent: story.accent,
                        );
                        Navigator.of(ctx).pop();
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text('Reshared ${story.userName}\'s study story.')),
                        );
                      },
                      tooltip: 'Reshare Story',
                      constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                      padding: const EdgeInsets.all(4),
                      icon: const Icon(Icons.share_rounded, size: 17),
                    ),
                    if (canDeleteStory)
                      IconButton(
                        onPressed: () => setModalState(() {
                          confirmDeleteStory = true;
                          _storyPlaying = false;
                        }),
                        tooltip: 'Delete Story',
                        constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                        padding: const EdgeInsets.all(4),
                        icon: Icon(
                          Icons.delete_outline_rounded,
                          size: 18,
                          color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                        ),
                      ),
                  ],
                ),
              ),
              if (canDeleteStory && confirmDeleteStory)
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 0, 18, 12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      color: isDark
                          ? EduxColors.rose600.withOpacity(0.16)
                          : const Color(0xFFFFF1F2),
                      border: Border.all(
                        color: isDark
                            ? EduxColors.rose400.withOpacity(0.35)
                            : const Color(0xFFFECDD3),
                      ),
                    ),
                    child: SizedBox(
                      width: double.infinity,
                      child: Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          Text(
                            'Delete this 24h story?',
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
                                  widget.onDeleteStory!(story.id);
                                  Navigator.of(ctx).pop();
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
                                onPressed: () => setModalState(() => confirmDeleteStory = false),
                                child: const Text('Cancel'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(18, 0, 18, 20),
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: isDark
                        ? const [Color(0xFF102A4E), Color(0xFF0F1B33), Color(0xFF1E224C)]
                        : const [EduxColors.sky50, Colors.white, Color(0xFFE0E7FF)],
                  ),
                  border: Border.all(
                    color: isDark ? EduxColors.sky400.withOpacity(0.28) : EduxColors.sky200,
                  ),
                ),
                child: Column(
                  children: [
                    Text(
                      story.title,
                      textAlign: TextAlign.center,
                      style: EduxText.display(
                        fontSize: 20,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      story.caption,
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 14,
                        height: 1.5,
                        color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      '${story.viewers.length + 1} scholar views',
                      style: EduxText.mono(
                        fontSize: 11.5,
                        color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    ).then((_) {
      _storyTimer?.cancel();
      _storyTimer = null;
      _activeStory = null;
    });
  }

  void _openAddStoryModal() {
    final titleCtrl = TextEditingController();
    final captionCtrl = TextEditingController();
    EduxGlassDialog.show<void>(
      context,
      title: 'Publish 24h Study Story',
      subtitle: 'Share a quick revision breakthrough with peers',
      icon: Icons.auto_awesome_rounded,
      maxWidth: 460,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: titleCtrl,
            decoration: const InputDecoration(
              labelText: 'Topic Headline',
              hintText: 'e.g., Finished Optics Revision',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: captionCtrl,
            maxLines: 3,
            decoration: const InputDecoration(
              labelText: 'Note or Milestone',
              hintText: 'Share what you accomplished today...',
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
          onPressed: () {
            if (titleCtrl.text.trim().isEmpty) return;
            widget.onCreateStory(
              title: titleCtrl.text.trim(),
              caption: captionCtrl.text.trim().isNotEmpty
                  ? captionCtrl.text.trim()
                  : 'Sharing a live study update.',
            );
            Navigator.of(context).pop();
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Study story published for 24 hours.')),
            );
          },
          icon: Icons.publish_rounded,
          label: 'Publish Story',
        ),
      ],
    ).then((_) {
      titleCtrl.dispose();
      captionCtrl.dispose();
    });
  }

  void _openPeerModal(PeerScholar peer) {
    final isFollowing = widget.profile.following.contains(peer.uid);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    EduxGlassDialog.show<void>(
      context,
      title: peer.displayName,
      subtitle: peer.stream,
      icon: Icons.person_outline_rounded,
      maxWidth: 440,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              ScholarAvatar(
                name: peer.displayName,
                photoURL: peer.photoURL,
                size: ScholarAvatarSize.xl,
                online: peer.isOnline,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Text(
                  peer.bio.isNotEmpty ? peer.bio : 'Active O/L & A/L scholar sharing study notes.',
                  style: EduxText.body(
                    fontSize: 13.5,
                    height: 1.45,
                    color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              color: isDark ? EduxColors.slate950.withOpacity(0.55) : EduxColors.sky50,
              border: Border.all(
                color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Study Minutes',
                        style: EduxText.body(
                          fontSize: 11.5,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${peer.totalStudyMinutes} min',
                        style: EduxText.mono(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  width: 1,
                  height: 34,
                  color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Followers',
                        style: EduxText.body(
                          fontSize: 11.5,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${peer.followersCount}',
                        style: EduxText.mono(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      actions: [
        EduxSecondaryButton(
          onPressed: () => Navigator.of(context).pop(),
          label: 'Close',
        ),
        if (widget.onMessagePeer != null)
          EduxSecondaryButton(
            onPressed: () {
              Navigator.of(context).pop();
              widget.onMessagePeer!(peer);
            },
            icon: Icons.chat_bubble_outline_rounded,
            label: 'Message',
          ),
        EduxPrimaryButton(
          onPressed: () {
            widget.onToggleFollow(peer.uid);
            Navigator.of(context).pop();
          },
          icon: isFollowing ? Icons.check_rounded : Icons.person_add_alt_1_rounded,
          label: isFollowing ? 'Following' : 'Follow',
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    final cardPad = EduxResponsive.cardPadding(MediaQuery.sizeOf(context).width);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Stories Strip Header
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Scholar Community',
                style: EduxText.display(
                  fontSize: 22,
                  color: isDark ? Colors.white : EduxColors.slate900,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                'Share revision breakthroughs, 24-hour study updates, and connect with peer learners.',
                style: EduxText.body(
                  fontSize: 12.5,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                height: 86,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    GestureDetector(
                      onTap: _openAddStoryModal,
                      child: Padding(
                        padding: const EdgeInsets.only(right: 16),
                        child: Column(
                          children: [
                            DashedBorderBox(
                              color: isDark ? EduxColors.sky400.withOpacity(0.75) : EduxColors.sky500,
                              borderRadius: 17,
                              strokeWidth: 1.5,
                              child: Container(
                                width: 56,
                                height: 56,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(17),
                                  color: isDark ? EduxColors.sky500.withOpacity(0.14) : EduxColors.sky50,
                                ),
                                child: Icon(
                                  Icons.add_rounded,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky600,
                                  size: 24,
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Your Story',
                              style: EduxText.body(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    ...widget.stories.map((story) {
                      return GestureDetector(
                        onTap: () => _openStoryViewer(story),
                        child: Padding(
                          padding: const EdgeInsets.only(right: 16),
                          child: Column(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(2.5),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(18),
                                  gradient: const LinearGradient(
                                    colors: [EduxColors.sky500, EduxColors.indigo600],
                                  ),
                                ),
                                child: Container(
                                  padding: const EdgeInsets.all(2),
                                  decoration: BoxDecoration(
                                    color: isDark ? EduxColors.slate900 : Colors.white,
                                    borderRadius: BorderRadius.circular(15),
                                  ),
                                  child: ScholarAvatar(
                                    name: story.userName,
                                    photoURL: _avatarPhoto(story.userId),
                                    size: ScholarAvatarSize.lg,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 5),
                              SizedBox(
                                width: 64,
                                child: Text(
                                  story.userId == widget.profile.uid
                                      ? 'You'
                                      : story.userName.split(' ').first,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.center,
                                  style: EduxText.body(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                    color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                  ],
                ),
              ),
            ],
          ),
        ),

        const SizedBox(height: 18),

        // Feed + Peers
        LayoutBuilder(
          builder: (context, c) {
            final twoCol = c.maxWidth >= 860;

            final feedColumn = Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Create Post Card
                GlassSurface(
                  borderRadius: 24,
                  padding: EdgeInsets.all(cardPad),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ScholarAvatar(
                            name: widget.profile.displayName,
                            photoURL: widget.profile.photoURL,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: TextField(
                              controller: _postCtrl,
                              maxLines: 3,
                              style: EduxText.body(
                                fontSize: 13.5,
                                color: isDark ? EduxColors.slate100 : EduxColors.slate900,
                              ),
                              decoration: InputDecoration(
                                hintText:
                                    'Share a study tip, question, or summary, ${widget.profile.displayName.split(' ').first}...',
                              ),
                            ),
                          ),
                        ],
                      ),
                      if (_postImageDataUrl != null) ...[
                        const SizedBox(height: 12),
                        Stack(
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(16),
                              child: SafeImagePreview(
                                dataOrUrl: _postImageDataUrl!,
                                height: 210,
                              ),
                            ),
                            Positioned(
                              top: 8,
                              right: 8,
                              child: IconButton.filled(
                                onPressed: () => setState(() => _postImageDataUrl = null),
                                icon: const Icon(Icons.close_rounded, size: 17),
                              ),
                            ),
                          ],
                        ),
                      ],
                      if (_postError.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          _postError,
                          style: EduxText.body(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                          ),
                        ),
                      ],
                      const SizedBox(height: 12),
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          Wrap(
                            spacing: 10,
                            runSpacing: 8,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              EduxSecondaryButton(
                                onPressed: _pickImage,
                                icon: Icons.image_outlined,
                                label: 'Photo',
                                height: 42,
                              ),
                              ConstrainedBox(
                                constraints: const BoxConstraints(maxWidth: 168),
                                child: EduxDropdown<String>(
                                  value: _subjectTagOptions.contains(_subjectTag)
                                      ? _subjectTag
                                      : _subjectTagOptions.first,
                                  isExpanded: true,
                                  items: _subjectTagOptions
                                      .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                                      .toList(),
                                  onChanged: (v) {
                                    if (v != null) setState(() => _subjectTag = v);
                                  },
                                ),
                              ),
                            ],
                          ),
                          EduxPrimaryButton(
                            onPressed: _publishPost,
                            icon: Icons.send_rounded,
                            label: 'Publish Post',
                            height: 44,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),

                const SizedBox(height: 16),

                // Posts List
                ...widget.posts.map((post) {
                  final liked = post.likes.contains(widget.profile.uid);
                  final bookmarked = post.bookmarkedBy.contains(widget.profile.uid);
                  final commentsOpen = _expandedPostIds.contains(post.id);
                  final activeComments = widget.postCommentsMap[post.id] ?? post.comments;
                  final isOwner = post.userId == widget.profile.uid;
                  final commentCtrl = _commentCtrls.putIfAbsent(post.id, TextEditingController.new);

                  return Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: GlassSurface(
                      borderRadius: 24,
                      padding: EdgeInsets.all(cardPad),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            children: [
                              ScholarAvatar(
                                name: post.userName,
                                photoURL: _avatarPhoto(post.userId),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      post.userName,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.display(
                                        fontSize: 14.5,
                                        color: isDark ? Colors.white : EduxColors.slate900,
                                      ),
                                    ),
                                    const SizedBox(height: 1),
                                    Text(
                                      '${post.userStream} · ${post.subjectTag} · ${formatRelativeTime(post.createdAt)}',
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 11.5,
                                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if ((isOwner || widget.isAdmin) && !post.id.startsWith('post-'))
                                IconButton(
                                  onPressed: () => setState(() {
                                    _confirmDeletePostId =
                                        _confirmDeletePostId == post.id ? null : post.id;
                                  }),
                                  icon: Icon(
                                    Icons.delete_outline_rounded,
                                    size: 18,
                                    color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                  ),
                                ),
                            ],
                          ),
                          if ((isOwner || widget.isAdmin) &&
                              !post.id.startsWith('post-') &&
                              _confirmDeletePostId == post.id) ...[
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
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
                                spacing: 8,
                                runSpacing: 4,
                                children: [
                                  Text(
                                    'Delete this study post?',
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
                                          widget.onDeletePost(post.id);
                                          setState(() => _confirmDeletePostId = null);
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
                                        onPressed: () =>
                                            setState(() => _confirmDeletePostId = null),
                                        child: const Text('Cancel'),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                          if (post.text.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            Text(
                              post.text,
                              style: EduxText.body(
                                fontSize: 14,
                                height: 1.55,
                                color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                              ),
                            ),
                          ],
                          if (post.imageDataUrl != null) ...[
                            const SizedBox(height: 12),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(16),
                              child: SafeImagePreview(dataOrUrl: post.imageDataUrl!, height: 260),
                            ),
                          ],
                          const SizedBox(height: 12),
                          Divider(
                            color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.65),
                          ),
                          const SizedBox(height: 4),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  _PostActionButton(
                                    icon: liked ? Icons.favorite_rounded : Icons.favorite_border_rounded,
                                    label: '${post.likes.length}',
                                    active: liked,
                                    activeColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                    onTap: () => widget.onToggleLike(post.id),
                                  ),
                                  const SizedBox(width: 6),
                                  _PostActionButton(
                                    icon: Icons.chat_bubble_outline_rounded,
                                    label: '${activeComments.length}',
                                    active: commentsOpen,
                                    activeColor: primary,
                                    onTap: () {
                                      setState(() {
                                        if (commentsOpen) {
                                          _expandedPostIds.remove(post.id);
                                        } else {
                                          _expandedPostIds.add(post.id);
                                          widget.onSelectPostComments(post.id);
                                        }
                                      });
                                    },
                                  ),
                                ],
                              ),
                              IconButton(
                                onPressed: () => widget.onToggleBookmarkPost(post.id),
                                icon: Icon(
                                  bookmarked ? Icons.bookmark_rounded : Icons.bookmark_outline_rounded,
                                  color: bookmarked
                                      ? primary
                                      : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                                ),
                              ),
                            ],
                          ),
                          if (commentsOpen) ...[
                            const SizedBox(height: 8),
                            ...activeComments.map((cmt) {
                              return Container(
                                margin: const EdgeInsets.only(bottom: 8),
                                padding: const EdgeInsets.all(11),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(14),
                                  color: isDark
                                      ? EduxColors.slate950.withOpacity(0.62)
                                      : EduxColors.sky50.withOpacity(0.8),
                                  border: Border.all(
                                    color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100,
                                  ),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    ScholarAvatar(
                                      name: cmt.userName,
                                      photoURL: _avatarPhoto(cmt.userId),
                                      size: ScholarAvatarSize.sm,
                                    ),
                                    const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              '${cmt.userName} · ${formatRelativeTime(cmt.createdAt)}',
                                              style: EduxText.body(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w700,
                                                color: isDark ? EduxColors.slate200 : EduxColors.slate800,
                                              ),
                                            ),
                                            const SizedBox(height: 2),
                                            Text(
                                              cmt.text,
                                              style: EduxText.body(
                                                fontSize: 12.5,
                                                color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      if ((cmt.userId == widget.profile.uid ||
                                              isOwner ||
                                              widget.isAdmin) &&
                                          !post.id.startsWith('post-') &&
                                          !cmt.id.startsWith('c-') &&
                                          widget.onDeleteComment != null)
                                        IconButton(
                                          onPressed: () =>
                                              widget.onDeleteComment!(post.id, cmt.id),
                                          tooltip: 'Delete reply',
                                          style: IconButton.styleFrom(
                                            minimumSize: const Size(32, 32),
                                            padding: const EdgeInsets.all(4),
                                          ),
                                          icon: Icon(
                                            Icons.delete_outline_rounded,
                                            size: 15,
                                            color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                          ),
                                        ),
                                    ],
                                  ),
                                );
                              }),
                            const SizedBox(height: 4),
                            LayoutBuilder(
                              builder: (context, lc) {
                                final field = TextField(
                                  controller: commentCtrl,
                                  decoration: const InputDecoration(
                                    hintText: 'Write a helpful reply...',
                                    isDense: true,
                                  ),
                                );
                                final btn = EduxPrimaryButton(
                                  onPressed: () {
                                    final v = commentCtrl.text.trim();
                                    if (v.isEmpty) return;
                                    widget.onAddComment(post.id, v);
                                    commentCtrl.clear();
                                  },
                                  label: 'Reply',
                                  fullWidth: lc.maxWidth < 250,
                                  height: 44,
                                );
                                if (lc.maxWidth < 250) {
                                  return Column(
                                    crossAxisAlignment: CrossAxisAlignment.stretch,
                                    children: [field, const SizedBox(height: 8), btn],
                                  );
                                }
                                return Row(
                                  children: [
                                    Expanded(child: field),
                                    const SizedBox(width: 8),
                                    btn,
                                  ],
                                );
                              },
                            ),
                          ],
                        ],
                      ),
                    ),
                  );
                }),
              ],
            );

            final peersColumn = GlassSurface(
              borderRadius: 24,
              padding: EdgeInsets.all(cardPad),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Study Peers',
                    style: EduxText.display(
                      fontSize: 16.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Scholars in related O/L and A/L streams',
                    style: EduxText.body(
                      fontSize: 12,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (widget.peers.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      child: Text(
                        'No public scholars online yet. Invite classmates to sign in with Google!',
                        textAlign: TextAlign.center,
                        style: EduxText.body(
                          fontSize: 12.5,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    )
                  else
                    ...widget.peers.map((peer) {
                      final following = widget.profile.following.contains(peer.uid);
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 10),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            color: isDark
                                ? EduxColors.slate950.withOpacity(0.58)
                                : Colors.white.withOpacity(0.84),
                            border: Border.all(
                              color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                            ),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(10),
                                  onTap: () => _openPeerModal(peer),
                                  child: Row(
                                    children: [
                                      ScholarAvatar(
                                        name: peer.displayName,
                                        photoURL: peer.photoURL,
                                        online: peer.isOnline,
                                      ),
                                      const SizedBox(width: 10),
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
                                              '${peer.stream} · ${peer.totalStudyMinutes}m',
                                              overflow: TextOverflow.ellipsis,
                                              style: EduxText.mono(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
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
                              const SizedBox(width: 8),
                              InkWell(
                                borderRadius: BorderRadius.circular(10),
                                onTap: () => widget.onToggleFollow(peer.uid),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(10),
                                    color: following
                                        ? (isDark ? EduxColors.sky500.withOpacity(0.18) : EduxColors.sky50)
                                        : primary,
                                    border: Border.all(
                                      color: following
                                          ? (isDark ? EduxColors.sky400.withOpacity(0.4) : EduxColors.sky200)
                                          : primary,
                                    ),
                                  ),
                                  child: Text(
                                    following ? 'Following' : 'Follow',
                                    style: EduxText.body(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: following
                                          ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                          : Theme.of(context).colorScheme.onPrimary,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                ],
              ),
            );

            if (twoCol) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 8, child: feedColumn),
                  const SizedBox(width: 18),
                  Expanded(flex: 4, child: peersColumn),
                ],
              );
            }

            return Column(
              children: [
                feedColumn,
                const SizedBox(height: 18),
                peersColumn,
              ],
            );
          },
        ),
      ],
    );
  }
}

class _PostActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool active;
  final Color activeColor;
  final VoidCallback onTap;

  const _PostActionButton({
    required this.icon,
    required this.label,
    required this.active,
    required this.activeColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fg = active
        ? activeColor
        : (isDark ? EduxColors.slate400 : EduxColors.slate600);
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(10),
          color: active
              ? activeColor.withOpacity(isDark ? 0.16 : 0.10)
              : Colors.transparent,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 17, color: fg),
            const SizedBox(width: 5),
            Text(
              label,
              style: EduxText.mono(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: fg,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
