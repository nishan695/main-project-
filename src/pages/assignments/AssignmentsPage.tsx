import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CheckSquare,
  Edit2,
  ExternalLink,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Assignment } from '../../types/domain';
import { Badge, Card, ConfirmModal, EmptyState, Modal } from '../../components/ui';
import { formatDateTime, isPastDue } from '../../utils/formatters';

export const AssignmentsPage: React.FC = () => {
  const {
    db,
    currentUser,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    submitAssignment,
  } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();

  // Instructor Create/Edit Modal
  const [asgModalOpen, setAsgModalOpen] = useState(false);
  const [editingAsg, setEditingAsg] = useState<Assignment | null>(null);
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('2026-12-05T23:59');
  const [maxMarks, setMaxMarks] = useState(100);
  const [confirmDeleteAsg, setConfirmDeleteAsg] = useState<Assignment | null>(null);

  // Student Submit Modal
  const [submitAsg, setSubmitAsg] = useState<Assignment | null>(null);
  const [githubUrl, setGithubUrl] = useState('');
  const [deployedUrl, setDeployedUrl] = useState('');
  const [notes, setNotes] = useState('');

  const assignedCourses = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return db.courses;
    const batchCourseIds = new Set(
      db.batches
        .filter((b) => b.instructorIds.includes(currentUser.id))
        .map((b) => b.courseId)
    );
    return db.courses.filter(
      (c) => c.instructorIds.includes(currentUser.id) || batchCourseIds.has(c.id)
    );
  }, [db.courses, db.batches, currentUser]);

  const visibleAssignments = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return db.assignments;
    if (currentUser.role === 'instructor') {
      const ids = new Set(assignedCourses.map((c) => c.id));
      return db.assignments.filter((a) => ids.has(a.courseId));
    }
    // Student
    const enrollMap = new Map(
      db.enrollments.filter((e) => e.studentId === currentUser.id).map((e) => [e.courseId, e.batchId])
    );
    return db.assignments.filter((a) => {
      const bId = enrollMap.get(a.courseId);
      if (!bId) return false;
      return !a.batchId || a.batchId === bId;
    });
  }, [db.assignments, db.enrollments, assignedCourses, currentUser]);

  // Quick-open submit modal from Dashboard ?submit=<id>
  useEffect(() => {
    const targetId = searchParams.get('submit');
    if (targetId && currentUser?.role === 'student') {
      const found = visibleAssignments.find((a) => a.id === targetId);
      if (found) {
        const existing = db.submissions.find(
          (s) => s.assignmentId === found.id && s.studentId === currentUser.id
        );
        if (!existing || existing.status !== 'Graded') {
          setSubmitAsg(found);
          setGithubUrl(existing?.githubUrl ?? '');
          setDeployedUrl(existing?.deployedUrl ?? '');
          setNotes(existing?.notes ?? '');
        }
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, visibleAssignments, currentUser, db.submissions, setSearchParams]);

  if (!currentUser) return null;

  const isInstructor = currentUser.role === 'instructor';
  const isStudent = currentUser.role === 'student';

  const openCreateModal = () => {
    setEditingAsg(null);
    setCourseId(assignedCourses[0]?.id ?? '');
    setBatchId('');
    setTitle('');
    setDescription('');
    setDueDate('2026-12-05T23:59');
    setMaxMarks(100);
    setAsgModalOpen(true);
  };

  const openEditModal = (asg: Assignment) => {
    setEditingAsg(asg);
    setCourseId(asg.courseId);
    setBatchId(asg.batchId ?? '');
    setTitle(asg.title);
    setDescription(asg.description);
    setDueDate(asg.dueDate);
    setMaxMarks(asg.maxMarks);
    setAsgModalOpen(true);
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingAsg
      ? updateAssignment(editingAsg.id, {
          title,
          description,
          dueDate,
          maxMarks,
          batchId: batchId || undefined,
        })
      : createAssignment({
          courseId,
          batchId: batchId || undefined,
          title,
          description,
          dueDate,
          maxMarks,
        });
    if (ok) setAsgModalOpen(false);
  };

  const openSubmitModal = (asg: Assignment) => {
    const existing = db.submissions.find(
      (s) => s.assignmentId === asg.id && s.studentId === currentUser.id
    );
    setSubmitAsg(asg);
    setGithubUrl(existing?.githubUrl ?? '');
    setDeployedUrl(existing?.deployedUrl ?? '');
    setNotes(existing?.notes ?? '');
  };

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitAsg) return;
    if (submitAssignment(submitAsg.id, { githubUrl, deployedUrl, notes })) {
      setSubmitAsg(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Assignments</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {isStudent
              ? 'Submit your GitHub repositories, live demos, and review graded feedback.'
              : isInstructor
              ? 'Publish assignments for your assigned courses and track student submissions.'
              : 'Read-only overview of all published course assignments.'}
          </p>
        </div>
        {isInstructor && (
          <button
            type="button"
            disabled={assignedCourses.length === 0}
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Create Assignment</span>
          </button>
        )}
      </div>

      {visibleAssignments.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-5 w-5" />}
          title="No assignments yet"
          description={
            isInstructor
              ? 'Create your first assignment to notify enrolled students.'
              : 'Assignments published for your enrolled courses will appear here.'
          }
        />
      ) : (
        <div className="space-y-4">
          {visibleAssignments.map((asg) => {
            const course = db.courses.find((c) => c.id === asg.courseId);
            const batch = asg.batchId ? db.batches.find((b) => b.id === asg.batchId) : null;
            const mySub = isStudent
              ? db.submissions.find(
                  (s) => s.assignmentId === asg.id && s.studentId === currentUser.id
                )
              : null;
            const subCount = db.submissions.filter((s) => s.assignmentId === asg.id).length;
            const overdue = isPastDue(asg.dueDate);

            return (
              <Card key={asg.id} className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="indigo">{course?.code}</Badge>
                      {batch && <Badge variant="neutral">{batch.name}</Badge>}
                      <Badge variant={overdue ? 'rose' : 'amber'}>
                        Due {formatDateTime(asg.dueDate)}
                      </Badge>
                      <Badge variant="sky">{asg.maxMarks} Marks</Badge>
                      {mySub && (
                        <Badge
                          variant={
                            mySub.status === 'Graded'
                              ? 'emerald'
                              : mySub.status === 'Late'
                              ? 'amber'
                              : 'indigo'
                          }
                        >
                          {mySub.status}
                        </Badge>
                      )}
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-900">{asg.title}</h2>
                    <p className="text-sm leading-relaxed text-slate-600">{asg.description}</p>

                    {/* Student Submission & Grade Box (FR-051) */}
                    {mySub && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={mySub.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                          >
                            GitHub Repo <ExternalLink className="h-3 w-3" />
                          </a>
                          {mySub.deployedUrl && (
                            <a
                              href={mySub.deployedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                            >
                              Live Demo <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          <span className="text-slate-400">
                            Submitted {formatDateTime(mySub.submittedAt)}
                          </span>
                        </div>
                        {mySub.notes && (
                          <p className="text-slate-600">
                            <span className="font-semibold">Your notes:</span> {mySub.notes}
                          </p>
                        )}
                        {mySub.status === 'Graded' && (
                          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
                            <div className="flex items-center justify-between gap-2 font-bold">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                Graded Result
                              </span>
                              <span>
                                {mySub.marks} / {asg.maxMarks}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed">{mySub.feedback}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {isStudent && (
                      <>
                        {mySub?.status === 'Graded' ? (
                          <Badge variant="emerald" className="px-3 py-1.5">
                            Finalized ({mySub.marks}/{asg.maxMarks})
                          </Badge>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openSubmitModal(asg)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>{mySub ? 'Update Submission' : 'Submit Assignment'}</span>
                          </button>
                        )}
                      </>
                    )}

                    {isInstructor && (
                      <>
                        <Link
                          to="/instructor/submissions"
                          className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          Submissions ({subCount})
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(asg)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAsg(asg)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}

                    {currentUser.role === 'admin' && (
                      <Badge variant="neutral">{subCount} submissions</Badge>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Instructor Create/Edit Assignment Modal */}
      <Modal
        open={asgModalOpen}
        onClose={() => setAsgModalOpen(false)}
        title={editingAsg ? 'Edit Assignment' : 'Create Assignment'}
        subtitle="Students in the selected course/batch will receive an immediate notification"
      >
        <form onSubmit={handleSaveAssignment} className="space-y-4">
          {!editingAsg && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
                <select
                  required
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    setBatchId('');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {assignedCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.code}] {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Batch (Optional)
                </label>
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All batches in course</option>
                  {db.batches
                    .filter((b) => b.courseId === courseId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Build a RESTful Book Catalog"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Instructions / Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Due Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Maximum Marks *
              </label>
              <input
                type="number"
                min={1}
                required
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAsgModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {editingAsg ? 'Save Changes' : 'Publish Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Submission Modal (FR-046, FR-047) */}
      <Modal
        open={Boolean(submitAsg)}
        onClose={() => setSubmitAsg(null)}
        title={`Submit Assignment — ${submitAsg?.title ?? ''}`}
        subtitle="Provide your GitHub repository URL, optional live deployment URL, and notes"
      >
        <form onSubmit={handleStudentSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              GitHub Repository URL *
            </label>
            <input
              type="url"
              required
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username/project-repo"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Deployed Demo URL (Optional)
            </label>
            <input
              type="url"
              value={deployedUrl}
              onChange={(e) => setDeployedUrl(e.target.value)}
              placeholder="https://my-app.vercel.app"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Submission Notes (Optional)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Highlight features implemented or any notes for your instructor..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSubmitAsg(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Submit Work
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDeleteAsg)}
        onClose={() => setConfirmDeleteAsg(null)}
        onConfirm={() => confirmDeleteAsg && deleteAssignment(confirmDeleteAsg.id)}
        title="Delete Assignment?"
        message={`Delete "${confirmDeleteAsg?.title}" and all associated student submissions?`}
        confirmLabel="Delete"
      />
    </div>
  );
};
