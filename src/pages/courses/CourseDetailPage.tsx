import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Circle,
  Edit2,
  ExternalLink,
  FolderOpen,
  Layers,
  PlayCircle,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { lmsService } from '../../services/lmsService';
import type { CourseModule, ExternalLink as LessonLink, Lesson } from '../../types/domain';
import { Badge, Card, ConfirmModal, EmptyState, Modal, ProgressBar } from '../../components/ui';
import { formatDate, getYouTubeEmbedUrl } from '../../utils/formatters';

export const CourseDetailPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const {
    db,
    currentUser,
    createModule,
    updateModule,
    reorderModule,
    deleteModule,
    createLesson,
    updateLesson,
    reorderLesson,
    deleteLesson,
    toggleLessonComplete,
    createBatch,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'curriculum' | 'cohort' | 'resources'>('curriculum');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  // Module modal
  const [modModalOpen, setModModalOpen] = useState(false);
  const [editingMod, setEditingMod] = useState<CourseModule | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modDesc, setModDesc] = useState('');

  // Lesson modal
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [lessonTargetModId, setLessonTargetModId] = useState<string>('');
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [lesTitle, setLesTitle] = useState('');
  const [lesText, setLesText] = useState('');
  const [lesVideo, setLesVideo] = useState('');
  const [lesLinks, setLesLinks] = useState<LessonLink[]>([]);
  const [lesResourceIds, setLesResourceIds] = useState<string[]>([]);

  // Delete Confirmations (FR-036)
  const [confirmDeleteMod, setConfirmDeleteMod] = useState<CourseModule | null>(null);
  const [confirmDeleteLesson, setConfirmDeleteLesson] = useState<Lesson | null>(null);

  // Batch Modal (Admin only)
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [batchStart, setBatchStart] = useState('2026-12-01');
  const [batchEnd, setBatchEnd] = useState('2027-02-28');
  const [batchCapacity, setBatchCapacity] = useState(20);

  const course = useMemo(() => db.courses.find((c) => c.id === courseId), [db.courses, courseId]);

  const modules = useMemo(
    () =>
      db.modules
        .filter((m) => m.courseId === courseId)
        .sort((a, b) => a.order - b.order),
    [db.modules, courseId]
  );

  const courseLessons = useMemo(
    () => db.lessons.filter((l) => l.courseId === courseId),
    [db.lessons, courseId]
  );

  const courseResources = useMemo(
    () => db.resources.filter((r) => r.courseId === courseId),
    [db.resources, courseId]
  );

  const courseBatches = useMemo(
    () => db.batches.filter((b) => b.courseId === courseId),
    [db.batches, courseId]
  );

  const courseEnrollments = useMemo(
    () => db.enrollments.filter((e) => e.courseId === courseId),
    [db.enrollments, courseId]
  );

  const completedLessonIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      db.lessonProgress
        .filter((p) => p.studentId === currentUser.id && p.courseId === courseId)
        .map((p) => p.lessonId)
    );
  }, [db.lessonProgress, currentUser, courseId]);

  const activeLesson = useMemo(() => {
    if (selectedLessonId) {
      const found = courseLessons.find((l) => l.id === selectedLessonId);
      if (found) return found;
    }
    const firstMod = modules[0];
    if (!firstMod) return null;
    return (
      courseLessons
        .filter((l) => l.moduleId === firstMod.id)
        .sort((a, b) => a.order - b.order)[0] ?? null
    );
  }, [selectedLessonId, courseLessons, modules]);

  if (!currentUser || !course) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title="Course not found"
        description="The requested course could not be found."
      />
    );
  }

  const isAdmin = currentUser.role === 'admin';
  const isAssignedInstructor =
    currentUser.role === 'instructor' &&
    (course.instructorIds.includes(currentUser.id) ||
      courseBatches.some((b) => b.instructorIds.includes(currentUser.id)));
  const isEnrolledStudent =
    currentUser.role === 'student' &&
    db.enrollments.some((e) => e.studentId === currentUser.id && e.courseId === course.id);

  const canEditCurriculum = (isAdmin || isAssignedInstructor) && course.status !== 'Archived';

  if (currentUser.role === 'student' && !isEnrolledStudent) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title="Enrollment required"
        description="You need to be enrolled in this course to access its lessons and materials."
        action={
          <Link
            to="/student/catalog"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Catalog
          </Link>
        }
      />
    );
  }

  if (currentUser.role === 'instructor' && !isAssignedInstructor) {
    return (
      <EmptyState
        icon={<BookOpen className="h-5 w-5" />}
        title="Not assigned to this course"
        description="You only have access to courses and batches assigned to you."
      />
    );
  }

  const studentProgress =
    currentUser.role === 'student'
      ? lmsService.getCourseProgress(db, currentUser.id, course.id)
      : null;

  const backHref = `/${currentUser.role}/courses`;

  const openCreateModule = () => {
    setEditingMod(null);
    setModTitle('');
    setModDesc('');
    setModModalOpen(true);
  };

  const openEditModule = (mod: CourseModule) => {
    setEditingMod(mod);
    setModTitle(mod.title);
    setModDesc(mod.description ?? '');
    setModModalOpen(true);
  };

  const handleSaveModule = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingMod
      ? updateModule(editingMod.id, modTitle, modDesc)
      : createModule(course.id, modTitle, modDesc);
    if (ok) setModModalOpen(false);
  };

  const openCreateLesson = (moduleId: string) => {
    setEditingLesson(null);
    setLessonTargetModId(moduleId);
    setLesTitle('');
    setLesText('');
    setLesVideo('');
    setLesLinks([]);
    setLesResourceIds([]);
    setLessonModalOpen(true);
  };

  const openEditLesson = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setLessonTargetModId(lesson.moduleId);
    setLesTitle(lesson.title);
    setLesText(lesson.textContent);
    setLesVideo(lesson.videoUrl ?? '');
    setLesLinks(lesson.externalLinks ?? []);
    setLesResourceIds(lesson.attachedResourceIds ?? []);
    setLessonModalOpen(true);
  };

  const handleSaveLesson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLinks = lesLinks.filter((l) => l.label.trim() && l.url.trim());
    const ok = editingLesson
      ? updateLesson(editingLesson.id, {
          title: lesTitle,
          textContent: lesText,
          videoUrl: lesVideo,
          externalLinks: cleanLinks,
          attachedResourceIds: lesResourceIds,
        })
      : createLesson({
          moduleId: lessonTargetModId,
          courseId: course.id,
          title: lesTitle,
          textContent: lesText,
          videoUrl: lesVideo,
          externalLinks: cleanLinks,
          attachedResourceIds: lesResourceIds,
        });
    if (ok) setLessonModalOpen(false);
  };

  const toggleResourceAttach = (resId: string) => {
    setLesResourceIds((prev) =>
      prev.includes(resId) ? prev.filter((id) => id !== resId) : [...prev, resId]
    );
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      createBatch({
        courseId: course.id,
        name: batchName,
        startDate: batchStart,
        endDate: batchEnd,
        capacity: batchCapacity,
        instructorIds: course.instructorIds,
      })
    ) {
      setBatchModalOpen(false);
      setBatchName('');
    }
  };

  const embedUrl = getYouTubeEmbedUrl(activeLesson?.videoUrl);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <Link
          to={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Courses</span>
        </Link>

        <Card className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="indigo">{course.code}</Badge>
                <Badge
                  variant={
                    course.status === 'Published'
                      ? 'emerald'
                      : course.status === 'Archived'
                      ? 'neutral'
                      : 'amber'
                  }
                >
                  {course.status}
                </Badge>
                <Badge variant="sky">{course.level}</Badge>
                <span className="text-xs text-slate-500">{course.duration}</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900">{course.title}</h1>
              <p className="text-sm text-slate-600">{course.description}</p>
            </div>

            {studentProgress && (
              <div className="w-full shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5 lg:w-72">
                <ProgressBar
                  percentage={studentProgress.percentage}
                  label={`${studentProgress.completed} of ${studentProgress.total} lessons completed`}
                />
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'curriculum'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Curriculum ({modules.length} modules • {courseLessons.length} lessons)
            </button>
            {(isAdmin || isAssignedInstructor) && (
              <button
                type="button"
                onClick={() => setActiveTab('cohort')}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === 'cohort'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Batches & Student Progress ({courseEnrollments.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('resources')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'resources'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Course Resources ({courseResources.length})
            </button>
          </div>
        </Card>
      </div>

      {/* Curriculum Tab */}
      {activeTab === 'curriculum' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Modules & Lessons Outline */}
          <div className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">Modules & Lessons</h2>
              {canEditCurriculum && (
                <button
                  type="button"
                  onClick={openCreateModule}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Module</span>
                </button>
              )}
            </div>

            {modules.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No modules yet"
                description={
                  canEditCurriculum
                    ? 'Add your first module to start organizing lessons.'
                    : 'Modules will appear here once published by your instructor.'
                }
              />
            ) : (
              <div className="space-y-3">
                {modules.map((mod, mIdx) => {
                  const lessons = courseLessons
                    .filter((l) => l.moduleId === mod.id)
                    .sort((a, b) => a.order - b.order);
                  const modCompletedCount = lessons.filter((l) =>
                    completedLessonIds.has(l.id)
                  ).length;

                  return (
                    <Card key={mod.id} className="overflow-hidden">
                      <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{mod.title}</p>
                            {mod.description && (
                              <p className="mt-0.5 text-xs text-slate-500">{mod.description}</p>
                            )}
                            {currentUser.role === 'student' && (
                              <p className="mt-1 text-[11px] font-semibold text-indigo-600">
                                {modCompletedCount} of {lessons.length} lessons completed
                              </p>
                            )}
                          </div>
                          {canEditCurriculum && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={mIdx === 0}
                                onClick={() => reorderModule(mod.id, 'up')}
                                title="Move module up"
                                className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={mIdx === modules.length - 1}
                                onClick={() => reorderModule(mod.id, 'down')}
                                title="Move module down"
                                className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModule(mod)}
                                title="Edit module"
                                className="rounded p-1 text-slate-400 hover:bg-white hover:text-indigo-600"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMod(mod)}
                                title="Delete module"
                                className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {lessons.map((lesson, lIdx) => {
                          const isSelected = activeLesson?.id === lesson.id;
                          const isDone = completedLessonIds.has(lesson.id);
                          return (
                            <div
                              key={lesson.id}
                              className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                                isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedLessonId(lesson.id)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                              >
                                {currentUser.role === 'student' ? (
                                  isDone ? (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                  ) : (
                                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                                  )
                                ) : (
                                  <PlayCircle className="h-4 w-4 shrink-0 text-indigo-500" />
                                )}
                                <span
                                  className={`truncate text-xs font-medium ${
                                    isSelected ? 'font-bold text-indigo-700' : 'text-slate-800'
                                  }`}
                                >
                                  {lesson.title}
                                </span>
                              </button>

                              {canEditCurriculum && (
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={lIdx === 0}
                                    onClick={() => reorderLesson(lesson.id, 'up')}
                                    className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={lIdx === lessons.length - 1}
                                    onClick={() => reorderLesson(lesson.id, 'down')}
                                    className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditLesson(lesson)}
                                    className="rounded p-1 text-slate-400 hover:text-indigo-600"
                                  >
                                    <Edit2 className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLesson(lesson)}
                                    className="rounded p-1 text-slate-400 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {canEditCurriculum && (
                          <div className="px-4 py-2">
                            <button
                              type="button"
                              onClick={() => openCreateLesson(mod.id)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Lesson</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Lesson Reader */}
          <div className="lg:col-span-7">
            {!activeLesson ? (
              <EmptyState
                icon={<PlayCircle className="h-5 w-5" />}
                title="Select a lesson"
                description="Choose any lesson from the left outline to view its content, video, and attached materials."
              />
            ) : (
              <Card className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      {modules.find((m) => m.id === activeLesson.moduleId)?.title}
                    </p>
                    <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                      {activeLesson.title}
                    </h2>
                  </div>

                  {currentUser.role === 'student' && course.status !== 'Archived' && (
                    <button
                      type="button"
                      onClick={() => toggleLessonComplete(course.id, activeLesson.id)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                        completedLessonIds.has(activeLesson.id)
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {completedLessonIds.has(activeLesson.id)
                          ? 'Completed (Undo)'
                          : 'Mark Complete'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Video preview (FR-034) */}
                {activeLesson.videoUrl && (
                  <div>
                    {embedUrl ? (
                      <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                        <iframe
                          src={embedUrl}
                          title={activeLesson.title}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <a
                        href={activeLesson.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <PlayCircle className="h-4 w-4" />
                        <span>Open Video Link</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}

                <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed whitespace-pre-line">
                  {activeLesson.textContent || 'No text content provided for this lesson.'}
                </div>

                {/* External Links */}
                {activeLesson.externalLinks.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Reference Links
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {activeLesson.externalLinks.map((lnk, idx) => (
                        <a
                          key={idx}
                          href={lnk.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          <span>{lnk.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Attached Resources */}
                {activeLesson.attachedResourceIds.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      Attached Course Resources
                    </h3>
                    <div className="space-y-2">
                      {activeLesson.attachedResourceIds
                        .map((id) => db.resources.find((r) => r.id === id))
                        .filter((r): r is NonNullable<typeof r> => Boolean(r))
                        .map((res) => (
                          <a
                            key={res.id}
                            href={res.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:border-indigo-300 hover:bg-indigo-50/40"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900">{res.title}</p>
                              {res.description && (
                                <p className="mt-0.5 text-xs text-slate-500">{res.description}</p>
                              )}
                            </div>
                            <Badge variant="indigo">{res.type}</Badge>
                          </a>
                        ))}
                    </div>
                  </div>
                )}
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Cohort / Batches & Per-Student Progress Tab (FR-042) */}
      {activeTab === 'cohort' && (isAdmin || isAssignedInstructor) && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Batches</h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setBatchModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Batch</span>
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {courseBatches.map((b) => {
              const count = db.enrollments.filter((e) => e.batchId === b.id).length;
              return (
                <Card key={b.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900">{b.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDate(b.startDate)} – {formatDate(b.endDate)}
                      </p>
                    </div>
                    <Badge variant={count >= b.capacity ? 'rose' : 'emerald'}>
                      {count}/{b.capacity} seats
                    </Badge>
                  </div>
                </Card>
              );
            })}
          </div>

          <div>
            <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-slate-900">
              <Users className="h-5 w-5 text-indigo-600" />
              <span>Enrolled Students & Progress ({courseEnrollments.length})</span>
            </h2>
            {courseEnrollments.length === 0 ? (
              <Card className="p-5 text-xs text-slate-500">
                No students enrolled in this course yet.
              </Card>
            ) : (
              <div className="space-y-3">
                {courseEnrollments.map((enr) => {
                  const student = db.users.find((u) => u.id === enr.studentId);
                  const batch = db.batches.find((b) => b.id === enr.batchId);
                  const prog = lmsService.getCourseProgress(db, enr.studentId, course.id);
                  return (
                    <Card key={enr.id} className="p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">{student?.name}</p>
                          <p className="text-xs text-slate-500">
                            {student?.email} • {batch?.name}
                          </p>
                        </div>
                        <div className="w-full sm:w-64">
                          <ProgressBar
                            percentage={prog.percentage}
                            label={`${prog.completed}/${prog.total} lessons`}
                            size="sm"
                          />
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Resources Tab */}
      {activeTab === 'resources' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Course Resources</h2>
            <Link
              to={`/${currentUser.role}/resources`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Open Resources Hub →
            </Link>
          </div>
          {courseResources.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-5 w-5" />}
              title="No resources attached"
              description="Instructors and administrators can add helpful links, repositories, and guides."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {courseResources.map((res) => (
                <Card key={res.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="indigo">{res.type}</Badge>
                      <h3 className="mt-2 font-display text-sm font-bold text-slate-900">
                        {res.title}
                      </h3>
                      {res.description && (
                        <p className="mt-1 text-xs text-slate-600">{res.description}</p>
                      )}
                    </div>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Module Modal */}
      <Modal
        open={modModalOpen}
        onClose={() => setModModalOpen(false)}
        title={editingMod ? 'Edit Module' : 'Add Module'}
      >
        <form onSubmit={handleSaveModule} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Module Title *
            </label>
            <input
              type="text"
              required
              value={modTitle}
              onChange={(e) => setModTitle(e.target.value)}
              placeholder="e.g., Module 3: REST APIs & Auth"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={modDesc}
              onChange={(e) => setModDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {editingMod ? 'Save Module' : 'Add Module'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Lesson Modal */}
      <Modal
        open={lessonModalOpen}
        onClose={() => setLessonModalOpen(false)}
        title={editingLesson ? 'Edit Lesson' : 'Add Lesson'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveLesson} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Lesson Title *
            </label>
            <input
              type="text"
              required
              value={lesTitle}
              onChange={(e) => setLesTitle(e.target.value)}
              placeholder="e.g., Building Custom React Hooks"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Lesson Content *
            </label>
            <textarea
              rows={4}
              required
              value={lesText}
              onChange={(e) => setLesText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Video URL (Optional — YouTube URLs embed automatically)
            </label>
            <input
              type="url"
              value={lesVideo}
              onChange={(e) => setLesVideo(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">External Links</label>
              <button
                type="button"
                onClick={() => setLesLinks((prev) => [...prev, { label: '', url: '' }])}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                + Add Link
              </button>
            </div>
            <div className="space-y-2">
              {lesLinks.map((lnk, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Label"
                    value={lnk.label}
                    onChange={(e) =>
                      setLesLinks((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                      )
                    }
                    className="w-1/3 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="url"
                    placeholder="https://..."
                    value={lnk.url}
                    onChange={(e) =>
                      setLesLinks((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                      )
                    }
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setLesLinks((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg px-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {courseResources.length > 0 && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Attach Course Resources
              </label>
              <div className="space-y-1 rounded-xl border border-slate-200 p-2.5">
                {courseResources.map((r) => (
                  <label key={r.id} className="flex cursor-pointer items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={lesResourceIds.includes(r.id)}
                      onChange={() => toggleResourceAttach(r.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="font-medium text-slate-800">{r.title}</span>
                    <Badge variant="neutral">{r.type}</Badge>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLessonModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {editingLesson ? 'Save Lesson' : 'Add Lesson'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={`Add Batch to ${course.code}`}
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Batch Name *</label>
            <input
              type="text"
              required
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g., Cohort B — Evening"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Start</label>
              <input
                type="date"
                required
                value={batchStart}
                onChange={(e) => setBatchStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">End</label>
              <input
                type="date"
                required
                value={batchEnd}
                onChange={(e) => setBatchEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={batchCapacity}
                onChange={(e) => setBatchCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBatchModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5" /> Create Batch
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* FR-036 Delete Confirmations */}
      <ConfirmModal
        open={Boolean(confirmDeleteMod)}
        onClose={() => setConfirmDeleteMod(null)}
        onConfirm={() => confirmDeleteMod && deleteModule(confirmDeleteMod.id)}
        title="Delete Module?"
        message={`Delete "${confirmDeleteMod?.title}" and all of its lessons? Any student completion progress for these lessons will also be removed.`}
        confirmLabel="Delete Module"
      />

      <ConfirmModal
        open={Boolean(confirmDeleteLesson)}
        onClose={() => setConfirmDeleteLesson(null)}
        onConfirm={() => {
          if (confirmDeleteLesson) {
            deleteLesson(confirmDeleteLesson.id);
            if (selectedLessonId === confirmDeleteLesson.id) setSelectedLessonId(null);
          }
        }}
        title="Delete Lesson?"
        message={`Delete "${confirmDeleteLesson?.title}"? Related student progress records for this lesson will also be removed.`}
        confirmLabel="Delete Lesson"
      />
    </div>
  );
};
