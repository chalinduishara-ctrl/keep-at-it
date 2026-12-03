import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';

class AdminOverviewScreen extends StatefulWidget {
  final String currentAdminUid;
  final List<PeerScholar> peers;
  final List<StudyResource> resources;
  final List<SocialPost> posts;
  final List<StoryItem> stories;
  final List<StudyGroup> groups;
  final ValueChanged<String> onDeleteResource;
  final ValueChanged<String> onDeletePost;
  final ValueChanged<String> onDeleteStory;
  final ValueChanged<String> onDeleteGroup;
  final Future<void> Function(String uid) onDeleteScholarData;

  const AdminOverviewScreen({
    super.key,
    required this.currentAdminUid,
    required this.peers,
    required this.resources,
    required this.posts,
    required this.stories,
    required this.groups,
    required this.onDeleteResource,
    required this.onDeletePost,
    required this.onDeleteStory,
    required this.onDeleteGroup,
    required this.onDeleteScholarData,
  });

  @override
  State<AdminOverviewScreen> createState() => _AdminOverviewScreenState();
}

class _AdminOverviewScreenState extends State<AdminOverviewScreen> {
  String? _confirmTarget;
  String? _busyUid;

  Future<void> _handleConfirmScholarDelete(String uid) async {
    setState(() => _busyUid = uid);
    try {
      await widget.onDeleteScholarData(uid);
    } finally {
      if (mounted) {
        setState(() {
          _busyUid = null;
          _confirmTarget = null;
        });
      }
    }
  }

  Widget _buildConfirmOrDelete({
    required String targetKey,
    required String tooltip,
    required VoidCallback onConfirm,
    required bool isDark,
  }) {
    if (_confirmTarget == targetKey) {
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextButton(
            onPressed: () {
              onConfirm();
              setState(() => _confirmTarget = null);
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
            onPressed: () => setState(() => _confirmTarget = null),
            child: const Text('Cancel'),
          ),
        ],
      );
    }

    return IconButton(
      onPressed: () => setState(() => _confirmTarget = targetKey),
      tooltip: tooltip,
      icon: Icon(
        Icons.delete_outline_rounded,
        size: 18,
        color: isDark ? EduxColors.rose400 : EduxColors.rose600,
      ),
    );
  }

  Widget _buildModerationPanel({
    required String title,
    IconData? icon,
    required int itemCount,
    required Widget Function(BuildContext, int) itemBuilder,
    required String emptyLabel,
    required bool isDark,
    required double cardPad,
  }) {
    return GlassSurface(
      borderRadius: 24,
      padding: EdgeInsets.all(cardPad),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              if (icon != null) ...[
                Icon(
                  icon,
                  size: 17,
                  color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                ),
                const SizedBox(width: 8),
              ],
              Expanded(
                child: Text(
                  title,
                  style: EduxText.display(
                    fontSize: 16,
                    color: isDark ? Colors.white : EduxColors.slate900,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (itemCount == 0)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 20),
              child: Text(
                emptyLabel,
                textAlign: TextAlign.center,
                style: EduxText.body(
                  fontSize: 12.5,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
            )
          else
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 340),
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: itemCount,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: itemBuilder,
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildRowCard({
    required bool isDark,
    required String title,
    required String subtitle,
    required Widget? trailing,
    bool monoSubtitle = false,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        color: isDark
            ? EduxColors.slate950.withOpacity(0.55)
            : Colors.white.withOpacity(0.86),
        border: Border.all(
          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
        ),
      ),
      child: LayoutBuilder(
        builder: (context, c) {
          final textBlock = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                overflow: TextOverflow.ellipsis,
                style: EduxText.body(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: isDark ? Colors.white : EduxColors.slate900,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                subtitle,
                overflow: TextOverflow.ellipsis,
                style: monoSubtitle
                    ? EduxText.mono(
                        fontSize: 11,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      )
                    : EduxText.body(
                        fontSize: 11.5,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
              ),
            ],
          );
          if (trailing != null && c.maxWidth < 310) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                textBlock,
                const SizedBox(height: 6),
                Align(alignment: Alignment.centerRight, child: trailing),
              ],
            );
          }
          return Row(
            children: [
              Expanded(child: textBlock),
              if (trailing != null) ...[
                const SizedBox(width: 8),
                trailing,
              ],
            ],
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardPad = EduxResponsive.cardPadding(MediaQuery.sizeOf(context).width);
    final onlineScholars = widget.peers.where((p) => p.isOnline).length + 1;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      color: isDark ? EduxColors.sky500.withOpacity(0.20) : EduxColors.sky100,
                      border: Border.all(
                        color: isDark ? EduxColors.sky400.withOpacity(0.30) : EduxColors.sky200,
                      ),
                    ),
                    child: Icon(
                      Icons.shield_outlined,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Admin Moderation Console',
                          style: EduxText.display(
                            fontSize: 22,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                        Text(
                          'Full moderation controls for notes, papers, posts, stories, study groups, and scholar records',
                          style: EduxText.body(
                            fontSize: 12.5,
                            color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Divider(
                color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75),
              ),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, c) {
                  final cols = c.maxWidth >= 720
                      ? 4
                      : c.maxWidth >= 300
                          ? 2
                          : 1;
                  final w = (c.maxWidth - (cols - 1) * 14) / cols;
                  return Wrap(
                    spacing: 14,
                    runSpacing: 14,
                    children: [
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.people_outline_rounded,
                        value: '${widget.peers.length + 1}',
                        label: 'Public Scholars ($onlineScholars online)',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.menu_book_rounded,
                        value: '${widget.resources.length}',
                        label: 'Study Materials',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.chat_bubble_outline_rounded,
                        value: '${widget.posts.length + widget.stories.length}',
                        label: '${widget.posts.length} Posts · ${widget.stories.length} Stories',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.groups_outlined,
                        value: '${widget.groups.length}',
                        label: 'All Study Groups',
                        isDark: isDark,
                      ),
                    ],
                  );
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        LayoutBuilder(
          builder: (context, c) {
            final twoCol = c.maxWidth >= 820;

            final uploadsPanel = _buildModerationPanel(
              title: 'Library Notes & Papers',
              itemCount: widget.resources.length,
              emptyLabel: 'No library materials yet.',
              isDark: isDark,
              cardPad: cardPad,
              itemBuilder: (context, idx) {
                final res = widget.resources[idx];
                return _buildRowCard(
                  isDark: isDark,
                  title: res.title,
                  subtitle: '${res.level.name.toUpperCase()} · ${res.subjectName} · ${res.fileType}',
                  trailing: !res.id.startsWith('res-')
                      ? _buildConfirmOrDelete(
                          targetKey: 'res:${res.id}',
                          tooltip: 'Remove ${res.title}',
                          onConfirm: () => widget.onDeleteResource(res.id),
                          isDark: isDark,
                        )
                      : null,
                );
              },
            );

            final postsPanel = _buildModerationPanel(
              title: 'Community Posts',
              itemCount: widget.posts.length,
              emptyLabel: 'No live community posts.',
              isDark: isDark,
              cardPad: cardPad,
              itemBuilder: (context, idx) {
                final post = widget.posts[idx];
                return _buildRowCard(
                  isDark: isDark,
                  title: post.userName,
                  subtitle: post.text,
                  trailing: !post.id.startsWith('post-')
                      ? _buildConfirmOrDelete(
                          targetKey: 'post:${post.id}',
                          tooltip: 'Remove post by ${post.userName}',
                          onConfirm: () => widget.onDeletePost(post.id),
                          isDark: isDark,
                        )
                      : null,
                );
              },
            );

            final storiesPanel = _buildModerationPanel(
              title: 'Active 24h Stories (${widget.stories.length})',
              icon: Icons.auto_awesome_rounded,
              itemCount: widget.stories.length,
              emptyLabel: 'No active stories.',
              isDark: isDark,
              cardPad: cardPad,
              itemBuilder: (context, idx) {
                final story = widget.stories[idx];
                return _buildRowCard(
                  isDark: isDark,
                  title: story.title,
                  subtitle: '${story.userName} · ${story.caption}',
                  trailing: !story.id.startsWith('story-')
                      ? _buildConfirmOrDelete(
                          targetKey: 'story:${story.id}',
                          tooltip: 'Remove story ${story.title}',
                          onConfirm: () => widget.onDeleteStory(story.id),
                          isDark: isDark,
                        )
                      : null,
                );
              },
            );

            final groupsPanel = _buildModerationPanel(
              title: 'All Study Groups (${widget.groups.length})',
              icon: Icons.groups_outlined,
              itemCount: widget.groups.length,
              emptyLabel: 'No study groups found.',
              isDark: isDark,
              cardPad: cardPad,
              itemBuilder: (context, idx) {
                final grp = widget.groups[idx];
                return _buildRowCard(
                  isDark: isDark,
                  title: grp.name,
                  subtitle: 'ID: ${grp.displayId} · ${grp.subject} · ${grp.members.length} members',
                  monoSubtitle: true,
                  trailing: !grp.id.startsWith('grp-')
                      ? _buildConfirmOrDelete(
                          targetKey: 'grp:${grp.id}',
                          tooltip: 'Delete study group ${grp.name}',
                          onConfirm: () => widget.onDeleteGroup(grp.id),
                          isDark: isDark,
                        )
                      : null,
                );
              },
            );

            if (twoCol) {
              return Column(
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: uploadsPanel),
                      const SizedBox(width: 20),
                      Expanded(child: postsPanel),
                    ],
                  ),
                  const SizedBox(height: 20),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(child: storiesPanel),
                      const SizedBox(width: 20),
                      Expanded(child: groupsPanel),
                    ],
                  ),
                ],
              );
            }

            return Column(
              children: [
                uploadsPanel,
                const SizedBox(height: 18),
                postsPanel,
                const SizedBox(height: 18),
                storiesPanel,
                const SizedBox(height: 18),
                groupsPanel,
              ],
            );
          },
        ),
        const SizedBox(height: 20),
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(cardPad),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(
                    Icons.person_remove_outlined,
                    size: 18,
                    color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Registered Scholars Moderation',
                      style: EduxText.display(
                        fontSize: 16,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'Remove a scholar\'s cloud workspace, profile, posts, stories, and personal records (shared library materials stay anonymized).',
                style: EduxText.body(
                  fontSize: 12,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 14),
              if (widget.peers.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 20),
                  child: Text(
                    'No public scholar records to moderate.',
                    textAlign: TextAlign.center,
                    style: EduxText.body(
                      fontSize: 12.5,
                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                )
              else
                ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 340),
                  child: ListView.separated(
                    shrinkWrap: true,
                    itemCount: widget.peers.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, idx) {
                      final peer = widget.peers[idx];
                      final key = 'peer:${peer.uid}';
                      final isSelf = peer.uid == widget.currentAdminUid;
                      final isBusy = _busyUid == peer.uid;
                      return _buildRowCard(
                        isDark: isDark,
                        title: peer.displayName,
                        subtitle: '${peer.stream} · ${peer.totalStudyMinutes}m',
                        trailing: isSelf
                            ? null
                            : _confirmTarget == key
                                ? Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      TextButton(
                                        onPressed: isBusy
                                            ? null
                                            : () => _handleConfirmScholarDelete(peer.uid),
                                        child: Text(
                                          isBusy ? 'Deleting...' : 'Confirm',
                                          style: TextStyle(
                                            fontWeight: FontWeight.w700,
                                            color: isDark
                                                ? EduxColors.rose400
                                                : EduxColors.rose600,
                                          ),
                                        ),
                                      ),
                                      TextButton(
                                        onPressed: isBusy
                                            ? null
                                            : () => setState(() => _confirmTarget = null),
                                        child: const Text('Cancel'),
                                      ),
                                    ],
                                  )
                                : OutlinedButton.icon(
                                    onPressed: () => setState(() => _confirmTarget = key),
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor:
                                          isDark ? EduxColors.rose400 : EduxColors.rose600,
                                      side: BorderSide(
                                        color: (isDark
                                                ? EduxColors.rose400
                                                : EduxColors.rose600)
                                            .withOpacity(0.35),
                                      ),
                                      minimumSize: const Size(0, 34),
                                      padding: const EdgeInsets.symmetric(horizontal: 10),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                    ),
                                    icon: const Icon(Icons.delete_outline_rounded, size: 15),
                                    label: Text(
                                      'Remove',
                                      style: EduxText.body(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color:
                                            isDark ? EduxColors.rose400 : EduxColors.rose600,
                                      ),
                                    ),
                                  ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _AdminKpiCard extends StatelessWidget {
  final double width;
  final IconData icon;
  final String value;
  final String label;
  final bool isDark;

  const _AdminKpiCard({
    required this.width,
    required this.icon,
    required this.value,
    required this.label,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        color: isDark ? EduxColors.slate950.withOpacity(0.55) : Colors.white.withOpacity(0.86),
        border: Border.all(
          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: isDark ? EduxColors.sky400 : EduxColors.sky600),
          const SizedBox(height: 10),
          Text(
            value,
            style: EduxText.mono(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: isDark ? Colors.white : EduxColors.slate900,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: EduxText.body(
              fontSize: 12,
              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
            ),
          ),
        ],
      ),
    );
  }
}
