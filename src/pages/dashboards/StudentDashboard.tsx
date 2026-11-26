import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Megaphone,
  TrendingUp,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { lmsService } from '../../services/lmsService';
import { Badge, Card, EmptyState, ProgressBar, StatCard } from '../../components/ui';
import { formatDate, formatDateTime, isPastDue } from '../../utils/formatters';

export const StudentDashboard: React.FC = () => {
  const { db, currentUser } = useAppStore();

  const myEnrollments = useMemo(
    () => db.enrollments.filter((e) => e.studentId === currentUser?.id),
    [db.enrollments, currentUser]
  );

  const myCourses = useMemo(
    () =>
      myEnrollments
        .map((enr) => {
          const course = db.courses.find((c) => c.id === enr.courseId);
          const batch = db.batches.find((b) => b.id === enr.batchId);
          if (!course || !currentUser) return null;
          const progress = lmsService.getCourseProgress(db, currentUser.id, course.id);
          return { enr, course, batch, progress };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [db, myEnrollments, currentUser]
  );

  const overallProgress = useMemo(() => {
    if (myCourses.length === 0) return 0;
    const sum = myCourses.reduce((acc, c) => acc + c.progress.percentage, 0);
    return Math.round(sum / myCourses.length);
  }, [myCourses]);

  const myAssignments = useMemo(() => {
    const enrolledMap = new Map(myEnrollments.map((e) => [e.courseId, e.batchId]));
    return db.assignments
      .filter((a) => {
        const batchId = enrolledMap.get(a.courseId);
        if (!batchId) return false;
        return !a.batchId || a.batchId === batchId;
      })
      .map((a) => {
        const sub = db.submissions.find(
          (s) => s.assignmentId === a.id && s.studentId === currentUser?.id
        );
        const course = db.courses.find((c) => c.id === a.courseId);
        return { assignment: a, submission: sub, course };
      });
  }, [db.assignments, db.submissions, db.courses, myEnrollments, currentUser]);

  const pendingAssignments = useMemo(
    () => myAssignments.filter((item) => !item.submission),
    [myAssignments]
  );

  const recentGraded = useMemo(
    () => myAssignments.filter((item) => item.submission?.status === 'Graded').slice(0, 3),
    [myAssignments]
  );

  const mySessions = useMemo(() => {
    const myBatchIds = new Set(myEnrollments.map((e) => e.batchId));
    return db.sessions
      .filter((s) => myBatchIds.has(s.batchId))
      .sort((a, b) => a.dateTime.localeCompare(b.dateTime))
      .slice(0, 3);
  }, [db.sessions, myEnrollments]);

  const myAnnouncements = useMemo(() => {
    const myCourseIds = new Set(myEnrollments.map((e) => e.courseId));
    const myBatchIds = new Set(myEnrollments.map((e) => e.batchId));
    return db.announcements
      .filter(
        (a) =>
          a.scope === 'Global' ||
          (a.scope === 'Course' && a.courseId && myCourseIds.has(a.courseId)) ||
          (a.scope === 'Batch' && a.batchId && myBatchIds.has(a.batchId))
      )
      .slice(0, 3);
  }, [db.announcements, myEnrollments]);

  const unreadNotifications = useMemo(
    () => db.notifications.filter((n) => n.userId === currentUser?.id && !n.read).length,
    [db.notifications, currentUser]
  );

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Welcome back, {currentUser.name.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track your active courses, upcoming assignment deadlines, and live class sessions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/student/catalog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Browse Catalog
          </Link>
          <Link
            to="/student/assignments"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <span>Go to Assignments</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Enrolled Courses"
          value={myCourses.length}
          hint="Active learning tracks"
          icon={<BookOpen className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Average Progress"
          value={`${overallProgress}%`}
          hint="Across enrolled courses"
          icon={<TrendingUp className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Pending Assignments"
          value={pendingAssignments.length}
          hint={`${myAssignments.length} total assigned`}
          icon={<Clock className="h-5 w-5" />}
          accent={pendingAssignments.length > 0 ? 'amber' : 'emerald'}
        />
        <StatCard
          label="Unread Alerts"
          value={unreadNotifications}
          hint="Grades, announcements & classes"
          icon={<Bell className="h-5 w-5" />}
          accent="sky"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns */}
        <div className="space-y-6 lg:col-span-2">
          {/* My Courses Progress */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">My Course Progress</h2>
              <Link
                to="/student/courses"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View all →
              </Link>
            </div>
            {myCourses.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No enrolled courses yet"
                description="Explore published SkillShikshya courses and submit an enrollment request."
                action={
                  <Link
                    to="/student/catalog"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Explore Course Catalog
                  </Link>
                }
              />
            ) : (
              <div className="space-y-4">
                {myCourses.map(({ course, batch, progress }) => (
                  <div
                    key={course.id}
                    className="rounded-xl border border-slate-200 p-4 hover:border-indigo-200 transition-colors"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="indigo">{course.code}</Badge>
                          {course.status === 'Archived' && <Badge variant="neutral">Archived</Badge>}
                          <span className="text-xs text-slate-500">{batch?.name}</span>
                        </div>
                        <Link
                          to={`/student/courses/${course.id}`}
                          className="mt-1.5 block font-display text-sm font-bold text-slate-900 hover:text-indigo-600"
                        >
                          {course.title}
                        </Link>
                      </div>
                      <Link
                        to={`/student/courses/${course.id}`}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Continue Learning
                      </Link>
                    </div>
                    <div className="mt-3">
                      <ProgressBar
                        percentage={progress.percentage}
                        label={`${progress.completed} of ${progress.total} lessons completed`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Pending Assignments */}
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Assignments Due & Action Items
              </h2>
              <Link
                to="/student/assignments"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                All assignments →
              </Link>
            </div>
            {pendingAssignments.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                <span>You are all caught up! No pending unsubmitted assignments.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingAssignments.map(({ assignment, course }) => {
                  const overdue = isPastDue(assignment.dueDate);
                  return (
                    <div
                      key={assignment.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="neutral">{course?.code}</Badge>
                          <Badge variant={overdue ? 'rose' : 'amber'}>
                            {overdue ? 'Past Due' : `Due ${formatDate(assignment.dueDate)}`}
                          </Badge>
                          <span className="text-xs text-slate-500">
                            Max {assignment.maxMarks} pts
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-slate-900">{assignment.title}</p>
                      </div>
                      <Link
                        to={`/student/assignments?submit=${assignment.id}`}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Submit Now
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Upcoming Class Sessions */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Calendar className="h-4 w-4 text-indigo-600" />
                <span>Upcoming Classes</span>
              </h2>
              <Link
                to="/student/schedule"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Schedule →
              </Link>
            </div>
            {mySessions.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming class sessions scheduled.</p>
            ) : (
              <div className="space-y-3">
                {mySessions.map((ses) => {
                  const course = db.courses.find((c) => c.id === ses.courseId);
                  return (
                    <div key={ses.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="text-xs font-semibold text-indigo-600">{course?.code}</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">{ses.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(ses.dateTime)} • {ses.durationMinutes} min
                      </p>
                      <a
                        href={ses.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Join Session <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Recent Grades */}
          <Card className="p-5">
            <h2 className="mb-3 font-display text-base font-bold text-slate-900">Recent Grades</h2>
            {recentGraded.length === 0 ? (
              <p className="text-xs text-slate-500">No graded submissions yet.</p>
            ) : (
              <div className="space-y-3">
                {recentGraded.map(({ assignment, submission }) => (
                  <div key={assignment.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {assignment.title}
                      </p>
                      <Badge variant="emerald">
                        {submission?.marks}/{assignment.maxMarks}
                      </Badge>
                    </div>
                    {submission?.feedback && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                        “{submission.feedback}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Announcements */}
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                <Megaphone className="h-4 w-4 text-indigo-600" />
                <span>Announcements</span>
              </h2>
              <Link
                to="/student/announcements"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                All →
              </Link>
            </div>
            {myAnnouncements.length === 0 ? (
              <p className="text-xs text-slate-500">No recent announcements.</p>
            ) : (
              <div className="space-y-3">
                {myAnnouncements.map((ann) => (
                  <div key={ann.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={ann.scope === 'Global' ? 'indigo' : 'sky'}>{ann.scope}</Badge>
                      <span className="text-[11px] text-slate-400">
                        {formatDate(ann.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-slate-900">{ann.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{ann.content}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
