import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteResourceFile,
  downloadResourceFile,
  downloadTextResource,
  fetchResourceFileBlob,
  uploadResourceFile,
} from '../lib/apiClient';
import {
  attachResourceMarker,
  extractResourceAttachmentKey,
  stripResourceAttachmentMarker,
} from '../lib/cryptoVault';
import { BLUEPRINT_LIMITS, sanitizeBoundedText, sanitizeGrade, sanitizeSafeHttpUrl, sanitizeTerm } from '../lib/validation';
import { AL_SUBJECTS, OL_SUBJECTS, type SubjectDefinition } from '../data/seedData';
import { getCommunityResourcesForLevel } from '../utils/resourceMerge';
import {
  ALL_SCHOOL_GRADES,
  TERM_NUMBERS,
  filterResourcesByTermSlot,
  filterSubjectPapersByMode,
  formatTermLabel,
  getAdditionalTermTestGrades,
  getDefaultTermTestGrades,
  hasSubjectExamPapers,
  inferGradeForLevel,
  inferSchoolGradeFromAge,
  shouldShowExamModeSelector,
  type PaperMode,
  type TermSlotSelection,
} from '../utils/termTests';
import type { ResourceCategory, StudyBookmark, StudyLevel, StudyResource, TermNumber } from '../types/edux';

interface AcademicLibraryProps {
  initialLevel?: StudyLevel;
  initialSubjectId?: string | null;
  studentAge?: number;
  selectedSubjectIds?: string[];
  resources: StudyResource[];
  bookmarks?: StudyBookmark[];
  currentUserId: string;
  currentUserName?: string;
  isAdmin?: boolean;
  onAddResource: (resource: StudyResource) => void | Promise<void>;
  onDeleteResource: (id: string) => void;
  onAddBookmark?: (bookmark: StudyBookmark) => void;
  onDeleteBookmark?: (id: string) => void;
}

export const AcademicLibrary: React.FC<AcademicLibraryProps> = ({
  initialLevel = 'al',
  initialSubjectId = null,
  studentAge,
  selectedSubjectIds = [],
  resources,
  bookmarks = [],
  currentUserId,
  isAdmin = false,
  onAddResource,
  onDeleteResource,
  onAddBookmark,
  onDeleteBookmark,
}) => {
  const [level, setLevel] = useState<StudyLevel>(initialLevel);
  const [category, setCategory] = useState<ResourceCategory>('notes');
  const [showLinksPanel, setShowLinksPanel] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<SubjectDefinition | null>(() => {
    if (!initialSubjectId) return null;
    const pool = initialLevel === 'ol' ? OL_SUBJECTS : AL_SUBJECTS;
    return pool.find((s) => s.id === initialSubjectId) ?? null;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingResource, setViewingResource] = useState<StudyResource | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [showMoreGrades, setShowMoreGrades] = useState(false);
  const [paperMode, setPaperMode] = useState<PaperMode>('term');
  const [selectedTermSlot, setSelectedTermSlot] = useState<TermSlotSelection | null>(null);

  // Upload form states
  const [uploadSubjectId, setUploadSubjectId] = useState<string>('');
  const [uploadCategory, setUploadCategory] = useState<ResourceCategory>('notes');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSummary, setUploadSummary] = useState('');
  const [uploadContent, setUploadContent] = useState('');
  const [uploadFileType, setUploadFileType] = useState<StudyResource['fileType']>('PDF Note');
  const [uploadGrade, setUploadGrade] = useState<number>(() => inferGradeForLevel(studentAge, initialLevel));
  const [uploadTerm, setUploadTerm] = useState<TermNumber>(1);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFileObj, setUploadFileObj] = useState<File | null>(null);
  const [isUploadingResource, setIsUploadingResource] = useState(false);
  const [uploadProgressPct, setUploadProgressPct] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [downloadingResourceId, setDownloadingResourceId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewContentType, setPreviewContentType] = useState('');
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Saved Study Links form states
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkSubject, setLinkSubject] = useState('General');
  const [linkPlatform, setLinkPlatform] = useState<StudyBookmark['platform']>('YouTube');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    setLevel(initialLevel);
  }, [initialLevel]);

  useEffect(() => {
    let cancelled = false;
    let objectUrlToRevoke: string | null = null;
    setPreviewUrl(null);
    setPreviewContentType('');
    setPreviewText(null);
    setPreviewError('');

    const fileKey = viewingResource ? extractResourceAttachmentKey(viewingResource.content) : null;
    if (!viewingResource || !fileKey) {
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    void fetchResourceFileBlob(fileKey, viewingResource.fileName || `${viewingResource.title}.pdf`)
      .then(async ({ blob, fileName, contentType }) => {
        if (cancelled) return;
        const resolvedType = contentType || blob.type || '';
        const isTextFile =
          resolvedType.startsWith('text/') || /\.(txt|md|csv)$/i.test(fileName);
        if (isTextFile) {
          const txt = await blob.text();
          if (!cancelled) {
            setPreviewContentType(resolvedType);
            setPreviewText(txt.slice(0, 60_000));
          }
          return;
        }
        objectUrlToRevoke = URL.createObjectURL(blob);
        if (!cancelled) {
          setPreviewContentType(resolvedType);
          setPreviewUrl(objectUrlToRevoke);
        } else {
          URL.revokeObjectURL(objectUrlToRevoke);
          objectUrlToRevoke = null;
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewError(
            err instanceof Error ? err.message : 'Unable to load attachment preview right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [viewingResource]);

  useEffect(() => {
    if (!viewingResource && !showUploadModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showUploadModal) setShowUploadModal(false);
        else if (viewingResource) setViewingResource(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingResource, showUploadModal]);

  const handleSwitchLevel = (nextLevel: StudyLevel) => {
    if (nextLevel === level) return;
    setLevel(nextLevel);
    setShowLinksPanel(false);
    setSelectedSubject(null);
    setSelectedTermSlot(null);
    setPaperMode('term');
    setShowMoreGrades(false);
    setUploadGrade(inferGradeForLevel(studentAge, nextLevel));
  };

  const selectedSet = useMemo(() => new Set(selectedSubjectIds), [selectedSubjectIds]);

  const { mySubjects, otherSubjects, subjects, displayedSubjects } = useMemo(() => {
    const base = level === 'ol' ? OL_SUBJECTS : AL_SUBJECTS;
    if (selectedSet.size === 0) {
      return {
        mySubjects: [] as SubjectDefinition[],
        otherSubjects: [] as SubjectDefinition[],
        subjects: base,
        displayedSubjects: base,
      };
    }
    const mine = base.filter((s) => selectedSet.has(s.id));
    const others = base.filter((s) => !selectedSet.has(s.id));
    const ordered = [...mine, ...others];
    const visible = mine.length === 0 ? base : showAllSubjects ? ordered : mine;
    return {
      mySubjects: mine,
      otherSubjects: others,
      subjects: ordered,
      displayedSubjects: visible,
    };
  }, [level, selectedSet, showAllSubjects]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const defaultTermGrades = useMemo(
    () => getDefaultTermTestGrades(studentAge, level),
    [studentAge, level]
  );
  const additionalTermGrades = useMemo(
    () => getAdditionalTermTestGrades(defaultTermGrades),
    [defaultTermGrades]
  );
  const visibleTermGrades = useMemo(
    () => (showMoreGrades ? [...defaultTermGrades, ...additionalTermGrades] : defaultTermGrades),
    [showMoreGrades, defaultTermGrades, additionalTermGrades]
  );
  const ageDerivedSchoolGrade = useMemo(
    () => (typeof studentAge === 'number' && Number.isFinite(studentAge) ? inferSchoolGradeFromAge(studentAge) : null),
    [studentAge]
  );

  const showTopExamSelector = useMemo(
    () =>
      shouldShowExamModeSelector(studentAge, level) ||
      hasSubjectExamPapers(resources, level, selectedSubject?.id),
    [studentAge, level, resources, selectedSubject]
  );

  const filteredResources = useMemo(() => {
    if (category === 'papers' && selectedSubject && !trimmedQuery) {
      return filterSubjectPapersByMode(resources, level, selectedSubject.id, paperMode, selectedTermSlot);
    }

    return resources.filter((item) => {
      if (item.level !== level) return false;
      if (selectedSubject) {
        if (item.category !== category) return false;
        if (item.subjectId !== selectedSubject.id) return false;
      } else if (!trimmedQuery && item.category !== category) {
        return false;
      }
      if (trimmedQuery) {
        const gradeTermLabel =
          item.grade && item.term ? `grade ${item.grade} ${formatTermLabel(item.term)}`.toLowerCase() : '';
        return (
          item.title.toLowerCase().includes(trimmedQuery) ||
          item.subjectName.toLowerCase().includes(trimmedQuery) ||
          item.summary.toLowerCase().includes(trimmedQuery) ||
          item.fileType.toLowerCase().includes(trimmedQuery) ||
          (item.fileName ?? '').toLowerCase().includes(trimmedQuery) ||
          gradeTermLabel.includes(trimmedQuery)
        );
      }
      return true;
    });
  }, [resources, level, category, selectedSubject, paperMode, selectedTermSlot, trimmedQuery]);

  const communityHighlights = useMemo(
    () => getCommunityResourcesForLevel(resources, level, 12),
    [resources, level]
  );

  const filteredBookmarks = useMemo(() => {
    if (!trimmedQuery) return bookmarks;
    return bookmarks.filter(
      (bm) =>
        bm.title.toLowerCase().includes(trimmedQuery) ||
        bm.subject.toLowerCase().includes(trimmedQuery) ||
        bm.platform.toLowerCase().includes(trimmedQuery)
    );
  }, [bookmarks, trimmedQuery]);

  const openUploadModal = (presetSlot?: TermSlotSelection) => {
    const defaultSub = selectedSubject ?? displayedSubjects[0] ?? subjects[0];
    setUploadSubjectId(defaultSub.id);
    setUploadCategory(category);
    setUploadError('');
    setUploadFileObj(null);
    setUploadFileName('');
    setUploadProgressPct(0);
    const targetSlot = presetSlot ?? selectedTermSlot;
    if (category === 'papers' && (targetSlot || paperMode === 'term')) {
      setUploadFileType('Term Test');
      setUploadGrade(targetSlot?.grade ?? inferGradeForLevel(studentAge, level));
      setUploadTerm(targetSlot?.term ?? 1);
    } else {
      setUploadFileType(category === 'papers' ? 'Past Paper' : 'PDF Note');
      setUploadGrade(inferGradeForLevel(studentAge, level));
      setUploadTerm(1);
    }
    setShowUploadModal(true);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!/\.(pdf|png|jpg|jpeg|webp|txt|md|csv|doc|docx)$/i.test(file.name)) {
      setUploadError('Allowed formats: PDF, PNG, JPG, WEBP, TXT, MD, CSV, DOC, DOCX.');
      setUploadFileObj(null);
      setUploadFileName('');
      e.target.value = '';
      return;
    }
    if (file.size < 1 || file.size > 25 * 1024 * 1024) {
      setUploadError('Study file must be between 1 byte and 25 MB.');
      setUploadFileObj(null);
      setUploadFileName('');
      e.target.value = '';
      return;
    }

    setUploadFileObj(file);
    setUploadFileName(file.name);
    if (!uploadTitle.trim()) {
      setUploadTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    if (file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUploadContent(reader.result.slice(0, 6000));
        }
      };
      reader.readAsText(file);
    } else if (!uploadContent.trim()) {
      setUploadContent(
        `Attached file: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB).\n\nAdd key notes or formulas here for quick reading.`
      );
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingResource) return;

    if (!uploadTitle.trim()) {
      setUploadError('Please enter a resource title.');
      return;
    }
    if (!uploadSummary.trim() && !uploadContent.trim() && !uploadFileObj) {
      setUploadError('Please enter a summary, study content, or attach a file.');
      return;
    }

    const pool = level === 'ol' ? OL_SUBJECTS : AL_SUBJECTS;
    const targetSubject =
      pool.find((s) => s.id === uploadSubjectId) ?? selectedSubject ?? displayedSubjects[0] ?? subjects[0];
    const effectiveCategory: ResourceCategory =
      uploadFileType === 'Term Test' || uploadFileType === 'Past Paper' ? 'papers' : uploadCategory;
    const cleanTitle = sanitizeBoundedText(uploadTitle, BLUEPRINT_LIMITS.maxResourceTitleLength);
    let rawBody = sanitizeBoundedText(
      uploadContent.trim() || uploadSummary.trim() || `Attached study material: ${uploadFileName}`,
      BLUEPRINT_LIMITS.maxResourceContentLength - 320
    );

    setIsUploadingResource(true);
    setUploadError('');
    setUploadProgressPct(0);
    let uploadedFileKey: string | null = null;

    try {
      let storedFileName = uploadFileName
        ? sanitizeBoundedText(uploadFileName, BLUEPRINT_LIMITS.maxFileNameLength)
        : undefined;

      if (uploadFileObj) {
        const uploaded = await uploadResourceFile(uploadFileObj, setUploadProgressPct);
        uploadedFileKey = uploaded.fileKey;
        storedFileName = sanitizeBoundedText(uploaded.fileName, BLUEPRINT_LIMITS.maxFileNameLength);
        rawBody = attachResourceMarker(rawBody, uploaded.fileKey);
      }

      const cleanContent = sanitizeBoundedText(rawBody, BLUEPRINT_LIMITS.maxResourceContentLength);
      const cleanSummary = sanitizeBoundedText(
        uploadSummary.trim() || stripResourceAttachmentMarker(cleanContent).slice(0, 140),
        BLUEPRINT_LIMITS.maxResourceSummaryLength
      );

      const isTermTest = effectiveCategory === 'papers' && uploadFileType === 'Term Test';
      const cleanGrade = isTermTest ? sanitizeGrade(uploadGrade) : undefined;
      const cleanTerm = isTermTest ? sanitizeTerm(uploadTerm) : undefined;

      const newResource: StudyResource = {
        id: `res_${Date.now()}`,
        level,
        subjectId: targetSubject.id,
        subjectName: targetSubject.name,
        category: effectiveCategory,
        title: cleanTitle,
        summary: cleanSummary,
        content: cleanContent,
        uploadedBy: 'Do at it Community',
        ownerId: currentUserId,
        createdAt: new Date().toISOString(),
        fileType: uploadFileType,
        fileName: storedFileName,
        ...(cleanGrade !== undefined ? { grade: cleanGrade } : {}),
        ...(cleanTerm !== undefined ? { term: cleanTerm } : {}),
      };

      try {
        await Promise.resolve(onAddResource(newResource));
      } catch (saveErr) {
        if (uploadedFileKey) {
          void deleteResourceFile(uploadedFileKey).catch(() => undefined);
        }
        throw saveErr;
      }

      setUploadTitle('');
      setUploadSummary('');
      setUploadContent('');
      setUploadFileName('');
      setUploadFileObj(null);
      setUploadProgressPct(0);
      setUploadError('');
      setShowUploadModal(false);

      if (effectiveCategory !== category) {
        setCategory(effectiveCategory);
      }
      if (!selectedSubject || selectedSubject.id !== targetSubject.id) {
        setSelectedSubject(targetSubject);
      }
      if (effectiveCategory === 'papers') {
        if (isTermTest && cleanGrade && cleanTerm) {
          setPaperMode('term');
          setSelectedTermSlot({ grade: cleanGrade, term: cleanTerm });
        } else {
          setPaperMode('exam');
          setSelectedTermSlot(null);
        }
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to upload study material. Please try again.'
      );
    } finally {
      setIsUploadingResource(false);
    }
  };

  const handleAddBookmarkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkTitle.trim() || !linkUrl.trim()) {
      setLinkError('Provide both a title and a valid study URL.');
      return;
    }
    const safeUrl = sanitizeSafeHttpUrl(linkUrl);
    if (!safeUrl) {
      setLinkError('Please enter a valid http:// or https:// URL.');
      return;
    }
    onAddBookmark?.({
      id: `bm-${Date.now()}`,
      title: linkTitle.trim(),
      url: safeUrl,
      subject: linkSubject,
      platform: linkPlatform,
      createdAt: new Date().toISOString(),
    });
    setLinkTitle('');
    setLinkUrl('');
    setLinkError('');
  };

  const handleCopyContent = async (res: StudyResource) => {
    try {
      const cleanBody = stripResourceAttachmentMarker(res.content);
      await navigator.clipboard.writeText(`${res.title}\n\n${cleanBody}`);
      setCopiedId(res.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadResource = async (res: StudyResource) => {
    const fileKey = extractResourceAttachmentKey(res.content);
    setDownloadError('');
    setDownloadingResourceId(res.id);
    try {
      if (fileKey) {
        await downloadResourceFile(fileKey, res.fileName || `${res.title}.pdf`);
      } else {
        downloadTextResource(
          res.title,
          stripResourceAttachmentMarker(res.content),
          res.fileName || res.title
        );
      }
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Unable to download study material right now.'
      );
    } finally {
      setDownloadingResourceId(null);
    }
  };

  // Show materials list ONLY when inside Notes, Exam mode, a selected Term, or active search query
  const insideSelectedTerm =
    selectedSubject !== null && category === 'papers' && paperMode === 'term' && selectedTermSlot !== null;
  const shouldShowResourcesList =
    !showLinksPanel &&
    (trimmedQuery.length > 0 ||
      (selectedSubject !== null && (category === 'notes' || paperMode === 'exam' || selectedTermSlot !== null)));

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Main Library Header & Controls (only shown outside a subject view) */}
      {!selectedSubject || showLinksPanel ? (
        <div className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3 min-w-0">
              <div className="min-w-0">
                <p className="text-xs font-medium text-sky-700 dark:text-sky-300">
                  {level === 'ol' ? 'G.C.E. Ordinary Level' : 'G.C.E. Advanced Level'}
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 truncate">
                  {showLinksPanel ? 'Saved Study Links' : 'Studies Library'}
                </h1>
              </div>

              {!showLinksPanel && (
                <div
                  className="inline-flex p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10 shrink-0"
                  role="group"
                  aria-label="Exam level switch"
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchLevel('ol')}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      level === 'ol'
                        ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                    }`}
                  >
                    O/L
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchLevel('al')}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      level === 'al'
                        ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                    }`}
                  >
                    A/L
                  </button>
                </div>
              )}
            </div>

            {/* Single-Row Navigation Switch: Notes | Papers | Saved Links */}
            <div
              className="w-full lg:w-auto grid grid-cols-3 p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10 shrink-0"
              role="group"
              aria-label="Library view"
            >
              <button
                type="button"
                onClick={() => {
                  setShowLinksPanel(false);
                  setSelectedTermSlot(null);
                  setCategory('notes');
                }}
                className={`min-h-[42px] px-1.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                  !showLinksPanel && category === 'notes'
                    ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Notes</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLinksPanel(false);
                  setSelectedTermSlot(null);
                  setCategory('papers');
                }}
                className={`min-h-[42px] px-1.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer ${
                  !showLinksPanel && category === 'papers'
                    ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Papers</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLinksPanel(true)}
                className={`min-h-[42px] px-1.5 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 sm:gap-1.5 min-w-0 cursor-pointer ${
                  showLinksPanel
                    ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Saved Links{bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
                </span>
              </button>
            </div>
          </div>

          {/* Clean Single Search Row */}
          <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {showLinksPanel && (
              <button
                type="button"
                onClick={() => {
                  setShowLinksPanel(false);
                  setSelectedSubject(null);
                  setSelectedTermSlot(null);
                }}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800/75 border border-sky-200 dark:border-white/15 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Subjects
              </button>
            )}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  showLinksPanel
                    ? 'Search saved lecture links or portals...'
                    : `Search ${category === 'notes' ? 'study notes' : 'past & term test papers'} across subjects...`
                }
                aria-label="Search academic resources"
                className="w-full min-h-[44px] bg-white/85 dark:bg-slate-950/60 border border-sky-200/80 dark:border-white/15 rounded-xl py-2.5 pl-10 pr-10 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500 dark:focus:border-sky-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {!showLinksPanel && (
              <button
                type="button"
                onClick={() => openUploadModal()}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-sky-600/20 dark:shadow-sky-500/25 shrink-0 cursor-pointer active:scale-[0.98] transition-all"
              >
                <Upload className="w-4 h-4" />
                <span>{category === 'papers' ? 'Upload Paper' : 'Upload Note'}</span>
              </button>
            )}
          </div>
        </div>
      ) : insideSelectedTerm && selectedTermSlot ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedTermSlot(null)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-800/75 border border-sky-200 dark:border-white/15 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Term Tests
            </button>
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              {selectedSubject.name} · Grade {selectedTermSlot.grade} · {formatTermLabel(selectedTermSlot.term)}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => openUploadModal(selectedTermSlot)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Paper</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSelectedSubject(null);
                setSelectedTermSlot(null);
                setPaperMode('term');
                setShowMoreGrades(false);
                setSearchQuery('');
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-800/75 border border-sky-200 dark:border-white/15 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Subjects
            </button>
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
              {selectedSubject.name} · {category === 'notes' ? 'Notes' : 'Papers'}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => openUploadModal(selectedTermSlot ?? undefined)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{category === 'papers' ? 'Upload Paper' : 'Upload Note'}</span>
          </button>
        </div>
      )}

      {/* View 1: Saved Study Links */}
      {showLinksPanel ? (
        <section className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Saved Study Links &amp; Bookmarks
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Save YouTube playlists, Drive PDFs, and past paper portals in one organized place.
            </p>
          </div>

          <form onSubmit={handleAddBookmarkSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3">
            <input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Title (e.g., Rotational Dynamics Lecture)"
              aria-label="Study link title"
              className="md:col-span-4 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <input
              type="text"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              aria-label="Study link URL"
              className="md:col-span-4 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            <select
              value={linkSubject}
              onChange={(e) => setLinkSubject(e.target.value)}
              aria-label="Study link subject"
              className="md:col-span-2 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="General">General</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={linkPlatform}
              onChange={(e) => setLinkPlatform(e.target.value as StudyBookmark['platform'])}
              aria-label="Link platform"
              className="md:col-span-2 min-h-[44px] bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="YouTube">YouTube</option>
              <option value="Drive PDF">Drive PDF</option>
              <option value="Article">Article</option>
              <option value="Other">Other</option>
            </select>
            <button
              type="submit"
              className="md:col-span-12 min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Save Study Link
            </button>
          </form>

          {linkError && (
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-xl px-4 py-2.5">
              {linkError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredBookmarks.map((bm) => (
              <div
                key={bm.id}
                className="p-3.5 sm:p-4 rounded-2xl bg-sky-50/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-slate-700/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{bm.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {bm.subject} · {bm.platform}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(() => {
                    const safeHref = sanitizeSafeHttpUrl(bm.url);
                    return safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noreferrer noopener"
                        aria-label={`Open ${bm.title}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    ) : null;
                  })()}
                  {onDeleteBookmark && (
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      aria-label={`Delete ${bm.title}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {filteredBookmarks.length === 0 && (
              <p className="sm:col-span-2 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No saved study links yet. Add a lecture video or Drive link above.
              </p>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* View 2: Clean Subject Grid (shown when no subject is selected & not searching) */}
          {!selectedSubject && !trimmedQuery && (
            <>
              <section aria-label="Subjects directory">
                <div className="flex items-center justify-between gap-3 mb-3 px-1">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                    Your {category === 'notes' ? 'Notes' : 'Past Papers'} Subjects ({displayedSubjects.length})
                  </h2>

                  {mySubjects.length > 0 && otherSubjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllSubjects((prev) => !prev)}
                      aria-expanded={showAllSubjects}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/85 dark:bg-slate-800/70 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {showAllSubjects ? (
                        <>
                          <span>Show Less</span>
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          <span>More Subjects ({otherSubjects.length})</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
                  {displayedSubjects.map((sub) => {
                    const activeCount = resources.filter(
                      (r) => r.level === level && r.category === category && r.subjectId === sub.id
                    ).length;
                    const altCategory: ResourceCategory = category === 'notes' ? 'papers' : 'notes';
                    const altCount = resources.filter(
                      (r) => r.level === level && r.category === altCategory && r.subjectId === sub.id
                    ).length;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubject(sub);
                          setSelectedTermSlot(null);
                          setPaperMode('term');
                          setShowMoreGrades(false);
                        }}
                        className="glass-surface text-left rounded-2xl p-3.5 sm:p-4 hover:border-sky-300 dark:hover:border-sky-400/50 transition-all active:scale-[0.98] cursor-pointer space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-300">
                            {sub.code}
                          </span>
                          <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                            {activeCount} {category === 'notes' ? (activeCount === 1 ? 'note' : 'notes') : (activeCount === 1 ? 'paper' : 'papers')}
                          </span>
                        </div>
                        <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                          {sub.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {altCount} {altCategory === 'notes' ? (altCount === 1 ? 'note' : 'notes') : (altCount === 1 ? 'paper' : 'papers')} also available
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {communityHighlights.length > 0 && (
                <section aria-label="Shared community notes and papers" className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div>
                      <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                        Community Shared Notes &amp; Papers ({communityHighlights.length})
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Open-access uploads shared across all {level === 'al' ? 'A/L' : 'O/L'} scholars for viewing and downloading.
                      </p>
                    </div>
                  </div>

                  {downloadError && !viewingResource && (
                    <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3.5 py-2.5">
                      {downloadError}
                    </p>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                    {communityHighlights.map((item) => {
                      const isOwner = item.ownerId === currentUserId;
                      const hasAttachment = Boolean(extractResourceAttachmentKey(item.content));
                      return (
                        <article
                          key={item.id}
                          className="glass-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                              <span className="truncate">
                                {item.subjectName} · {item.category === 'papers' ? 'Papers' : 'Notes'} · {item.fileType}
                                {item.grade && item.term
                                  ? ` · Gr. ${item.grade} (${formatTermLabel(item.term)})`
                                  : ''}
                              </span>
                              <span className="font-mono tabular-nums shrink-0">
                                {new Date(item.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                              {item.title}
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                              {item.summary}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[45%]">
                              {item.fileName ? item.fileName : 'Open Study Library'}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              {(isOwner || isAdmin) && !item.id.startsWith('res-') && (
                                confirmDeleteId === item.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteResource(item.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(item.id)}
                                    aria-label={`Delete ${item.title}`}
                                    className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )
                              )}
                              <button
                                type="button"
                                disabled={downloadingResourceId === item.id}
                                onClick={() => void handleDownloadResource(item)}
                                aria-label={`Download ${item.title}`}
                                className="min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-500/35 bg-white/90 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>
                                  {downloadingResourceId === item.id
                                    ? 'Saving...'
                                    : hasAttachment
                                      ? 'Download'
                                      : 'Save Note'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setViewingResource(item)}
                                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                              >
                                Read Material
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* View 2B: Inside Subject Papers (hidden once drilled into a specific Term) */}
          {selectedSubject && category === 'papers' && !insideSelectedTerm && (
            <>
              {(showTopExamSelector || paperMode === 'exam') && (
                <div
                  className="grid grid-cols-2 p-1 rounded-xl bg-sky-50/90 dark:bg-slate-950/65 border border-sky-200/80 dark:border-white/10"
                  role="tablist"
                  aria-label="Paper track selector"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paperMode === 'term'}
                    onClick={() => {
                      setPaperMode('term');
                      setSelectedTermSlot(null);
                    }}
                    className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      paperMode === 'term'
                        ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                    }`}
                  >
                    Term Test
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paperMode === 'exam'}
                    onClick={() => {
                      setPaperMode('exam');
                      setSelectedTermSlot(null);
                    }}
                    className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      paperMode === 'exam'
                        ? 'bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300'
                    }`}
                  >
                    {level === 'al' ? 'A/L Exam' : 'O/L Paper'}
                  </button>
                </div>
              )}

              {paperMode === 'term' && (
                <section
                  aria-label="Term test papers"
                  className="glass-surface rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                        Term Test Papers
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {level === 'al'
                          ? `Grade 12 & Grade 13 (1st, 2nd & 3rd Term)${
                              ageDerivedSchoolGrade && (ageDerivedSchoolGrade === 12 || ageDerivedSchoolGrade === 13)
                                ? ` · Age ${studentAge} (Grade ${ageDerivedSchoolGrade})`
                                : ''
                            }`
                          : `Grade ${defaultTermGrades[0]} (1st, 2nd & 3rd Term)${
                              typeof studentAge === 'number' ? ` · Based on Age ${studentAge}` : ''
                            }`}
                      </p>
                    </div>

                    {additionalTermGrades.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowMoreGrades((prev) => !prev)}
                        aria-expanded={showMoreGrades}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/90 dark:bg-slate-800/75 hover:bg-sky-50 dark:hover:bg-slate-800 border border-sky-200/80 dark:border-white/15 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {showMoreGrades ? (
                          <>
                            <span>Show Less</span>
                            <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            <span>More Grades</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="space-y-4">
                    {visibleTermGrades.map((grade) => {
                      const isMyAgeGrade = ageDerivedSchoolGrade === grade;
                      return (
                        <div key={grade} className="space-y-2">
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                              Grade {grade}
                              {isMyAgeGrade ? (
                                <span className="ml-2 font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                                  · Your Grade
                                </span>
                              ) : null}
                            </p>
                            {level === 'ol' && grade === 11 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPaperMode('exam');
                                  setSelectedTermSlot(null);
                                }}
                                className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
                              >
                                View O/L Papers →
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {TERM_NUMBERS.map((term) => {
                              const slotPapers = filterResourcesByTermSlot(
                                resources,
                                level,
                                selectedSubject.id,
                                grade,
                                term
                              );
                              return (
                                <button
                                  key={`${grade}-${term}`}
                                  type="button"
                                  onClick={() => setSelectedTermSlot({ grade, term })}
                                  className="min-h-[60px] p-3.5 rounded-2xl border bg-sky-50/75 dark:bg-slate-900/60 border-sky-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-sky-300 dark:hover:border-sky-400/50 hover:bg-sky-100/75 dark:hover:bg-slate-800/75 text-left transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-bold truncate">
                                      Grade {grade} · {formatTermLabel(term)}
                                    </p>
                                    <p className="text-[11px] font-mono tabular-nums mt-0.5 text-slate-500 dark:text-slate-400">
                                      {slotPapers.length > 0
                                        ? `${slotPapers.length} paper${slotPapers.length === 1 ? '' : 's'}`
                                        : 'No papers yet'}
                                    </p>
                                  </div>
                                  <FileText className="w-4 h-4 shrink-0 text-sky-600/80 dark:text-sky-400" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* View 3: Resources List (only inside a selected subject OR active search query — never Recent Notes clutter) */}
          {shouldShowResourcesList && (
            <section aria-label="Academic resources">
              <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 px-1">
                <h2 className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                  {selectedSubject
                    ? category === 'papers'
                      ? paperMode === 'exam'
                        ? `${selectedSubject.name} · ${level === 'al' ? 'G.C.E. A/L Exam Papers' : 'G.C.E. O/L Exam Papers'} (${filteredResources.length})`
                        : selectedTermSlot
                          ? `${selectedSubject.name} · Grade ${selectedTermSlot.grade} ${formatTermLabel(selectedTermSlot.term)} (${filteredResources.length})`
                          : `${selectedSubject.name} · Term Test Papers (${filteredResources.length})`
                      : `${selectedSubject.name} · Shared Notes (${filteredResources.length})`
                    : `Matching ${level === 'al' ? 'A/L' : 'O/L'} Materials (${filteredResources.length})`}
                </h2>
              </div>

              {downloadError && !viewingResource && (
                <p className="mb-3 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3.5 py-2.5">
                  {downloadError}
                </p>
              )}

              {filteredResources.length > 0 ? (
                <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                  {filteredResources.map((item) => {
                    const isOwner = item.ownerId === currentUserId;
                    const hasAttachment = Boolean(extractResourceAttachmentKey(item.content));
                    return (
                      <article
                        key={item.id}
                        className="glass-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                            <span className="truncate">
                              {item.subjectName} · {item.fileType}
                              {item.grade && item.term
                                ? ` · Gr. ${item.grade} (${formatTermLabel(item.term)})`
                                : ''}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                            {item.summary}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[45%]">
                            {item.fileName ? item.fileName : 'Open Study Library'}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {(isOwner || isAdmin) && !item.id.startsWith('res-') && (
                              confirmDeleteId === item.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteResource(item.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  aria-label={`Delete ${item.title}`}
                                  className="min-w-[40px] min-h-[40px] p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              disabled={downloadingResourceId === item.id}
                              onClick={() => void handleDownloadResource(item)}
                              aria-label={`Download ${item.title}`}
                              className="min-h-[40px] px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-500/35 bg-white/90 dark:bg-slate-800/80 hover:bg-sky-50 dark:hover:bg-slate-800 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>
                                {downloadingResourceId === item.id
                                  ? 'Saving...'
                                  : hasAttachment
                                    ? 'Download'
                                    : 'Save Note'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingResource(item)}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              Read Material
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openUploadModal(selectedTermSlot ?? undefined)}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm shadow-sky-600/20 dark:shadow-sky-500/25 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {category === 'papers'
                        ? paperMode === 'exam'
                          ? `Add ${level === 'al' ? 'A/L Exam' : 'O/L'} Paper`
                          : selectedTermSlot
                            ? `Add Grade ${selectedTermSlot.grade} ${formatTermLabel(selectedTermSlot.term)} Paper`
                            : 'Add Term Test Paper'
                        : 'Add Study Note'}
                    </span>
                  </button>
                </div>
                </>
              ) : (
                <div className="glass-surface rounded-2xl p-8 sm:p-10 text-center">
                  <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
                    {category === 'papers'
                      ? paperMode === 'exam'
                        ? `No ${level === 'al' ? 'A/L Exam' : 'O/L'} papers found here yet.`
                        : selectedTermSlot
                          ? `No Grade ${selectedTermSlot.grade} · ${formatTermLabel(selectedTermSlot.term)} papers uploaded yet.`
                          : 'No term test papers found here yet.'
                      : 'No study notes found here yet.'}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {category === 'papers'
                      ? paperMode === 'exam'
                        ? `Share a ${level === 'al' ? 'G.C.E. A/L exam paper or marking scheme' : 'G.C.E. O/L exam paper or marking scheme'} for ${selectedSubject?.name ?? 'this subject'}.`
                        : selectedTermSlot
                          ? `Upload a Grade ${selectedTermSlot.grade} ${formatTermLabel(selectedTermSlot.term)} paper for ${selectedSubject?.name ?? 'this subject'}.`
                          : `Add a term test paper for ${selectedSubject?.name ?? 'this subject'}.`
                      : `Add your own note or formula sheet for ${selectedSubject?.name ?? 'this subject'}.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => openUploadModal(selectedTermSlot ?? undefined)}
                    className="mt-4 min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {category === 'papers'
                      ? paperMode === 'exam'
                        ? `Add ${level === 'al' ? 'A/L Exam' : 'O/L'} Paper`
                        : selectedTermSlot
                          ? `Add Grade ${selectedTermSlot.grade} ${formatTermLabel(selectedTermSlot.term)} Paper`
                          : 'Add Term Test Paper'
                      : 'Add First Note'}
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Resource Reader Modal */}
      {viewingResource && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-modal-title"
          onClick={() => {
            setDownloadError('');
            setViewingResource(null);
          }}
          className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-strong w-full sm:max-w-2xl max-h-[90dvh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/80 dark:border-sky-500/20 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {viewingResource.subjectName} · {viewingResource.fileType}
                </p>
                <h3 id="reader-modal-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  {viewingResource.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  disabled={downloadingResourceId === viewingResource.id}
                  onClick={() => void handleDownloadResource(viewingResource)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingResourceId === viewingResource.id
                    ? 'Downloading...'
                    : extractResourceAttachmentKey(viewingResource.content)
                      ? 'Download File'
                      : 'Download Note'}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyContent(viewingResource)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === viewingResource.id ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === viewingResource.id ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadError('');
                    setViewingResource(null);
                  }}
                  aria-label="Close resource reader"
                  className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar space-y-4">
              {downloadError && (
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
                  {downloadError}
                </p>
              )}
              <p className="text-sm text-slate-600 dark:text-slate-300">{viewingResource.summary}</p>
              {extractResourceAttachmentKey(viewingResource.content) && (
                <div className="space-y-2">
                  {previewLoading && (
                    <div className="rounded-2xl border border-sky-200/80 dark:border-sky-500/20 bg-sky-50/70 dark:bg-slate-950/60 p-6 flex items-center justify-center gap-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading attached file preview...</span>
                    </div>
                  )}
                  {previewError && (
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 rounded-xl px-3.5 py-2.5">
                      {previewError} You can still use Download File above.
                    </p>
                  )}
                  {previewText !== null && (
                    <pre className="whitespace-pre-wrap font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed bg-slate-50/95 dark:bg-slate-950/80 border border-slate-200/80 dark:border-sky-500/20 rounded-2xl p-4 sm:p-5 max-h-[55dvh] overflow-auto">
                      {previewText}
                    </pre>
                  )}
                  {previewUrl && (
                    (previewContentType.includes('pdf') ||
                      /\.pdf$/i.test(viewingResource.fileName || '')) ? (
                      <iframe
                        src={previewUrl}
                        title={viewingResource.fileName || viewingResource.title}
                        className="w-full h-[55dvh] sm:h-[60dvh] rounded-2xl border border-slate-200/80 dark:border-sky-500/25 bg-white"
                      />
                    ) : (previewContentType.startsWith('image/') ||
                      /\.(png|jpe?g|webp)$/i.test(viewingResource.fileName || '')) ? (
                      <div className="rounded-2xl border border-slate-200/80 dark:border-sky-500/20 bg-slate-50/80 dark:bg-slate-950/75 p-2 flex justify-center">
                        <img
                          src={previewUrl}
                          alt={viewingResource.title}
                          className="max-h-[58dvh] w-auto rounded-xl object-contain"
                        />
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-sky-200/80 dark:border-sky-500/20 bg-sky-50/70 dark:bg-slate-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {viewingResource.fileName || 'Attached Document'}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Download this document to open it on your device.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDownloadResource(viewingResource)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download File</span>
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-100 leading-relaxed bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200/80 dark:border-sky-500/20 rounded-2xl p-4 sm:p-5">
                {stripResourceAttachmentMarker(viewingResource.content)}
              </pre>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open Access Study Library
                {viewingResource.fileName ? ` · Attachment: ${viewingResource.fileName}` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Add Resource Modal */}
      {showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-modal-title"
          onClick={() => setShowUploadModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/35 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={handleCreateResource}
            onClick={(e) => e.stopPropagation()}
            className="glass-surface-strong w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto custom-scrollbar"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 id="upload-modal-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                  Upload{' '}
                  {uploadCategory === 'notes'
                    ? 'Study Note'
                    : uploadFileType === 'Term Test'
                      ? 'Term Test Paper'
                      : level === 'al'
                        ? 'A/L Exam Paper'
                        : 'O/L Paper'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {(subjects.find((s) => s.id === uploadSubjectId) ?? selectedSubject ?? displayedSubjects[0] ?? subjects[0]).name} ·{' '}
                  {uploadCategory === 'notes'
                    ? 'Notes'
                    : uploadFileType === 'Term Test'
                      ? 'Term Test'
                      : level === 'al'
                        ? 'A/L Exam'
                        : 'O/L Paper'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                aria-label="Close upload dialog"
                className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadError && (
              <p className="text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 rounded-xl px-3 py-2">
                {uploadError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject
                </label>
                <select
                  id="res-subject"
                  value={uploadSubjectId}
                  onChange={(e) => setUploadSubjectId(e.target.value)}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="res-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Library Section
                </label>
                <select
                  id="res-category"
                  value={uploadCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as ResourceCategory;
                    setUploadCategory(nextCat);
                    if (nextCat === 'papers' && (uploadFileType === 'PDF Note' || uploadFileType === 'Formula Sheet')) {
                      setUploadFileType('Past Paper');
                    } else if (nextCat === 'notes' && (uploadFileType === 'Past Paper' || uploadFileType === 'Term Test')) {
                      setUploadFileType('PDF Note');
                    }
                  }}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="notes">Study Notes</option>
                  <option value="papers">Past &amp; Term Papers</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="res-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                id="res-title"
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="e.g., Electrostatics Field Intensity Summary"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Format
                </label>
                <select
                  id="res-type"
                  value={uploadFileType}
                  onChange={(e) => {
                    const nextType = e.target.value as StudyResource['fileType'];
                    setUploadFileType(nextType);
                    if (nextType === 'Past Paper' || nextType === 'Term Test') {
                      setUploadCategory('papers');
                    } else if (nextType === 'PDF Note' || nextType === 'Formula Sheet') {
                      setUploadCategory('notes');
                    }
                  }}
                  className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                >
                  <option value="PDF Note">PDF Note</option>
                  <option value="Past Paper">Past Paper</option>
                  <option value="Term Test">Term Test</option>
                  <option value="Formula Sheet">Formula Sheet</option>
                  <option value="Uploaded File">Uploaded File</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Attach File (Optional)
                </label>
                <label className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 cursor-pointer truncate">
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{uploadFileName || 'Choose PDF / File'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.doc,.docx"
                    onChange={handleFilePick}
                    disabled={isUploadingResource}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {isUploadingResource && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-sky-700 dark:text-sky-300">
                  <span>Uploading study file to R2 storage...</span>
                  <span className="font-mono tabular-nums">{uploadProgressPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-sky-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-600 dark:bg-sky-400 transition-all duration-150"
                    style={{ width: `${uploadProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {uploadCategory === 'papers' && uploadFileType === 'Term Test' && (
              <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="res-grade" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Grade
                  </label>
                  <select
                    id="res-grade"
                    value={uploadGrade}
                    onChange={(e) => setUploadGrade(Number(e.target.value))}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    {ALL_SCHOOL_GRADES.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="res-term" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Term
                  </label>
                  <select
                    id="res-term"
                    value={uploadTerm}
                    onChange={(e) => setUploadTerm(Number(e.target.value) as TermNumber)}
                    className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    {TERM_NUMBERS.map((t) => (
                      <option key={t} value={t}>
                        {formatTermLabel(t)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="res-summary" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Short Summary
              </label>
              <input
                id="res-summary"
                type="text"
                value={uploadSummary}
                onChange={(e) => setUploadSummary(e.target.value)}
                placeholder="Key topics covered in this note or paper"
                className="w-full min-h-[44px] bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>

            <div>
              <label htmlFor="res-content" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Study Content / Key Equations
              </label>
              <textarea
                id="res-content"
                rows={4}
                value={uploadContent}
                onChange={(e) => setUploadContent(e.target.value)}
                placeholder="Write formulas, solved steps, or key revision points..."
                className="w-full bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-sky-500/30 rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30 resize-none"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isUploadingResource}
                onClick={() => setShowUploadModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploadingResource}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-slate-950 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {isUploadingResource
                  ? `Uploading ${uploadProgressPct}%...`
                  : `Publish ${uploadCategory === 'papers' ? 'Paper' : 'Note'}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
