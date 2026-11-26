import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckSquare,
  GraduationCap,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { Badge, Card, EmptyState, StatCard } from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

export const InstructorDashboard: React.FC = () => {
  const { db, currentUser } = useAppStore();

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

  const assignedBatches = useMemo(() => {
    if (!currentUser) return [];
    return db.batches.filter(
      (b) => assignedCourseIds.has(b.courseId) || b.instructorIds.includes(currentUser.id)
    );
  }, [db.batches, assignedCourseIds, currentUser]);

  const activeStudentCount = useMemo(() => {
    const ids = new Set(
      db.enrollments
        .filter((e) => assignedCourseIds.has(e.courseId))
        .map((e) => e.studentId)
    );
    return ids.size;
  }, [db.enrollments, assignedCourseIds]);

  const pendingSubmissions = useMemo(
    () =>
      db.submissions.filter(
        (s) => assignedCourseIds.has(s.courseId) && s.status !== 'Graded'
      ),
    [db.submissions, assignedCourseIds]
  );

  const upcomingSessions = useMemo(
    () =>
      db.sessions
        .filter((s) => assignedCourseIds.has(s.courseId))
        .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
        .slice(0, 4),
    [db.sessions, assignedCourseIds]
  );

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Instructor Overview — {currentUser.name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage curriculum, publish assignments, grade submissions, and host live sessions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/instructor/assignments"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Create Assignment
          </Link>
          <Link
            to="/instructor/submissions"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <span>Grade Submissions</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned Courses"
          value={assignedCourses.length}
          hint={`${assignedBatches.length} batches`}
          icon={<BookOpen className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Enrolled Students"
          value={activeStudentCount}
          hint="Across your cohorts"
          icon={<Users className="h-5 w-5" />}
          accent="sky"
        />
        <StatCard
          label="Pending Grading"
          value={pendingSubmissions.length}
          hint="Submitted or late work"
          icon={<GraduationCap className="h-5 w-5" />}
          accent={pendingSubmissions.length > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          label="Published Assignments"
          value={db.assignments.filter((a) => assignedCourseIds.has(a.courseId)).length}
          hint="Active tasks"
          icon={<CheckSquare className="h-5 w-5" />}
          accent="emerald"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Assigned Courses & Curriculum
              </h2>
              <Link
                to="/instructor/courses"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Manage courses →
              </Link>
            </div>
            {assignedCourses.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No assigned courses yet"
                description="Once an administrator assigns you to a course or batch, it will appear here."
              />
            ) : (
              <div className="space-y-3">
                {assignedCourses.map((course) => {
                  const batchCount = db.batches.filter((b) => b.courseId === course.id).length;
                  const studentCount = db.enrollments.filter(
                    (e) => e.courseId === course.id
                  ).length;
                  const modCount = db.modules.filter((m) => m.courseId === course.id).length;
                  return (
                    <div
                      key={course.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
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
                        </div>
                        <p className="mt-1.5 font-display text-sm font-bold text-slate-900">
                          {course.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {batchCount} batches • {studentCount} students • {modCount} modules
                        </p>
                      </div>
                      <Link
                        to={`/instructor/courses/${course.id}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Open Workspace
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Submissions Awaiting Review
              </h2>
              <Link
                to="/instructor/submissions"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Open grading queue →
              </Link>
            </div>
            {pendingSubmissions.length === 0 ? (
              <p className="text-xs text-slate-500">All student submissions have been graded.</p>
            ) : (
              <div className="space-y-3">
                {pendingSubmissions.slice(0, 5).map((sub) => {
                  const student = db.users.find((u) => u.id === sub.studentId);
                  const asg = db.assignments.find((a) => a.id === sub.assignmentId);
                  return (
                    <div
                      key={sub.id}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {student?.name ?? 'Student'}
                          </span>
                          <Badge variant={sub.status === 'Late' ? 'amber' : 'sky'}>
                            {sub.status}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-600">{asg?.title}</p>
                      </div>
                      <Link
                        to={`/instructor/submissions?grade=${sub.id}`}
                        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Grade
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Calendar className="h-4 w-4 text-indigo-600" />
                <span>Scheduled Sessions</span>
              </h2>
              <Link
                to="/instructor/schedule"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Manage →
              </Link>
            </div>
            {upcomingSessions.length === 0 ? (
              <p className="text-xs text-slate-500">No class sessions scheduled yet.</p>
            ) : (
              <div className="space-y-3">
                {upcomingSessions.map((ses) => {
                  const course = db.courses.find((c) => c.id === ses.courseId);
                  return (
                    <div key={ses.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-semibold text-indigo-600">{course?.code}</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">{ses.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(ses.dateTime)} • {ses.durationMinutes} min
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
