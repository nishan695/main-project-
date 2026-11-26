import React, { useMemo, useState } from 'react';
import { Check, Plus, UserCheck, X } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { EnrollmentRequestStatus } from '../../types/domain';
import { Badge, Card, EmptyState, Modal } from '../../components/ui';
import { formatDate } from '../../utils/formatters';

export const EnrollmentsPage: React.FC = () => {
  const { db, approveEnrollmentRequest, rejectEnrollmentRequest, manualEnroll } = useAppStore();
  const [tab, setTab] = useState<'requests' | 'enrolled'>('requests');
  const [statusFilter, setStatusFilter] = useState<'All' | EnrollmentRequestStatus>('All');

  // Reject Modal
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Manual Enroll Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');

  const students = useMemo(
    () => db.users.filter((u) => u.role === 'student' && u.status === 'active'),
    [db.users]
  );

  const enrollableCourses = useMemo(
    () => db.courses.filter((c) => c.status !== 'Archived'),
    [db.courses]
  );

  const courseBatches = useMemo(
    () => db.batches.filter((b) => b.courseId === courseId),
    [db.batches, courseId]
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'All') return db.enrollmentRequests;
    return db.enrollmentRequests.filter((r) => r.status === statusFilter);
  }, [db.enrollmentRequests, statusFilter]);

  const openManualModal = () => {
    const firstStu = students[0]?.id ?? '';
    const firstCourse = enrollableCourses[0]?.id ?? '';
    const firstBatch = db.batches.find((b) => b.courseId === firstCourse)?.id ?? '';
    setStudentId(firstStu);
    setCourseId(firstCourse);
    setBatchId(firstBatch);
    setManualOpen(true);
  };

  const handleCourseChange = (newCourseId: string) => {
    setCourseId(newCourseId);
    const firstBatch = db.batches.find((b) => b.courseId === newCourseId)?.id ?? '';
    setBatchId(firstBatch);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualEnroll(studentId, courseId, batchId)) {
      setManualOpen(false);
    }
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rejectId && rejectEnrollmentRequest(rejectId, rejectReason)) {
      setRejectId(null);
      setRejectReason('');
    }
  };

  const reqStatusBadge = (status: EnrollmentRequestStatus) => {
    if (status === 'Approved') return 'emerald';
    if (status === 'Pending') return 'amber';
    if (status === 'Rejected') return 'rose';
    return 'neutral';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Enrollment Management
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Review student enrollment requests or manually enroll students into course batches.
          </p>
        </div>
        <button
          type="button"
          onClick={openManualModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Manual Enroll Student</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'requests' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Requests ({db.enrollmentRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('enrolled')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'enrolled' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Active Enrollments ({db.enrollments.length})
          </button>
        </div>

        {tab === 'requests' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | EnrollmentRequestStatus)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="All">All Request Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Withdrawn">Withdrawn</option>
          </select>
        )}
      </div>

      {tab === 'requests' ? (
        filteredRequests.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="h-5 w-5" />}
            title="No enrollment requests found"
            description="Requests submitted by students from the catalog will appear here."
          />
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req) => {
              const student = db.users.find((u) => u.id === req.studentId);
              const course = db.courses.find((c) => c.id === req.courseId);
              const batch = db.batches.find((b) => b.id === req.batchId);
              const batchEnrolled = db.enrollments.filter((e) => e.batchId === req.batchId).length;
              return (
                <Card key={req.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {student?.name ?? 'Unknown Student'}
                        </span>
                        <Badge variant={reqStatusBadge(req.status)}>{req.status}</Badge>
                        <span className="text-xs text-slate-400">
                          Requested {formatDate(req.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-indigo-700">
                        {course?.title} • {batch?.name} ({batchEnrolled}/{batch?.capacity ?? '?'}{' '}
                        seats)
                      </p>
                      {req.note && <p className="text-xs text-slate-600">Note: “{req.note}”</p>}
                      {req.rejectionReason && (
                        <p className="text-xs text-rose-700">
                          Rejection reason: {req.rejectionReason}
                        </p>
                      )}
                    </div>

                    {req.status === 'Pending' && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => approveEnrollmentRequest(req.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectId(req.id);
                            setRejectReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {db.enrollments.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="h-5 w-5" />}
              title="No active enrollments"
              description="Approve a student request or manually enroll a student."
            />
          ) : (
            db.enrollments.map((enr) => {
              const student = db.users.find((u) => u.id === enr.studentId);
              const course = db.courses.find((c) => c.id === enr.courseId);
              const batch = db.batches.find((b) => b.id === enr.batchId);
              return (
                <Card key={enr.id} className="p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{student?.name}</span>
                        <Badge variant={enr.source === 'manual' ? 'indigo' : 'emerald'}>
                          {enr.source === 'manual' ? 'Manual' : 'Approved Request'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {course?.code} — {course?.title} • {batch?.name}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      Enrolled {formatDate(enr.enrolledAt)}
                    </span>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Reject Modal */}
      <Modal
        open={Boolean(rejectId)}
        onClose={() => setRejectId(null)}
        title="Reject Enrollment Request"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Reason (Optional)
            </label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Prerequisite course required or batch is reserved..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectId(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Enroll Modal */}
      <Modal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Manual Student Enrollment"
        subtitle="Directly enroll a student into a course and batch"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Student *</label>
            <select
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
            <select
              required
              value={courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {enrollableCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  [{c.code}] {c.title} ({c.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Batch *</label>
            {courseBatches.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                This course has no batches yet. Create a batch under Courses & Batches first.
              </p>
            ) : (
              <select
                required
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {courseBatches.map((b) => {
                  const count = db.enrollments.filter((e) => e.batchId === b.id).length;
                  return (
                    <option key={b.id} value={b.id}>
                      {b.name} ({count}/{b.capacity} seats)
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setManualOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!studentId || !courseId || !batchId}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Enroll Student
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
