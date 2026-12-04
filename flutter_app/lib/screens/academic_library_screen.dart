import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/seed_data.dart';
import '../models/edux_models.dart';
import '../services/api_client.dart';
import '../services/edux_firestore_service.dart';
import '../services/resource_downloader.dart';
import '../theme/edux_theme.dart';
import '../utils/responsive.dart';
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
  final bool isAdmin;
  final Future<void> Function(StudyResource) onAddResource;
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
    this.isAdmin = false,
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
  String? _downloadingId;
  final Map<String, String> _downloadedPaths = {};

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
    final allPool = _level == StudyLevel.ol ? olSubjects : alSubjects;
    var selectedSubjectId = (_selectedSubject ?? fallbackSubject).id;
    var selectedCategory = _category;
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
    Uint8List? pickedBytes;
    var isUploading = false;
    var error = '';

    EduxGlassDialog.show<void>(
      context,
      title: 'Upload Study Note or Paper',
      subtitle: _level == StudyLevel.ol ? 'G.C.E. Ordinary Level' : 'G.C.E. Advanced Level',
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
              LayoutBuilder(
                builder: (context, lc) {
                  final subjectDrop = EduxDropdown<String>(
                    value: allPool.any((s) => s.id == selectedSubjectId)
                        ? selectedSubjectId
                        : allPool.first.id,
                    isExpanded: true,
                    items: allPool
                        .map((s) => DropdownMenuItem(value: s.id, child: Text(s.name)))
                        .toList(),
                    onChanged: isUploading
                        ? (_) {}
                        : (v) {
                            if (v != null) setModalState(() => selectedSubjectId = v);
                          },
                  );
                  final catDrop = EduxDropdown<ResourceCategory>(
                    value: selectedCategory,
                    isExpanded: true,
                    items: const [
                      DropdownMenuItem(
                        value: ResourceCategory.notes,
                        child: Text('Study Notes'),
                      ),
                      DropdownMenuItem(
                        value: ResourceCategory.papers,
                        child: Text('Papers'),
                      ),
                    ],
                    onChanged: isUploading
                        ? (_) {}
                        : (v) {
                            if (v == null) return;
                            setModalState(() {
                              selectedCategory = v;
                              if (v == ResourceCategory.papers &&
                                  (fileType == 'PDF Note' || fileType == 'Formula Sheet')) {
                                fileType = 'Past Paper';
                              } else if (v == ResourceCategory.notes &&
                                  (fileType == 'Past Paper' || fileType == 'Term Test')) {
                                fileType = 'PDF Note';
                              }
                            });
                          },
                  );
                  if (lc.maxWidth < 360) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        subjectDrop,
                        const SizedBox(height: 10),
                        catDrop,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(child: subjectDrop),
                      const SizedBox(width: 10),
                      Expanded(child: catDrop),
                    ],
                  );
                },
              ),
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                enabled: !isUploading,
                decoration: InputDecoration(
                  labelText: 'Resource Title',
                  hintText: fileType == 'Term Test'
                      ? 'e.g., Grade $selectedGrade ${formatTermLabel(selectedTerm)} Western Province Paper'
                      : 'e.g., Electrostatics Summary',
                ),
              ),
              const SizedBox(height: 12),
              LayoutBuilder(
                builder: (context, lc) {
                  final typeDrop = EduxDropdown<String>(
                    value: fileType,
                    isExpanded: true,
                    items: const [
                      'PDF Note',
                      'Past Paper',
                      'Term Test',
                      'Formula Sheet',
                      'Uploaded File',
                    ].map((t) => DropdownMenuItem(value: t, child: Text(t))).toList(),
                    onChanged: isUploading
                        ? (_) {}
                        : (v) {
                            if (v == null) return;
                            setModalState(() {
                              fileType = v;
                              if (v == 'Past Paper' || v == 'Term Test') {
                                selectedCategory = ResourceCategory.papers;
                              } else if (v == 'PDF Note' || v == 'Formula Sheet') {
                                selectedCategory = ResourceCategory.notes;
                              }
                            });
                          },
                  );
                  final attachBtn = InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: isUploading
                        ? null
                        : () async {
                            final picked = await openFile();
                            if (picked == null) return;
                            if (!RegExp(
                              r'\.(pdf|png|jpg|jpeg|webp|txt|md|csv|doc|docx)$',
                              caseSensitive: false,
                            ).hasMatch(picked.name)) {
                              setModalState(() {
                                error =
                                    'Allowed formats: PDF, PNG, JPG, WEBP, TXT, MD, CSV, DOC, DOCX.';
                                fileName = '';
                                pickedBytes = null;
                              });
                              return;
                            }
                            final bytes = await picked.readAsBytes();
                            if (bytes.isEmpty || bytes.length > 25 * 1024 * 1024) {
                              setModalState(() {
                                error = 'Study file must be between 1 byte and 25 MB.';
                                fileName = '';
                                pickedBytes = null;
                              });
                              return;
                            }
                            setModalState(() {
                              error = '';
                              pickedBytes = bytes;
                              fileName = picked.name;
                              if (titleCtrl.text.trim().isEmpty) {
                                titleCtrl.text =
                                    picked.name.replaceAll(RegExp(r'\.[^/.]+$'), '');
                              }
                              if (RegExp(r'\.(txt|md|csv)$', caseSensitive: false)
                                  .hasMatch(picked.name)) {
                                final decoded = utf8.decode(bytes, allowMalformed: true);
                                contentCtrl.text =
                                    decoded.substring(0, math.min(6000, decoded.length));
                              } else if (contentCtrl.text.trim().isEmpty) {
                                contentCtrl.text =
                                    'Attached file: ${picked.name} (${(bytes.length / 1024).round().clamp(1, 99999)} KB).\n\nAdd key notes or formulas here.';
                              }
                            });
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
                                fileName.isEmpty ? 'Attach PDF / File' : fileName,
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
                  );
                  if (lc.maxWidth < 360) {
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        typeDrop,
                        const SizedBox(height: 10),
                        attachBtn,
                      ],
                    );
                  }
                  return Row(
                    children: [
                      Expanded(child: typeDrop),
                      const SizedBox(width: 10),
                      Expanded(child: attachBtn),
                    ],
                  );
                },
              ),
              if (selectedCategory == ResourceCategory.papers && fileType == 'Term Test') ...[
                const SizedBox(height: 12),
                LayoutBuilder(
                  builder: (context, lc) {
                    final gradeDrop = EduxDropdown<int>(
                      value: selectedGrade,
                      isExpanded: true,
                      items: allSchoolGrades
                          .map((g) => DropdownMenuItem(value: g, child: Text('Grade $g')))
                          .toList(),
                      onChanged: isUploading
                          ? (_) {}
                          : (v) {
                              if (v != null) setModalState(() => selectedGrade = v);
                            },
                    );
                    final termDrop = EduxDropdown<int>(
                      value: selectedTerm,
                      isExpanded: true,
                      items: termNumbers
                          .map((t) => DropdownMenuItem(value: t, child: Text(formatTermLabel(t))))
                          .toList(),
                      onChanged: isUploading
                          ? (_) {}
                          : (v) {
                              if (v != null) setModalState(() => selectedTerm = v);
                            },
                    );
                    if (lc.maxWidth < 340) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          gradeDrop,
                          const SizedBox(height: 10),
                          termDrop,
                        ],
                      );
                    }
                    return Row(
                      children: [
                        Expanded(child: gradeDrop),
                        const SizedBox(width: 10),
                        Expanded(child: termDrop),
                      ],
                    );
                  },
                ),
              ],
              const SizedBox(height: 12),
              TextField(
                controller: summaryCtrl,
                enabled: !isUploading,
                decoration: const InputDecoration(
                  labelText: 'Short Summary',
                  hintText: 'Key syllabus topics covered...',
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: contentCtrl,
                enabled: !isUploading,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Study Content / Key Equations',
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: Wrap(
                  alignment: WrapAlignment.end,
                  spacing: 10,
                  runSpacing: 8,
                  children: [
                    EduxSecondaryButton(
                      onPressed: isUploading ? null : () => Navigator.of(ctx).pop(),
                      label: 'Cancel',
                    ),
                  EduxPrimaryButton(
                    onPressed: isUploading
                        ? null
                        : () async {
                            if (titleCtrl.text.trim().isEmpty) {
                              setModalState(() => error = 'Please enter a resource title.');
                              return;
                            }
                            if (summaryCtrl.text.trim().isEmpty &&
                                contentCtrl.text.trim().isEmpty &&
                                pickedBytes == null) {
                              setModalState(
                                () => error = 'Please enter a summary, study content, or attach a file.',
                              );
                              return;
                            }

                            setModalState(() {
                              isUploading = true;
                              error = '';
                            });

                            String? uploadedKey;
                            try {
                              final targetSubject = allPool.firstWhere(
                                (s) => s.id == selectedSubjectId,
                                orElse: () => fallbackSubject,
                              );
                              final cleanTitle = sanitizeBoundedText(
                                titleCtrl.text,
                                BlueprintLimits.maxResourceTitleLength,
                              );
                              var rawBody = sanitizeBoundedText(
                                contentCtrl.text.trim().isNotEmpty
                                    ? contentCtrl.text.trim()
                                    : (summaryCtrl.text.trim().isNotEmpty
                                        ? summaryCtrl.text.trim()
                                        : 'Attached study material: $fileName'),
                                BlueprintLimits.maxResourceContentLength - 320,
                              );
                              var storedFileName = fileName.isNotEmpty
                                  ? sanitizeBoundedText(fileName, BlueprintLimits.maxFileNameLength)
                                  : null;

                              if (pickedBytes != null && fileName.isNotEmpty) {
                                final uploaded = await EduxApiClient.uploadResourceFile(
                                  pickedBytes!,
                                  fileName,
                                );
                                uploadedKey = uploaded.fileKey;
                                storedFileName = sanitizeBoundedText(
                                  uploaded.fileName,
                                  BlueprintLimits.maxFileNameLength,
                                );
                                rawBody = EduxFirestoreService.attachResourceMarker(
                                  rawBody,
                                  uploaded.fileKey,
                                );
                              }

                              final cleanContent = sanitizeBoundedText(
                                rawBody,
                                BlueprintLimits.maxResourceContentLength,
                              );
                              final strippedForSummary =
                                  EduxFirestoreService.stripResourceAttachmentMarker(cleanContent);
                              final cleanSummary = sanitizeBoundedText(
                                summaryCtrl.text.trim().isNotEmpty
                                    ? summaryCtrl.text.trim()
                                    : strippedForSummary.substring(
                                        0,
                                        strippedForSummary.length.clamp(0, 140),
                                      ),
                                BlueprintLimits.maxResourceSummaryLength,
                              );

                              final effectiveCategory =
                                  (fileType == 'Term Test' || fileType == 'Past Paper')
                                      ? ResourceCategory.papers
                                      : selectedCategory;
                              final isTermTest =
                                  effectiveCategory == ResourceCategory.papers &&
                                      fileType == 'Term Test';
                              final cleanGrade =
                                  isTermTest ? sanitizeGrade(selectedGrade) : null;
                              final cleanTerm =
                                  isTermTest ? sanitizeTerm(selectedTerm) : null;

                              await widget.onAddResource(StudyResource(
                                id: 'res_${DateTime.now().millisecondsSinceEpoch}',
                                level: _level,
                                subjectId: targetSubject.id,
                                subjectName: targetSubject.name,
                                category: effectiveCategory,
                                title: cleanTitle,
                                summary: cleanSummary,
                                content: cleanContent,
                                uploadedBy: 'Do at it Community',
                                ownerId: widget.currentUserId,
                                createdAt: DateTime.now().toIso8601String(),
                                fileType: fileType,
                                fileName: storedFileName,
                                grade: cleanGrade,
                                term: cleanTerm,
                              ));

                              if (ctx.mounted) Navigator.of(ctx).pop();
                              if (mounted) {
                                setState(() {
                                  _category = effectiveCategory;
                                  _selectedSubject = targetSubject;
                                  if (effectiveCategory == ResourceCategory.papers) {
                                    if (isTermTest && cleanGrade != null && cleanTerm != null) {
                                      _paperMode = PaperMode.term;
                                      _selectedTermSlot = TermSlotSelection(
                                        grade: cleanGrade,
                                        term: cleanTerm,
                                      );
                                    } else {
                                      _paperMode = PaperMode.exam;
                                      _selectedTermSlot = null;
                                    }
                                  }
                                });
                              }
                            } catch (err) {
                              if (uploadedKey != null) {
                                EduxApiClient.deleteResourceFile(uploadedKey).catchError((_) {});
                              }
                              if (ctx.mounted) {
                                setModalState(() {
                                  isUploading = false;
                                  error = err.toString().replaceFirst('Exception: ', '');
                                });
                              }
                            }
                          },
                    icon: isUploading ? Icons.hourglass_top_rounded : Icons.check_rounded,
                    label: isUploading ? 'Uploading...' : 'Publish',
                  ),
                ],
              ),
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

  Future<String?> _downloadResource(
    StudyResource res, {
    void Function(String msg)? onModalError,
  }) async {
    if (_downloadingId == res.id) return _downloadedPaths[res.id];

    final granted = await ResourceDownloader.ensureStorageAccess(context);
    if (!granted) {
      const deniedMsg =
          'Storage permission is required to save study files onto your device.';
      if (onModalError != null) {
        onModalError(deniedMsg);
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text(deniedMsg)),
        );
      }
      return null;
    }

    if (!mounted) return null;
    setState(() => _downloadingId = res.id);
    try {
      final fileKey = EduxFirestoreService.extractResourceAttachmentKey(res.content);
      Uint8List bytes;
      String targetFileName;
      String mimeType;

      if (fileKey != null && fileKey.isNotEmpty) {
        final resolved = await EduxApiClient.resolveResourceDownload(
          fileKey,
          res.fileName ?? '${res.title}.pdf',
        );
        bytes = resolved.bytes;
        targetFileName = resolved.fileName;
        mimeType = resolved.contentType;
      } else {
        final cleanBody = EduxFirestoreService.stripResourceAttachmentMarker(res.content);
        final textPayload = '${res.title}\n\n$cleanBody\n';
        final safeBase = (res.fileName ?? res.title)
            .replaceAll(RegExp(r'\.[^/.]+$'), '')
            .replaceAll(RegExp(r'[^a-zA-Z0-9._-]+'), '-')
            .replaceAll(RegExp(r'^-+|-+$'), '');
        targetFileName = '${safeBase.isEmpty ? 'study-material' : safeBase}.txt';
        bytes = Uint8List.fromList(utf8.encode(textPayload));
        mimeType = 'text/plain';
      }

      if (!mounted) return null;
      final saved = await ResourceDownloader.saveBytesToDevice(
        context: context,
        bytes: bytes,
        fileName: targetFileName,
        mimeType: mimeType,
      );
      if (saved.cancelled) return null;

      if (saved.filePath != null && saved.filePath!.isNotEmpty) {
        _downloadedPaths[res.id] = saved.filePath!;
      }

      if (mounted) {
        final messenger = ScaffoldMessenger.of(context);
        messenger.hideCurrentSnackBar();
        messenger.showSnackBar(
          SnackBar(
            content: Text('Saved ${saved.fileName} to ${saved.displayLocation}'),
            action: (saved.canOpenInApp && saved.filePath != null)
                ? SnackBarAction(
                    label: 'Open',
                    onPressed: () {
                      ResourceDownloader.openSavedFile(
                        saved.filePath!,
                        mimeType: mimeType,
                      );
                    },
                  )
                : null,
          ),
        );
      }
      return saved.filePath;
    } catch (err) {
      final msg = err.toString().replaceFirst('Exception: ', '');
      if (onModalError != null) {
        onModalError(msg);
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
      return null;
    } finally {
      if (mounted) setState(() => _downloadingId = null);
    }
  }

  void _openReader(StudyResource res) {
    final cleanContent = EduxFirestoreService.stripResourceAttachmentMarker(res.content);
    final hasAttachment = EduxFirestoreService.extractResourceAttachmentKey(res.content) != null;
    var modalDownloadError = '';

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
          final isDownloading = _downloadingId == res.id;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (modalDownloadError.isNotEmpty) ...[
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
                    modalDownloadError,
                    style: EduxText.body(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: isDark ? const Color(0xFFFECDD3) : const Color(0xFFBE123C),
                    ),
                  ),
                ),
              ],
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
                  cleanContent,
                  style: EduxText.body(
                    fontSize: 13.5,
                    height: 1.6,
                    color: isDark ? EduxColors.slate100 : EduxColors.slate900,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'Open Access Study Library${res.fileName != null ? ' · Attachment: ${res.fileName}' : ''}',
                style: EduxText.body(
                  fontSize: 11.5,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 16),
              Wrap(
                alignment: WrapAlignment.end,
                spacing: 10,
                runSpacing: 8,
                children: [
                  if (!kIsWeb && hasAttachment)
                    EduxPrimaryButton(
                      onPressed: isDownloading
                          ? null
                          : () async {
                              setModalState(() => modalDownloadError = '');
                              var path = _downloadedPaths[res.id];
                              if (path == null) {
                                path = await _downloadResource(
                                  res,
                                  onModalError: (msg) =>
                                      setModalState(() => modalDownloadError = msg),
                                );
                                if (ctx.mounted) setModalState(() {});
                              }
                              if (path != null) {
                                await ResourceDownloader.openSavedFile(path);
                              }
                            },
                      icon: isDownloading
                          ? Icons.hourglass_top_rounded
                          : Icons.picture_as_pdf_rounded,
                      label: isDownloading
                          ? 'Opening...'
                          : (_downloadedPaths[res.id] != null ? 'Open File' : 'View File'),
                    ),
                  EduxSecondaryButton(
                    onPressed: isDownloading
                        ? null
                        : () async {
                            setModalState(() => modalDownloadError = '');
                            await _downloadResource(
                              res,
                              onModalError: (msg) =>
                                  setModalState(() => modalDownloadError = msg),
                            );
                            if (ctx.mounted) setModalState(() {});
                          },
                    icon: isDownloading
                        ? Icons.hourglass_top_rounded
                        : Icons.download_rounded,
                    label: isDownloading
                        ? 'Downloading...'
                        : (hasAttachment ? 'Save to Device' : 'Save Note'),
                  ),
                  EduxSecondaryButton(
                    onPressed: () async {
                      await Clipboard.setData(
                        ClipboardData(text: '${res.title}\n\n$cleanContent'),
                      );
                      setState(() => _copiedId = res.id);
                      setModalState(() {});
                    },
                    icon: isCopied ? Icons.check_rounded : Icons.copy_rounded,
                    label: isCopied ? 'Copied' : 'Copy Notes',
                  ),
                  if (!kIsWeb && hasAttachment)
                    EduxSecondaryButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      label: 'Done',
                    )
                  else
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
    final screenW = MediaQuery.sizeOf(context).width;
    final cardPad = EduxResponsive.cardPadding(screenW);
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
            if (_selectedSubject != null) {
              if (item.category != _category) return false;
              if (item.subjectId != _selectedSubject!.id) return false;
            } else if (q.isEmpty && item.category != _category) {
              return false;
            }
            if (q.isNotEmpty) {
              final gradeTermLabel = (item.grade != null && item.term != null)
                  ? 'grade ${item.grade} ${formatTermLabel(item.term!)}'.toLowerCase()
                  : '';
              return item.title.toLowerCase().contains(q) ||
                  item.subjectName.toLowerCase().contains(q) ||
                  item.summary.toLowerCase().contains(q) ||
                  item.fileType.toLowerCase().contains(q) ||
                  (item.fileName ?? '').toLowerCase().contains(q) ||
                  gradeTermLabel.contains(q);
            }
            return true;
          }).toList();

    final communityHighlights = widget.resources
        .where((item) => item.level == _level && !item.id.startsWith('res-'))
        .take(12)
        .toList();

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
    final showExamSelector = shouldShowExamModeSelector(widget.userAge, _level) ||
        _paperMode == PaperMode.exam ||
        (_selectedSubject != null &&
            hasSubjectExamPapers(widget.resources, _level, _selectedSubject!.id));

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
            padding: EdgeInsets.all(cardPad),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 12,
                      runSpacing: 8,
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
                LayoutBuilder(
                  builder: (context, lc) {
                    final searchField = TextField(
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
                    );
                    final uploadBtn = EduxPrimaryButton(
                      onPressed: () => _openUploadModal(
                        displayedSubjects.first,
                        presetSlot: _selectedTermSlot,
                      ),
                      icon: Icons.upload_file_rounded,
                      label: _category == ResourceCategory.papers ? 'Upload Paper' : 'Upload Note',
                      fullWidth: lc.maxWidth < 340,
                      height: 46,
                    );
                    final backBtn = EduxSecondaryButton(
                      onPressed: () => setState(() {
                        _showLinksPanel = false;
                        _selectedSubject = null;
                        _selectedTermSlot = null;
                      }),
                      icon: Icons.arrow_back_rounded,
                      label: 'Back',
                      height: 46,
                    );

                    if (lc.maxWidth < 430) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          searchField,
                          if (_showLinksPanel || !_showLinksPanel) ...[
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                if (_showLinksPanel) backBtn,
                                if (!_showLinksPanel) uploadBtn,
                              ],
                            ),
                          ],
                        ],
                      );
                    }
                    return Row(
                      children: [
                        if (_showLinksPanel) ...[
                          backBtn,
                          const SizedBox(width: 8),
                        ],
                        Expanded(child: searchField),
                        if (!_showLinksPanel) ...[
                          const SizedBox(width: 8),
                          uploadBtn,
                        ],
                      ],
                    );
                  },
                ),
              ],
            ),
          )
        else
          GlassSurface(
            borderRadius: 20,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: LayoutBuilder(
              builder: (context, lc) {
                final backAndTitle = Row(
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
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _category == ResourceCategory.papers &&
                                    _paperMode == PaperMode.term &&
                                    _selectedTermSlot != null &&
                                    q.isEmpty
                                ? '${_selectedSubject!.name} · Grade ${_selectedTermSlot!.grade} · ${formatTermLabel(_selectedTermSlot!.term)}'
                                : '${_selectedSubject!.name} · ${_category == ResourceCategory.notes ? 'Notes' : 'Papers'}',
                            overflow: TextOverflow.ellipsis,
                            style: EduxText.display(
                              fontSize: 16.5,
                              fontWeight: FontWeight.w800,
                              color: isDark ? Colors.white : EduxColors.slate900,
                            ),
                          ),
                          Text(
                            _category == ResourceCategory.notes
                                ? 'Study Notes · ${_selectedSubject!.code}'
                                : _paperMode == PaperMode.term
                                    ? 'Term Test Papers · ${_selectedSubject!.code}'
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
                );
                final uploadBtn = EduxPrimaryButton(
                  onPressed: () => _openUploadModal(
                    _selectedSubject ?? displayedSubjects.first,
                    presetSlot: _selectedTermSlot,
                  ),
                  icon: Icons.upload_file_rounded,
                  label: _category == ResourceCategory.papers ? 'Upload Paper' : 'Upload Note',
                  fullWidth: lc.maxWidth < 340,
                  height: 38,
                );
                if (lc.maxWidth < 560) {
                  return Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      backAndTitle,
                      const SizedBox(height: 10),
                      Align(
                        alignment: Alignment.centerRight,
                        child: uploadBtn,
                      ),
                    ],
                  );
                }
                return Row(
                  children: [
                    Expanded(child: backAndTitle),
                    const SizedBox(width: 12),
                    uploadBtn,
                  ],
                );
              },
            ),
          ),

        const SizedBox(height: 16),

        if (_showLinksPanel)
          GlassSurface(
            borderRadius: 24,
            padding: EdgeInsets.all(cardPad),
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
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 240),
                              child: EduxDropdown<String>(
                                value: safeLinkSubject,
                                items: ['General', ...orderedSubjects.map((s) => s.name)]
                                    .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) setState(() => _linkSubject = v);
                                },
                              ),
                            ),
                            ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 200),
                              child: EduxDropdown<String>(
                                value: _linkPlatform,
                                items: const ['YouTube', 'Drive PDF', 'Article', 'Other']
                                    .map((p) => DropdownMenuItem(value: p, child: Text(p)))
                                    .toList(),
                                onChanged: (v) {
                                  if (v != null) setState(() => _linkPlatform = v);
                                },
                              ),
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
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 4,
              children: [
                Text(
                  'Your ${_category == ResourceCategory.notes ? 'Notes' : 'Past Papers'} Subjects (${displayedSubjects.length})',
                  style: EduxText.display(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: isDark ? EduxColors.slate200 : EduxColors.slate700,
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
                final cols = c.maxWidth >= 820
                    ? 4
                    : c.maxWidth >= 560
                        ? 3
                        : c.maxWidth >= 330
                            ? 2
                            : 1;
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
            if (communityHighlights.isNotEmpty) ...[
              const SizedBox(height: 20),
              Text(
                'Community Shared Notes & Papers (${communityHighlights.length})',
                style: EduxText.display(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: isDark ? EduxColors.slate200 : EduxColors.slate700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Open-access uploads shared across all ${_level == StudyLevel.al ? 'A/L' : 'O/L'} scholars for viewing and downloading.',
                style: EduxText.body(
                  fontSize: 12,
                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                ),
              ),
              const SizedBox(height: 10),
              ...communityHighlights.map((item) {
                final isOwner = item.ownerId == widget.currentUserId;
                final hasAttachment =
                    EduxFirestoreService.extractResourceAttachmentKey(item.content) != null;
                final isDownloading = _downloadingId == item.id;
                final dateStr = DateTime.tryParse(item.createdAt) != null
                    ? DateFormat.yMMMd().format(DateTime.parse(item.createdAt))
                    : '';
                final slotMeta = (item.grade != null && item.term != null)
                    ? ' · Grade ${item.grade} · ${formatTermLabel(item.term!)}'
                    : '';
                final catLabel =
                    item.category == ResourceCategory.papers ? 'Papers' : 'Notes';
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: GlassSurface(
                    borderRadius: 20,
                    padding: EdgeInsets.all(cardPad),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                '${item.subjectName} · $catLabel · ${item.fileType}$slotMeta',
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
                        Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            ConstrainedBox(
                              constraints: BoxConstraints(
                                maxWidth: math.max(160.0, screenW - 80),
                              ),
                              child: Text(
                                item.fileName ?? 'Open Study Library',
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.body(
                                  fontSize: 12,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                            ),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if ((isOwner || widget.isAdmin) && !item.id.startsWith('res-'))
                                  _confirmDeleteId == item.id
                                      ? Row(
                                          mainAxisSize: MainAxisSize.min,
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
                                EduxSecondaryButton(
                                  onPressed: isDownloading
                                      ? null
                                      : () => _downloadResource(item),
                                  icon: isDownloading
                                      ? Icons.hourglass_top_rounded
                                      : Icons.download_rounded,
                                  label: isDownloading
                                      ? 'Saving...'
                                      : (hasAttachment ? 'Download' : 'Save Note'),
                                  height: 40,
                                ),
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
            ],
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
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 4,
              children: [
                Text(
                  'Term Test Papers (${visibleTermGrades.length} ${visibleTermGrades.length == 1 ? 'Grade' : 'Grades'})',
                  style: EduxText.display(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: isDark ? EduxColors.slate200 : EduxColors.slate700,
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
                  padding: EdgeInsets.all(cardPad),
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
                final hasAttachment =
                    EduxFirestoreService.extractResourceAttachmentKey(item.content) != null;
                final isDownloading = _downloadingId == item.id;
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
                    padding: EdgeInsets.all(cardPad),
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
                        Wrap(
                          alignment: WrapAlignment.spaceBetween,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            ConstrainedBox(
                              constraints: BoxConstraints(
                                maxWidth: math.max(160.0, screenW - 80),
                              ),
                              child: Text(
                                item.fileName ?? 'Open Study Library',
                                overflow: TextOverflow.ellipsis,
                                style: EduxText.body(
                                  fontSize: 12,
                                  color: isDark ? EduxColors.slate400 : EduxColors.slate500,
                                ),
                              ),
                            ),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                if ((isOwner || widget.isAdmin) && !item.id.startsWith('res-'))
                                  _confirmDeleteId == item.id
                                      ? Row(
                                          mainAxisSize: MainAxisSize.min,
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
                                EduxSecondaryButton(
                                  onPressed: isDownloading
                                      ? null
                                      : () => _downloadResource(item),
                                  icon: isDownloading
                                      ? Icons.hourglass_top_rounded
                                      : Icons.download_rounded,
                                  label: isDownloading
                                      ? 'Saving...'
                                      : (hasAttachment ? 'Download' : 'Save Note'),
                                  height: 40,
                                ),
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
