import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../state/edux_controller.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../widgets/live_animated_book.dart';
import '../widgets/quick_tools_drawer.dart';
import 'academic_library_screen.dart';
import 'admin_overview_screen.dart';
import 'calculator_screen.dart';
import 'focus_timer_screen.dart';
import 'messages_hub_screen.dart';
import 'onboarding_modal.dart';
import 'profile_view_screen.dart';
import 'settings_view_screen.dart';
import 'social_community_screen.dart';
import 'timetable_screen.dart';
import 'todo_list_screen.dart';
import 'workspace_home_screen.dart';

class _SidebarEntry {
  final NavTab id;
  final String label;
  final IconData icon;
  const _SidebarEntry(this.id, this.label, this.icon);
}

class _SidebarGroup {
  final String title;
  final List<_SidebarEntry> items;
  const _SidebarGroup(this.title, this.items);
}

const List<_SidebarGroup> _baseGroups = [
  _SidebarGroup('Study & Library', [
    _SidebarEntry(NavTab.edux, 'Workspace', Icons.grid_view_rounded),
    _SidebarEntry(NavTab.studies, 'O/L & A/L Library', Icons.menu_book_rounded),
  ]),
  _SidebarGroup('Planner & Tools', [
    _SidebarEntry(NavTab.tasks, 'Study Tasks', Icons.check_box_outlined),
    _SidebarEntry(NavTab.timetable, 'Timetable', Icons.calendar_today_rounded),
    _SidebarEntry(NavTab.timer, 'Focus Timer', Icons.timer_outlined),
    _SidebarEntry(NavTab.calculator, 'Calculator', Icons.calculate_rounded),
  ]),
  _SidebarGroup('Connect & Account', [
    _SidebarEntry(NavTab.community, 'Community', Icons.people_outline_rounded),
    _SidebarEntry(NavTab.messages, 'Messages', Icons.chat_bubble_outline_rounded),
    _SidebarEntry(NavTab.profile, 'Profile & Ranks', Icons.person_outline_rounded),
    _SidebarEntry(NavTab.settings, 'Settings', Icons.settings_outlined),
  ]),
];

const Set<NavTab> _secondaryTabs = {
  NavTab.timetable,
  NavTab.timer,
  NavTab.calculator,
  NavTab.community,
  NavTab.profile,
  NavTab.settings,
  NavTab.admin,
};

class AppShell extends StatefulWidget {
  final EduxController controller;

  const AppShell({super.key, required this.controller});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  final ScrollController _mainScrollCtrl = ScrollController();
  bool _sidebarCollapsed = false;

  @override
  void dispose() {
    _mainScrollCtrl.dispose();
    super.dispose();
  }

  void _openQuickToolsDrawer() {
    final c = widget.controller;
    QuickToolsDrawer.show(
      context,
      activeTab: c.activeTab,
      themeMode: c.effectiveThemeMode,
      resources: c.mergedResources,
      tasks: c.tasks,
      isAdmin: c.isAdmin,
      onNavigate: (tab) => _navigate(tab),
      onQuickOpenStudies: (lvl, subId) {
        c.quickOpenStudies(lvl, subId);
        _scrollTop();
      },
      onToggleTheme: c.toggleTheme,
      onSignOut: c.signOut,
    );
  }

  void _navigate(NavTab tab) {
    widget.controller.navigate(tab);
    _scrollTop();
  }

  void _scrollTop() {
    if (_mainScrollCtrl.hasClients) {
      _mainScrollCtrl.animateTo(
        0,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
      );
    }
  }

  int? _itemCount(NavTab id) {
    final c = widget.controller;
    if (id == NavTab.studies) return c.mergedResources.length;
    if (id == NavTab.tasks) {
      final pending = c.tasks.where((t) => !t.completed).length;
      return pending > 0 ? pending : null;
    }
    if (id == NavTab.timetable) {
      final slots = c.timetable.length;
      return slots > 0 ? slots : null;
    }
    if (id == NavTab.messages) {
      final total = c.enrichedChats.length + c.groups.length;
      return total > 0 ? total : null;
    }
    return null;
  }

  Widget _buildActiveScreen() {
    final c = widget.controller;
    switch (c.activeTab) {
      case NavTab.edux:
        return WorkspaceHomeScreen(
          profile: c.profile,
          tasks: c.tasks,
          resources: c.mergedResources,
          timetable: c.timetable,
          bookmarks: c.bookmarks,
          peers: c.peers,
          posts: c.posts,
          stories: c.stories,
          groups: c.groups,
          onNavigate: _navigate,
          onQuickOpenStudies: (lvl, subId) {
            c.quickOpenStudies(lvl, subId);
            _scrollTop();
          },
          onAddTask: c.addTask,
          onToggleTask: c.toggleTask,
          onOpenToolsDrawer: _openQuickToolsDrawer,
        );
      case NavTab.studies:
        return AcademicLibraryScreen(
          key: ValueKey('${c.studiesInitialLevel.name}-${c.studiesInitialSubjectId ?? 'all'}'),
          initialLevel: c.studiesInitialLevel,
          initialSubjectId: c.studiesInitialSubjectId,
          userAge: c.profile.age,
          selectedSubjectIds: c.profile.selectedSubjects,
          resources: c.mergedResources,
          bookmarks: c.bookmarks,
          currentUserId: c.profile.uid,
          currentUserName: c.profile.displayName,
          isAdmin: c.isAdmin,
          onAddResource: c.addResource,
          onDeleteResource: c.deleteResource,
          onAddBookmark: c.addBookmark,
          onDeleteBookmark: c.deleteBookmark,
        );
      case NavTab.tasks:
        return TodoListScreen(
          tasks: c.tasks,
          selectedSubjects: c.profile.selectedSubjects,
          studyLevel: c.profile.studyLevel,
          onAddTask: c.addTask,
          onToggleTask: c.toggleTask,
          onUpdateTask: c.updateTask,
          onDeleteTask: c.deleteTask,
          onClearCompletedTasks: c.clearCompletedTasks,
        );
      case NavTab.timetable:
        return TimetableScreen(
          timetable: c.timetable,
          selectedSubjects: c.profile.selectedSubjects,
          studyLevel: c.profile.studyLevel,
          tasks: c.tasks,
          onSaveSlot: c.saveTimetableSlot,
          onDeleteSlot: c.deleteTimetableSlot,
          onReplaceTimetable: c.replaceTimetable,
        );
      case NavTab.timer:
        return FocusTimerScreen(
          totalStudyMinutes: c.profile.totalStudyMinutes,
          sessionsCompleted: c.profile.sessionsCompleted,
          soundEffects: c.settings.soundEffects,
          selectedSubjects: c.profile.selectedSubjects,
          studyLevel: c.profile.studyLevel,
          onLogStudyMinutes: c.logStudyMinutes,
          onToggleSound: () => c.updateSettings(
            c.settings.copyWith(soundEffects: !c.settings.soundEffects),
          ),
        );
      case NavTab.calculator:
        return const CalculatorScreen();
      case NavTab.community:
        return SocialCommunityScreen(
          profile: c.profile,
          posts: c.posts,
          stories: c.stories,
          peers: c.peers,
          isAdmin: c.isAdmin,
          postCommentsMap: c.postCommentsMap,
          onSelectPostComments: c.subscribePostComments,
          onCreatePost: c.createPost,
          onDeletePost: c.deletePost,
          onDeleteComment: c.deleteComment,
          onToggleLike: c.toggleLike,
          onToggleBookmarkPost: c.toggleBookmarkPost,
          onAddComment: c.addComment,
          onCreateStory: c.createStory,
          onMarkStoryViewed: c.markStoryViewed,
          onDeleteStory: c.deleteStory,
          onToggleFollow: c.toggleFollow,
          onMessagePeer: c.openDirectChatFromCommunity,
        );
      case NavTab.messages:
        return MessagesHubScreen(
          profile: c.profile,
          peers: c.peers,
          chats: c.enrichedChats,
          groups: c.groups,
          activeChatMessages: c.activeChatMessages,
          activeGroupMessages: c.activeGroupMessages,
          isAdmin: c.isAdmin,
          pendingChatId: c.pendingChatId,
          onClearPendingChat: c.clearPendingChat,
          onSelectChat: c.selectChat,
          onSelectGroup: c.selectGroup,
          onStartDirectChat: c.startDirectChat,
          onSendDirectMessage: c.sendDirectMessage,
          onSendGroupMessage: c.sendGroupMessage,
          onCreateGroup: c.createGroup,
          onJoinGroupByCode: c.joinGroupByCode,
          onUpdateGroupName: c.renameGroup,
          onToggleGroupAdmin: c.toggleGroupAdmin,
          onDeleteGroup: c.deleteGroup,
          onDeleteDirectChat: c.deleteDirectChat,
          onDeleteMessage: (isGroup, parentId, msgId) => c.deleteMessage(
            isGroup: isGroup,
            parentId: parentId,
            messageId: msgId,
          ),
          onToggleFollow: c.toggleFollow,
          onUpdateLocation: c.updateUserLocation,
        );
      case NavTab.profile:
        return ProfileViewScreen(
          profile: c.profile,
          peers: c.peers,
          onUpdateProfile: c.updateProfile,
          onAddGalleryItem: c.addGalleryItem,
          onSignOut: c.signOut,
          onDeleteAccount: c.deleteMyAccount,
        );
      case NavTab.settings:
        return SettingsViewScreen(
          settings: c.settings,
          onUpdateSettings: c.updateSettings,
          onResetSettings: c.resetSettings,
          onDeleteAccount: c.deleteMyAccount,
        );
      case NavTab.admin:
        if (!c.isAdmin) {
          return WorkspaceHomeScreen(
            profile: c.profile,
            tasks: c.tasks,
            resources: c.mergedResources,
            timetable: c.timetable,
            bookmarks: c.bookmarks,
            peers: c.peers,
            posts: c.posts,
            stories: c.stories,
            groups: c.groups,
            onNavigate: _navigate,
            onQuickOpenStudies: (lvl, subId) {
              c.quickOpenStudies(lvl, subId);
              _scrollTop();
            },
            onAddTask: c.addTask,
            onToggleTask: c.toggleTask,
            onOpenToolsDrawer: _openQuickToolsDrawer,
          );
        }
        return AdminOverviewScreen(
          currentAdminUid: c.profile.uid,
          peers: c.peers,
          resources: c.mergedResources,
          posts: c.posts,
          stories: c.stories,
          groups: c.adminGroups,
          onDeleteResource: c.deleteResource,
          onDeletePost: c.deletePost,
          onDeleteStory: c.deleteStory,
          onDeleteGroup: c.deleteGroup,
          onDeleteScholarData: c.adminDeleteScholarData,
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final mq = MediaQuery.of(context);
    final width = mq.size.width;
    final height = mq.size.height;
    final topPad = mq.padding.top > mq.viewPadding.top ? mq.padding.top : mq.viewPadding.top;
    final bottomPad = mq.padding.bottom;
    final isDesktop = EduxResponsive.isDesktop(width);
    final isCompactPhone = EduxResponsive.isCompactPhone(width);
    final isShort = EduxResponsive.isShortHeight(height);
    final hPad = EduxResponsive.pageHorizontalPadding(width);
    final topBarVert = isShort ? 4.0 : 8.0;

    final sidebarGroups = <_SidebarGroup>[
      _baseGroups[0],
      _baseGroups[1],
      _SidebarGroup(
        _baseGroups[2].title,
        [
          ..._baseGroups[2].items,
          if (c.isAdmin) const _SidebarEntry(NavTab.admin, 'Admin Console', Icons.shield_outlined),
        ],
      ),
    ];

    return Scaffold(
      body: Stack(
        children: [
          // Adaptive Daylight / Midnight Edge-to-Edge Background + 3D Book Stage
          Positioned.fill(
            child: LiveAnimatedBookStage(
              accent: c.settings.accentColor,
              themeMode: c.effectiveThemeMode,
            ),
          ),

          Column(
            children: [
              // Frosted Top Brand Bar — visible on ALL screens to keep camera-bump & notch clearance consistent
              GlassSurface(
                variant: GlassVariant.strong,
                borderRadius: 0,
                showSpecularRim: false,
                border: Border(
                  bottom: BorderSide(
                    color: isDark
                        ? Colors.white.withOpacity(0.10)
                        : EduxColors.sky200.withOpacity(0.80),
                  ),
                ),
                padding: EdgeInsets.fromLTRB(hPad, topPad + topBarVert, hPad, topBarVert),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 1400),
                      child: Row(
                        children: [
                          // Zone 1: Brand Wordmark
                          InkWell(
                            onTap: () => _navigate(NavTab.edux),
                            borderRadius: BorderRadius.circular(10),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                              child: RichText(
                                text: TextSpan(
                                  style: EduxText.display(
                                    fontSize: 21,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: -0.6,
                                    color: isDark ? Colors.white : EduxColors.slate900,
                                  ),
                                  children: [
                                    const TextSpan(text: 'Do '),
                                    TextSpan(
                                      text: 'at it',
                                      style: TextStyle(
                                        color: isDark ? EduxColors.sky400 : EduxColors.sky600,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),

                          const Spacer(),

                          // Zone 2: 5 concise top nav links on desktop
                          if (isDesktop) ...[
                            for (final link in const [
                              (NavTab.edux, 'Workspace'),
                              (NavTab.studies, 'Studies'),
                              (NavTab.community, 'Community'),
                              (NavTab.messages, 'Messages'),
                              (NavTab.profile, 'Profile'),
                            ])
                              Padding(
                                padding: EdgeInsets.symmetric(
                                  horizontal: width >= 1120 ? 10 : 7,
                                ),
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(8),
                                  onTap: () => _navigate(link.$1),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 7),
                                    decoration: BoxDecoration(
                                      border: Border(
                                        bottom: BorderSide(
                                          width: 2,
                                          color: c.activeTab == link.$1
                                              ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                                              : Colors.transparent,
                                        ),
                                      ),
                                    ),
                                    child: Text(
                                      link.$2,
                                      style: EduxText.body(
                                        fontSize: width >= 1120 ? 13.5 : 12.5,
                                        fontWeight: c.activeTab == link.$1
                                            ? FontWeight.w700
                                            : FontWeight.w500,
                                        color: c.activeTab == link.$1
                                            ? (isDark ? EduxColors.sky300 : EduxColors.sky700)
                                            : (isDark ? EduxColors.slate300 : EduxColors.slate600),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            const Spacer(),
                          ],

                          // Zone 3: Quick Find + Theme + Sign Out + Focus Timer CTA
                          _HeaderActionChip(
                            icon: Icons.search_rounded,
                            label: 'Find',
                            isDark: isDark,
                            compact: isCompactPhone,
                            onTap: _openQuickToolsDrawer,
                          ),
                          const SizedBox(width: 6),
                          _HeaderIconButton(
                            icon: isDark ? Icons.wb_sunny_outlined : Icons.dark_mode_outlined,
                            tooltip: isDark ? 'Switch to Light Glass' : 'Switch to Dark Glass',
                            iconColor: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            isDark: isDark,
                            onTap: c.toggleTheme,
                          ),
                          if (width >= 540) ...[
                            const SizedBox(width: 6),
                            _HeaderIconButton(
                              icon: Icons.logout_rounded,
                              tooltip: 'Sign out',
                              iconColor: isDark ? EduxColors.slate300 : EduxColors.slate700,
                              isDark: isDark,
                              onTap: c.signOut,
                            ),
                            const SizedBox(width: 8),
                            FilledButton(
                              onPressed: () => _navigate(NavTab.timer),
                              style: FilledButton.styleFrom(
                                backgroundColor: isDark ? EduxColors.sky400 : EduxColors.sky600,
                                foregroundColor: isDark ? EduxColors.slate950 : Colors.white,
                                minimumSize: const Size(0, 38),
                                padding: const EdgeInsets.symmetric(horizontal: 14),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(11)),
                              ),
                              child: Text(
                                'Focus Timer',
                                style: EduxText.body(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                  color: isDark ? EduxColors.slate950 : Colors.white,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),

              // Main Workspace Split Layout
              Expanded(
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 1400),
                    child: Padding(
                      padding: EdgeInsets.symmetric(horizontal: hPad),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (isDesktop) ...[
                            Padding(
                              padding: const EdgeInsets.only(top: 16, bottom: 16),
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 200),
                                curve: Curves.easeOutCubic,
                                width: _sidebarCollapsed ? 74 : 248,
                                child: GlassSurface(
                                  borderRadius: 24,
                                  padding: EdgeInsets.all(_sidebarCollapsed ? 10 : 14),
                                  child: ListView(
                                    children: [
                                      if (_sidebarCollapsed) ...[
                                        Tooltip(
                                          message: 'Expand navigation bar',
                                          child: InkWell(
                                            borderRadius: BorderRadius.circular(12),
                                            onTap: () => setState(() => _sidebarCollapsed = false),
                                            child: Container(
                                              height: 40,
                                              alignment: Alignment.center,
                                              decoration: BoxDecoration(
                                                borderRadius: BorderRadius.circular(12),
                                                color: isDark
                                                    ? EduxColors.slate900.withOpacity(0.70)
                                                    : Colors.white.withOpacity(0.92),
                                                border: Border.all(
                                                  color: isDark
                                                      ? Colors.white.withOpacity(0.14)
                                                      : EduxColors.sky200,
                                                ),
                                              ),
                                              child: Icon(
                                                Icons.chevron_right_rounded,
                                                size: 20,
                                                color: isDark
                                                    ? EduxColors.sky400
                                                    : EduxColors.sky600,
                                              ),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        Tooltip(
                                          message: 'Find tools & notes',
                                          child: InkWell(
                                            borderRadius: BorderRadius.circular(12),
                                            onTap: _openQuickToolsDrawer,
                                            child: Container(
                                              height: 40,
                                              alignment: Alignment.center,
                                              decoration: BoxDecoration(
                                                borderRadius: BorderRadius.circular(12),
                                                color: isDark
                                                    ? EduxColors.slate900.withOpacity(0.70)
                                                    : Colors.white.withOpacity(0.92),
                                                border: Border.all(
                                                  color: isDark
                                                      ? Colors.white.withOpacity(0.14)
                                                      : EduxColors.sky200,
                                                ),
                                              ),
                                              child: Icon(
                                                Icons.search_rounded,
                                                size: 18,
                                                color: isDark
                                                    ? EduxColors.sky400
                                                    : EduxColors.sky600,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ] else
                                        Row(
                                          children: [
                                            Expanded(
                                              child: InkWell(
                                                borderRadius: BorderRadius.circular(12),
                                                onTap: _openQuickToolsDrawer,
                                                child: Container(
                                                  padding: const EdgeInsets.symmetric(
                                                    horizontal: 12,
                                                    vertical: 10,
                                                  ),
                                                  decoration: BoxDecoration(
                                                    borderRadius: BorderRadius.circular(12),
                                                    color: isDark
                                                        ? EduxColors.slate900.withOpacity(0.70)
                                                        : Colors.white.withOpacity(0.92),
                                                    border: Border.all(
                                                      color: isDark
                                                          ? Colors.white.withOpacity(0.14)
                                                          : EduxColors.sky200,
                                                    ),
                                                  ),
                                                  child: Row(
                                                    children: [
                                                      Icon(
                                                        Icons.search_rounded,
                                                        size: 16,
                                                        color: isDark
                                                            ? EduxColors.sky400
                                                            : EduxColors.sky600,
                                                      ),
                                                      const SizedBox(width: 8),
                                                      Expanded(
                                                        child: Text(
                                                          'Find tools...',
                                                          overflow: TextOverflow.ellipsis,
                                                          style: EduxText.body(
                                                            fontSize: 12.5,
                                                            fontWeight: FontWeight.w600,
                                                            color: isDark
                                                                ? EduxColors.slate300
                                                                : EduxColors.slate600,
                                                          ),
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 8),
                                            Tooltip(
                                              message: 'Collapse navigation bar',
                                              child: InkWell(
                                                borderRadius: BorderRadius.circular(12),
                                                onTap: () => setState(() => _sidebarCollapsed = true),
                                                child: Container(
                                                  width: 40,
                                                  height: 40,
                                                  alignment: Alignment.center,
                                                  decoration: BoxDecoration(
                                                    borderRadius: BorderRadius.circular(12),
                                                    color: isDark
                                                        ? EduxColors.slate900.withOpacity(0.70)
                                                        : Colors.white.withOpacity(0.92),
                                                    border: Border.all(
                                                      color: isDark
                                                          ? Colors.white.withOpacity(0.14)
                                                          : EduxColors.sky200,
                                                    ),
                                                  ),
                                                  child: Icon(
                                                    Icons.chevron_left_rounded,
                                                    size: 20,
                                                    color: isDark
                                                        ? EduxColors.slate300
                                                        : EduxColors.slate600,
                                                  ),
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      const SizedBox(height: 14),
                                      for (var gi = 0; gi < sidebarGroups.length; gi++) ...[
                                        if (gi > 0)
                                          Padding(
                                            padding: const EdgeInsets.symmetric(vertical: 8),
                                            child: Divider(
                                              height: 1,
                                              color: isDark
                                                  ? Colors.white.withOpacity(0.10)
                                                  : EduxColors.sky200.withOpacity(0.7),
                                            ),
                                          ),
                                        if (!_sidebarCollapsed)
                                          Padding(
                                            padding: const EdgeInsets.fromLTRB(10, 4, 10, 6),
                                            child: Text(
                                              sidebarGroups[gi].title,
                                              style: EduxText.body(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w600,
                                                color: isDark
                                                    ? EduxColors.slate400
                                                    : EduxColors.sky700.withOpacity(0.9),
                                              ),
                                            ),
                                          ),
                                        ...sidebarGroups[gi].items.map((item) {
                                          final active = c.activeTab == item.id;
                                          final count = _itemCount(item.id);
                                          return Padding(
                                            padding: const EdgeInsets.only(bottom: 3),
                                            child: Tooltip(
                                              message: _sidebarCollapsed
                                                  ? (count != null
                                                      ? '${item.label} ($count)'
                                                      : item.label)
                                                  : '',
                                              child: InkWell(
                                                borderRadius: BorderRadius.circular(12),
                                                onTap: () => _navigate(item.id),
                                                child: Container(
                                                  padding: EdgeInsets.symmetric(
                                                    horizontal: _sidebarCollapsed ? 0 : 12,
                                                    vertical: 10,
                                                  ),
                                                  alignment: _sidebarCollapsed
                                                      ? Alignment.center
                                                      : Alignment.centerLeft,
                                                  decoration: BoxDecoration(
                                                    borderRadius: BorderRadius.circular(12),
                                                    color: active
                                                        ? (isDark
                                                            ? EduxColors.sky400
                                                            : EduxColors.sky600)
                                                        : Colors.transparent,
                                                  ),
                                                  child: _sidebarCollapsed
                                                      ? Icon(
                                                          item.icon,
                                                          size: 19,
                                                          color: active
                                                              ? (isDark
                                                                  ? EduxColors.slate950
                                                                  : Colors.white)
                                                              : (isDark
                                                                  ? EduxColors.sky400
                                                                  : EduxColors.sky600),
                                                        )
                                                      : Row(
                                                          children: [
                                                            Icon(
                                                              item.icon,
                                                              size: 17,
                                                              color: active
                                                                  ? (isDark
                                                                      ? EduxColors.slate950
                                                                      : Colors.white)
                                                                  : (isDark
                                                                      ? EduxColors.sky400
                                                                      : EduxColors.sky600),
                                                            ),
                                                            const SizedBox(width: 10),
                                                            Expanded(
                                                              child: Text(
                                                                item.label,
                                                                overflow: TextOverflow.ellipsis,
                                                                style: EduxText.body(
                                                                  fontSize: 13.5,
                                                                  fontWeight: active
                                                                      ? FontWeight.w700
                                                                      : FontWeight.w600,
                                                                  color: active
                                                                      ? (isDark
                                                                          ? EduxColors.slate950
                                                                          : Colors.white)
                                                                      : (isDark
                                                                          ? EduxColors.slate200
                                                                          : EduxColors.slate700),
                                                                ),
                                                              ),
                                                            ),
                                                            if (count != null)
                                                              Text(
                                                                '$count',
                                                                style: EduxText.mono(
                                                                  fontSize: 11.5,
                                                                  fontWeight: FontWeight.w700,
                                                                  color: active
                                                                      ? (isDark
                                                                          ? EduxColors.slate950
                                                                          : EduxColors.sky100)
                                                                      : (isDark
                                                                          ? EduxColors.slate400
                                                                          : EduxColors.sky700),
                                                                ),
                                                              ),
                                                          ],
                                                        ),
                                                ),
                                              ),
                                            ),
                                          );
                                        }),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 20),
                          ],

                          // Scrollable Main Screen Area
                          Expanded(
                            child: SingleChildScrollView(
                              controller: _mainScrollCtrl,
                              padding: EdgeInsets.only(
                                top: 14,
                                bottom: isDesktop ? (28 + bottomPad) : 22,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (c.actionError != null) ...[
                                    Container(
                                      margin: const EdgeInsets.only(bottom: 14),
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 14,
                                        vertical: 10,
                                      ),
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(14),
                                        color: isDark
                                            ? const Color(0xFF4C0519).withOpacity(0.85)
                                            : const Color(0xFFFFF1F2),
                                        border: Border.all(
                                          color: isDark
                                              ? EduxColors.rose400.withOpacity(0.4)
                                              : const Color(0xFFFDA4AF),
                                        ),
                                      ),
                                      child: Row(
                                        children: [
                                          const Icon(
                                            Icons.error_outline_rounded,
                                            size: 18,
                                            color: EduxColors.rose600,
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: Text(
                                              c.actionError!,
                                              style: EduxText.body(
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w600,
                                                color: isDark
                                                    ? EduxColors.rose400
                                                    : EduxColors.rose600,
                                              ),
                                            ),
                                          ),
                                          IconButton(
                                            onPressed: c.clearActionError,
                                            icon: const Icon(Icons.close_rounded, size: 17),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],

                                  _buildActiveScreen(),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),

              // Mobile/Tablet 5-slot Frosted Bottom Navigation Bar (shown whenever desktop sidebar is hidden)
              if (!isDesktop)
                GlassSurface(
                  variant: GlassVariant.strong,
                  borderRadius: 0,
                  showSpecularRim: false,
                  border: Border(
                    top: BorderSide(
                      color: isDark
                          ? Colors.white.withOpacity(0.10)
                          : EduxColors.sky200.withOpacity(0.85),
                    ),
                  ),
                  padding: EdgeInsets.fromLTRB(
                    8,
                    isShort ? 3 : 6,
                    8,
                    bottomPad + (isShort ? 3 : 6),
                  ),
                  child: Row(
                    children: [
                      for (final nav in const [
                        (NavTab.edux, 'Home', Icons.grid_view_rounded),
                        (NavTab.studies, 'Studies', Icons.menu_book_rounded),
                        (NavTab.tasks, 'Tasks', Icons.check_box_outlined),
                        (NavTab.messages, 'Chat', Icons.chat_bubble_outline_rounded),
                      ])
                        Expanded(
                          child: _MobileBottomNavItem(
                            label: nav.$2,
                            icon: nav.$3,
                            active: c.activeTab == nav.$1,
                            isDark: isDark,
                            onTap: () => _navigate(nav.$1),
                          ),
                        ),
                      Expanded(
                        child: _MobileBottomNavItem(
                          label: 'Tools',
                          icon: Icons.apps_rounded,
                          active: _secondaryTabs.contains(c.activeTab),
                          isDark: isDark,
                          onTap: _openQuickToolsDrawer,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),

          // First-time Student Onboarding & Play Store Consent Modal
          if (c.workspaceSynced && (!c.profile.onboardingCompleted || !c.profile.termsAccepted))
            Positioned.fill(
              child: StudentOnboardingModal(
                displayName: c.profile.displayName,
                initialAge: c.profile.age,
                initialLevel: c.profile.studyLevel,
                initialStream: c.profile.stream,
                initialSubjects: c.profile.selectedSubjects,
                initialTermsAccepted: c.profile.termsAccepted,
                onComplete: c.completeOnboarding,
              ),
            ),
        ],
      ),
    );
  }
}

class _HeaderActionChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool isDark;
  final bool compact;
  final VoidCallback onTap;

  const _HeaderActionChip({
    required this.icon,
    required this.label,
    required this.isDark,
    this.compact = false,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: label,
      child: InkWell(
        borderRadius: BorderRadius.circular(11),
        onTap: onTap,
        child: Container(
          height: 38,
          width: compact ? 38 : null,
          padding: EdgeInsets.symmetric(horizontal: compact ? 0 : 12),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(11),
            color: isDark
                ? EduxColors.slate900.withOpacity(0.75)
                : Colors.white.withOpacity(0.92),
            border: Border.all(
              color: isDark
                  ? Colors.white.withOpacity(0.14)
                  : EduxColors.sky200.withOpacity(0.95),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                size: 16,
                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
              ),
              if (!compact) ...[
                const SizedBox(width: 6),
                Text(
                  label,
                  style: EduxText.body(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _HeaderIconButton extends StatelessWidget {
  final IconData icon;
  final String tooltip;
  final Color iconColor;
  final bool isDark;
  final VoidCallback onTap;

  const _HeaderIconButton({
    required this.icon,
    required this.tooltip,
    required this.iconColor,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(11),
        onTap: onTap,
        child: Container(
          width: 38,
          height: 38,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(11),
            color: isDark
                ? EduxColors.slate900.withOpacity(0.75)
                : Colors.white.withOpacity(0.92),
            border: Border.all(
              color: isDark
                  ? Colors.white.withOpacity(0.14)
                  : EduxColors.sky200.withOpacity(0.95),
            ),
          ),
          alignment: Alignment.center,
          child: Icon(icon, size: 18, color: iconColor),
        ),
      ),
    );
  }
}

class _MobileBottomNavItem extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool active;
  final bool isDark;
  final VoidCallback onTap;

  const _MobileBottomNavItem({
    required this.label,
    required this.icon,
    required this.active,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final activeFg = isDark ? EduxColors.sky300 : EduxColors.sky700;
    final idleFg = isDark ? EduxColors.slate400 : EduxColors.slate500;

    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        height: 48,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: active
              ? (isDark ? EduxColors.sky500.withOpacity(0.16) : EduxColors.sky50)
              : Colors.transparent,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 19,
              color: active ? activeFg : idleFg,
            ),
            const SizedBox(height: 2),
            Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: EduxText.body(
                fontSize: 10.5,
                fontWeight: active ? FontWeight.w700 : FontWeight.w600,
                color: active ? activeFg : idleFg,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
