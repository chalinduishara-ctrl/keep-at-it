import 'dart:convert';
import 'dart:math' as math;

import 'package:file_selector/file_selector.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../theme/edux_theme.dart';
import '../utils/term_tests.dart';
import '../utils/validation.dart';
import '../widgets/edux_ui.dart';

class AcademicLibraryScreen extends StatefulWidget {
  final StudyLevel initialLevel;
  final String? initialSubjectId;
  final int? userAge;
  final List<String> selectedSubjectIds;
  final List<StudyResource> resources;
  final List<StudyBookmark> bookmarks;
  final String currentUserId;
  final String currentUserName;
  final ValueChanged<StudyResource> onAddResource;
  final ValueChanged<String> onDeleteResource;
  final ValueChanged<StudyBookmark> onAddBookmark;
  final ValueChanged<String> onDeleteBookmark;

  const AcademicLibraryScreen({
    super.key,
    required this.initialLevel,
    this.initialSubjectId,
    this.userAge,
    required this.selectedSubjectIds,
    required this.resources,
    required this.bookmarks,
    required this.currentUserId,
    required this.currentUserName,
    required this.onAddResource,
    required this.onDeleteResource,
    required this.onAddBookmark,
    required this.onDeleteBookmark,
  });

  @override
  State<AcademicLibraryScreen> createState() => _AcademicLibraryScreenState();
}

class _AcademicLibraryScreenState extends State<AcademicLibraryScreen> {
  late StudyLevel _level;
  ResourceCategory _category = ResourceCategory.notes;
  PaperMode _paperMode = PaperMode.term;
  TermSlotSelection? _selectedTermSlot;
  bool _showLinksPanel = false;
  SubjectDefinition? _selectedSubject;
  bool _showAllSubjects = false;
  bool _showMoreGrades = false;
  String? _confirmDeleteId;
  String? _copiedId;

  final TextEditingController _searchCtrl = TextEditingController();
  final TextEditingController _linkTitleCtrl = TextEditingController();
  final TextEditingController _linkUrlCtrl = TextEditingController();
  String _linkSubject = 'General';
  String _linkPlatform = 'YouTube';
  String _linkError = '';

  @override
  void initState() {
    super.initState();
    _level = widget.initialLevel;
    if (widget.initialSubjectId != null) {
      final pool = _level == StudyLevel.ol ? olSubjects : alSubjects;
      _selectedSubject = pool.where((s) => s.id == widget.initialSubjectId).firstOrNull;
    }
  }

  @override
  void didUpdateWidget(covariant AcademicLibraryScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialLevel != oldWidget.initialLevel ||
        widget.initialSubjectId != oldWidget.initialSubjectId) {
      _level = widget.initialLevel;
      _selectedTermSlot = null;
      _paperMode = PaperMode.term;
      if (widget.initialSubjectId != null) {
        final pool = _level == StudyLevel.ol ? olSubjects : alSubjects;
        _selectedSubject = pool.where((s) => s.id == widget.initialSubjectId).firstOrNull;
      } else {
        _selectedSubject = null;
      }
    }
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    _linkTitleCtrl.dispose();
    _linkUrlCtrl.dispose();
    super.dispose();
  }

  void _switchLevel(StudyLevel nextLevel) {
    if (nextLevel == _level) return;
    setState(() {
      _level = nextLevel;
      _showLinksPanel = false;
      _selectedSubject = null;
      _selectedTermSlot = null;
      _paperMode = PaperMode.term;
      _showMoreGrades = false;
    });
  }

  String _uploadActionLabel() {
    if (_category == ResourceCategory.notes) return 'Add Study Note';
    if (_paperMode == PaperMode.term && _selectedTermSlot != null) {
      return 'Upload Term ${_selectedTermSlot!.term} Paper (Grade ${_selectedTermSlot!.grade})';
    }
    if (_paperMode == PaperMode.term) return 'Upload Term Test Paper';
    return _level == StudyLevel.ol ? 'Add O/L Paper' : 'Add A/L Exam Paper';
  }

  void _openUploadModal(
    SubjectDefinition fallbackSubject, {
    TermSlotSelection? presetSlot,
  }) {
    final targetSubject = _selectedSubject ?? fallbackSubject;
    final activeSlot = presetSlot ?? _selectedTermSlot;
    final titleCtrl = TextEditingController();
    final summaryCtrl = TextEditingController();
    final contentCtrl = TextEditingController();

    var fileType = (_category == ResourceCategory.papers &&
            (activeSlot != null || _paperMode == PaperMode.term))
        ? 'Term Test'
        : (_category == ResourceCategory.papers ? 'Past Paper' : 'PDF Note');
    var selectedGrade = activeSlot?.grade ?? inferGradeForLevel(widget.userAge, _level);
    var selectedTerm = activeSlot?.term ?? 1;
    var fileName = '';
    var error = '';

    EduxGlassDialog.show<void>(
      context,
      title: fileType == 'Term Test'
          ? 'Upload Term Test Paper'
          : 'Upload ${_category == ResourceCategory.papers ? 'Past Paper' : 'Study Note'}',
      subtitle:
          '${targetSubject.name} · ${_category == ResourceCategory.papers ? 'Papers' : 'Notes'}',
      icon: Icons.upload_file_rounded,
      maxWidth: 540,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          return Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (error.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(11),
                  margin: const EdgeInsets.only(bottom: 12),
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
                    error,
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: isDark ? const Color(0xFFFECDD3) : const Color(0xFFBE123C),
                    ),
                  ),
                ),
              ],
              TextField(
                controller: titleCtrl,
                decoration: InputDecoration(
                  labelText: 'Resource Title',
                  hintText: fileType == 'Term Test'
                      ? 'e.g., Grade $selectedGrade ${formatTermLabel(selectedTerm)} Western Province Paper'
                      : 'e.g., Electrostatics Summary',
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: EduxDropdown<String>(
                      value: fileType,
                      isExpanded: true,
                      items: const [
                        'PDF Note',
                        'Past Paper',
                        'Term Test',
                        'Formula Sheet',
                        'Uploaded File',
                      ].map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                      onChanged: (v) {
                        if (v != null) setModalState(() => fileType = v);
                      },
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () async {
                        final picked = await openFile();
                        if (picked != null) {
                          final bytes = await picked.readAsBytes();
                          final sizeBytes = bytes.length;
                          setModalState(() {
                            fileName = picked.name;
                            if (titleCtrl.text.trim().isEmpty) {
                              titleCtrl.text = picked.name.replaceAll(RegExp(r'\.[^/.]+$'), '');
                            }
                            if (RegExp(r'\.(txt|md|csv)$', caseSensitive: false)
                                .hasMatch(picked.name)) {
                              final decoded = utf8.decode(bytes, allowMalformed: true);
                              contentCtrl.text =
                                  decoded.substring(0, math.min(6000, decoded.length));
                            } else {
                              contentCtrl.text =
                                  'Attached file: ${picked.name} (${(sizeBytes / 1024).round().clamp(1, 99999)} KB).\n\nAdd key notes or formulas here.';
                            }
                          });
                        }
                      },
                      child: DashedBorderBox(
                        color: isDark
                            ? EduxColors.sky400.withOpacity(0.45)
                            : EduxColors.sky300,
                        borderRadius: 14,
                        child: Container(
                          height: 46,
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          alignment: Alignment.center,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.attach_file_rounded,
                                size: 16,
                                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                              ),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  fileName.isEmpty ? 'Attach File' : fileName,
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 12.5,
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
                ],
              ),
              if (fileType == 'Term Test') ...[
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: EduxDropdown<int>(
                        value: selectedGrade,
                        isExpanded: true,
                        items: allSchoolGrades
                            .map((g) => DropdownMenuItem(value: g, child: Text('Grade $g')))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setModalState(() => selectedGrade = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: EduxDropdown<int>(
                        value: selectedTerm,
                        isExpanded: true,
                        items: termNumbers
                            .map((t) => DropdownMenuItem(value: t, child: Text(formatTermLabel(t))))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setModalState(() => selectedTerm = v);
                        },
                      ),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 12),
              TextField(
                controller: summaryCtrl,
                decoration: const InputDecoration(
                  labelText: 'Short Summary',
                  hintText: 'Key syllabus topics covered...',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: contentCtrl,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Study Content / Key Equations',
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  EduxSecondaryButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    label: 'Cancel',
                  ),
                  const SizedBox(width: 10),
                  EduxPrimaryButton(
                    onPressed: () {
                      if (titleCtrl.text.trim().isEmpty) {
                        setModalState(() => error = 'Please enter a resource title.');
                        return;
                      }
                      if (summaryCtrl.text.trim().isEmpty && contentCtrl.text.trim().isEmpty) {
                        setModalState(() => error = 'Please enter a summary or study content.');
                        return;
                      }
                      final cleanTitle = sanitizeBoundedText(
                        titleCtrl.text,
                        BlueprintLimits.maxResourceTitleLength,
                      );
                      final cleanContent = sanitizeBoundedText(
                        contentCtrl.text.trim().isNotEmpty
                            ? contentCtrl.text.trim()
                            : summaryCtrl.text.trim(),
                        BlueprintLimits.maxResourceContentLength,
                      );
                      final cleanSummary = sanitizeBoundedText(
                        summaryCtrl.text.trim().isNotEmpty
                            ? summaryCtrl.text.trim()
                            : cleanContent.substring(0, cleanContent.length.clamp(0, 140)),
                        BlueprintLimits.maxResourceSummaryLength,
                      );

                      final effectiveCategory =
                          (fileType == 'Term Test' || fileType == 'Past Paper')
                              ? ResourceCategory.papers
                              : _category;

                      widget.onAddResource(StudyResource(
                        id: 'res_${DateTime.now().millisecondsSinceEpoch}',
                        level: _level,
                        subjectId: targetSubject.id,
                        subjectName: targetSubject.name,
                        category: effectiveCategory,
                        title: cleanTitle,
                        summary: cleanSummary,
                        content: cleanContent,
                        uploadedBy: widget.currentUserName,
                        ownerId: widget.currentUserId,
                        createdAt: DateTime.now().toIso8601String(),
                        fileType: fileType,
                        fileName: fileName.isNotEmpty
                            ? sanitizeBoundedText(fileName, BlueprintLimits.maxFileNameLength)
                            : null,
                        grade: fileType == 'Term Test' ? sanitizeGrade(selectedGrade) : null,
                        term: fileType == 'Term Test' ? sanitizeTerm(selectedTerm) : null,
                      ));
                      Navigator.of(ctx).pop();
                    },
                    icon: Icons.check_rounded,
                    label: 'Publish',
                  ),
                ],
              ),
            ],
          );
        },
      ),
    ).then((_) {
      titleCtrl.dispose();
      summaryCtrl.dispose();
      contentCtrl.dispose();
    });
  }

  void _openReader(StudyResource res) {
    EduxGlassDialog.show<void>(
      context,
      title: res.title,
      subtitle:
          '${res.subjectName} · ${res.fileType}${res.grade != null && res.term != null ? ' · Grade ${res.grade} · ${formatTermLabel(res.term!)}' : ''}',
      icon: Icons.menu_book_rounded,
      maxWidth: 620,
      child: StatefulBuilder(
        builder: (ctx, setModalState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          final isCopied = _copiedId == res.id;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                res.summary,
                style: EduxText.body(
                  fontSize: 13.5,
                  height: 1.5,
                  color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(16),
                  color: isDark
                      ? EduxColors.slate950.withOpacity(0.85)
                      : EduxColors.sky50.withOpacity(0.90),
                  border: Border.all(
                    color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky200,
                  ),
                ),
                child: SelectableText(
                  res.content,
                  style: EduxText.body(
                    fontSize: 13.5,
                    height: 1.6,
                    color: isDark ? EduxColors.slate100 : EduxColors.slate900,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'Contributed by ${res.uploadedBy}${res.fileName != null ? ' · Attachment: ${res.fileName}' : ''}',
                style: EduxText.body(
                  fontSize: 11.5,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  EduxSecondaryButton(
                    onPressed: () async {
                      await Clipboard.setData(ClipboardData(text: '${res.title}\n\n${res.content}'));
                      setState(() => _copiedId = res.id);
                      setModalState(() {});
                    },
                    icon: isCopied ? Icons.check_rounded : Icons.copy_rounded,
                    label: isCopied ? 'Copied' : 'Copy Notes',
                  ),
                  const SizedBox(width: 10),
                  EduxPrimaryButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    label: 'Done',
                  ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }

  void _addBookmark() {
    final t = _linkTitleCtrl.text.trim();
    final u = _linkUrlCtrl.text.trim();
    if (t.isEmpty || u.isEmpty) {
      setState(() => _linkError = 'Provide both a title and a valid study URL.');
      return;
    }
    final safe = sanitizeSafeHttpUrl(u);
    if (safe == null) {
      setState(() => _linkError = 'Please enter a valid http:// or https:// URL.');
      return;
    }
    widget.onAddBookmark(StudyBookmark(
      id: 'bm-${DateTime.now().millisecondsSinceEpoch}',
      title: t,
      url: safe,
      subject: _linkSubject,
      platform: _linkPlatform,
      createdAt: DateTime.now().toIso8601String(),
    ));
    _linkTitleCtrl.clear();
    _linkUrlCtrl.clear();
    setState(() => _linkError = '');
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final base = _level == StudyLevel.ol ? olSubjects : alSubjects;
    final selectedSet = widget.selectedSubjectIds.toSet();
    final mine = selectedSet.isEmpty
        ? <SubjectDefinition>[]
        : base.where((s) => selectedSet.contains(s.id)).toList();
    final others = selectedSet.isEmpty
        ? <SubjectDefinition>[]
        : base.where((s) => !selectedSet.contains(s.id)).toList();
    final orderedSubjects = selectedSet.isEmpty ? base : [...mine, ...others];
    final displayedSubjects = mine.isEmpty
        ? base
        : (_showAllSubjects ? orderedSubjects : mine);

    final q = _searchCtrl.text.trim().toLowerCase();
    final filteredResources = (_category == ResourceCategory.papers &&
            _selectedSubject != null &&
            q.isEmpty)
        ? filterSubjectPapersByMode(
            widget.resources,
            _level,
            _selectedSubject!.id,
            _paperMode,
            _selectedTermSlot,
          )
        : widget.resources.where((item) {
            if (item.level != _level) return false;
            if (item.category != _category) return false;
            if (_selectedSubject != null && item.subjectId != _selectedSubject!.id) return false;
            if (q.isNotEmpty) {
              final gradeTermLabel = (item.grade != null && item.term != null)
                  ? 'grade ${item.grade} ${formatTermLabel(item.term!)}'.toLowerCase()
                  : '';
              return item.title.toLowerCase().contains(q) ||
                  item.subjectName.toLowerCase().contains(q) ||
                  item.summary.toLowerCase().contains(q) ||
                  item.uploadedBy.toLowerCase().contains(q) ||
                  item.fileType.toLowerCase().contains(q) ||
                  gradeTermLabel.contains(q);
            }
            return true;
          }).toList();

    final filteredBookmarks = q.isEmpty
        ? widget.bookmarks
        : widget.bookmarks.where((bm) {
            return bm.title.toLowerCase().contains(q) ||
                bm.subject.toLowerCase().contains(q) ||
                bm.platform.toLowerCase().contains(q);
          }).toList();

    final defaultTermGrades = getDefaultTermTestGrades(widget.userAge, _level);
    final additionalTermGrades = getAdditionalTermTestGrades(defaultTermGrades);
    final visibleTermGrades = _showMoreGrades
        ? [...defaultTermGrades, ...additionalTermGrades]
        : defaultTermGrades;
    final ageDerivedGrade = widget.userAge != null ? inferSchoolGradeFromAge(widget.userAge) : null;
    final showExamSelector = shouldShowExamModeSelector(widget.userAge, _level) || _paperMode == PaperMode.exam;

    final inTermOverview = !_showLinksPanel &&
        _selectedSubject != null &&
        _category == ResourceCategory.papers &&
        _paperMode == PaperMode.term &&
        _selectedTermSlot == null &&
        q.isEmpty;

    final showResourceList = !_showLinksPanel &&
        (q.isNotEmpty ||
            (_selectedSubject != null &&
                (_category == ResourceCategory.notes ||
                    _paperMode == PaperMode.exam ||
                    _selectedTermSlot != null)));

    final safeLinkSubject =
        ['General', ...orderedSubjects.map((s) => s.name)].contains(_linkSubject)
            ? _linkSubject
            : 'General';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_selectedSubject == null || _showLinksPanel)
          GlassSurface(
            borderRadius: 24,
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _level == StudyLevel.ol
                                  ? 'G.C.E. Ordinary Level'
                                  : 'G.C.E. Advanced Level',
                              style: EduxText.body(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                              ),
                            ),
                            Text(
                              _showLinksPanel ? 'Saved Study Links' : 'Studies Library',
                              style: EduxText.display(
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                                color: isDark ? Colors.white : EduxColors.slate900,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(width: 12),
                        EduxSegmentedControl<StudyLevel>(
                          value: _level,
                          options: const [
                            EduxSegmentOption(value: StudyLevel.ol, label: 'O/L'),
                            EduxSegmentOption(value: StudyLevel.al, label: 'A/L'),
                          ],
                          onChanged: _switchLevel,
                        ),
                      ],
                    ),
                    EduxSegmentedControl<String>(
                      value: _showLinksPanel
                          ? 'links'
                          : (_category == ResourceCategory.notes ? 'notes' : 'papers'),
                      options: [
                        const EduxSegmentOption(
                          value: 'notes',
                          label: 'Notes',
                          icon: Icons.menu_book_rounded,
                        ),
                        const EduxSegmentOption(
                          value: 'papers',
                          label: 'Papers',
                          icon: Icons.description_outlined,
                        ),
                        EduxSegmentOption(
                          value: 'links',
                          label: 'Links',
                          icon: Icons.bookmark_outline_rounded,
                          badge: widget.bookmarks.isNotEmpty ? '${widget.bookmarks.length}' : null,
                        ),
                      ],
                      onChanged: (v) {
                        setState(() {
                          if (v == 'links') {
                            _showLinksPanel = true;
                          } else {
                            _showLinksPanel = false;
                            _category =
                                v == 'papers' ? ResourceCategory.papers : ResourceCategory.notes;
                            _selectedTermSlot = null;
                          }
                        });
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    if (_showLinksPanel) ...[
                      EduxSecondaryButton(
                        onPressed: () => setState(() {
                          _showLinksPanel = false;
                          _selectedSubject = null;
                          _selectedTermSlot = null;
                        }),
                        icon: Icons.arrow_back_rounded,
                        label: 'Back',
                        height: 46,
                      ),
                      const SizedBox(width: 8),
                    ],
                    Expanded(
                      child: TextField(
                        controller: _searchCtrl,
                        onChanged: (_) => setState(() {}),
                        decoration: InputDecoration(
                          hintText: _showLinksPanel
                              ? 'Search saved lecture links or portals...'
                              : 'Search ${_category == ResourceCategory.notes ? 'study notes' : 'past papers'} across subjects...',
                          prefixIcon: const Icon(Icons.search_rounded, size: 18),
                          suffixIcon: q.isNotEmpty
                              ? IconButton(
                                  onPressed: () {
                                    _searchCtrl.clear();
                                    setState(() {});
                                  },
                                  icon: const Icon(Icons.close_rounded, size: 17),
                                )
                              : null,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          )
        else
          // Streamlined breadcrumb header — NO top Upload CTA (Upload sits below the list)
          GlassSurface(
            borderRadius: 20,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 12,
              runSpacing: 10,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    EduxSecondaryButton(
                      onPressed: () {
                        if (_category == ResourceCategory.papers &&
                            _paperMode == PaperMode.term &&
                            _selectedTermSlot != null &&
                            q.isEmpty) {
                          setState(() => _selectedTermSlot = null);
                        } else {
                          _searchCtrl.clear();
                          setState(() {
                            _selectedSubject = null;
                            _selectedTermSlot = null;
                            _paperMode = PaperMode.term;
                          });
                        }
                      },
                      icon: Icons.arrow_back_rounded,
                      label: (_category == ResourceCategory.papers &&
                              _paperMode == PaperMode.term &&
                              _selectedTermSlot != null &&
                              q.isEmpty)
                          ? 'Term Tests'
                          : 'All Subjects',
                      height: 38,
                    ),
                    const SizedBox(width: 12),
                    Flexible(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _selectedSubject!.name,
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.display(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color: isDark ? Colors.white : EduxColors.slate900,
                            ),
                          ),
                          Text(
                            _category == ResourceCategory.notes
                                ? 'Study Notes · ${_selectedSubject!.code}'
                                : _paperMode == PaperMode.term
                                    ? (_selectedTermSlot != null
                                        ? 'Grade ${_selectedTermSlot!.grade} · ${formatTermLabel(_selectedTermSlot!.term)}'
                                        : 'Term Test Papers · ${_selectedSubject!.code}')
                                    : '${_level == StudyLevel.ol ? 'G.C.E. O/L Papers' : 'G.C.E. A/L Exam Papers'} · ${_selectedSubject!.code}',
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.mono(
                              fontSize: 11,
                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                EduxSegmentedControl<ResourceCategory>(
                  value: _category,
                  options: const [
                    EduxSegmentOption(
                      value: ResourceCategory.notes,
                      label: 'Notes',
                      icon: Icons.menu_book_rounded,
                    ),
                    EduxSegmentOption(
                      value: ResourceCategory.papers,
                      label: 'Papers',
                      icon: Icons.description_outlined,
                    ),
                  ],
                  onChanged: (nextCat) {
                    setState(() {
                      _category = nextCat;
                      _selectedTermSlot = null;
                      _paperMode = PaperMode.term;
                    });
                  },
                ),
              ],
            ),
          ),

        const SizedBox(height: 16),

        if (_showLinksPanel)
          GlassSurface(
            borderRadius: 24,
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Saved Study Links & Bookmarks',
                  style: EduxText.display(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? Colors.white : EduxColors.slate900,
                  ),
                ),
                const SizedBox(height: 12),
                LayoutBuilder(
                  builder: (context, c) {
                    final wide = c.maxWidth >= 600;
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (wide)
                          Row(
                            children: [
                              Expanded(
                                child: TextField(
                                  controller: _linkTitleCtrl,
                                  decoration: const InputDecoration(labelText: 'Title'),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: TextField(
                                  controller: _linkUrlCtrl,
                                  decoration: const InputDecoration(labelText: 'https://...'),
                                ),
                              ),
                            ],
                          )
                        else ...[
                          TextField(
                            controller: _linkTitleCtrl,
                            decoration: const InputDecoration(labelText: 'Title'),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _linkUrlCtrl,
                            decoration: const InputDecoration(labelText: 'https://...'),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            EduxDropdown<String>(
                              value: safeLinkSubject,
                              items: ['General', ...orderedSubjects.map((s) => s.name)]
                                  .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) setState(() => _linkSubject = v);
                              },
                            ),
                            EduxDropdown<String>(
                              value: _linkPlatform,
                              items: const ['YouTube', 'Drive PDF', 'Article', 'Other']
                                  .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                                  .toList(),
                              onChanged: (v) {
                                if (v != null) setState(() => _linkPlatform = v);
                              },
                            ),
                            EduxPrimaryButton(
                              onPressed: _addBookmark,
                              icon: Icons.add_rounded,
                              label: 'Save Link',
                            ),
                          ],
                        ),
                      ],
                    );
                  },
                ),
                if (_linkError.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    _linkError,
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                if (filteredBookmarks.isEmpty)
                  Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      'No saved study links yet. Add a lecture video or Drive link above.',
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 13,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                  )
                else
                  ...filteredBookmarks.map(
                    (bm) => Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(16),
                        color: isDark
                            ? EduxColors.slate900.withOpacity(0.68)
                            : Colors.white.withOpacity(0.92),
                        border: Border.all(
                          color: isDark ? Colors.white.withOpacity(0.10) : EduxColors.sky100,
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 38,
                            height: 38,
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(11),
                              color: isDark
                                  ? EduxColors.sky500.withOpacity(0.18)
                                  : EduxColors.sky50,
                            ),
                            child: Icon(
                              Icons.link_rounded,
                              size: 18,
                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  bm.title,
                                  overflow: TextOverflow.ellipsis,
                                  style: EduxText.body(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w700,
                                    color: isDark ? Colors.white : EduxColors.slate900,
                                  ),
                                ),
                                Text(
                                  '${bm.subject} · ${bm.platform}',
                                  style: EduxText.body(
                                    fontSize: 11.5,
                                    color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            onPressed: () {
                              final uri = Uri.tryParse(bm.url);
                              if (uri != null) {
                                launchUrl(uri, mode: LaunchMode.externalApplication);
                              }
                            },
                            icon: Icon(
                              Icons.open_in_new_rounded,
                              size: 18,
                              color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                            ),
                          ),
                          IconButton(
                            onPressed: () => widget.onDeleteBookmark(bm.id),
                            icon: Icon(
                              Icons.delete_outline_rounded,
                              size: 18,
                              color: isDark ? EduxColors.rose400 : EduxColors.rose600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          )
        else ...[
          if (_selectedSubject == null && q.isEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(
                  child: Text(
                    'Your ${_category == ResourceCategory.notes ? 'Notes' : 'Past Papers'} Subjects (${displayedSubjects.length})',
                    overflow: TextOverflow.ellipsis,
                    style: EduxText.display(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                    ),
                  ),
                ),
                if (mine.isNotEmpty && others.isNotEmpty)
                  TextButton.icon(
                    onPressed: () => setState(() => _showAllSubjects = !_showAllSubjects),
                    icon: Icon(
                      _showAllSubjects ? Icons.expand_less_rounded : Icons.expand_more_rounded,
                      size: 17,
                    ),
                    label: Text(_showAllSubjects ? 'Show Less' : 'More Subjects (${others.length})'),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            LayoutBuilder(
              builder: (context, c) {
                final cols = c.maxWidth >= 820 ? 4 : c.maxWidth >= 560 ? 3 : 2;
                final w = (c.maxWidth - (cols - 1) * 12) / cols;
                return Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: displayedSubjects.map((sub) {
                    final activeCount = widget.resources
                        .where((r) =>
                            r.level == _level &&
                            r.category == _category &&
                            r.subjectId == sub.id)
                        .length;
                    final altCat = _category == ResourceCategory.notes
                        ? ResourceCategory.papers
                        : ResourceCategory.notes;
                    final altCount = widget.resources
                        .where((r) =>
                            r.level == _level &&
                            r.category == altCat &&
                            r.subjectId == sub.id)
                        .length;
                    return InkWell(
                      borderRadius: BorderRadius.circular(18),
                      onTap: () => setState(() {
                        _selectedSubject = sub;
                        _selectedTermSlot = null;
                        _paperMode = PaperMode.term;
                      }),
                      child: SizedBox(
                        width: w,
                        child: GlassSurface(
                          borderRadius: 18,
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text(
                                    sub.code,
                                    style: EduxText.mono(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                    ),
                                  ),
                                  Text(
                                    '$activeCount ${_category == ResourceCategory.notes ? 'notes' : 'papers'}',
                                    style: EduxText.mono(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                sub.name,
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.display(
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '$altCount ${altCat == ResourceCategory.notes ? 'notes' : 'papers'} also available',
                                style: EduxText.body(
                                  fontSize: 11,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                );
              },
            ),
          ],

          // Term Test vs Exam Mode Selector (inside a selected subject's Papers tab)
          if (_selectedSubject != null &&
              _category == ResourceCategory.papers &&
              q.isEmpty &&
              showExamSelector &&
              _selectedTermSlot == null) ...[
            Center(
              child: EduxSegmentedControl<PaperMode>(
                expand: true,
                value: _paperMode,
                options: [
                  const EduxSegmentOption(
                    value: PaperMode.term,
                    label: 'Term Test',
                    icon: Icons.school_outlined,
                  ),
                  EduxSegmentOption(
                    value: PaperMode.exam,
                    label: _level == StudyLevel.ol ? 'O/L Paper' : 'A/L Exam',
                    icon: Icons.assignment_outlined,
                  ),
                ],
                onChanged: (nextMode) {
                  setState(() {
                    _paperMode = nextMode;
                    _selectedTermSlot = null;
                  });
                },
              ),
            ),
            const SizedBox(height: 14),
          ],

          // Term Test Grades & Clickable 1st/2nd/3rd Term Slots
          if (inTermOverview) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(
                  child: Text(
                    'Term Test Papers (${visibleTermGrades.length} ${visibleTermGrades.length == 1 ? 'Grade' : 'Grades'})',
                    overflow: TextOverflow.ellipsis,
                    style: EduxText.display(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                    ),
                  ),
                ),
                TextButton.icon(
                  onPressed: () => setState(() => _showMoreGrades = !_showMoreGrades),
                  icon: Icon(
                    _showMoreGrades ? Icons.expand_less_rounded : Icons.expand_more_rounded,
                    size: 17,
                  ),
                  label: Text(
                    _showMoreGrades ? 'Show Less' : 'More Grades (${additionalTermGrades.length})',
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ...visibleTermGrades.map((grade) {
              final isYourGrade = ageDerivedGrade != null
                  ? grade == ageDerivedGrade
                  : defaultTermGrades.contains(grade);
              return Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: GlassSurface(
                  borderRadius: 20,
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Wrap(
                        alignment: WrapAlignment.spaceBetween,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'Grade $grade',
                                style: EduxText.display(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? Colors.white : EduxColors.slate900,
                                ),
                              ),
                              if (isYourGrade) ...[
                                const SizedBox(width: 8),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(8),
                                    color: isDark
                                        ? EduxColors.sky500.withOpacity(0.18)
                                        : EduxColors.sky50,
                                    border: Border.all(
                                      color: isDark
                                          ? EduxColors.sky400.withOpacity(0.35)
                                          : EduxColors.sky200,
                                    ),
                                  ),
                                  child: Text(
                                    'Your Grade',
                                    style: EduxText.mono(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                      color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                          if (_level == StudyLevel.ol && grade == 11)
                            TextButton(
                              onPressed: () {
                                setState(() {
                                  _paperMode = PaperMode.exam;
                                  _selectedTermSlot = null;
                                });
                              },
                              child: const Text('View O/L Papers →'),
                            ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      LayoutBuilder(
                        builder: (context, c) {
                          final slotCols = c.maxWidth >= 520 ? 3 : 1;
                          final slotW = slotCols == 3
                              ? (c.maxWidth - 20) / 3
                              : c.maxWidth;
                          return Wrap(
                            spacing: 10,
                            runSpacing: 10,
                            children: termNumbers.map((termNum) {
                              final count = filterResourcesByTermSlot(
                                widget.resources,
                                _level,
                                _selectedSubject!.id,
                                grade,
                                termNum,
                              ).length;
                              return InkWell(
                                borderRadius: BorderRadius.circular(14),
                                onTap: () {
                                  setState(() {
                                    _selectedTermSlot = TermSlotSelection(
                                      grade: grade,
                                      term: termNum,
                                    );
                                  });
                                },
                                child: Container(
                                  width: slotW,
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(14),
                                    color: isDark
                                        ? EduxColors.slate950.withOpacity(0.65)
                                        : Colors.white.withOpacity(0.92),
                                    border: Border.all(
                                      color: isDark
                                          ? Colors.white.withOpacity(0.12)
                                          : EduxColors.sky200,
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            formatTermLabel(termNum),
                                            style: EduxText.display(
                                              fontSize: 13.5,
                                              fontWeight: FontWeight.w800,
                                              color: isDark ? Colors.white : EduxColors.slate900,
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '$count ${count == 1 ? 'paper' : 'papers'}',
                                            style: EduxText.mono(
                                              fontSize: 11,
                                              color: isDark
                                                  ? EduxColors.sky300
                                                  : EduxColors.sky700,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Icon(
                                        Icons.chevron_right_rounded,
                                        size: 18,
                                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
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
                ),
              );
            }),
          ],

          // Filtered Resources List + Upload CTA BELOW list
          if (showResourceList) ...[
            if (filteredResources.isEmpty)
              GlassSurface(
                borderRadius: 20,
                padding: const EdgeInsets.all(28),
                child: Column(
                  children: [
                    Text(
                      _selectedTermSlot != null
                          ? 'No Grade ${_selectedTermSlot!.grade} ${formatTermLabel(_selectedTermSlot!.term)} papers yet.'
                          : 'No ${_category == ResourceCategory.notes ? 'study notes' : 'past papers'} found here yet.',
                      textAlign: TextAlign.center,
                      style: EduxText.display(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w700,
                        color: isDark ? Colors.white : EduxColors.slate900,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Be the first scholar to upload a structured note or paper to this section.',
                      textAlign: TextAlign.center,
                      style: EduxText.body(
                        fontSize: 12.5,
                        color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                      ),
                    ),
                    const SizedBox(height: 14),
                    EduxPrimaryButton(
                      onPressed: () => _openUploadModal(
                        displayedSubjects.first,
                        presetSlot: _selectedTermSlot,
                      ),
                      icon: Icons.add_rounded,
                      label: _uploadActionLabel(),
                    ),
                  ],
                ),
              )
            else ...[
              ...filteredResources.map((item) {
                final isOwner = item.ownerId == widget.currentUserId;
                final dateStr = DateTime.tryParse(item.createdAt) != null
                    ? DateFormat.yMMMd().format(DateTime.parse(item.createdAt))
                    : '';
                final slotMeta = (item.grade != null && item.term != null)
                    ? ' · Grade ${item.grade} · ${formatTermLabel(item.term!)}'
                    : '';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: GlassSurface(
                    borderRadius: 20,
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                '${item.subjectName} · ${item.fileType}$slotMeta',
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.body(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              dateStr,
                              style: EduxText.mono(
                                fontSize: 11,
                                color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          item.title,
                          style: EduxText.display(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: isDark ? Colors.white : EduxColors.slate900,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          item.summary,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: EduxText.body(
                            fontSize: 13,
                            color: isDark ? EduxColors.slate300 : EduxColors.slate600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                'Shared by ${item.uploadedBy}',
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.body(
                                  fontSize: 12,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                            ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (isOwner && !item.id.startsWith('res-'))
                                  _confirmDeleteId == item.id
                                      ? Row(
                                          children: [
                                            TextButton(
                                              onPressed: () {
                                                widget.onDeleteResource(item.id);
                                                setState(() => _confirmDeleteId = null);
                                              },
                                              child: Text(
                                                'Confirm',
                                                style: TextStyle(
                                                  color: isDark
                                                      ? EduxColors.rose400
                                                      : EduxColors.rose600,
                                                ),
                                              ),
                                            ),
                                            TextButton(
                                              onPressed: () =>
                                                  setState(() => _confirmDeleteId = null),
                                              child: const Text('Cancel'),
                                            ),
                                          ],
                                        )
                                      : IconButton(
                                          onPressed: () =>
                                              setState(() => _confirmDeleteId = item.id),
                                          icon: const Icon(Icons.delete_outline_rounded, size: 18),
                                        ),
                                const SizedBox(width: 6),
                                EduxPrimaryButton(
                                  onPressed: () => _openReader(item),
                                  label: 'Read Material',
                                  height: 40,
                                ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),
              const SizedBox(height: 4),
              InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: () => _openUploadModal(
                  displayedSubjects.first,
                  presetSlot: _selectedTermSlot,
                ),
                child: DashedBorderBox(
                  color: isDark
                      ? EduxColors.sky400.withOpacity(0.45)
                      : EduxColors.sky300,
                  borderRadius: 18,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                    alignment: Alignment.center,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          Icons.add_rounded,
                          size: 18,
                          color: isDark ? EduxColors.sky300 : EduxColors.sky700,
                        ),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            _uploadActionLabel(),
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.body(
                              fontSize: 13.5,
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
            ],
          ],
        ],
      ],
    );
  }
}
