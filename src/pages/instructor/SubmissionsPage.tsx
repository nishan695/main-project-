import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, GraduationCap } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Submission, SubmissionStatus } from '../../types/domain';
import { Badge, Card, EmptyState, Modal } from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

export const SubmissionsPage: React.FC = () => {
  const { db, currentUser, gradeSubmission } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<'All' | SubmissionStatus>('All');
  const [courseFilter, setCourseFilter] = useState<string>('All');

  // Grade Modal
  const [gradingSub, setGradingSub] = useState<Submission | null>(null);
  const [marks, setMarks] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>('');

  const assignedCourses = useMemo(() => {
    if (!currentUser) return [];
    const batchCourseIds = new Set(
      db.batches
        .filter((b) => b.instructorIds.includes(currentUser.id))
        .map((b) => b.courseId)
    );
    return db.courses.filter(
      (c) => c.instructorIds.includes(currentUser.id) || batchCourseIds.has(c.id)
    );
  }, [db.courses, db.batches, currentUser]);

  const assignedCourseIds = useMemo(
    () => new Set(assignedCourses.map((c) => c.id)),
    [assignedCourses]
  );

  const filteredSubmissions = useMemo(() => {
    return db.submissions.filter((s) => {
      if (!assignedCourseIds.has(s.courseId)) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (courseFilter !== 'All' && s.courseId !== courseFilter) return false;
      return true;
    });
  }, [db.submissions, assignedCourseIds, statusFilter, courseFilter]);

  const openGradeModal = (sub: Submission) => {
    const asg = db.assignments.find((a) => a.id === sub.assignmentId);
    setGradingSub(sub);
    setMarks(sub.marks ?? Math.round((asg?.maxMarks ?? 100) * 0.85));
    setFeedback(sub.feedback ?? '');
  };

  useEffect(() => {
    const targetSubId = searchParams.get('grade');
    if (targetSubId) {
      const found = db.submissions.find((s) => s.id === targetSubId);
      if (found) {
        openGradeModal(found);
        setSearchParams({}, { replace: true });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  if (!currentUser) return null;

  const gradingAssignment = gradingSub
    ? db.assignments.find((a) => a.id === gradingSub.assignmentId)
    : null;

  const handleGradeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub) return;
    if (gradeSubmission(gradingSub.id, { marks, feedback })) {
      setGradingSub(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Submissions & Grading Queue
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Filter student submissions by status, inspect links, and award marks with feedback.
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Assigned Courses</option>
            {assignedCourses.map((c) => (
              <option key={c.id} value={c.id}>
                [{c.code}] {c.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | SubmissionStatus)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="All">All Statuses</option>
            <option value="Submitted">Submitted</option>
            <option value="Late">Late</option>
            <option value="Graded">Graded</option>
          </select>
        </div>
      </Card>

      {filteredSubmissions.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-5 w-5" />}
          title="No submissions found"
          description="Student assignment submissions matching your filters will appear here."
        />
      ) : (
        <div className="space-y-3">
          {filteredSubmissions.map((sub) => {
            const student = db.users.find((u) => u.id === sub.studentId);
            const course = db.courses.find((c) => c.id === sub.courseId);
            const asg = db.assignments.find((a) => a.id === sub.assignmentId);
            return (
              <Card key={sub.id} className="p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-slate-900">
                        {student?.name ?? 'Student'}
                      </span>
                      <Badge variant="indigo">{course?.code}</Badge>
                      <Badge
                        variant={
                          sub.status === 'Graded'
                            ? 'emerald'
                            : sub.status === 'Late'
                            ? 'amber'
                            : 'sky'
                        }
                      >
                        {sub.status}
                      </Badge>
                      {sub.status === 'Graded' && (
                        <Badge variant="emerald">
                          {sub.marks} / {asg?.maxMarks}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-800">{asg?.title}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <a
                        href={sub.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                      >
                        GitHub Repo <ExternalLink className="h-3 w-3" />
                      </a>
                      {sub.deployedUrl && (
                        <a
                          href={sub.deployedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                        >
                          Live Demo <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <span className="text-slate-400">
                        Submitted {formatDateTime(sub.submittedAt)}
                      </span>
                    </div>
                    {sub.notes && <p className="text-xs text-slate-600">Notes: {sub.notes}</p>}
                    {sub.feedback && (
                      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                        <span className="font-semibold">Feedback:</span> {sub.feedback}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openGradeModal(sub)}
                    className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    {sub.status === 'Graded' ? 'Update Grade' : 'Grade Submission'}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Grading Modal (<= 3 interactions per G-04) */}
      <Modal
        open={Boolean(gradingSub)}
        onClose={() => setGradingSub(null)}
        title="Grade Submission"
        subtitle={gradingAssignment ? `${gradingAssignment.title} (Max ${gradingAssignment.maxMarks} marks)` : undefined}
      >
        <form onSubmit={handleGradeSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Marks (0 – {gradingAssignment?.maxMarks ?? 100}) *
            </label>
            <input
              type="number"
              min={0}
              max={gradingAssignment?.maxMarks ?? 100}
              required
              value={marks}
              onChange={(e) => setMarks(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Constructive Feedback *
            </label>
            <textarea
              rows={4}
              required
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Write clear feedback on strengths and improvements..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGradingSub(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save Grade & Notify Student
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
