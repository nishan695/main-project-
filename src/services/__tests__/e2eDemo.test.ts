import { beforeEach, describe, expect, it } from 'vitest';
import { lmsService } from '../lmsService';
import { getYouTubeEmbedUrl } from '../../utils/formatters';

describe('SkillShikshya Connect — Critical E2E-01 & Business Rules', () => {
  beforeEach(() => {
    lmsService.resetDemoData();
    lmsService.signOut();
  });

  it('executes the full 12-step cross-role E2E-01 scenario end-to-end', () => {
    // E2E-01: Admin accesses platform via demo sign-in
    const adminSignIn = lmsService.signIn('usr_admin_1');
    expect(adminSignIn.user.role).toBe('admin');

    // E2E-02: Admin creates a course with modules and lessons
    const { course } = lmsService.createCourse({
      title: 'Node.js & PostgreSQL API Engineering',
      code: 'NOD-301',
      description: 'Build production APIs with Express, Zod, and PostgreSQL.',
      category: 'Backend',
      level: 'Intermediate',
      duration: '10 Weeks',
      status: 'Published',
      instructorIds: [],
    });

    lmsService.createModule(course.id, 'Module 1: Express Fundamentals');
    let db = lmsService.getDatabase();
    const mod1 = db.modules.find((m) => m.courseId === course.id)!;
    expect(mod1).toBeDefined();

    lmsService.createLesson({
      moduleId: mod1.id,
      courseId: course.id,
      title: 'Routing & Middleware',
      textContent: 'Learn middleware pipelines and error handling.',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    lmsService.createLesson({
      moduleId: mod1.id,
      courseId: course.id,
      title: 'PostgreSQL Connection Pools',
      textContent: 'Using parameterized queries safely.',
    });

    // E2E-03: Admin creates a batch and assigns instructor (usr_inst_2)
    const { batch } = lmsService.createBatch({
      courseId: course.id,
      name: 'Winter 2026 Cohort',
      startDate: '2026-12-01',
      endDate: '2027-02-15',
      capacity: 10,
      instructorIds: ['usr_inst_2'],
    });
    expect(batch.instructorIds).toContain('usr_inst_2');

    // E2E-04: Admin enrolls a student (usr_stu_4) manually
    lmsService.manualEnroll('usr_stu_4', course.id, batch.id);
    db = lmsService.getDatabase();
    expect(
      db.enrollments.some((e) => e.studentId === 'usr_stu_4' && e.courseId === course.id)
    ).toBe(true);

    // E2E-05: Instructor signs in and accesses the assigned course
    const instSignIn = lmsService.signIn('usr_inst_2');
    expect(instSignIn.user.role).toBe('instructor');
    db = lmsService.getDatabase();
    const updatedCourse = db.courses.find((c) => c.id === course.id)!;
    expect(updatedCourse.instructorIds).toContain('usr_inst_2');

    // E2E-06: Instructor creates an assignment
    const { assignment } = lmsService.createAssignment({
      courseId: course.id,
      batchId: batch.id,
      title: 'REST API CRUD Lab',
      description: 'Build a clean REST API with validation.',
      dueDate: '2027-01-15T23:59',
      maxMarks: 100,
      createdBy: 'usr_inst_2',
    });
    db = lmsService.getDatabase();
    expect(
      db.notifications.some(
        (n) => n.userId === 'usr_stu_4' && n.category === 'assignment'
      )
    ).toBe(true);

    // E2E-07: Student signs in, views, and submits the assignment
    const stuSignIn = lmsService.signIn('usr_stu_4');
    expect(stuSignIn.user.role).toBe('student');
    lmsService.submitAssignment('usr_stu_4', assignment.id, {
      githubUrl: 'https://github.com/anisha/rest-crud-lab',
      deployedUrl: 'https://anisha-api.render.com',
      notes: 'All CRUD routes tested.',
    });
    db = lmsService.getDatabase();
    const submission = db.submissions.find(
      (s) => s.assignmentId === assignment.id && s.studentId === 'usr_stu_4'
    )!;
    expect(submission.status).toBe('Submitted');

    // E2E-08: Instructor reviews, grades, writes feedback
    lmsService.signIn('usr_inst_2');
    lmsService.gradeSubmission(submission.id, 'usr_inst_2', {
      marks: 94,
      feedback: 'Excellent API structure and thorough validation!',
    });

    // E2E-09: Student sees grade and feedback
    db = lmsService.getDatabase();
    const gradedSub = db.submissions.find((s) => s.id === submission.id)!;
    expect(gradedSub.status).toBe('Graded');
    expect(gradedSub.marks).toBe(94);
    expect(gradedSub.feedback).toContain('Excellent API structure');

    // E2E-10: Admin publishes an announcement
    lmsService.signIn('usr_admin_1');
    lmsService.createAnnouncement({
      title: 'Demo Certification Review Notice',
      content: 'All cohorts prepare for final project demonstrations.',
      scope: 'Global',
      createdBy: 'usr_admin_1',
    });

    // E2E-11: Student and Instructor see the announcement & notification
    db = lmsService.getDatabase();
    expect(
      db.notifications.some(
        (n) =>
          n.userId === 'usr_stu_4' &&
          n.category === 'announcement' &&
          n.title.includes('Demo Certification Review Notice')
      )
    ).toBe(true);
    expect(
      db.notifications.some(
        (n) =>
          n.userId === 'usr_inst_2' &&
          n.category === 'announcement' &&
          n.title.includes('Demo Certification Review Notice')
      )
    ).toBe(true);

    // E2E-12: Student completes lessons; progress updates accurately
    const courseLessons = db.lessons.filter((l) => l.courseId === course.id);
    expect(courseLessons).toHaveLength(2);
    lmsService.toggleLessonComplete('usr_stu_4', course.id, courseLessons[0].id);
    db = lmsService.getDatabase();
    expect(lmsService.getCourseProgress(db, 'usr_stu_4', course.id)).toEqual({
      completed: 1,
      total: 2,
      percentage: 50,
    });
    lmsService.toggleLessonComplete('usr_stu_4', course.id, courseLessons[1].id);
    db = lmsService.getDatabase();
    expect(lmsService.getCourseProgress(db, 'usr_stu_4', course.id)).toEqual({
      completed: 2,
      total: 2,
      percentage: 100,
    });
  });

  it('enforces business rules: deactivated sign-in, duplicate enrollment, capacity, graded lock, progress cleanup, and YouTube embed parsing', () => {
    // FR-006: Deactivated user cannot sign in
    lmsService.toggleUserStatus('usr_stu_3', 'usr_admin_1');
    expect(() => lmsService.signIn('usr_stu_3')).toThrow(/deactivated/i);

    // FR-029: Duplicate active enrollment blocked
    expect(() => lmsService.manualEnroll('usr_stu_1', 'crs_1', 'bat_1')).toThrow(/already enrolled/i);

    // FR-030: Batch capacity blocked
    const { course } = lmsService.createCourse({
      title: 'Tiny Workshop',
      code: 'WRK-100',
      description: 'Capacity 1 workshop',
      category: 'Workshop',
      level: 'Beginner',
      duration: '1 Week',
      status: 'Published',
      instructorIds: ['usr_inst_1'],
    });
    const { batch } = lmsService.createBatch({
      courseId: course.id,
      name: 'One-Seat Batch',
      startDate: '2026-12-01',
      endDate: '2026-12-07',
      capacity: 1,
      instructorIds: ['usr_inst_1'],
    });
    lmsService.manualEnroll('usr_stu_1', course.id, batch.id);
    expect(() => lmsService.manualEnroll('usr_stu_2', course.id, batch.id)).toThrow(/capacity/i);

    // FR-036: Deleting lesson removes related progress
    lmsService.createModule(course.id, 'M1');
    let db = lmsService.getDatabase();
    const mod = db.modules.find((m) => m.courseId === course.id)!;
    lmsService.createLesson({
      moduleId: mod.id,
      courseId: course.id,
      title: 'L1',
      textContent: 'Content',
    });
    db = lmsService.getDatabase();
    const les = db.lessons.find((l) => l.moduleId === mod.id)!;
    lmsService.toggleLessonComplete('usr_stu_1', course.id, les.id);
    expect(lmsService.getCourseProgress(lmsService.getDatabase(), 'usr_stu_1', course.id).completed).toBe(1);
    lmsService.deleteLesson(les.id);
    db = lmsService.getDatabase();
    expect(db.lessonProgress.some((p) => p.lessonId === les.id)).toBe(false);
    expect(lmsService.getCourseProgress(db, 'usr_stu_1', course.id)).toEqual({
      completed: 0,
      total: 0,
      percentage: 0,
    });

    // U-before-grade: Graded submission cannot be modified
    expect(() =>
      lmsService.submitAssignment('usr_stu_1', 'asg_2', {
        githubUrl: 'https://github.com/aarav/updated',
      })
    ).toThrow(/graded/i);

    // FR-034: YouTube embed parser
    expect(getYouTubeEmbedUrl('https://www.youtube.com/watch?v=BwuLxPH8IDs')).toBe(
      'https://www.youtube.com/embed/BwuLxPH8IDs'
    );
    expect(getYouTubeEmbedUrl('https://youtu.be/pfaSUYaSgRo')).toBe(
      'https://www.youtube.com/embed/pfaSUYaSgRo'
    );
    expect(getYouTubeEmbedUrl('https://vimeo.com/123456')).toBeNull();
  });
});
