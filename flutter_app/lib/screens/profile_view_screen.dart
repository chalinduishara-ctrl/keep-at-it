import 'package:flutter/material.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../utils/study_stats.dart';
import '../utils/validation.dart';
import '../widgets/edux_ui.dart';
import '../widgets/scholar_avatar.dart';

class ProfileViewScreen extends StatefulWidget {
  final UserProfile profile;
  final List<PeerScholar> peers;
  final void Function({
    String? displayName,
    int? age,
    StudyLevel? studyLevel,
    String? stream,
    List<String>? selectedSubjects,
    String? bio,
    bool? onboardingCompleted,
  }) onUpdateProfile;
  final void Function(String title, String caption) onAddGalleryItem;
  final Future<void> Function() onSignOut;
  final Future<void> Function({required bool deleteUploadedResources})? onDeleteAccount;

  const ProfileViewScreen({
    super.key,
    required this.profile,
    required this.peers,
    required this.onUpdateProfile,
    required this.onAddGalleryItem,
    required this.onSignOut,
    this.onDeleteAccount,
  });

  @override
  State<ProfileViewScreen> createState() => _ProfileViewScreenState();
}

class _ProfileViewScreenState extends State<ProfileViewScreen> {
  bool _savedNotice = false;

  void _flashSaved() {
    setState(() => _savedNotice = true);
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted) setState(() => _savedNotice = false);
    });
  }

  void _openDeleteAccountModal() {
    final handler = widget.onDeleteAccount;
    if (handler == null) return;
    final confirmCtrl = TextEditingController();
    var deleteUploadedNotes = false;
    var deleting = false;
    var errorMsg = '';

    EduxGlassDialog.show<void>(
      context,
      title: 'Delete Account Permanently',
      subtitle: 'This removes your account and cloud study data',
      icon: Icons.warning_amber_rounded,
      maxWidth: 460,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final canConfirm =
              !deleting && confirmCtrl.text.trim().toUpperCase() == 'DELETE';
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Deleting your account permanently removes your scholar profile, tasks, timetable, study links, posts, stories, and personal messages. Google verification may be required.',
                style: EduxText.body(
                  fontSize: 13,
                  height: 1.5,
                  color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 12),
              InkWell(
                borderRadius: BorderRadius.circular(14),
                onTap: deleting
                    ? null
                    : () => setModalState(
                          () => deleteUploadedNotes = !deleteUploadedNotes,
                        ),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: isDark
                        ? EduxColors.slate950.withOpacity(0.6)
                        : EduxColors.sky50.withOpacity(0.9),
                    border: Border.all(
                      color: isDark
                          ? Colors.white.withOpacity(0.10)
                          : EduxColors.sky200,
                    ),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Checkbox(
                        value: deleteUploadedNotes,
                        onChanged: deleting
                            ? null
                            : (v) => setModalState(
                                  () => deleteUploadedNotes = v == true,
                                ),
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Also delete my uploaded notes & past papers',
                              style: EduxText.body(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: isDark ? Colors.white : EduxColors.slate900,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Leave unchecked to keep shared notes available anonymously for other students.',
                              style: EduxText.body(
                                fontSize: 11.5,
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
              const SizedBox(height: 14),
              TextField(
                controller: confirmCtrl,
                enabled: !deleting,
                onChanged: (_) => setModalState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Type DELETE to confirm',
                  hintText: 'DELETE',
                ),
              ),
              if (errorMsg.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(10),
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
                  child: Text(
                    errorMsg,
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: isDark
                          ? const Color(0xFFFECDD3)
                          : const Color(0xFFBE123C),
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    EduxSecondaryButton(
                      onPressed: deleting ? null : () => Navigator.of(ctx).pop(),
                      label: 'Cancel',
                    ),
                    FilledButton.icon(
                      onPressed: canConfirm
                          ? () async {
                              setModalState(() {
                                deleting = true;
                                errorMsg = '';
                              });
                              try {
                                await handler(
                                  deleteUploadedResources: deleteUploadedNotes,
                                );
                                if (ctx.mounted) {
                                  Navigator.of(ctx).pop();
                                }
                              } catch (err) {
                                if (ctx.mounted) {
                                  setModalState(() {
                                    errorMsg = err.toString().isNotEmpty
                                        ? err.toString()
                                        : 'Could not delete your account. Please try again.';
                                    deleting = false;
                                  });
                                }
                              }
                            }
                          : null,
                      style: FilledButton.styleFrom(
                        backgroundColor: EduxColors.rose600,
                        foregroundColor: Colors.white,
                        minimumSize: const Size(0, 46),
                        padding: const EdgeInsets.symmetric(horizontal: 18),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                        ),
                      ),
                      icon: deleting
                          ? const SizedBox(
                              width: 15,
                              height: 15,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.delete_forever_rounded, size: 18),
                      label: Text(
                        deleting ? 'Deleting...' : 'Delete Permanently',
                        style: EduxText.body(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    ).then((_) => confirmCtrl.dispose());
  }

  void _openEditModal() {
    final nameCtrl = TextEditingController(text: widget.profile.displayName);
    final ageCtrl = TextEditingController(text: (widget.profile.age ?? 18).toString());
    final bioCtrl = TextEditingController(text: widget.profile.bio);
    var level = widget.profile.studyLevel ?? StudyLevel.al;
    var stream = widget.profile.stream;
    var selectedSubs = List<String>.from(widget.profile.selectedSubjects);

    EduxGlassDialog.show<void>(
      context,
      title: 'Edit Scholar Profile',
      subtitle: 'Update your exam level, stream, and subjects',
      icon: Icons.edit_outlined,
      maxWidth: 480,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final pool = level == StudyLevel.ol ? olSubjects : alSubjects;
          final activeStream = alStreamOptions.any((o) => o.label == stream)
              ? stream
              : alStreamOptions.first.label;

          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, lc) {
                  final nameField = TextField(
                    controller: nameCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Full Name',
                    ),
                  );
                  final ageField = TextField(
                    controller: ageCtrl,
                    keyboardType: TextInputType.number,
                    style: EduxText.mono(
                      fontSize: 13.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                    decoration: const InputDecoration(
                      labelText: 'Age',
                    ),
                  );
                  if (lc.maxWidth < 330) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        nameField,
                        const SizedBox(height: 10),
                        ageField,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(flex: 2, child: nameField),
                      const SizedBox(width: 10),
                      Expanded(child: ageField),
                    ],
                  );
                },
              ),
              const SizedBox(height: 14),
              Text(
                'Exam Level',
                style: EduxText.body(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 6),
              LayoutBuilder(
                builder: (context, lc) {
                  final olChip = _LevelChip(
                    label: 'G.C.E. O/L',
                    active: level == StudyLevel.ol,
                    isDark: isDark,
                    onTap: () => setModalState(() {
                      level = StudyLevel.ol;
                      selectedSubs = List<String>.from(defaultOlSubjectIds);
                    }),
                  );
                  final alChip = _LevelChip(
                    label: 'G.C.E. A/L',
                    active: level == StudyLevel.al,
                    isDark: isDark,
                    onTap: () => setModalState(() {
                      level = StudyLevel.al;
                      final preset = alStreamOptions
                              .where((s) => s.label == stream)
                              .firstOrNull ??
                          alStreamOptions.first;
                      stream = preset.label;
                      selectedSubs = List<String>.from(preset.defaultSubjectIds);
                    }),
                  );
                  if (lc.maxWidth < 300) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        olChip,
                        const SizedBox(height: 8),
                        alChip,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(child: olChip),
                      const SizedBox(width: 8),
                      Expanded(child: alChip),
                    ],
                  );
                },
              ),
              if (level == StudyLevel.al) ...[
                const SizedBox(height: 14),
                Text(
                  'A/L Stream',
                  style: EduxText.body(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                  ),
                ),
                const SizedBox(height: 6),
                EduxDropdown<String>(
                  value: activeStream,
                  isExpanded: true,
                  items: alStreamOptions
                      .map((opt) => DropdownMenuItem(value: opt.label, child: Text(opt.label)))
                      .toList(),
                  onChanged: (val) {
                    if (val == null) return;
                    setModalState(() {
                      stream = val;
                      final preset = alStreamOptions.where((s) => s.label == val).firstOrNull;
                      if (preset != null) {
                        selectedSubs = List<String>.from(preset.defaultSubjectIds);
                      }
                    });
                  },
                ),
              ],
              const SizedBox(height: 14),
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                runSpacing: 4,
                children: [
                  Text(
                    'Your ${level.name.toUpperCase()} Subjects',
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                    ),
                  ),
                  Text(
                    '${selectedSubs.length} picked',
                    style: EduxText.mono(
                      fontSize: 11,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 7,
                runSpacing: 7,
                children: pool.map((sub) {
                  final picked = selectedSubs.contains(sub.id);
                  return InkWell(
                    borderRadius: BorderRadius.circular(10),
                    onTap: () => setModalState(() {
                      if (picked) {
                        selectedSubs.remove(sub.id);
                      } else if (selectedSubs.length < BlueprintLimits.maxSelectedSubjects) {
                        selectedSubs.add(sub.id);
                      }
                    }),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        color: picked
                            ? (isDark ? EduxColors.sky500.withOpacity(0.20) : EduxColors.sky50)
                            : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
                        border: Border.all(
                          color: picked
                              ? (isDark ? EduxColors.sky400 : EduxColors.sky500)
                              : (isDark ? Colors.white.withOpacity(0.12) : EduxColors.sky200),
                        ),
                      ),
                      child: Text(
                        sub.name,
                        style: EduxText.body(
                          fontSize: 12,
                          fontWeight: picked ? FontWeight.w700 : FontWeight.w500,
                          color: picked
                              ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                              : (isDark ? EduxColors.slate300 : EduxColors.slate700),
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: bioCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Study Bio',
                ),
              ),
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    EduxSecondaryButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      label: 'Cancel',
                    ),
                    EduxPrimaryButton(
                      onPressed: () {
                        final cleanName = nameCtrl.text.trim();
                        if (cleanName.isEmpty) return;
                        final parsedAge = (int.tryParse(ageCtrl.text.trim()) ?? 18).clamp(10, 60);
                        widget.onUpdateProfile(
                          displayName: cleanName,
                          age: parsedAge,
                          studyLevel: level,
                          stream: level == StudyLevel.ol ? 'G.C.E. O/L' : stream,
                          selectedSubjects: selectedSubs,
                          bio: bioCtrl.text.trim(),
                          onboardingCompleted: true,
                        );
                        Navigator.of(ctx).pop();
                        _flashSaved();
                      },
                      icon: Icons.check_rounded,
                      label: 'Save Changes',
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    ).then((_) {
      nameCtrl.dispose();
      ageCtrl.dispose();
      bioCtrl.dispose();
    });
  }

  void _openAddSnapshotModal() {
    final titleCtrl = TextEditingController();
    final capCtrl = TextEditingController();
    EduxGlassDialog.show<void>(
      context,
      title: 'Add Study Snapshot',
      subtitle: 'Record a revision note or study desk milestone',
      icon: Icons.auto_awesome_mosaic_outlined,
      maxWidth: 440,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: titleCtrl,
            decoration: const InputDecoration(
              labelText: 'Title',
              hintText: 'e.g., Chemistry Lab Notes',
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: capCtrl,
            decoration: const InputDecoration(
              labelText: 'Caption',
              hintText: 'Summary of your note or setup',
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
            final t = titleCtrl.text.trim();
            if (t.isEmpty) return;
            widget.onAddGalleryItem(
              t,
              capCtrl.text.trim().isNotEmpty ? capCtrl.text.trim() : 'Study milestone',
            );
            Navigator.of(context).pop();
          },
          icon: Icons.bookmark_added_outlined,
          label: 'Save Milestone',
        ),
      ],
    ).then((_) {
      titleCtrl.dispose();
      capCtrl.dispose();
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final screenW = MediaQuery.sizeOf(context).width;
    final cardPad = EduxResponsive.cardPadding(screenW);
    final leaderboard = buildStudyLeaderboard(widget.profile, widget.peers, limit: 6);
    const goalMinutes = 600;
    final progressPct =
        ((widget.profile.totalStudyMinutes / goalMinutes) * 100).round().clamp(0, 100);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Profile Header Card
        GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(screenW < 420 ? cardPad : 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, c) {
                  final wide = c.maxWidth >= 620;
                  final userInfo = Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ScholarAvatar(
                        name: widget.profile.displayName,
                        photoURL: widget.profile.photoURL,
                        size: ScholarAvatarSize.xl,
                        online: true,
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              [
                                widget.profile.stream,
                                if (widget.profile.age != null) 'Age ${widget.profile.age}',
                                if (widget.profile.email.isNotEmpty) widget.profile.email,
                              ].join(' · '),
                              overflow: TextOverflow.ellipsis,
                              style: EduxText.body(
                                fontSize: 12,
                                color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              widget.profile.displayName,
                              style: EduxText.display(
                                fontSize: 24,
                                color: isDark ? Colors.white : EduxColors.slate900,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              widget.profile.bio,
                              style: EduxText.body(
                                fontSize: 13.5,
                                height: 1.45,
                                color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  );

                  final actionButtons = Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (_savedNotice)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.check_rounded,
                              size: 15,
                              color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              'Saved',
                              style: EduxText.body(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                              ),
                            ),
                          ],
                        ),
                      EduxSecondaryButton(
                        onPressed: _openEditModal,
                        icon: Icons.edit_outlined,
                        label: 'Edit Profile',
                        height: 42,
                      ),
                      EduxSecondaryButton(
                        onPressed: () => widget.onSignOut(),
                        icon: Icons.logout_rounded,
                        label: 'Sign Out',
                        accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                        height: 42,
                      ),
                    ],
                  );

                  if (wide) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(child: userInfo),
                        const SizedBox(width: 16),
                        actionButtons,
                      ],
                    );
                  }
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      userInfo,
                      const SizedBox(height: 16),
                      actionButtons,
                    ],
                  );
                },
              ),

              const SizedBox(height: 22),
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 16),

              // 4 Stats Row
              LayoutBuilder(
                builder: (context, c) {
                  final cols = c.maxWidth >= 560
                      ? 4
                      : (c.maxWidth < 280 ? 1 : 2);
                  final gap = c.maxWidth < 380 ? 12.0 : 16.0;
                  final w = (c.maxWidth - (cols - 1) * gap) / cols;
                  return Wrap(
                    spacing: gap,
                    runSpacing: gap,
                    children: [
                      _StatTile(width: w, label: 'Study Minutes', value: '${widget.profile.totalStudyMinutes}', isDark: isDark),
                      _StatTile(width: w, label: 'Focus Sessions', value: '${widget.profile.sessionsCompleted}', isDark: isDark),
                      _StatTile(width: w, label: 'Followers', value: '${widget.profile.followers.length}', isDark: isDark),
                      _StatTile(width: w, label: 'Following', value: '${widget.profile.following.length}', isDark: isDark),
                    ],
                  );
                },
              ),
            ],
          ),
        ),

        const SizedBox(height: 20),

        // Two-Column Leaderboard & Milestones
        LayoutBuilder(
          builder: (context, c) {
            final twoCol = c.maxWidth >= 820;

            final leaderboardCard = GlassSurface(
              borderRadius: 24,
              padding: EdgeInsets.all(cardPad),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Row(
                          children: [
                            Icon(
                              Icons.emoji_events_outlined,
                              size: 20,
                              color: isDark ? EduxColors.amber400 : EduxColors.amber600,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Study Leaderboard',
                                    style: EduxText.display(
                                      fontSize: 16,
                                      color: isDark ? Colors.white : EduxColors.slate900,
                                    ),
                                  ),
                                  Text(
                                    'Ranked by verified focus minutes',
                                    overflow: TextOverflow.ellipsis,
                                    style: EduxText.body(
                                      fontSize: 11.5,
                                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        'Top ${leaderboard.length}',
                        style: EduxText.mono(
                          fontSize: 12,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
                  const SizedBox(height: 10),
                  ...leaderboard.map((entry) {
                    final peerPhoto = entry.isCurrentUser
                        ? widget.profile.photoURL
                        : widget.peers.where((p) => p.uid == entry.uid).firstOrNull?.photoURL;
                    return Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(16),
                        color: entry.isCurrentUser
                            ? (isDark ? const Color(0xFF0C2D48).withOpacity(0.75) : EduxColors.sky50)
                            : (isDark ? EduxColors.slate950.withOpacity(0.55) : Colors.white.withOpacity(0.8)),
                        border: Border.all(
                          color: entry.isCurrentUser
                              ? (isDark ? EduxColors.sky700 : EduxColors.sky200)
                              : (isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100),
                        ),
                      ),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 24,
                            child: Text(
                              '${entry.rank}',
                              textAlign: TextAlign.center,
                              style: EduxText.mono(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: entry.rank == 1
                                    ? (isDark ? EduxColors.amber400 : EduxColors.amber600)
                                    : (isDark ? EduxColors.slate400 : EduxColors.slate500),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          ScholarAvatar(
                            name: entry.displayName,
                            photoURL: peerPhoto,
                            size: ScholarAvatarSize.md,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${entry.displayName}${entry.isCurrentUser ? ' (You)' : ''}',
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                    color: isDark ? Colors.white : EduxColors.slate900,
                                  ),
                                ),
                                Text(
                                  entry.stream,
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 11.5,
                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${entry.totalStudyMinutes} min',
                            style: EduxText.mono(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: isDark ? Colors.white : EduxColors.slate900,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                ],
              ),
            );

            final milestoneCard = GlassSurface(
              borderRadius: 24,
              padding: EdgeInsets.all(cardPad),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Icon(
                        Icons.workspace_premium_outlined,
                        size: 19,
                        color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'Scholar Milestone',
                        style: EduxText.display(
                          fontSize: 16,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'You have completed ${widget.profile.totalStudyMinutes} of $goalMinutes minutes toward the Gold Scholar tier.',
                    style: EduxText.body(
                      fontSize: 12.5,
                      height: 1.45,
                      color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: progressPct / 100.0,
                      minHeight: 9,
                      backgroundColor: isDark ? EduxColors.slate800 : EduxColors.sky100,
                      valueColor: AlwaysStoppedAnimation(isDark ? EduxColors.sky400 : EduxColors.sky600),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '$progressPct% achieved',
                    style: EduxText.mono(
                      fontSize: 11.5,
                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          'Study Desk & Note Snapshots',
                          overflow: TextOverflow.ellipsis,
                          style: EduxText.display(
                            fontSize: 14,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      EduxSecondaryButton(
                        onPressed: _openAddSnapshotModal,
                        icon: Icons.add_rounded,
                        label: 'Add',
                        height: 34,
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  if (widget.profile.gallery.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      child: Text(
                        'No snapshots yet. Add your first note summary or desk milestone.',
                        style: EduxText.body(
                          fontSize: 12,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    )
                  else
                    LayoutBuilder(
                      builder: (context, gc) {
                        final cols = gc.maxWidth >= 340 ? 2 : 1;
                        final w = cols == 2 ? (gc.maxWidth - 10) / 2 : gc.maxWidth;
                        return Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: widget.profile.gallery.map((item) {
                            return Container(
                              width: w,
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(16),
                                color: isDark
                                    ? EduxColors.slate950.withOpacity(0.6)
                                    : Colors.white.withOpacity(0.84),
                                border: Border.all(
                                  color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  if (item.dataUrl != null && item.dataUrl!.isNotEmpty) ...[
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(10),
                                      child: SafeImagePreview(dataOrUrl: item.dataUrl!, height: 90),
                                    ),
                                    const SizedBox(height: 8),
                                  ],
                                  Text(
                                    item.title,
                                    overflow: TextOverflow.ellipsis,
                                    style: EduxText.body(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w800,
                                      color: isDark ? Colors.white : EduxColors.slate900,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    item.caption,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: EduxText.body(
                                      fontSize: 11.5,
                                      color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }).toList(),
                        );
                      },
                    ),
                ],
              ),
            );

            if (twoCol) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 7, child: leaderboardCard),
                  const SizedBox(width: 20),
                  Expanded(flex: 5, child: milestoneCard),
                ],
              );
            }

            return Column(
              children: [
                leaderboardCard,
                const SizedBox(height: 18),
                milestoneCard,
              ],
            );
          },
        ),
        if (widget.onDeleteAccount != null) ...[
          const SizedBox(height: 20),
          GlassSurface(
            borderRadius: 24,
            padding: EdgeInsets.all(cardPad),
            child: LayoutBuilder(
              builder: (context, c) {
                final wide = c.maxWidth >= 560;
                final copy = Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.warning_amber_rounded,
                          size: 18,
                          color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'Danger Zone',
                          style: EduxText.display(
                            fontSize: 15,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Permanently delete your account, tasks, timetable, messages, posts, and cloud workspace data.',
                      style: EduxText.body(
                        fontSize: 12,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                  ],
                );
                final btn = EduxSecondaryButton(
                  onPressed: _openDeleteAccountModal,
                  icon: Icons.delete_outline_rounded,
                  label: 'Delete Account',
                  accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                  height: 42,
                );
                if (wide) {
                  return Row(
                    children: [
                      Expanded(child: copy),
                      const SizedBox(width: 16),
                      btn,
                    ],
                  );
                }
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    copy,
                    const SizedBox(height: 12),
                    btn,
                  ],
                );
              },
            ),
          ),
        ],
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  final double width;
  final String label;
  final String value;
  final bool isDark;

  const _StatTile({
    required this.width,
    required this.label,
    required this.value,
    required this.isDark,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: EduxText.body(
              fontSize: 12,
              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: EduxText.mono(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: isDark ? Colors.white : EduxColors.slate900,
            ),
          ),
        ],
      ),
    );
  }
}

class _LevelChip extends StatelessWidget {
  final String label;
  final bool active;
  final bool isDark;
  final VoidCallback onTap;

  const _LevelChip({
    required this.label,
    required this.active,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final primary = Theme.of(context).colorScheme.primary;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Container(
        height: 42,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: active
              ? primary
              : (isDark ? EduxColors.slate950.withOpacity(0.65) : Colors.white),
          border: Border.all(
            color: active
                ? primary
                : (isDark ? Colors.white.withOpacity(0.14) : EduxColors.sky200),
          ),
        ),
        child: Text(
          label,
          style: EduxText.body(
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            color: active
                ? onPrimary
                : (isDark ? EduxColors.slate200 : EduxColors.slate700),
          ),
        ),
      ),
    );
  }
}
