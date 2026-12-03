import 'package:flutter/material.dart';

import '../data/legal_policy.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
import '../widgets/edux_ui.dart';

class _AccentOption {
  final AccentTheme id;
  final String label;
  final Color dotColor;
  const _AccentOption(this.id, this.label, this.dotColor);
}

const List<_AccentOption> _accentOptions = [
  _AccentOption(AccentTheme.sky, 'Sky Blue', EduxColors.sky600),
  _AccentOption(AccentTheme.indigo, 'Royal Indigo', EduxColors.indigo600),
  _AccentOption(AccentTheme.emerald, 'Emerald', EduxColors.emerald600),
  _AccentOption(AccentTheme.rose, 'Rose Coral', EduxColors.rose600),
];

class SettingsViewScreen extends StatefulWidget {
  final AppSettings settings;
  final ValueChanged<AppSettings> onUpdateSettings;
  final VoidCallback onResetSettings;
  final Future<void> Function({required bool deleteUploadedResources})? onDeleteAccount;

  const SettingsViewScreen({
    super.key,
    required this.settings,
    required this.onUpdateSettings,
    required this.onResetSettings,
    this.onDeleteAccount,
  });

  @override
  State<SettingsViewScreen> createState() => _SettingsViewScreenState();
}

class _SettingsViewScreenState extends State<SettingsViewScreen> {
  bool _savedToast = false;

  void _flashSaved() {
    setState(() => _savedToast = true);
    Future.delayed(const Duration(milliseconds: 1500), () {
      if (mounted) setState(() => _savedToast = false);
    });
  }

  void _openPolicyModal() {
    EduxGlassDialog.show<void>(
      context,
      title: 'Terms, Regulations & Data Policy',
      subtitle: 'Policy version $currentTermsVersion',
      icon: Icons.verified_user_outlined,
      maxWidth: 560,
      child: Builder(
        builder: (ctx) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final item in termsDataDisclosures)
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(14),
                    color: isDark
                        ? EduxColors.slate950.withOpacity(0.75)
                        : EduxColors.sky50.withOpacity(0.9),
                    border: Border.all(
                      color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        item.title,
                        style: EduxText.display(
                          fontSize: 13,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'Collected: ${item.dataCollected}',
                        style: EduxText.body(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        item.purpose,
                        style: EduxText.body(
                          fontSize: 11.5,
                          height: 1.45,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate600,
                        ),
                      ),
                    ],
                  ),
                ),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(14),
                  color: isDark
                      ? EduxColors.slate950.withOpacity(0.75)
                      : EduxColors.sky50.withOpacity(0.9),
                  border: Border.all(
                    color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Terms & Community Regulations',
                      style: EduxText.display(
                        fontSize: 13,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    for (final rule in termsRegulationsRules)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Text(
                          '• $rule',
                          style: EduxText.body(
                            fontSize: 11.5,
                            height: 1.45,
                            color: isDark ? EduxColors.slate300 : EduxColors.slate700,
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 16),
              Align(
                alignment: Alignment.centerRight,
                child: EduxPrimaryButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  label: 'Close',
                ),
              ),
            ],
          );
        },
      ),
    );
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
      subtitle: 'This action cannot be undone',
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
                'Deleting your account permanently removes your scholar profile, tasks, timetable, study links, community posts, stories, and direct messages.',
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
                              'Leave unchecked to keep your notes available anonymously for other students.',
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
              Wrap(
                alignment: WrapAlignment.end,
                crossAxisAlignment: WrapCrossAlignment.center,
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
            ],
          );
        },
      ),
    ).then((_) => confirmCtrl.dispose());
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primary = Theme.of(context).colorScheme.primary;
    final screenW = MediaQuery.sizeOf(context).width;

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 880),
        child: GlassSurface(
          borderRadius: 24,
          padding: EdgeInsets.all(EduxResponsive.cardPadding(screenW)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 8,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Workspace Settings',
                        style: EduxText.display(
                          fontSize: 24,
                          color: isDark ? Colors.white : EduxColors.slate900,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Preferences apply immediately across your glass workspace and animated book theme.',
                        style: EduxText.body(
                          fontSize: 13,
                          color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                        ),
                      ),
                    ],
                  ),
                  if (_savedToast)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        color: (isDark ? EduxColors.emerald400 : EduxColors.emerald600).withOpacity(0.14),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.check_rounded,
                            size: 15,
                            color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            'Preferences saved',
                            style: EduxText.body(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: isDark ? EduxColors.emerald400 : EduxColors.emerald600,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 16),
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 18),

              // Appearance Mode
              Row(
                children: [
                  Icon(
                    isDark ? Icons.dark_mode_outlined : Icons.wb_sunny_outlined,
                    size: 17,
                    color: primary,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Appearance Mode',
                    style: EduxText.display(
                      fontSize: 14.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, c) {
                  final cols = c.maxWidth >= 520 ? 2 : 1;
                  final w = (c.maxWidth - (cols - 1) * 12) / cols;
                  return Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: [
                      _ThemeModeCard(
                        width: w,
                        active: widget.settings.themeMode == EduxThemeMode.light,
                        isDarkSurface: isDark,
                        icon: Icons.wb_sunny_outlined,
                        title: 'Light Glass',
                        subtitle: 'Soft sky-blue & crisp white daylight surface',
                        onTap: () {
                          widget.onUpdateSettings(
                            widget.settings.copyWith(themeMode: EduxThemeMode.light),
                          );
                          _flashSaved();
                        },
                      ),
                      _ThemeModeCard(
                        width: w,
                        active: widget.settings.themeMode == EduxThemeMode.dark,
                        isDarkSurface: isDark,
                        icon: Icons.dark_mode_outlined,
                        title: 'Dark Glass',
                        subtitle: 'Midnight sapphire glass for night study',
                        onTap: () {
                          widget.onUpdateSettings(
                            widget.settings.copyWith(themeMode: EduxThemeMode.dark),
                          );
                          _flashSaved();
                        },
                      ),
                    ],
                  );
                },
              ),

              const SizedBox(height: 22),
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 18),

              // Accent Tint
              Row(
                children: [
                  Icon(
                    Icons.palette_outlined,
                    size: 17,
                    color: primary,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Animated Book & Accent Tint',
                    style: EduxText.display(
                      fontSize: 14.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, c) {
                  final cols = c.maxWidth >= 600
                      ? 4
                      : c.maxWidth >= 290
                          ? 2
                          : 1;
                  final w = (c.maxWidth - (cols - 1) * 12) / cols;
                  return Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    children: _accentOptions.map((opt) {
                      final active = widget.settings.accentColor == opt.id;
                      return InkWell(
                        borderRadius: BorderRadius.circular(16),
                        onTap: () {
                          widget.onUpdateSettings(widget.settings.copyWith(accentColor: opt.id));
                          _flashSaved();
                        },
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 160),
                          width: w,
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(16),
                            color: active
                                ? (isDark ? opt.dotColor.withOpacity(0.18) : EduxColors.sky100.withOpacity(0.88))
                                : (isDark ? EduxColors.slate950.withOpacity(0.58) : EduxColors.sky50.withOpacity(0.76)),
                            border: Border.all(
                              width: active ? 1.5 : 1,
                              color: active
                                  ? opt.dotColor
                                  : (isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200),
                            ),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 16,
                                height: 16,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: opt.dotColor,
                                  boxShadow: [
                                    BoxShadow(
                                      color: opt.dotColor.withOpacity(0.35),
                                      blurRadius: 6,
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  opt.label,
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 12.5,
                                    fontWeight: active ? FontWeight.w800 : FontWeight.w700,
                                    color: isDark ? EduxColors.slate100 : EduxColors.slate800,
                                  ),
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

              const SizedBox(height: 22),
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 18),

              // Interface & Behaviour Toggles
              Row(
                children: [
                  Icon(
                    Icons.tune_rounded,
                    size: 17,
                    color: primary,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Interface & Behaviour',
                    style: EduxText.display(
                      fontSize: 14.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(18),
                  color: isDark ? EduxColors.slate950.withOpacity(0.55) : EduxColors.sky50.withOpacity(0.76),
                  border: Border.all(
                    color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.85),
                  ),
                ),
                child: Column(
                  children: [
                    _SettingToggleRow(
                      icon: Icons.visibility_outlined,
                      title: 'Compact Layout Density',
                      description: 'Tighter spacing across cards and study tables',
                      value: widget.settings.compactMode,
                      onChanged: (v) {
                        widget.onUpdateSettings(widget.settings.copyWith(compactMode: v));
                        _flashSaved();
                      },
                    ),
                    Divider(height: 1, color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100),
                    _SettingToggleRow(
                      icon: Icons.notifications_none_rounded,
                      title: 'Focus Timer Completion Chime',
                      description: 'Play a gentle acoustic tone when study sessions finish',
                      value: widget.settings.soundEffects,
                      onChanged: (v) {
                        widget.onUpdateSettings(widget.settings.copyWith(soundEffects: v));
                        _flashSaved();
                      },
                    ),
                    Divider(height: 1, color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100),
                    _SettingToggleRow(
                      icon: Icons.shield_outlined,
                      title: 'Public Scholar Profile',
                      description: 'Allow peers in the Study Community to view your academic stream',
                      value: widget.settings.publicProfile,
                      onChanged: (v) {
                        widget.onUpdateSettings(widget.settings.copyWith(publicProfile: v));
                        _flashSaved();
                      },
                    ),
                    Divider(height: 1, color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100),
                    _SettingToggleRow(
                      icon: Icons.wifi_tethering_rounded,
                      title: 'Show Online Status',
                      description: 'Display active presence indicator in Messages',
                      value: widget.settings.showOnlineStatus,
                      onChanged: (v) {
                        widget.onUpdateSettings(widget.settings.copyWith(showOnlineStatus: v));
                        _flashSaved();
                      },
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 22),
              Divider(color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200.withOpacity(0.75)),
              const SizedBox(height: 18),

              // Terms, Regulations & Data Privacy
              Row(
                children: [
                  Icon(
                    Icons.verified_user_outlined,
                    size: 17,
                    color: primary,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'Terms, Regulations & Data Privacy',
                    style: EduxText.display(
                      fontSize: 14.5,
                      color: isDark ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(18),
                  color: isDark
                      ? EduxColors.slate950.withOpacity(0.55)
                      : EduxColors.sky50.withOpacity(0.76),
                  border: Border.all(
                    color: isDark
                        ? Colors.white.withOpacity(0.10)
                        : EduxColors.sky200.withOpacity(0.85),
                  ),
                ),
                child: Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 500),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Data Collection Disclosure & Community Rules',
                            style: EduxText.body(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: isDark ? Colors.white : EduxColors.slate900,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Review every account, study, upload & storage permission collected by Do at it (v$currentTermsVersion).',
                            style: EduxText.body(
                              fontSize: 11.5,
                              color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                            ),
                          ),
                        ],
                      ),
                    ),
                    EduxSecondaryButton(
                      onPressed: _openPolicyModal,
                      icon: Icons.description_outlined,
                      label: 'View Terms & Policy',
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 18),
              Wrap(
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 12,
                runSpacing: 12,
                children: [
                  if (widget.onDeleteAccount != null)
                    EduxSecondaryButton(
                      onPressed: _openDeleteAccountModal,
                      icon: Icons.delete_outline_rounded,
                      label: 'Delete My Account',
                      accentColor: isDark ? EduxColors.rose400 : EduxColors.rose600,
                    )
                  else
                    const SizedBox.shrink(),
                  EduxSecondaryButton(
                    onPressed: () {
                      widget.onResetSettings();
                      _flashSaved();
                    },
                    icon: Icons.restart_alt_rounded,
                    label: 'Restore Default Preferences',
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ThemeModeCard extends StatelessWidget {
  final double width;
  final bool active;
  final bool isDarkSurface;
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _ThemeModeCard({
    required this.width,
    required this.active,
    required this.isDarkSurface,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final primary = Theme.of(context).colorScheme.primary;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        width: width,
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          color: active
              ? (isDarkSurface ? EduxColors.sky500.withOpacity(0.16) : EduxColors.sky100.withOpacity(0.88))
              : (isDarkSurface ? EduxColors.slate950.withOpacity(0.58) : EduxColors.sky50.withOpacity(0.76)),
          border: Border.all(
            width: active ? 1.5 : 1,
            color: active
                ? primary
                : (isDarkSurface ? Colors.white.withOpacity(0.10) : EduxColors.sky200),
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                color: active
                    ? primary
                    : (isDarkSurface ? EduxColors.slate800 : EduxColors.sky50),
                border: Border.all(
                  color: active ? primary : EduxColors.sky200.withOpacity(0.5),
                ),
              ),
              child: Icon(
                icon,
                size: 18,
                color: active
                    ? onPrimary
                    : (isDarkSurface ? EduxColors.sky300 : EduxColors.sky700),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: EduxText.display(
                      fontSize: 14,
                      color: isDarkSurface ? Colors.white : EduxColors.slate900,
                    ),
                  ),
                  Text(
                    subtitle,
                    style: EduxText.body(
                      fontSize: 11.5,
                      color: isDarkSurface ? EduxColors.slate400 : EduxColors.slate500,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SettingToggleRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String description;
  final bool value;
  final ValueChanged<bool> onChanged;

  const _SettingToggleRow({
    required this.icon,
    required this.title,
    required this.description,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final compact = MediaQuery.sizeOf(context).width < 360;
    return Padding(
      padding: EdgeInsets.symmetric(horizontal: compact ? 12 : 16, vertical: 12),
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              color: isDark ? EduxColors.slate800 : EduxColors.sky50,
              border: Border.all(
                color: isDark ? Colors.white.withOpacity(0.08) : EduxColors.sky100,
              ),
            ),
            child: Icon(
              icon,
              size: 17,
              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: EduxText.body(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: isDark ? Colors.white : EduxColors.slate900,
                  ),
                ),
                Text(
                  description,
                  style: EduxText.body(
                    fontSize: 11.5,
                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          EduxToggleSwitch(
            value: value,
            onChanged: onChanged,
          ),
        ],
      ),
    );
  }
}
