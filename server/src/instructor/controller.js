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

// Helper: safe user select (never expose passwordHash)
const SAFE_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
};

// Helper: verify course ownership (returns course or sends error response)
async function verifyCourseOwnership(courseId, instructorId, res) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, code: true, instructorId: true, isActive: true },
  });
  if (!course) {
    res.status(404).json({ status: 'error', message: 'Course not found' });
    return null;
  }
  if (course.instructorId !== instructorId) {
    res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    return null;
  }
  return course;
}

// Helper: verify batch ownership (uses Batch.instructorId if set, falls back to Course.instructorId if null)
async function verifyBatchOwnership(batchId, instructorId, res) {
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      isActive: true,
      courseId: true,
      instructorId: true,
      course: {
        select: { id: true, title: true, code: true, instructorId: true, isActive: true },
      },
    },
  });
  if (!batch) {
    res.status(404).json({ status: 'error', message: 'Batch not found' });
    return null;
  }
  const effectiveInstructorId = batch.instructorId !== null ? batch.instructorId : batch.course.instructorId;
  if (effectiveInstructorId !== instructorId) {
    res.status(403).json({ status: 'error', message: 'Forbidden: you are not assigned to this batch' });
    return null;
  }
  return batch;
}

// Where clause for batches assigned to an instructor
function assignedBatchesWhere(instructorId) {
  return {
    OR: [
      { instructorId },
      { instructorId: null, course: { instructorId } },
    ],
  };
}

// ==========================================
// 1. INSTRUCTOR DASHBOARD
// ==========================================

async function getDashboard(req, res) {
  const instructorId = req.user.id;
  const now = new Date();

  try {
    const [assignedCourses, assignedBatches] = await Promise.all([
      prisma.course.findMany({
        where: { instructorId, isActive: true },
        select: { id: true },
      }),
      prisma.batch.findMany({
        where: { ...assignedBatchesWhere(instructorId), isActive: true },
        select: { id: true, courseId: true },
      }),
    ]);

    const courseIds = assignedCourses.map((c) => c.id);
    const batchIds = assignedBatches.map((b) => b.id);
    const allRelatedCourseIds = [...new Set([...courseIds, ...assignedBatches.map((b) => b.courseId)])];

    const [
      totalStudents,
      totalAssignments,
      pendingSubmissions,
      upcomingSchedules,
    ] = await Promise.all([
      batchIds.length > 0
        ? prisma.enrollment.count({
            where: { batchId: { in: batchIds }, status: 'APPROVED', isActive: true },
          })
        : 0,
      allRelatedCourseIds.length > 0
        ? prisma.assignment.count({
            where: {
              isActive: true,
              lesson: { module: { courseId: { in: allRelatedCourseIds } } },
            },
          })
        : 0,
      batchIds.length > 0 || courseIds.length > 0
        ? prisma.submission.count({
            where: {
              status: { in: ['SUBMITTED', 'LATE'] },
              isActive: true,
              assignment: {
                lesson: {
                  module: {
                    courseId: { in: allRelatedCourseIds },
                  },
                },
              },
            },
          })
        : 0,
      batchIds.length > 0
        ? prisma.schedule.findMany({
            where: {
              batchId: { in: batchIds },
              isActive: true,
              startTime: { gte: now },
            },
            select: {
              id: true,
              title: true,
              startTime: true,
              endTime: true,
              frequency: true,
              batch: { select: { id: true, name: true } },
            },
            orderBy: { startTime: 'asc' },
            take: 10,
          })
        : [],
    ]);

    return res.json({
      status: 'ok',
      dashboard: {
        assignedCourses: assignedCourses.length,
        assignedBatches: assignedBatches.length,
        totalStudents,
        totalAssignments,
        pendingSubmissions,
        upcomingSchedules,
      },
    });
  } catch (err) {
    console.error('Instructor dashboard error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 2. MY COURSES & BATCHES
// ==========================================

async function listMyCourses(req, res) {
  try {
    const courses = await prisma.course.findMany({
      where: { instructorId: req.user.id },
      select: {
        id: true,
        title: true,
        description: true,
        code: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { batches: true, modules: true } },
      },
      orderBy: { id: 'asc' },
    });
    return res.json({ status: 'ok', courses });
  } catch (err) {
    console.error('Instructor list courses error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listMyBatches(req, res) {
  try {
    const batches = await prisma.batch.findMany({
      where: assignedBatchesWhere(req.user.id),
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
        courseId: true,
        instructorId: true,
        course: { select: { id: true, title: true, code: true, isActive: true } },
        _count: { select: { enrollments: true, schedules: true } },
      },
      orderBy: { id: 'asc' },
    });
    return res.json({ status: 'ok', batches });
  } catch (err) {
    console.error('Instructor list batches error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getMyBatch(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  try {
    const batch = await verifyBatchOwnership(batchId, req.user.id, res);
    if (!batch) return;

    const fullBatch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
        courseId: true,
        instructorId: true,
        course: { select: { id: true, title: true, code: true, description: true } },
        _count: { select: { enrollments: true, schedules: true } },
      },
    });
    return res.json({ status: 'ok', batch: fullBatch });
  } catch (err) {
    console.error('Instructor get batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getBatchStudents(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  try {
    const batch = await verifyBatchOwnership(batchId, req.user.id, res);
    if (!batch) return;

    const enrollments = await prisma.enrollment.findMany({
      where: { batchId, isActive: true },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        student: { select: SAFE_USER_SELECT },
      },
      orderBy: { enrolledAt: 'asc' },
    });

    return res.json({ status: 'ok', batchId, count: enrollments.length, students: enrollments });
  } catch (err) {
    console.error('Instructor get batch students error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 3. CURRICULUM MANAGEMENT (MODULES & LESSONS)
// ==========================================

async function listModules(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    const modules = await prisma.module.findMany({
      where: { courseId },
      select: {
        id: true,
        title: true,
        description: true,
        order: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { lessons: true } },
      },
      orderBy: { order: 'asc' },
    });
    return res.json({ status: 'ok', modules });
  } catch (err) {
    console.error('Instructor list modules error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createModule(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  const { title, description, order } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  const orderNum = parseInt(order, 10);
  if (!Number.isInteger(orderNum) || orderNum < 1) {
    return res.status(400).json({ status: 'error', message: 'order must be a positive integer' });
  }

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    const mod = await prisma.module.create({
      data: {
        title: trimString(title),
        description: description !== undefined && description !== null ? trimString(description) : null,
        order: orderNum,
        courseId,
        isActive: true,
      },
    });
    return res.status(201).json({ status: 'ok', module: mod });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'A module with this order already exists in the course' });
    }
    console.error('Create module error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateModule(req, res) {
  const moduleId = parseId(req.params.moduleId);
  if (!moduleId) return res.status(400).json({ status: 'error', message: 'Invalid moduleId' });

  try {
    const existing = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Module not found' });
    if (existing.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const { title, description, order, isActive } = req.body || {};
    const data = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ status: 'error', message: 'title cannot be empty' });
      }
      data.title = trimString(title);
    }
    if (description !== undefined) {
      data.description = description !== null ? trimString(description) : null;
    }
    if (order !== undefined) {
      const orderNum = parseInt(order, 10);
      if (!Number.isInteger(orderNum) || orderNum < 1) {
        return res.status(400).json({ status: 'error', message: 'order must be a positive integer' });
      }
      data.order = orderNum;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
      }
      data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ status: 'error', message: 'No valid fields provided for update' });
    }

    const updated = await prisma.module.update({ where: { id: moduleId }, data });
    return res.json({ status: 'ok', module: updated });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'A module with this order already exists in the course' });
    }
    console.error('Update module error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function deleteModule(req, res) {
  const moduleId = parseId(req.params.moduleId);
  if (!moduleId) return res.status(400).json({ status: 'error', message: 'Invalid moduleId' });

  try {
    const existing = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Module not found' });
    if (existing.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    await prisma.module.delete({ where: { id: moduleId } });
    return res.json({ status: 'ok', message: 'Module deleted' });
  } catch (err) {
    if (err.code === 'P2003') {
      return res.status(409).json({ status: 'error', message: 'Cannot delete module that has existing lessons' });
    }
    console.error('Delete module error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listLessons(req, res) {
  const moduleId = parseId(req.params.moduleId);
  if (!moduleId) return res.status(400).json({ status: 'error', message: 'Invalid moduleId' });

  try {
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!mod) return res.status(404).json({ status: 'error', message: 'Module not found' });
    if (mod.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const lessons = await prisma.lesson.findMany({
      where: { moduleId },
      orderBy: { order: 'asc' },
    });
    return res.json({ status: 'ok', lessons });
  } catch (err) {
    console.error('List lessons error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createLesson(req, res) {
  const moduleId = parseId(req.params.moduleId);
  if (!moduleId) return res.status(400).json({ status: 'error', message: 'Invalid moduleId' });

  const { title, content, order, videoUrl } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  const orderNum = parseInt(order, 10);
  if (!Number.isInteger(orderNum) || orderNum < 1) {
    return res.status(400).json({ status: 'error', message: 'order must be a positive integer' });
  }

  try {
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!mod) return res.status(404).json({ status: 'error', message: 'Module not found' });
    if (mod.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const lesson = await prisma.lesson.create({
      data: {
        title: trimString(title),
        content: content !== undefined && content !== null ? trimString(content) : null,
        order: orderNum,
        videoUrl: videoUrl !== undefined && videoUrl !== null ? trimString(videoUrl) : null,
        moduleId,
        isActive: true,
      },
    });
    return res.status(201).json({ status: 'ok', lesson });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'A lesson with this order already exists in the module' });
    }
    console.error('Create lesson error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateLesson(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  try {
    const existing = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: { select: { instructorId: true } } } } },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    if (existing.module.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const { title, content, order, videoUrl, isActive } = req.body || {};
    const data = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ status: 'error', message: 'title cannot be empty' });
      }
      data.title = trimString(title);
    }
    if (content !== undefined) {
      data.content = content !== null ? trimString(content) : null;
    }
    if (videoUrl !== undefined) {
      data.videoUrl = videoUrl !== null ? trimString(videoUrl) : null;
    }
    if (order !== undefined) {
      const orderNum = parseInt(order, 10);
      if (!Number.isInteger(orderNum) || orderNum < 1) {
        return res.status(400).json({ status: 'error', message: 'order must be a positive integer' });
      }
      data.order = orderNum;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
      }
      data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ status: 'error', message: 'No valid fields provided for update' });
    }

    const updated = await prisma.lesson.update({ where: { id: lessonId }, data });
    return res.json({ status: 'ok', lesson: updated });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'A lesson with this order already exists in the module' });
    }
    console.error('Update lesson error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function deleteLesson(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  try {
    const existing = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: { select: { instructorId: true } } } } },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    if (existing.module.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    await prisma.lesson.delete({ where: { id: lessonId } });
    return res.json({ status: 'ok', message: 'Lesson deleted' });
  } catch (err) {
    if (err.code === 'P2003') {
      return res.status(409).json({ status: 'error', message: 'Cannot delete lesson with existing assignments or progress records' });
    }
    console.error('Delete lesson error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 4. RESOURCES
// ==========================================

const VALID_RESOURCE_TYPES = ['VIDEO', 'PDF', 'LINK', 'IMAGE', 'OTHER'];

async function listResources(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    const resources = await prisma.resource.findMany({
      where: { courseId },
      include: { lesson: { select: { id: true, title: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ status: 'ok', resources });
  } catch (err) {
    console.error('List resources error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createResource(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  const { type, title, url, description, lessonId } = req.body || {};
  const normType = typeof type === 'string' ? type.toUpperCase() : '';
  if (!VALID_RESOURCE_TYPES.includes(normType)) {
    return res.status(400).json({ status: 'error', message: `Invalid type. Allowed: ${VALID_RESOURCE_TYPES.join(', ')}` });
  }
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  if (!url || typeof url !== 'string' || !url.trim()) {
    return res.status(400).json({ status: 'error', message: 'url is required' });
  }

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    let validLessonId = null;
    if (lessonId !== undefined && lessonId !== null) {
      validLessonId = parseId(lessonId);
      if (!validLessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });
      const lesson = await prisma.lesson.findUnique({
        where: { id: validLessonId },
        include: { module: { select: { courseId: true } } },
      });
      if (!lesson || lesson.module.courseId !== courseId) {
        return res.status(400).json({ status: 'error', message: 'Lesson does not belong to this course' });
      }
    }

    const resource = await prisma.resource.create({
      data: {
        type: normType,
        title: trimString(title),
        url: trimString(url),
        description: description !== undefined && description !== null ? trimString(description) : null,
        courseId,
        lessonId: validLessonId,
        isActive: true,
      },
    });
    return res.status(201).json({ status: 'ok', resource });
  } catch (err) {
    console.error('Create resource error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateResource(req, res) {
  const resourceId = parseId(req.params.resourceId);
  if (!resourceId) return res.status(400).json({ status: 'error', message: 'Invalid resourceId' });

  try {
    const existing = await prisma.resource.findUnique({
      where: { id: resourceId },
      include: {
        course: { select: { instructorId: true } },
        lesson: { include: { module: { include: { course: { select: { instructorId: true } } } } } },
      },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Resource not found' });

    const ownerId = existing.course?.instructorId || existing.lesson?.module?.course?.instructorId;
    if (ownerId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this resource' });
    }

    const { type, title, url, description, isActive } = req.body || {};
    const data = {};
    if (type !== undefined) {
      const normType = typeof type === 'string' ? type.toUpperCase() : '';
      if (!VALID_RESOURCE_TYPES.includes(normType)) {
        return res.status(400).json({ status: 'error', message: `Invalid type. Allowed: ${VALID_RESOURCE_TYPES.join(', ')}` });
      }
      data.type = normType;
    }
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ status: 'error', message: 'title cannot be empty' });
      data.title = trimString(title);
    }
    if (url !== undefined) {
      if (typeof url !== 'string' || !url.trim()) return res.status(400).json({ status: 'error', message: 'url cannot be empty' });
      data.url = trimString(url);
    }
    if (description !== undefined) {
      data.description = description !== null ? trimString(description) : null;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
      data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ status: 'error', message: 'No valid fields provided for update' });
    }

    const updated = await prisma.resource.update({ where: { id: resourceId }, data });
    return res.json({ status: 'ok', resource: updated });
  } catch (err) {
    console.error('Update resource error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function deleteResource(req, res) {
  const resourceId = parseId(req.params.resourceId);
  if (!resourceId) return res.status(400).json({ status: 'error', message: 'Invalid resourceId' });

  try {
    const existing = await prisma.resource.findUnique({
      where: { id: resourceId },
      include: {
        course: { select: { instructorId: true } },
        lesson: { include: { module: { include: { course: { select: { instructorId: true } } } } } },
      },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Resource not found' });

    const ownerId = existing.course?.instructorId || existing.lesson?.module?.course?.instructorId;
    if (ownerId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this resource' });
    }

    await prisma.resource.delete({ where: { id: resourceId } });
    return res.json({ status: 'ok', message: 'Resource deleted' });
  } catch (err) {
    console.error('Delete resource error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 5. ASSIGNMENTS
// ==========================================

async function listBatchAssignments(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  try {
    const batch = await verifyBatchOwnership(batchId, req.user.id, res);
    if (!batch) return;

    const assignments = await prisma.assignment.findMany({
      where: { lesson: { module: { courseId: batch.courseId } } },
      include: {
        lesson: { select: { id: true, title: true, module: { select: { id: true, title: true } } } },
        _count: { select: { submissions: true } },
      },
      orderBy: { dueDate: 'asc' },
    });
    return res.json({ status: 'ok', assignments });
  } catch (err) {
    console.error('List batch assignments error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createAssignment(req, res) {
  const lessonId = parseId(req.params.lessonId);
  if (!lessonId) return res.status(400).json({ status: 'error', message: 'Invalid lessonId' });

  const { title, description, dueDate, maxScore } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  const parsedDue = new Date(dueDate);
  if (!dueDate || isNaN(parsedDue.getTime())) {
    return res.status(400).json({ status: 'error', message: 'Valid dueDate is required' });
  }
  const scoreNum = parseInt(maxScore, 10);
  if (!Number.isInteger(scoreNum) || scoreNum <= 0) {
    return res.status(400).json({ status: 'error', message: 'maxScore must be a positive integer' });
  }

  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: { select: { instructorId: true } } } } },
    });
    if (!lesson) return res.status(404).json({ status: 'error', message: 'Lesson not found' });
    if (lesson.module.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const assignment = await prisma.assignment.create({
      data: {
        title: trimString(title),
        description: description !== undefined && description !== null ? trimString(description) : null,
        dueDate: parsedDue,
        maxScore: scoreNum,
        lessonId,
        isActive: true,
      },
    });
    return res.status(201).json({ status: 'ok', assignment });
  } catch (err) {
    console.error('Create assignment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getAssignment(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  try {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        lesson: {
          select: {
            id: true,
            title: true,
            module: {
              select: {
                id: true,
                title: true,
                course: { select: { id: true, title: true, code: true, instructorId: true } },
              },
            },
          },
        },
        _count: { select: { submissions: true } },
      },
    });
    if (!assignment) return res.status(404).json({ status: 'error', message: 'Assignment not found' });

    const courseId = assignment.lesson.module.course.id;
    const isCourseOwner = assignment.lesson.module.course.instructorId === req.user.id;
    if (!isCourseOwner) {
      const assignedBatch = await prisma.batch.findFirst({
        where: { courseId, instructorId: req.user.id },
        select: { id: true },
      });
      if (!assignedBatch) {
        return res.status(403).json({ status: 'error', message: 'Forbidden: you do not have access to this assignment' });
      }
    }

    return res.json({ status: 'ok', assignment });
  } catch (err) {
    console.error('Get assignment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateAssignment(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  try {
    const existing = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { lesson: { include: { module: { include: { course: { select: { instructorId: true } } } } } } },
    });
    if (!existing) return res.status(404).json({ status: 'error', message: 'Assignment not found' });
    if (existing.lesson.module.course.instructorId !== req.user.id) {
      return res.status(403).json({ status: 'error', message: 'Forbidden: you do not own this course' });
    }

    const { title, description, dueDate, maxScore, isActive } = req.body || {};
    const data = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ status: 'error', message: 'title cannot be empty' });
      data.title = trimString(title);
    }
    if (description !== undefined) {
      data.description = description !== null ? trimString(description) : null;
    }
    if (dueDate !== undefined) {
      const parsedDue = new Date(dueDate);
      if (isNaN(parsedDue.getTime())) return res.status(400).json({ status: 'error', message: 'Invalid dueDate' });
      data.dueDate = parsedDue;
    }
    if (maxScore !== undefined) {
      const scoreNum = parseInt(maxScore, 10);
      if (!Number.isInteger(scoreNum) || scoreNum <= 0) return res.status(400).json({ status: 'error', message: 'maxScore must be a positive integer' });
      data.maxScore = scoreNum;
    }
    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
      data.isActive = isActive;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ status: 'error', message: 'No valid fields provided for update' });
    }

    const updated = await prisma.assignment.update({ where: { id: assignmentId }, data });
    return res.json({ status: 'ok', assignment: updated });
  } catch (err) {
    console.error('Update assignment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 6. SUBMISSIONS & GRADING
// ==========================================

async function listAssignmentSubmissions(req, res) {
  const assignmentId = parseId(req.params.assignmentId);
  if (!assignmentId) return res.status(400).json({ status: 'error', message: 'Invalid assignmentId' });

  try {
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { lesson: { include: { module: { include: { course: { select: { id: true, instructorId: true } } } } } } },
    });
    if (!assignment) return res.status(404).json({ status: 'error', message: 'Assignment not found' });

    const course = assignment.lesson.module.course;
    const isCourseOwner = course.instructorId === req.user.id;

    let where = { assignmentId };
    if (!isCourseOwner) {
      const assignedBatches = await prisma.batch.findMany({
        where: { courseId: course.id, instructorId: req.user.id },
        select: { id: true },
      });
      if (assignedBatches.length === 0) {
        return res.status(403).json({ status: 'error', message: 'Forbidden: you are not assigned to this course or its batches' });
      }
      const batchIds = assignedBatches.map((b) => b.id);
      where = {
        assignmentId,
        student: { enrollments: { some: { batchId: { in: batchIds }, status: 'APPROVED', isActive: true } } },
      };
    }

    const submissions = await prisma.submission.findMany({
      where,
      select: {
        id: true,
        status: true,
        submittedAt: true,
        githubUrl: true,
        deployedUrl: true,
        score: true,
        feedback: true,
        gradedAt: true,
        gradedById: true,
        student: { select: SAFE_USER_SELECT },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return res.json({ status: 'ok', assignmentId, count: submissions.length, submissions });
  } catch (err) {
    console.error('List assignment submissions error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getSubmission(req, res) {
  const submissionId = parseId(req.params.submissionId);
  if (!submissionId) return res.status(400).json({ status: 'error', message: 'Invalid submissionId' });

  try {
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        student: { select: SAFE_USER_SELECT },
        gradedBy: { select: SAFE_USER_SELECT },
        assignment: {
          include: {
            lesson: {
              include: {
                module: {
                  include: { course: { select: { id: true, title: true, code: true, instructorId: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!submission) return res.status(404).json({ status: 'error', message: 'Submission not found' });

    const course = submission.assignment.lesson.module.course;
    const isCourseOwner = course.instructorId === req.user.id;
    if (!isCourseOwner) {
      const enrollmentInInstructedBatch = await prisma.enrollment.findFirst({
        where: {
          studentId: submission.studentId,
          status: 'APPROVED',
          isActive: true,
          batch: { courseId: course.id, instructorId: req.user.id },
        },
      });
      if (!enrollmentInInstructedBatch) {
        return res.status(403).json({ status: 'error', message: 'Forbidden: you do not have access to this submission' });
      }
    }

    return res.json({ status: 'ok', submission });
  } catch (err) {
    console.error('Get submission error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function gradeSubmission(req, res) {
  const submissionId = parseId(req.params.submissionId);
  if (!submissionId) return res.status(400).json({ status: 'error', message: 'Invalid submissionId' });

  const { score, feedback, status } = req.body || {};
  if (score === undefined || score === null || typeof score !== 'number' || !Number.isInteger(score)) {
    return res.status(400).json({ status: 'error', message: 'score must be an integer' });
  }
  if (score < 0) {
    return res.status(400).json({ status: 'error', message: 'score cannot be negative' });
  }

  try {
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: {
            lesson: {
              include: {
                module: {
                  include: { course: { select: { id: true, instructorId: true } } },
                },
              },
            },
          },
        },
      },
    });
    if (!submission) return res.status(404).json({ status: 'error', message: 'Submission not found' });

    const course = submission.assignment.lesson.module.course;
    const isCourseOwner = course.instructorId === req.user.id;
    if (!isCourseOwner) {
      const enrollmentInInstructedBatch = await prisma.enrollment.findFirst({
        where: {
          studentId: submission.studentId,
          status: 'APPROVED',
          isActive: true,
          batch: { courseId: course.id, instructorId: req.user.id },
        },
      });
      if (!enrollmentInInstructedBatch) {
        return res.status(403).json({ status: 'error', message: 'Forbidden: only the assigned instructor can grade this submission' });
      }
    }

    if (score > submission.assignment.maxScore) {
      return res.status(400).json({
        status: 'error',
        message: `score cannot exceed maxScore (${submission.assignment.maxScore})`,
      });
    }

    const allowedStatuses = ['GRADED', 'SUBMITTED', 'LATE'];
    const targetStatus = status ? status.toUpperCase() : 'GRADED';
    if (!allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({ status: 'error', message: `Invalid status. Allowed: ${allowedStatuses.join(', ')}` });
    }

    const updated = await prisma.submission.update({
      where: { id: submissionId },
      data: {
        score,
        feedback: feedback !== undefined && feedback !== null ? trimString(feedback) : submission.feedback,
        status: targetStatus,
        gradedAt: new Date(),
        gradedById: req.user.id,
      },
      select: {
        id: true,
        status: true,
        score: true,
        feedback: true,
        gradedAt: true,
        gradedById: true,
        gradedBy: { select: SAFE_USER_SELECT },
        student: { select: SAFE_USER_SELECT },
      },
    });

    return res.json({ status: 'ok', submission: updated });
  } catch (err) {
    console.error('Grade submission error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 7. ANNOUNCEMENTS
// ==========================================

async function listAnnouncements(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    const announcements = await prisma.announcement.findMany({
      where: { courseId },
      include: { author: { select: SAFE_USER_SELECT } },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ status: 'ok', announcements });
  } catch (err) {
    console.error('Instructor list announcements error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createAnnouncement(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) return res.status(400).json({ status: 'error', message: 'Invalid courseId' });

  const { title, body, expiresAt } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  if (!body || typeof body !== 'string' || !body.trim()) {
    return res.status(400).json({ status: 'error', message: 'body is required' });
  }

  let parsedExpires = null;
  if (expiresAt !== undefined && expiresAt !== null) {
    parsedExpires = new Date(expiresAt);
    if (isNaN(parsedExpires.getTime())) {
      return res.status(400).json({ status: 'error', message: 'Invalid expiresAt date' });
    }
  }

  try {
    const course = await verifyCourseOwnership(courseId, req.user.id, res);
    if (!course) return;

    const announcement = await prisma.announcement.create({
      data: {
        title: trimString(title),
        body: trimString(body),
        expiresAt: parsedExpires,
        authorId: req.user.id,
        courseId,
        isActive: true,
      },
      include: { author: { select: SAFE_USER_SELECT } },
    });
    return res.status(201).json({ status: 'ok', announcement });
  } catch (err) {
    console.error('Create announcement error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// 8. SCHEDULES
// ==========================================

const VALID_FREQUENCIES = ['ONE_TIME', 'DAILY', 'WEEKLY', 'MONTHLY'];

async function listSchedules(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  try {
    const batch = await verifyBatchOwnership(batchId, req.user.id, res);
    if (!batch) return;

    const schedules = await prisma.schedule.findMany({
      where: { batchId },
      orderBy: { startTime: 'asc' },
    });
    return res.json({ status: 'ok', schedules });
  } catch (err) {
    console.error('Instructor list schedules error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function createSchedule(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) return res.status(400).json({ status: 'error', message: 'Invalid batchId' });

  const { title, description, startTime, endTime, frequency } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  const parsedStart = new Date(startTime);
  const parsedEnd = new Date(endTime);
  if (!startTime || !endTime || isNaN(parsedStart.getTime()) || isNaN(parsedEnd.getTime())) {
    return res.status(400).json({ status: 'error', message: 'Valid startTime and endTime are required' });
  }
  if (parsedStart >= parsedEnd) {
    return res.status(400).json({ status: 'error', message: 'startTime must be before endTime' });
  }

  const freq = frequency ? String(frequency).toUpperCase() : 'ONE_TIME';
  if (!VALID_FREQUENCIES.includes(freq)) {
    return res.status(400).json({ status: 'error', message: `Invalid frequency. Allowed: ${VALID_FREQUENCIES.join(', ')}` });
  }

  try {
    const batch = await verifyBatchOwnership(batchId, req.user.id, res);
    if (!batch) return;

    const schedule = await prisma.schedule.create({
      data: {
        title: trimString(title),
        description: description !== undefined && description !== null ? trimString(description) : null,
        startTime: parsedStart,
        endTime: parsedEnd,
        frequency: freq,
        batchId,
        isActive: true,
      },
    });
    return res.status(201).json({ status: 'ok', schedule });
  } catch (err) {
    console.error('Create schedule error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

module.exports = {
  getDashboard,
  listMyCourses,
  listMyBatches,
  getMyBatch,
  getBatchStudents,
  listModules,
  createModule,
  updateModule,
  deleteModule,
  listLessons,
  createLesson,
  updateLesson,
  deleteLesson,
  listResources,
  createResource,
  updateResource,
  deleteResource,
  listBatchAssignments,
  createAssignment,
  getAssignment,
  updateAssignment,
  listAssignmentSubmissions,
  getSubmission,
  gradeSubmission,
  listAnnouncements,
  createAnnouncement,
  listSchedules,
  createSchedule,
};
