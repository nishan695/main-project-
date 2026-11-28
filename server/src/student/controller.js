const prisma = require('../prisma');

// Helper: validate positive integer ID
function parseId(value) {
  const id = parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Helper: trim strings safely
function trimString(str) {
  return typeof str === 'string' ? str.trim() : str;
}

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
};

// Helper: get student's active approved enrollments with batch & course IDs
async function getValidStudentEnrollments(studentId) {
  return prisma.enrollment.findMany({
    where: {
      studentId,
      status: 'APPROVED',
      isActive: true,
      batch: {
        isActive: true,
        course: { isActive: true },
      },
    },
    select: {
      id: true,
      batchId: true,
      enrolledAt: true,
      batch: {
        select: {
          id: true,
          name: true,
          startDate: true,
          endDate: true,
          courseId: true,
          course: {
            select: {
              id: true,
              title: true,
              code: true,
              description: true,
              instructor: { select: SAFE_USER_SELECT },
            },
          },
        },
      },
    },
  });
}

// Helper: verify student is enrolled in a specific active course
async function verifyStudentCourseEnrollment(studentId, courseId, res) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, code: true, description: true, isActive: true, instructor: { select: SAFE_USER_SELECT } },
  });
  if (!course || !course.isActive) {
    res.status(404).json({ status: 'error', message: 'Course not found' });
    return null;
  }

  const enrollment = await prisma.enrollment.findFirst({
    where: {
      studentId,
      status: 'APPROVED',
      isActive: true,
      batch: { courseId, isActive: true },
    },
    select: { id: true, batchId: true },
  });
  if (!enrollment) {
    res.status(403).json({ status: 'error', message: 'Forbidden: you are not enrolled in this course' });
    return null;
  }
  return { course, enrollment };
}

// ==========================================
// 1. STUDENT DASHBOARD
// ==========================================

async function getDashboard(req, res) {
  const studentId = req.user.id;
  const now = new Date();

  try {
    const enrollments = await getValidStudentEnrollments(studentId);
    const batchIds = enrollments.map((e) => e.batchId);
    const courseIds = [...new Set(enrollments.map((e) => e.batch.courseId))];

    if (courseIds.length === 0) {
      return res.json({
        status: 'ok',
        dashboard: {
          enrolledCourses: 0,
          enrolledBatches: 0,
          totalLessons: 0,
          completedLessons: 0,
          progressPercentage: 0,
          pendingAssignments: 0,
          upcomingDeadlines: [],
          recentGrades: [],
          recentAnnouncements: [],
          upcomingSchedules: [],
        },
      });
    }

    const [
      totalLessons,
      completedLessons,
      allAssignments,
      studentSubmissions,
      recentGrades,
      recentAnnouncements,
      upcomingSchedules,
    ] = await Promise.all([
      prisma.lesson.count({
        where: { isActive: true, module: { isActive: true, courseId: { in: courseIds } } },
      }),
      prisma.lessonProgress.count({
        where: {
          studentId,
          completedAt: { not: null },
          lesson: { isActive: true, module: { isActive: true, courseId: { in: courseIds } } },
        },
      }),
      prisma.assignment.findMany({
        where: { isActive: true, lesson: { isActive: true, module: { isActive: true, courseId: { in: courseIds } } } },
        select: {
          id: true,
          title: true,
          dueDate: true,
          maxScore: true,
          lesson: { select: { id: true, title: true, module: { select: { course: { select: { id: true, title: true, code: true } } } } } },
        },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.submission.findMany({
        where: { studentId, status: { in: ['SUBMITTED', 'LATE', 'GRADED'] } },
        select: { assignmentId: true },
      }),
      prisma.submission.findMany({
        where: { studentId, status: 'GRADED' },
        select: {
          id: true,
          score: true,
          feedback: true,
          gradedAt: true,
          assignment: { select: { id: true, title: true, maxScore: true } },
        },
        orderBy: { gradedAt: 'desc' },
        take: 5,
      }),
      prisma.announcement.findMany({
        where: {
          courseId: { in: courseIds },
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: {
          id: true,
          title: true,
          body: true,
          createdAt: true,
          course: { select: { id: true, title: true, code: true } },
          author: { select: SAFE_USER_SELECT },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.schedule.findMany({
        where: { batchId: { in: batchIds }, isActive: true, startTime: { gte: now } },
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
          frequency: true,
          batch: { select: { id: true, name: true } },
        },
        orderBy: { startTime: 'asc' },
        take: 5,
      }),
    ]);

    const submittedIds = new Set(studentSubmissions.map((s) => s.assignmentId));
    const pendingList = allAssignments.filter((a) => !submittedIds.has(a.id));
    const upcomingDeadlines = pendingList.filter((a) => a.dueDate >= now).slice(0, 5);
    const progressPercentage = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    return res.json({
      status: 'ok',
      dashboard: {
        enrolledCourses: courseIds.length,
        enrolledBatches: batchIds.length,
        totalLessons,
        completedLessons,
        progressPercentage,
        pendingAssignments: pendingList.length,
        upcomingDeadlines,
        recentGrades,
        recentAnnouncements,
        upcomingSchedules,
      },
    });
  } catch (err) {
    console.error('Student dashboard error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 2. MY COURSES & BATCHES
// ==========================================

async function listMyCourses(req, res) {
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const coursesMap = new Map();
    for (const e of enrollments) {
      const c = e.batch.course;
      if (!coursesMap.has(c.id)) {
        coursesMap.set(c.id, {
          ...c,
          batch: { id: e.batch.id, name: e.batch.name, startDate: e.batch.startDate, endDate: e.batch.endDate },
        });
      }
    }
    return res.json({ status: 'ok', courses: Array.from(coursesMap.values()) });
  } catch (err) {
    console.error('Student list courses error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getMyCourse(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const check = await verifyStudentCourseEnrollment(req.user.id, courseId, res);
    if (!check) return;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        title: true,
        description: true,
        code: true,
        instructor: { select: SAFE_USER_SELECT },
        modules: {
          where: { isActive: true },
          select: {
            id: true,
            title: true,
            description: true,
            order: true,
            _count: { select: { lessons: true } },
          },
          orderBy: { order: 'asc' },
        },
      },
    });
    return res.json({ status: 'ok', course });
  } catch (err) {
    console.error('Student get course error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getMyBatch(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  try {
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId: req.user.id,
        batchId,
        status: 'APPROVED',
        isActive: true,
        batch: { isActive: true, course: { isActive: true } },
      },
      select: {
        id: true,
        enrolledAt: true,
        batch: {
          select: {
            id: true,
            name: true,
            startDate: true,
            endDate: true,
            course: { select: { id: true, title: true, code: true } },
            instructor: { select: SAFE_USER_SELECT },
          },
        },
      },
    });
    if (!enrollment) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you are not enrolled in this batch' });
    }
    return res.json({ status: 'ok', batch: enrollment.batch, enrolledAt: enrollment.enrolledAt });
  } catch (err) {
    console.error('Student get batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 3. CURRICULUM
// ==========================================

async function listCourseModules(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const check = await verifyStudentCourseEnrollment(req.user.id, courseId, res);
    if (!check) return;

    const modules = await prisma.module.findMany({
      where: { courseId, isActive: true },
      select: {
        id: true,
        title: true,
        description: true,
        order: true,
        lessons: {
          where: { isActive: true },
          select: { id: true, title: true, order: true, videoUrl: true },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { order: 'asc' },
    });
    return res.json({ status: 'ok', modules });
  } catch (err) {
    console.error('Student list modules error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listModuleLessons(req, res) {
  const moduleId = parseId(req.params.moduleId);
  if (!moduleId) return res.status(400).json({ status: 'error', message: 'Invalid moduleId' });

  try {
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      select: { id: true, courseId: true, isActive: true },
    });
    if (!mod || !mod.isActive) return res.status(404).json({ status: 'error', message: 'Module not found' });

    const check = await verifyStudentCourseEnrollment(req.user.id, mod.courseId, res);
    if (!check) return;

    const lessons = await prisma.lesson.findMany({
      where: { moduleId, isActive: true },
      select: {
        id: true,
        title: true,
        content: true,
        order: true,
        videoUrl: true,
        progresses: {
          where: { studentId: req.user.id },
          select: { completedAt: true, viewedAt: true },
        },
      },
      orderBy: { order: 'asc' },
    });
    return res.json({ status: 'ok', lessons });
  } catch (err) {
    console.error('Student list lessons error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getLesson(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        title: true,
        content: true,
        order: true,
        videoUrl: true,
        isActive: true,
        module: { select: { id: true, title: true, courseId: true, isActive: true } },
        resources: { where: { isActive: true }, select: { id: true, type: true, title: true, url: true, description: true } },
        assignments: { where: { isActive: true }, select: { id: true, title: true, dueDate: true, maxScore: true } },
        progresses: { where: { studentId: req.user.id }, select: { completedAt: true, viewedAt: true } },
      },
    });
    if (!lesson || !lesson.isActive || !lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, lesson.module.courseId, res);
    if (!check) return;

    return res.json({ status: 'ok', lesson });
  } catch (err) {
    console.error('Student get lesson error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 4. LESSON PROGRESS
// ==========================================

async function listMyProgress(req, res) {
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const courseIds = [...new Set(enrollments.map((e) => e.batch.courseId))];

    const progresses = await prisma.lessonProgress.findMany({
      where: {
        studentId: req.user.id,
        lesson: { isActive: true, module: { isActive: true, courseId: { in: courseIds } } },
      },
      select: {
        id: true,
        completedAt: true,
        viewedAt: true,
        lessonId: true,
        lesson: {
          select: {
            id: true,
            title: true,
            module: { select: { id: true, title: true, courseId: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return res.json({ status: 'ok', progresses });
  } catch (err) {
    console.error('Student list progress error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getLessonProgress(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, isActive: true, module: { select: { courseId: true, isActive: true } } },
    });
    if (!lesson || !lesson.isActive || !lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, lesson.module.courseId, res);
    if (!check) return;

    const progress = await prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId: req.user.id, lessonId } },
    });
    return res.json({ status: 'ok', progress: progress || { lessonId, studentId: req.user.id, completedAt: null, viewedAt: null } });
  } catch (err) {
    console.error('Get lesson progress error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateLessonProgress(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  const { completed } = req.body || {};
  if (completed !== undefined && typeof completed !== 'boolean') {
    return res.status(400).json({ status: 'error', message: 'completed must be a boolean' });
  }

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, isActive: true, module: { select: { courseId: true, isActive: true } } },
    });
    if (!lesson || !lesson.isActive || !lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, lesson.module.courseId, res);
    if (!check) return;

    const now = new Date();
    const isCompleted = completed !== undefined ? completed : true;

    const progress = await prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId: req.user.id, lessonId } },
      update: {
        viewedAt: now,
        completedAt: isCompleted ? now : null,
      },
      create: {
        studentId: req.user.id,
        lessonId,
        viewedAt: now,
        completedAt: isCompleted ? now : null,
        isActive: true,
      },
    });
    return res.json({ status: 'ok', progress });
  } catch (err) {
    console.error('Update lesson progress error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 5. RESOURCES
// ==========================================

async function listCourseResources(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const check = await verifyStudentCourseEnrollment(req.user.id, courseId, res);
    if (!check) return;

    const resources = await prisma.resource.findMany({
      where: { courseId, isActive: true },
      select: { id: true, type: true, title: true, url: true, description: true, lessonId: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ status: 'ok', resources });
  } catch (err) {
    console.error('Student list course resources error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listLessonResources(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, isActive: true, module: { select: { courseId: true, isActive: true } } },
    });
    if (!lesson || !lesson.isActive || !lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, lesson.module.courseId, res);
    if (!check) return;

    const resources = await prisma.resource.findMany({
      where: { lessonId, isActive: true },
      select: { id: true, type: true, title: true, url: true, description: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ status: 'ok', resources });
  } catch (err) {
    console.error('Student list lesson resources error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 6. ASSIGNMENTS
// ==========================================

async function listAssignments(req, res) {
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const courseIds = [...new Set(enrollments.map((e) => e.batch.courseId))];

    if (courseIds.length === 0) {
      return res.json({ status: 'ok', assignments: [] });
    }

    const assignments = await prisma.assignment.findMany({
      where: { isActive: true, lesson: { isActive: true, module: { isActive: true, courseId: { in: courseIds } } } },
      select: {
        id: true,
        title: true,
        description: true,
        dueDate: true,
        maxScore: true,
        lesson: {
          select: {
            id: true,
            title: true,
            module: { select: { id: true, title: true, course: { select: { id: true, title: true, code: true } } } },
          },
        },
        submissions: {
          where: { studentId: req.user.id },
          select: { id: true, status: true, score: true, feedback: true, submittedAt: true, gradedAt: true },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const formatted = assignments.map((a) => ({
      ...a,
      submission: a.submissions[0] || null,
      submissions: undefined,
    }));

    return res.json({ status: 'ok', assignments: formatted });
  } catch (err) {
    console.error('Student list assignments error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getAssignment(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  try {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: {
        id: true,
        title: true,
        description: true,
        dueDate: true,
        maxScore: true,
        isActive: true,
        lesson: {
          select: {
            id: true,
            title: true,
            isActive: true,
            module: {
              select: {
                id: true,
                title: true,
                isActive: true,
                course: { select: { id: true, title: true, code: true, isActive: true } },
              },
            },
          },
        },
        submissions: {
          where: { studentId: req.user.id },
          select: { id: true, status: true, githubUrl: true, deployedUrl: true, score: true, feedback: true, submittedAt: true, gradedAt: true },
        },
      },
    });
    if (!assignment || !assignment.isActive || !assignment.lesson.isActive || !assignment.lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Assignment not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, assignment.lesson.module.course.id, res);
    if (!check) return;

    return res.json({
      status: 'ok',
      assignment: {
        ...assignment,
        submission: assignment.submissions[0] || null,
        submissions: undefined,
      },
    });
  } catch (err) {
    console.error('Student get assignment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 7. SUBMISSIONS
// ==========================================

async function submitAssignment(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  const { githubUrl, deployedUrl, status } = req.body || {};

  // Prevent students from passing score, feedback, gradedById, etc.
  const allowedKeys = ['githubUrl', 'deployedUrl', 'status'];
  const disallowed = Object.keys(req.body || {}).filter((k) => !allowedKeys.includes(k));
  if (disallowed.length > 0) {
    return res.status(403).json({
      status: 'error',
      message: `Forbidden: students cannot set ${disallowed.join(', ')}`,
    });
  }

  if (status !== undefined && !['DRAFT', 'SUBMITTED'].includes(String(status).toUpperCase())) {
    return res.status(400).json({ status: 'error', message: 'status must be DRAFT or SUBMITTED' });
  }

  try {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      select: {
        id: true,
        dueDate: true,
        isActive: true,
        lesson: { select: { isActive: true, module: { select: { courseId: true, isActive: true } } } },
      },
    });
    if (!assignment || !assignment.isActive || !assignment.lesson.isActive || !assignment.lesson.module.isActive) {
      return res.status(404).json({ status: 'error', message: 'Assignment not found' });
    }

    const check = await verifyStudentCourseEnrollment(req.user.id, assignment.lesson.module.courseId, res);
    if (!check) return;

    const existing = await prisma.submission.findUnique({
      where: { studentId_assignmentId: { studentId: req.user.id, assignmentId } },
    });

    if (existing && existing.status !== 'DRAFT') {
      return res.status(409).json({ status: 'error', message: 'Assignment has already been submitted' });
    }

    const requestedStatus = status ? String(status).toUpperCase() : 'SUBMITTED';
    const now = new Date();
    const finalStatus =
      requestedStatus === 'DRAFT' ? 'DRAFT' : now > assignment.dueDate ? 'LATE' : 'SUBMITTED';

    const cleanGithub = githubUrl !== undefined && githubUrl !== null ? trimString(githubUrl) : existing?.githubUrl || null;
    const cleanDeployed = deployedUrl !== undefined && deployedUrl !== null ? trimString(deployedUrl) : existing?.deployedUrl || null;

    if (finalStatus !== 'DRAFT' && !cleanGithub && !cleanDeployed) {
      return res.status(400).json({ status: 'error', message: 'At least one of githubUrl or deployedUrl is required to submit' });
    }

    const submission = existing
      ? await prisma.submission.update({
          where: { id: existing.id },
          data: {
            githubUrl: cleanGithub,
            deployedUrl: cleanDeployed,
            status: finalStatus,
            submittedAt: finalStatus !== 'DRAFT' ? now : null,
          },
        })
      : await prisma.submission.create({
          data: {
            studentId: req.user.id,
            assignmentId,
            githubUrl: cleanGithub,
            deployedUrl: cleanDeployed,
            status: finalStatus,
            submittedAt: finalStatus !== 'DRAFT' ? now : null,
            isActive: true,
          },
        });

    return res.status(existing ? 200 : 201).json({ status: 'ok', submission });
  } catch (err) {
    console.error('Submit assignment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getMyAssignmentSubmission(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  try {
    const submission = await prisma.submission.findUnique({
      where: { studentId_assignmentId: { studentId: req.user.id, assignmentId } },
      include: {
        gradedBy: { select: SAFE_USER_SELECT },
        assignment: { select: { id: true, title: true, maxScore: true, dueDate: true } },
      },
    });
    if (!submission) return res.status(404).json({ status: 'error', message: 'Submission not found' });
    return res.json({ status: 'ok', submission });
  } catch (err) {
    console.error('Get my assignment submission error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getMySubmission(req, res) {
  const submissionId = parseId(req.params.submissionId);
  if (!submissionId) return res.status(400).json({ status: 'error', message: 'Invalid submissionId' });

  try {
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        gradedBy: { select: SAFE_USER_SELECT },
        assignment: { select: { id: true, title: true, maxScore: true, dueDate: true } },
      },
    });
    if (!submission) return res.status(404).json({ status: 'error', message: 'Submission not found' });
    if (submission.studentId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you cannot access another student\'s submission' });
    }
    return res.json({ status: 'ok', submission });
  } catch (err) {
    console.error('Get my submission error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 8. GRADES
// ==========================================

async function listMyGrades(req, res) {
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const courseToBatch = new Map();
    for (const e of enrollments) {
      if (!courseToBatch.has(e.batch.courseId)) {
        courseToBatch.set(e.batch.courseId, { id: e.batch.id, name: e.batch.name });
      }
    }

    const submissions = await prisma.submission.findMany({
      where: { studentId: req.user.id, status: 'GRADED' },
      select: {
        id: true,
        score: true,
        feedback: true,
        gradedAt: true,
        assignment: {
          select: {
            id: true,
            title: true,
            maxScore: true,
            lesson: {
              select: {
                id: true,
                title: true,
                module: {
                  select: {
                    course: { select: { id: true, title: true, code: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { gradedAt: 'desc' },
    });

    const grades = submissions.map((s) => {
      const course = s.assignment.lesson.module.course;
      return {
        submissionId: s.id,
        assignment: { id: s.assignment.id, title: s.assignment.title },
        course,
        batch: courseToBatch.get(course.id) || null,
        score: s.score,
        maxScore: s.assignment.maxScore,
        feedback: s.feedback,
        gradedAt: s.gradedAt,
      };
    });

    return res.json({ status: 'ok', grades });
  } catch (err) {
    console.error('Student list grades error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 9. ANNOUNCEMENTS
// ==========================================

async function listMyAnnouncements(req, res) {
  const now = new Date();
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const courseIds = [...new Set(enrollments.map((e) => e.batch.courseId))];

    if (courseIds.length === 0) {
      return res.json({ status: 'ok', announcements: [] });
    }

    const announcements = await prisma.announcement.findMany({
      where: {
        courseId: { in: courseIds },
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: {
        id: true,
        title: true,
        body: true,
        expiresAt: true,
        createdAt: true,
        course: { select: { id: true, title: true, code: true } },
        author: { select: SAFE_USER_SELECT },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ status: 'ok', announcements });
  } catch (err) {
    console.error('Student list announcements error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 10. SCHEDULES
// ==========================================

async function listMySchedules(req, res) {
  try {
    const enrollments = await getValidStudentEnrollments(req.user.id);
    const batchIds = enrollments.map((e) => e.batchId);

    if (batchIds.length === 0) {
      return res.json({ status: 'ok', schedules: [] });
    }

    const schedules = await prisma.schedule.findMany({
      where: { batchId: { in: batchIds }, isActive: true },
      select: {
        id: true,
        title: true,
        description: true,
        startTime: true,
        endTime: true,
        frequency: true,
        batch: {
          select: {
            id: true,
            name: true,
            course: { select: { id: true, title: true, code: true } },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return res.json({ status: 'ok', schedules });
  } catch (err) {
    console.error('Student list schedules error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 11. NOTIFICATIONS
// ==========================================

async function listMyNotifications(req, res) {
  try {
    const notifications = await prisma.notification.findMany({
      where: { recipientId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ status: 'ok', notifications });
  } catch (err) {
    console.error('Student list notifications error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function markNotificationRead(req, res) {
  const notificationId = parseId(req.params.notificationId);
  if (!notificationId) return res.status(400).json({ status: 'error', message: 'Invalid notificationId' });

  try {
    const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Notification not found' });
    if (existing.recipientId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you cannot access another user\'s notification' });
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: existing.readAt || new Date() },
    });
    return res.json({ status: 'ok', notification: updated });
  } catch (err) {
    console.error('Mark notification read error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

module.exports = {
  getDashboard,
  listMyCourses,
  getMyCourse,
  getMyBatch,
  listCourseModules,
  listModuleLessons,
  getLesson,
  listMyProgress,
  getLessonProgress,
  updateLessonProgress,
  listCourseResources,
  listLessonResources,
  listAssignments,
  getAssignment,
  submitAssignment,
  getMyAssignmentSubmission,
  getMySubmission,
  listMyGrades,
  listMyAnnouncements,
  listMySchedules,
  listMyNotifications,
  markNotificationRead,
};
