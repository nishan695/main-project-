import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Compass, Search, Send, Undo2 } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Course } from '../../types/domain';
import { Badge, Card, EmptyState, Modal } from '../../components/ui';
import { formatDate } from '../../utils/formatters';

export const StudentCatalogPage: React.FC = () => {
  const { db, currentUser, requestEnrollment, withdrawEnrollmentRequest } = useAppStore();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [detailCourse, setDetailCourse] = useState<Course | null>(null);

  // Enrollment Request Modal
  const [requestCourse, setRequestCourse] = useState<Course | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [requestNote, setRequestNote] = useState('');

  const publishedCourses = useMemo(
    () => db.courses.filter((c) => c.status === 'Published'),
    [db.courses]
  );

  const categories = useMemo(() => {
    const set = new Set(publishedCourses.map((c) => c.category));
    return ['All', ...Array.from(set)];
  }, [publishedCourses]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publishedCourses.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (
        q &&
        !c.title.toLowerCase().includes(q) &&
        !c.code.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [publishedCourses, search, categoryFilter]);

  const myRequests = useMemo(() => {
    if (!currentUser) return [];
    return db.enrollmentRequests.filter((r) => r.studentId === currentUser.id);
  }, [db.enrollmentRequests, currentUser]);

  const openRequestModal = (course: Course) => {
    const batches = db.batches.filter((b) => b.courseId === course.id);
    setRequestCourse(course);
    setSelectedBatchId(batches[0]?.id ?? '');
    setRequestNote('');
  };

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestCourse) return;
    if (requestEnrollment(requestCourse.id, selectedBatchId, requestNote)) {
      setRequestCourse(null);
    }
  };

  if (!currentUser) return null;

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Course Catalog</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Browse published SkillShikshya courses, inspect the curriculum outline, and request enrollment.
          </p>
        </div>

        <Card className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, code, or topic..."
                className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </Card>

        {filteredCourses.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-5 w-5" />}
            title="No published courses match"
            description="Try adjusting your search keywords or category filter."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const isEnrolled = db.enrollments.some(
                (e) => e.studentId === currentUser.id && e.courseId === course.id
              );
              const pendingReq = myRequests.find(
                (r) => r.courseId === course.id && r.status === 'Pending'
              );
              const batches = db.batches.filter((b) => b.courseId === course.id);
              const instructorNames = course.instructorIds
                .map((id) => db.users.find((u) => u.id === id)?.name)
                .filter(Boolean);

              return (
                <Card key={course.id} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="indigo">{course.code}</Badge>
                      <Badge variant="sky">{course.level}</Badge>
                    </div>
                    <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
                      {course.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-600">
                      {course.description}
                    </p>
                    <div className="mt-4 space-y-1 text-xs text-slate-500">
                      <p>
                        <span className="font-semibold text-slate-700">Category:</span>{' '}
                        {course.category} • {course.duration}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-700">Instructor:</span>{' '}
                        {instructorNames.join(', ') || 'TBA'}
                      </p>
                      <p>
                        <span className="font-semibold text-slate-700">Batches:</span>{' '}
                        {batches.length} available
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setDetailCourse(course)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Course Details
                    </button>
                    {isEnrolled ? (
                      <Link
                        to={`/student/courses/${course.id}`}
                        className="inline-flex flex-1 items-center justify-center rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Enrolled — Open
                      </Link>
                    ) : pendingReq ? (
                      <Badge variant="amber" className="px-3 py-1.5">
                        Request Pending
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        disabled={batches.length === 0}
                        onClick={() => openRequestModal(course)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{batches.length === 0 ? 'No Batches' : 'Request Enrollment'}</span>
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* FR-027 & FR-028 Student's Enrollment Requests */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900">My Enrollment Requests</h2>
        {myRequests.length === 0 ? (
          <Card className="p-4 text-xs text-slate-500">
            You have not submitted any enrollment requests yet.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {myRequests.map((req) => {
              const course = db.courses.find((c) => c.id === req.courseId);
              const batch = db.batches.find((b) => b.id === req.batchId);
              const variant =
                req.status === 'Approved'
                  ? 'emerald'
                  : req.status === 'Pending'
                  ? 'amber'
                  : req.status === 'Rejected'
                  ? 'rose'
                  : 'neutral';
              return (
                <Card key={req.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{course?.title}</span>
                        <Badge variant={variant}>{req.status}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Batch: {batch?.name} • Requested {formatDate(req.createdAt)}
                      </p>
                      {req.rejectionReason && (
                        <p className="mt-1 text-xs text-rose-700">Reason: {req.rejectionReason}</p>
                      )}
                    </div>
                    {req.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => withdrawEnrollmentRequest(req.id)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        <span>Withdraw Request</span>
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Course Detail Modal (FR-021) */}
      <Modal
        open={Boolean(detailCourse)}
        onClose={() => setDetailCourse(null)}
        title={detailCourse?.title ?? ''}
        subtitle={`${detailCourse?.code ?? ''} • ${detailCourse?.category ?? ''} • ${detailCourse?.duration ?? ''}`}
        maxWidth="max-w-2xl"
      >
        {detailCourse && (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-slate-700">{detailCourse.description}</p>

            <div>
              <h3 className="mb-2 font-display text-sm font-bold text-slate-900">
                Available Batches
              </h3>
              <div className="space-y-2">
                {db.batches
                  .filter((b) => b.courseId === detailCourse.id)
                  .map((b) => {
                    const count = db.enrollments.filter((e) => e.batchId === b.id).length;
                    return (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{b.name}</p>
                          <p className="text-slate-500">
                            {formatDate(b.startDate)} – {formatDate(b.endDate)}
                          </p>
                        </div>
                        <Badge variant={count >= b.capacity ? 'rose' : 'emerald'}>
                          {count}/{b.capacity} seats filled
                        </Badge>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-display text-sm font-bold text-slate-900">
                Curriculum Outline
              </h3>
              {db.modules.filter((m) => m.courseId === detailCourse.id).length === 0 ? (
                <p className="text-xs text-slate-500">Curriculum outline coming soon.</p>
              ) : (
                <div className="space-y-2">
                  {db.modules
                    .filter((m) => m.courseId === detailCourse.id)
                    .sort((a, b) => a.order - b.order)
                    .map((mod) => {
                      const lessons = db.lessons
                        .filter((l) => l.moduleId === mod.id)
                        .sort((a, b) => a.order - b.order);
                      return (
                        <div key={mod.id} className="rounded-xl border border-slate-200 p-3">
                          <p className="flex items-center gap-2 text-xs font-bold text-slate-900">
                            <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                            <span>{mod.title}</span>
                          </p>
                          <ul className="mt-1.5 space-y-1 pl-5 text-xs text-slate-600 list-disc">
                            {lessons.map((l) => (
                              <li key={l.id}>{l.title}</li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Request Enrollment Modal (FR-024) */}
      <Modal
        open={Boolean(requestCourse)}
        onClose={() => setRequestCourse(null)}
        title="Request Enrollment"
        subtitle={requestCourse?.title}
      >
        {requestCourse && (
          <form onSubmit={handleRequestSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Select Batch *
              </label>
              <select
                required
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {db.batches
                  .filter((b) => b.courseId === requestCourse.id)
                  .map((b) => {
                    const count = db.enrollments.filter((e) => e.batchId === b.id).length;
                    return (
                      <option key={b.id} value={b.id}>
                        {b.name} ({count}/{b.capacity} seats)
                      </option>
                    );
                  })}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Note to Admin (Optional)
              </label>
              <textarea
                rows={3}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="Share your learning background or preferred schedule..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRequestCourse(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
