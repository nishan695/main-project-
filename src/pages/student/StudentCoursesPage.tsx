import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { lmsService } from '../../services/lmsService';
import { Badge, Card, EmptyState, ProgressBar } from '../../components/ui';

export const StudentCoursesPage: React.FC = () => {
  const { db, currentUser } = useAppStore();

  const enrolledItems = useMemo(() => {
    if (!currentUser) return [];
    return db.enrollments
      .filter((e) => e.studentId === currentUser.id)
      .map((enr) => {
        const course = db.courses.find((c) => c.id === enr.courseId);
        const batch = db.batches.find((b) => b.id === enr.batchId);
        if (!course) return null;
        const progress = lmsService.getCourseProgress(db, currentUser.id, course.id);
        return { enr, course, batch, progress };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [db, currentUser]);

  if (!currentUser) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">My Courses</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Access lessons, track completion, and view attached resources for your enrolled courses.
          </p>
        </div>
        <Link
          to="/student/catalog"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Browse Catalog
        </Link>
      </div>

      {enrolledItems.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No enrolled courses"
          description="Request enrollment from the Course Catalog or ask an administrator to enroll you."
          action={
            <Link
              to="/student/catalog"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Course Catalog
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {enrolledItems.map(({ course, batch, progress }) => {
            const instructorNames = course.instructorIds
              .map((id) => db.users.find((u) => u.id === id)?.name)
              .filter(Boolean);
            return (
              <Card key={course.id} className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{course.code}</Badge>
                    {course.status === 'Archived' && (
                      <Badge variant="neutral">Archived (Read-Only)</Badge>
                    )}
                    <span className="text-xs text-slate-500">{batch?.name}</span>
                  </div>
                  <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
                    {course.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{course.description}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">Instructor:</span>{' '}
                    {instructorNames.join(', ') || 'TBA'}
                  </p>
                </div>

                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                  <ProgressBar
                    percentage={progress.percentage}
                    label={`${progress.completed} of ${progress.total} lessons completed`}
                  />
                  <Link
                    to={`/student/courses/${course.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <span>Open Curriculum</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
