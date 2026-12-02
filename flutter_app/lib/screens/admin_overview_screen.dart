import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';

class AdminOverviewScreen extends StatelessWidget {
  final List<PeerScholar> peers;
  final List<StudyResource> resources;
  final List<SocialPost> posts;
  final List<StudyGroup> groups;
  final ValueChanged<String> onDeleteResource;
  final ValueChanged<String> onDeletePost;

  const AdminOverviewScreen({
    super.key,
    required this.peers,
    required this.resources,
    required this.posts,
    required this.groups,
    required this.onDeleteResource,
    required this.onDeletePost,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final onlineScholars = peers.where((p) => p.isOnline).length + 1;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassSurface(
          borderRadius: 24,
          padding: const EdgeInsets.all(24),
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
                          'Live Firestore academic counts and content moderation tools',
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
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, c) {
                  final cols = c.maxWidth >= 720 ? 4 : 2;
                  final w = (c.maxWidth - (cols - 1) * 14) / cols;
                  return Wrap(
                    spacing: 14,
                    runSpacing: 14,
                    children: [
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.people_outline_rounded,
                        value: '${peers.length + 1}',
                        label: 'Public Scholars ($onlineScholars online)',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.menu_book_rounded,
                        value: '${resources.length}',
                        label: 'Study Materials',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.chat_bubble_outline_rounded,
                        value: '${posts.length}',
                        label: 'Community Posts',
                        isDark: isDark,
                      ),
                      _AdminKpiCard(
                        width: w,
                        icon: Icons.groups_outlined,
                        value: '${groups.length}',
                        label: 'Joined Study Groups',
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

            final uploadsPanel = GlassSurface(
              borderRadius: 24,
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Recent Library Uploads',
                    style: EduxText.display(
                      fontSize: 16,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 340),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: resources.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final res = resources[idx];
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
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      res.title,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? Colors.white : EduxColors.slate900,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      '${res.level.name.toUpperCase()} · ${res.subjectName} · ${res.uploadedBy}',
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 11.5,
                                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (!res.id.startsWith('res-'))
                                IconButton(
                                  onPressed: () => onDeleteResource(res.id),
                                  tooltip: 'Remove ${res.title}',
                                  icon: Icon(
                                    Icons.delete_outline_rounded,
                                    size: 18,
                                    color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                  ),
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );

            final postsPanel = GlassSurface(
              borderRadius: 24,
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Recent Community Posts',
                    style: EduxText.display(
                      fontSize: 16,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 340),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: posts.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, idx) {
                        final post = posts[idx];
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
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      post.userName,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? Colors.white : EduxColors.slate900,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      post.text,
                                      overflow: TextOverflow.ellipsis,
                                      style: EduxText.body(
                                        fontSize: 12,
                                        color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (!post.id.startsWith('post-'))
                                IconButton(
                                  onPressed: () => onDeletePost(post.id),
                                  tooltip: 'Remove post by ${post.userName}',
                                  icon: Icon(
                                    Icons.delete_outline_rounded,
                                    size: 18,
                                    color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                                  ),
                                ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );

            if (twoCol) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: uploadsPanel),
                  const SizedBox(width: 20),
                  Expanded(child: postsPanel),
                ],
              );
            }

            return Column(
              children: [
                uploadsPanel,
                const SizedBox(height: 18),
                postsPanel,
              ],
            );
          },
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
