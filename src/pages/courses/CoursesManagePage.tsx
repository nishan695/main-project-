import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Edit2,
  FolderPlus,
  Globe,
  Layers,
  Plus,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Course, CourseLevel, CourseStatus } from '../../types/domain';
import { Badge, Card, EmptyState, Modal } from '../../components/ui';

export const CoursesManagePage: React.FC = () => {
  const { db, currentUser, createCourse, updateCourse, setCourseStatus, createBatch } =
    useAppStore();

  const isAdmin = currentUser?.role === 'admin';

  const visibleCourses = useMemo(() => {
    if (!currentUser) return [];
    if (isAdmin) return db.courses;
    const batchCourseIds = new Set(
      db.batches
        .filter((b) => b.instructorIds.includes(currentUser.id))
        .map((b) => b.courseId)
    );
    return db.courses.filter(
      (c) => c.instructorIds.includes(currentUser.id) || batchCourseIds.has(c.id)
    );
  }, [db.courses, db.batches, currentUser, isAdmin]);

  const instructors = useMemo(
    () => db.users.filter((u) => u.role === 'instructor' && u.status === 'active'),
    [db.users]
  );

  // Course Modal State
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [level, setLevel] = useState<CourseLevel>('Intermediate');
  const [duration, setDuration] = useState('10 Weeks');
  const [status, setStatus] = useState<CourseStatus>('Published');
  const [selectedInstructorIds, setSelectedInstructorIds] = useState<string[]>([]);

  // Batch Modal State
  const [batchModalCourse, setBatchModalCourse] = useState<Course | null>(null);
  const [batchName, setBatchName] = useState('');
  const [startDate, setStartDate] = useState('2026-12-01');
  const [endDate, setEndDate] = useState('2027-02-28');
  const [capacity, setCapacity] = useState(20);
  const [batchInstructorIds, setBatchInstructorIds] = useState<string[]>([]);

  const openCreateCourse = () => {
    setEditingCourse(null);
    setTitle('');
    setCode('');
    setDescription('');
    setCategory('Web Development');
    setLevel('Intermediate');
    setDuration('10 Weeks');
    setStatus('Published');
    setSelectedInstructorIds(instructors[0] ? [instructors[0].id] : []);
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: Course) => {
    setEditingCourse(c);
    setTitle(c.title);
    setCode(c.code);
    setDescription(c.description);
    setCategory(c.category);
    setLevel(c.level);
    setDuration(c.duration);
    setStatus(c.status);
    setSelectedInstructorIds(c.instructorIds);
    setCourseModalOpen(true);
  };

  const toggleInstructor = (id: string, list: string[], setter: (v: string[]) => void) => {
    if (list.includes(id)) {
      setter(list.filter((item) => item !== id));
    } else {
      setter([...list, id]);
    }
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCourse) {
      const ok = updateCourse(editingCourse.id, {
        title,
        code,
        description,
        category,
        level,
        duration,
        status,
        instructorIds: selectedInstructorIds,
      });
      if (ok) setCourseModalOpen(false);
    } else {
      const id = createCourse({
        title,
        code,
        description,
        category,
        level,
        duration,
        status,
        instructorIds: selectedInstructorIds,
      });
      if (id) setCourseModalOpen(false);
    }
  };

  const openBatchModal = (c: Course) => {
    setBatchModalCourse(c);
    setBatchName('');
    setStartDate('2026-12-01');
    setEndDate('2027-02-28');
    setCapacity(20);
    setBatchInstructorIds(c.instructorIds);
  };

  const handleCreateBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchModalCourse) return;
    const ok = createBatch({
      courseId: batchModalCourse.id,
      name: batchName,
      startDate,
      endDate,
      capacity,
      instructorIds: batchInstructorIds,
    });
    if (ok) setBatchModalCourse(null);
  };

  const basePath = isAdmin ? '/admin/courses' : '/instructor/courses';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isAdmin ? 'Courses & Batches' : 'Assigned Courses'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isAdmin
              ? 'Create courses, assign instructors, manage batches, and control publication status.'
              : 'Access your assigned courses, manage curriculum modules/lessons, and view cohort progress.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateCourse}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Create Course</span>
          </button>
        )}
      </div>

      {visibleCourses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No courses available"
          description={
            isAdmin
              ? 'Create your first SkillShikshya course to get started.'
              : 'You are not assigned to any courses or batches yet.'
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visibleCourses.map((course) => {
            const courseBatches = db.batches.filter((b) => b.courseId === course.id);
            const enrolledCount = db.enrollments.filter((e) => e.courseId === course.id).length;
            const modCount = db.modules.filter((m) => m.courseId === course.id).length;
            const lessonCount = db.lessons.filter((l) => l.courseId === course.id).length;
            const assignedNames = course.instructorIds
              .map((id) => db.users.find((u) => u.id === id)?.name)
              .filter(Boolean);

            return (
              <Card key={course.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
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
                    </div>
                    <span className="text-xs font-medium text-slate-500">{course.duration}</span>
                  </div>

                  <Link
                    to={`${basePath}/${course.id}`}
                    className="mt-3 block font-display text-lg font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {course.title}
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {course.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      {courseBatches.length} batches
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      {enrolledCount} students
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                      {modCount} modules • {lessonCount} lessons
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600">
                    <span className="font-semibold">Instructors:</span>{' '}
                    {assignedNames.length > 0 ? assignedNames.join(', ') : 'Unassigned'}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <Link
                    to={`${basePath}/${course.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Open Curriculum & Workspace
                  </Link>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditCourse(course)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openBatchModal(course)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span>+ Batch</span>
                      </button>
                      {course.status !== 'Published' && (
                        <button
                          type="button"
                          onClick={() => setCourseStatus(course.id, 'Published')}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Publish</span>
                        </button>
                      )}
                      {course.status !== 'Archived' && (
                        <button
                          type="button"
                          onClick={() => setCourseStatus(course.id, 'Archived')}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>Archive</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Course Create/Edit Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Course' : 'Create New Course'}
        subtitle="Configure course details, publication status, and instructor assignments"
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Course Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Node.js & PostgreSQL Backend"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="NOD-201"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Web Development"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Duration *</label>
              <input
                type="text"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="10 Weeks"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CourseLevel)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CourseStatus)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="Draft">Draft</option>
                <option value="Published">Published</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Assign Instructor(s)
            </label>
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
              {instructors.map((inst) => (
                <label key={inst.id} className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedInstructorIds.includes(inst.id)}
                    onChange={() =>
                      toggleInstructor(inst.id, selectedInstructorIds, setSelectedInstructorIds)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-medium text-slate-800">{inst.name}</span>
                  <span className="text-slate-400">({inst.email})</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {editingCourse ? 'Save Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Batch Create Modal */}
      <Modal
        open={Boolean(batchModalCourse)}
        onClose={() => setBatchModalCourse(null)}
        title={`Create Batch — ${batchModalCourse?.code ?? ''}`}
        subtitle={batchModalCourse?.title}
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Batch Name *</label>
            <input
              type="text"
              required
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="e.g., Spring 2027 — Afternoon Cohort"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">End Date *</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Capacity *</label>
              <input
                type="number"
                min={1}
                required
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Batch Instructor(s)
            </label>
            <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
              {instructors.map((inst) => (
                <label key={inst.id} className="flex cursor-pointer items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={batchInstructorIds.includes(inst.id)}
                    onChange={() =>
                      toggleInstructor(inst.id, batchInstructorIds, setBatchInstructorIds)
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span className="font-medium text-slate-800">{inst.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBatchModalCourse(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Create Batch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
