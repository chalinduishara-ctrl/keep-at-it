import 'package:flutter/material.dart';

import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/quick_search.dart';
import 'edux_ui.dart';

class _ToolDrawerItem {
  final NavTab id;
  final String title;
  final String subtitle;
  final IconData icon;
  final String category;

  const _ToolDrawerItem({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.category,
  });
}

const List<_ToolDrawerItem> _allToolItems = [
  _ToolDrawerItem(
    id: NavTab.edux,
    title: 'Workspace Home',
    subtitle: 'Overview & reminders',
    icon: Icons.home_rounded,
    category: 'Study & Library',
  ),
  _ToolDrawerItem(
    id: NavTab.studies,
    title: 'O/L & A/L Library',
    subtitle: 'Notes, papers & links',
    icon: Icons.menu_book_rounded,
    category: 'Study & Library',
  ),
  _ToolDrawerItem(
    id: NavTab.tasks,
    title: 'Study Tasks',
    subtitle: 'Checklist & deadlines',
    icon: Icons.checklist_rounded,
    category: 'Planner & Tools',
  ),
  _ToolDrawerItem(
    id: NavTab.timetable,
    title: 'Timetable',
    subtitle: 'Weekly study blocks',
    icon: Icons.calendar_today_rounded,
    category: 'Planner & Tools',
  ),
  _ToolDrawerItem(
    id: NavTab.timer,
    title: 'Focus Timer',
    subtitle: 'Pomodoro & sprints',
    icon: Icons.timer_outlined,
    category: 'Planner & Tools',
  ),
  _ToolDrawerItem(
    id: NavTab.calculator,
    title: 'Calculator',
    subtitle: 'Scientific & math history',
    icon: Icons.calculate_rounded,
    category: 'Planner & Tools',
  ),
  _ToolDrawerItem(
    id: NavTab.community,
    title: 'Community',
    subtitle: '24h stories & feed',
    icon: Icons.groups_rounded,
    category: 'Connect & Account',
  ),
  _ToolDrawerItem(
    id: NavTab.messages,
    title: 'Messages',
    subtitle: 'Chats, groups & calls',
    icon: Icons.chat_bubble_outline_rounded,
    category: 'Connect & Account',
  ),
  _ToolDrawerItem(
    id: NavTab.profile,
    title: 'Profile & Ranks',
    subtitle: 'Milestone & snapshots',
    icon: Icons.person_outline_rounded,
    category: 'Connect & Account',
  ),
  _ToolDrawerItem(
    id: NavTab.settings,
    title: 'Settings',
    subtitle: 'Theme & preferences',
    icon: Icons.settings_outlined,
    category: 'Connect & Account',
  ),
];

class QuickToolsDrawer extends StatefulWidget {
  final NavTab activeTab;
  final EduxThemeMode themeMode;
  final List<StudyResource> resources;
  final List<StudyTask> tasks;
  final bool isAdmin;
  final ValueChanged<NavTab> onNavigate;
  final void Function(StudyLevel level, String? subjectId) onQuickOpenStudies;
  final VoidCallback onToggleTheme;
  final Future<void> Function() onSignOut;

  const QuickToolsDrawer({
    super.key,
    required this.activeTab,
    required this.themeMode,
    required this.resources,
    required this.tasks,
    required this.isAdmin,
    required this.onNavigate,
    required this.onQuickOpenStudies,
    required this.onToggleTheme,
    required this.onSignOut,
  });

  static Future<void> show(
    BuildContext context, {
    required NavTab activeTab,
    required EduxThemeMode themeMode,
    required List<StudyResource> resources,
    required List<StudyTask> tasks,
    required bool isAdmin,
    required ValueChanged<NavTab> onNavigate,
    required void Function(StudyLevel level, String? subjectId) onQuickOpenStudies,
    required VoidCallback onToggleTheme,
    required Future<void> Function() onSignOut,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => QuickToolsDrawer(
        activeTab: activeTab,
        themeMode: themeMode,
        resources: resources,
        tasks: tasks,
        isAdmin: isAdmin,
        onNavigate: onNavigate,
        onQuickOpenStudies: onQuickOpenStudies,
        onToggleTheme: onToggleTheme,
        onSignOut: onSignOut,
      ),
    );
  }

  @override
  State<QuickToolsDrawer> createState() => _QuickToolsDrawerState();
}

class _QuickToolsDrawerState extends State<QuickToolsDrawer> {
  final TextEditingController _searchCtrl = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final items = <_ToolDrawerItem>[
      ..._allToolItems,
      if (widget.isAdmin)
        const _ToolDrawerItem(
          id: NavTab.admin,
          title: 'Admin Overview',
          subtitle: 'Moderation & live metrics',
          icon: Icons.shield_outlined,
          category: 'Connect & Account',
        ),
    ];

    final searchResults = _query.trim().isNotEmpty
        ? searchWorkspaceItems(_query, widget.resources, widget.tasks, limit: 10)
        : const <QuickSearchResult>[];

    const groups = ['Study & Library', 'Planner & Tools', 'Connect & Account'];

    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final compact = MediaQuery.sizeOf(context).width < 360;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: DraggableScrollableSheet(
        initialChildSize: 0.88,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        builder: (context, scrollCtrl) {
          return GlassSurface(
            variant: GlassVariant.strong,
            borderRadius: 28,
            child: Column(
              children: [
              const SizedBox(height: 10),
              Container(
                width: 38,
                height: 4,
                decoration: BoxDecoration(
                  color: isDark ? Colors.white.withOpacity(0.22) : EduxColors.slate300,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
              // Header
              Padding(
                padding: EdgeInsets.fromLTRB(compact ? 14 : 20, 12, 12, 12),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        gradient: const LinearGradient(
                          colors: [EduxColors.sky600, EduxColors.indigo600],
                        ),
                      ),
                      child: const Icon(Icons.menu_book_rounded, color: Colors.white, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'All Do at it Tools',
                            style: EduxText.display(
                              fontSize: 16.5,
                              fontWeight: FontWeight.w800,
                              color: isDark ? Colors.white : EduxColors.slate900,
                            ),
                          ),
                          Text(
                            'Jump to any workspace tool, note or task',
                            style: EduxText.body(
                              fontSize: 12,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ],
                ),
              ),

              // Search box
              Padding(
                padding: EdgeInsets.fromLTRB(compact ? 14 : 18, 0, compact ? 14 : 18, 12),
                child: TextField(
                  controller: _searchCtrl,
                  onChanged: (v) => setState(() => _query = v),
                  decoration: InputDecoration(
                    hintText: 'Find Physics notes, Pomodoro, tasks, subjects...',
                    prefixIcon: const Icon(Icons.search_rounded, size: 19),
                    suffixIcon: _query.isNotEmpty
                        ? IconButton(
                            onPressed: () {
                              _searchCtrl.clear();
                              setState(() => _query = '');
                            },
                            icon: const Icon(Icons.close_rounded, size: 17),
                          )
                        : null,
                  ),
                ),
              ),

              Divider(
                height: 1,
                color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.6),
              ),

              // Scroll Body
              Expanded(
                child: ListView(
                  controller: scrollCtrl,
                  padding: EdgeInsets.all(compact ? 14 : 18),
                  children: [
                    if (_query.trim().isNotEmpty) ...[
                      Text(
                        'Search Results (${searchResults.length})',
                        style: EduxText.body(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                      const SizedBox(height: 10),
                      if (searchResults.isEmpty)
                        Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            color: isDark
                                ? EduxColors.slate900.withOpacity(0.55)
                                : EduxColors.sky50.withOpacity(0.78),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white.withOpacity(0.08)
                                  : EduxColors.sky200.withOpacity(0.85),
                            ),
                          ),
                          child: Text(
                            'No matching tools, subjects, notes, or tasks found.',
                            textAlign: TextAlign.center,
                            style: EduxText.body(
                              fontSize: 13,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        )
                      else
                        ...searchResults.map(
                          (res) => Padding(
                            padding: const EdgeInsets.only(bottom: 8),
                            child: InkWell(
                              borderRadius: BorderRadius.circular(14),
                              onTap: () {
                                Navigator.of(context).pop();
                                if (res.targetTab == NavTab.studies && res.studyLevel != null) {
                                  widget.onQuickOpenStudies(res.studyLevel!, res.studySubjectId);
                                } else {
                                  widget.onNavigate(res.targetTab);
                                }
                              },
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 11,
                                ),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(14),
                                  color: isDark
                                      ? EduxColors.slate900.withOpacity(0.60)
                                      : EduxColors.sky50.withOpacity(0.78),
                                  border: Border.all(
                                    color: isDark
                                        ? Colors.white.withOpacity(0.10)
                                        : EduxColors.sky200.withOpacity(0.85),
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
                                          Text(
                                            res.subtitle,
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
                                    const SizedBox(width: 8),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 4,
                                      ),
                                      decoration: BoxDecoration(
                                        color: isDark
                                            ? EduxColors.sky500.withOpacity(0.20)
                                            : EduxColors.sky50,
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        res.kindLabel,
                                        style: EduxText.body(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                    ] else
                      ...groups.map((cat) {
                        final catItems = items.where((i) => i.category == cat).toList();
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 18),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                cat,
                                style: EduxText.body(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                              const SizedBox(height: 10),
                              LayoutBuilder(
                                builder: (context, c) {
                                  final cols = c.maxWidth >= 500 ? 2 : 1;
                                  final w = (c.maxWidth - (cols - 1) * 10) / cols;
                                  return Wrap(
                                    spacing: 10,
                                    runSpacing: 10,
                                    children: catItems.map((item) {
                                      final isActive = widget.activeTab == item.id;
                                      return InkWell(
                                        borderRadius: BorderRadius.circular(14),
                                        onTap: () {
                                          Navigator.of(context).pop();
                                          widget.onNavigate(item.id);
                                        },
                                        child: Container(
                                          width: w,
                                          padding: const EdgeInsets.all(12),
                                          decoration: BoxDecoration(
                                            borderRadius: BorderRadius.circular(14),
                                            color: isActive
                                                ? (isDark ? EduxColors.sky400 : EduxColors.sky600)
                                                : (isDark
                                                    ? EduxColors.slate900.withOpacity(0.65)
                                                    : EduxColors.sky50.withOpacity(0.78)),
                                            border: Border.all(
                                              color: isActive
                                                  ? (isDark ? EduxColors.sky300 : EduxColors.sky500)
                                                  : (isDark
                                                      ? Colors.white.withOpacity(0.10)
                                                      : EduxColors.sky200.withOpacity(0.85)),
                                            ),
                                          ),
                                          child: Row(
                                            children: [
                                              Container(
                                                width: 36,
                                                height: 36,
                                                decoration: BoxDecoration(
                                                  borderRadius: BorderRadius.circular(10),
                                                  color: isActive
                                                      ? (isDark
                                                          ? EduxColors.slate950.withOpacity(0.14)
                                                          : Colors.white.withOpacity(0.18))
                                                      : (isDark
                                                          ? EduxColors.sky500.withOpacity(0.16)
                                                          : EduxColors.sky50),
                                                ),
                                                child: Icon(
                                                  item.icon,
                                                  size: 18,
                                                  color: isActive
                                                      ? (isDark ? EduxColors.slate950 : Colors.white)
                                                      : (isDark ? EduxColors.sky300 : EduxColors.sky700),
                                                ),
                                              ),
                                              const SizedBox(width: 12),
                                              Expanded(
                                                child: Column(
                                                  crossAxisAlignment: CrossAxisAlignment.start,
                                                  children: [
                                                    Text(
                                                      item.title,
                                                      overflow: TextOverflow.ellipsis,
                                                      style: EduxText.body(
                                                        fontSize: 13.5,
                                                        fontWeight: FontWeight.w700,
                                                        color: isActive
                                                            ? (isDark ? EduxColors.slate950 : Colors.white)
                                                            : (isDark ? Colors.white : EduxColors.slate900),
                                                      ),
                                                    ),
                                                    Text(
                                                      item.subtitle,
                                                      overflow: TextOverflow.ellipsis,
                                                      style: EduxText.body(
                                                        fontSize: 11.5,
                                                        color: isActive
                                                            ? (isDark
                                                                ? EduxColors.slate900.withOpacity(0.8)
                                                                : EduxColors.sky100)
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
                                      );
                                    }).toList(),
                                  );
                                },
                              ),
                            ],
                          ),
                        );
                      }),
                  ],
                ),
              ),

              // Footer Actions
              Container(
                padding: EdgeInsets.fromLTRB(compact ? 14 : 18, 12, compact ? 14 : 18, bottomPad + 14),
                decoration: BoxDecoration(
                  border: Border(
                    top: BorderSide(
                      color: isDark
                          ? Colors.white.withOpacity(0.10)
                          : EduxColors.sky200.withOpacity(0.6),
                    ),
                  ),
                ),
                child: LayoutBuilder(
                  builder: (context, c) {
                    final themeBtn = EduxSecondaryButton(
                      onPressed: widget.onToggleTheme,
                      icon: isDark ? Icons.wb_sunny_outlined : Icons.dark_mode_outlined,
                      label: isDark ? 'Light Theme' : 'Dark Theme',
                      fullWidth: true,
                    );
                    final signOutBtn = EduxSecondaryButton(
                      onPressed: () {
                        Navigator.of(context).pop();
                        widget.onSignOut();
                      },
                      icon: Icons.logout_rounded,
                      label: 'Sign Out',
                      accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                      fullWidth: true,
                    );
                    if (c.maxWidth < 290) {
                      return Column(
                        children: [
                          themeBtn,
                          const SizedBox(height: 8),
                          signOutBtn,
                        ],
                      );
                    }
                    return Row(
                      children: [
                        Expanded(child: themeBtn),
                        const SizedBox(width: 10),
                        Expanded(child: signOutBtn),
                      ],
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
      ),
    );
  }
}
