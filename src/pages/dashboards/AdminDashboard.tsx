import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Layers,
  Megaphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { lmsService } from '../../services/lmsService';
import { Badge, Card, ProgressBar, StatCard } from '../../components/ui';

export const AdminDashboard: React.FC = () => {
  const { db } = useAppStore();

  const stats = useMemo(() => {
    const activeUsers = db.users.filter((u) => u.status === 'active').length;
    const students = db.users.filter((u) => u.role === 'student').length;
    const instructors = db.users.filter((u) => u.role === 'instructor').length;
    const publishedCourses = db.courses.filter((c) => c.status === 'Published').length;
    const pendingRequests = db.enrollmentRequests.filter((r) => r.status === 'Pending').length;
    return {
      activeUsers,
      totalUsers: db.users.length,
      students,
      instructors,
      totalCourses: db.courses.length,
      publishedCourses,
      totalBatches: db.batches.length,
      pendingRequests,
      totalEnrollments: db.enrollments.length,
    };
  }, [db]);

  // FR-043: Aggregate progress per course
  const courseProgressSummary = useMemo(
    () =>
      db.courses.map((course) => {
        const courseEnrolls = db.enrollments.filter((e) => e.courseId === course.id);
        const lessonCount = db.lessons.filter((l) => l.courseId === course.id).length;
        let avgPercentage = 0;
        if (courseEnrolls.length > 0 && lessonCount > 0) {
          const totalPct = courseEnrolls.reduce((sum, enr) => {
            return sum + lmsService.getCourseProgress(db, enr.studentId, course.id).percentage;
          }, 0);
          avgPercentage = Math.round(totalPct / courseEnrolls.length);
        }
        return {
          course,
          enrolledCount: courseEnrolls.length,
          lessonCount,
          avgPercentage,
        };
      }),
    [db]
  );

  const pendingRequests = useMemo(
    () => db.enrollmentRequests.filter((r) => r.status === 'Pending').slice(0, 5),
    [db.enrollmentRequests]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Administrator Control Center
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Live academic overview of SkillShikshya users, courses, batches, and enrollments.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/courses"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Manage Courses
          </Link>
          <Link
            to="/admin/enrollments"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <span>Review Enrollments</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* G-05 Live Counts */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Users"
          value={stats.totalUsers}
          hint={`${stats.students} students • ${stats.instructors} instructors`}
          icon={<Users className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          label="Courses"
          value={stats.totalCourses}
          hint={`${stats.publishedCourses} published`}
          icon={<BookOpen className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          label="Active Batches"
          value={stats.totalBatches}
          hint={`${stats.totalEnrollments} total enrollments`}
          icon={<Layers className="h-5 w-5" />}
          accent="sky"
        />
        <StatCard
          label="Pending Requests"
          value={stats.pendingRequests}
          hint="Awaiting admin decision"
          icon={<UserCheck className="h-5 w-5" />}
          accent={stats.pendingRequests > 0 ? 'amber' : 'emerald'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Aggregate Course Progress (FR-043) */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">
              Aggregate Course Progress
            </h2>
            <Link
              to="/admin/courses"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage courses →
            </Link>
          </div>
          <div className="space-y-4">
            {courseProgressSummary.map(({ course, enrolledCount, lessonCount, avgPercentage }) => (
              <div key={course.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                    <Link
                      to={`/admin/courses/${course.id}`}
                      className="mt-1 block font-display text-sm font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {course.title}
                    </Link>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {enrolledCount} enrolled • {lessonCount} lessons
                  </span>
                </div>
                <div className="mt-3">
                  <ProgressBar
                    percentage={avgPercentage}
                    label="Average cohort completion"
                    size="sm"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Pending Requests + Quick Actions */}
        <div className="space-y-6">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Pending Enrollment Requests
              </h2>
              <Link
                to="/admin/enrollments"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                All →
              </Link>
            </div>
            {pendingRequests.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>No pending requests right now.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingRequests.map((req) => {
                  const student = db.users.find((u) => u.id === req.studentId);
                  const course = db.courses.find((c) => c.id === req.courseId);
                  return (
                    <div key={req.id} className="rounded-xl border border-slate-200 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{student?.name}</span>
                        <Badge variant="amber">Pending</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{course?.title}</p>
                    </div>
                  );
                })}
                <Link
                  to="/admin/enrollments"
                  className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Review & Approve in Enrollments
                </Link>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 font-display text-base font-bold text-slate-900">Quick Actions</h2>
            <div className="space-y-2">
              <Link
                to="/admin/courses"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Create Course or Batch</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <Link
                to="/admin/users"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>Add or Manage Users</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <Link
                to="/admin/announcements"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <Megaphone className="h-3.5 w-3.5 text-indigo-600" />
                  Publish Global Announcement
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
