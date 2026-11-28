const bcrypt = require('bcrypt');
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

// Helper: normalize email
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

// ==========================================
// COURSE HANDLERS
// ==========================================

async function createCourse(req, res) {
  const { title, code, instructorId, description } = req.body || {};

  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ status: 'error', message: 'title is required' });
  }
  if (!code || typeof code !== 'string' || !code.trim()) {
    return res.status(400).json({ status: 'error', message: 'code is required' });
  }
  if (instructorId === undefined || instructorId === null) {
    return res.status(400).json({ status: 'error', message: 'instructorId is required' });
  }

  const instrId = parseId(instructorId);
  if (!instrId) {
    return res.status(400).json({ status: 'error', message: 'Invalid instructorId' });
  }

  const instructor = await prisma.user.findUnique({
    where: { id: instrId },
    select: { id: true, role: true },
  });
  if (!instructor || instructor.role !== 'INSTRUCTOR') {
    return res.status(400).json({ status: 'error', message: 'Instructor not found or user is not an INSTRUCTOR' });
  }

  const cleanTitle = trimString(title);
  const cleanCode = trimString(code);
  const cleanDesc = description !== undefined && description !== null ? trimString(description) : null;

  try {
    const course = await prisma.course.create({
      data: {
        title: cleanTitle,
        code: cleanCode,
        description: cleanDesc,
        instructorId: instrId,
        isActive: true,
      },
      select: {
        id: true,
        title: true,
        code: true,
        description: true,
        instructorId: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return res.status(201).json({ status: 'ok', course });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'Course code already exists' });
    }
    console.error('Create course error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listCourses(req, res) {
  try {
    const courses = await prisma.course.findMany({
      select: {
        id: true,
        title: true,
        description: true,
        code: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        instructorId: true,
        instructor: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        _count: {
          select: {
            batches: true,
            modules: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });
    return res.json({ status: 'ok', courses });
  } catch (err) {
    console.error('List courses error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getCourse(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ status: 'error', message: 'Invalid courseId' });
  }

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        title: true,
        description: true,
        code: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        instructorId: true,
        instructor: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        batches: {
          select: {
            id: true,
            name: true,
            startDate: true,
            endDate: true,
            isActive: true,
            instructorId: true,
            _count: {
              select: {
                enrollments: true,
              },
            },
          },
          orderBy: { id: 'asc' },
        },
        _count: {
          select: {
            batches: true,
            modules: true,
          },
        },
      },
    });

    if (!course) {
      return res.status(404).json({ status: 'error', message: 'Course not found' });
    }

    return res.json({ status: 'ok', course });
  } catch (err) {
    console.error('Get course error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateCourse(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ status: 'error', message: 'Invalid courseId' });
  }

  const allowedKeys = ['title', 'description', 'code', 'instructorId'];
  const bodyKeys = Object.keys(req.body || {});
  if (bodyKeys.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields provided for update' });
  }

  const disallowed = bodyKeys.filter((k) => !allowedKeys.includes(k));
  if (disallowed.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: `Disallowed fields: ${disallowed.join(', ')}`,
    });
  }

  const { title, description, code, instructorId } = req.body;
  const data = {};

  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ status: 'error', message: 'title cannot be empty' });
    }
    data.title = trimString(title);
  }

  if (code !== undefined) {
    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ status: 'error', message: 'code cannot be empty' });
    }
    data.code = trimString(code);
  }

  if (description !== undefined) {
    data.description = description !== null ? trimString(description) : null;
  }

  if (instructorId !== undefined) {
    const instrId = parseId(instructorId);
    if (!instrId) {
      return res.status(400).json({ status: 'error', message: 'Invalid instructorId' });
    }
    const instructor = await prisma.user.findUnique({
      where: { id: instrId },
      select: { id: true, role: true },
    });
    if (!instructor || instructor.role !== 'INSTRUCTOR') {
      return res.status(400).json({ status: 'error', message: 'Instructor not found or user is not an INSTRUCTOR' });
    }
    data.instructorId = instrId;
  }

  try {
    const updated = await prisma.course.update({
      where: { id: courseId },
      data,
      select: {
        id: true,
        title: true,
        code: true,
        description: true,
        instructorId: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return res.json({ status: 'ok', course: updated });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'Course code already exists' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'Course not found' });
    }
    console.error('Update course error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function activateCourse(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ status: 'error', message: 'Invalid courseId' });
  }

  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
  }

  try {
    const updated = await prisma.course.update({
      where: { id: courseId },
      data: { isActive },
      select: {
        id: true,
        title: true,
        code: true,
        isActive: true,
        updatedAt: true,
      },
    });
    return res.json({ status: 'ok', course: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'Course not found' });
    }
    console.error('Activate course error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// BATCH HANDLERS
// ==========================================

async function createBatch(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ status: 'error', message: 'Invalid courseId' });
  }

  const { name, startDate, endDate, instructorId } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ status: 'error', message: 'name is required' });
  }
  if (!startDate || !endDate) {
    return res.status(400).json({ status: 'error', message: 'startDate and endDate are required' });
  }

  const parsedStart = new Date(startDate);
  const parsedEnd = new Date(endDate);

  if (isNaN(parsedStart.getTime()) || isNaN(parsedEnd.getTime())) {
    return res.status(400).json({ status: 'error', message: 'startDate and endDate must be valid dates' });
  }

  if (parsedStart >= parsedEnd) {
    return res.status(400).json({ status: 'error', message: 'startDate must be before endDate' });
  }

  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });
  if (!course) {
    return res.status(404).json({ status: 'error', message: 'Course not found' });
  }

  let instrId = null;
  if (instructorId !== undefined && instructorId !== null) {
    instrId = parseId(instructorId);
    if (!instrId) {
      return res.status(400).json({ status: 'error', message: 'Invalid instructorId' });
    }
    const instructor = await prisma.user.findUnique({
      where: { id: instrId },
      select: { id: true, role: true },
    });
    if (!instructor || instructor.role !== 'INSTRUCTOR') {
      return res.status(400).json({ status: 'error', message: 'Instructor not found or user is not an INSTRUCTOR' });
    }
  }

  try {
    const batch = await prisma.batch.create({
      data: {
        name: trimString(name),
        startDate: parsedStart,
        endDate: parsedEnd,
        courseId,
        instructorId: instrId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        courseId: true,
        instructorId: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.status(201).json({ status: 'ok', batch });
  } catch (err) {
    console.error('Create batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function listBatchesForCourse(req, res) {
  const courseId = parseId(req.params.courseId);
  if (!courseId) {
    return res.status(400).json({ status: 'error', message: 'Invalid courseId' });
  }

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true },
    });
    if (!course) {
      return res.status(404).json({ status: 'error', message: 'Course not found' });
    }

    const batches = await prisma.batch.findMany({
      where: { courseId },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        courseId: true,
        instructorId: true,
        instructor: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    return res.json({ status: 'ok', batches });
  } catch (err) {
    console.error('List batches error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function getBatch(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) {
    return res.status(400).json({ status: 'error', message: 'Invalid batchId' });
  }

  try {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        courseId: true,
        course: {
          select: {
            id: true,
            title: true,
            code: true,
            instructorId: true,
          },
        },
        instructorId: true,
        instructor: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
            schedules: true,
          },
        },
      },
    });

    if (!batch) {
      return res.status(404).json({ status: 'error', message: 'Batch not found' });
    }

    return res.json({ status: 'ok', batch });
  } catch (err) {
    console.error('Get batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function updateBatch(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) {
    return res.status(400).json({ status: 'error', message: 'Invalid batchId' });
  }

  const allowedKeys = ['name', 'startDate', 'endDate', 'instructorId'];
  const bodyKeys = Object.keys(req.body || {});
  if (bodyKeys.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields provided for update' });
  }

  const disallowed = bodyKeys.filter((k) => !allowedKeys.includes(k));
  if (disallowed.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: `Disallowed fields: ${disallowed.join(', ')}`,
    });
  }

  const currentBatch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: { id: true, startDate: true, endDate: true },
  });
  if (!currentBatch) {
    return res.status(404).json({ status: 'error', message: 'Batch not found' });
  }

  const { name, startDate, endDate, instructorId } = req.body;
  const data = {};

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ status: 'error', message: 'name cannot be empty' });
    }
    data.name = trimString(name);
  }

  let newStart = currentBatch.startDate;
  let newEnd = currentBatch.endDate;

  if (startDate !== undefined) {
    const parsedStart = new Date(startDate);
    if (isNaN(parsedStart.getTime())) {
      return res.status(400).json({ status: 'error', message: 'Invalid startDate' });
    }
    newStart = parsedStart;
    data.startDate = parsedStart;
  }

  if (endDate !== undefined) {
    const parsedEnd = new Date(endDate);
    if (isNaN(parsedEnd.getTime())) {
      return res.status(400).json({ status: 'error', message: 'Invalid endDate' });
    }
    newEnd = parsedEnd;
    data.endDate = parsedEnd;
  }

  if (newStart >= newEnd) {
    return res.status(400).json({ status: 'error', message: 'startDate must be before endDate' });
  }

  if (instructorId !== undefined) {
    if (instructorId === null) {
      data.instructorId = null;
    } else {
      const instrId = parseId(instructorId);
      if (!instrId) {
        return res.status(400).json({ status: 'error', message: 'Invalid instructorId' });
      }
      const instructor = await prisma.user.findUnique({
        where: { id: instrId },
        select: { id: true, role: true },
      });
      if (!instructor || instructor.role !== 'INSTRUCTOR') {
        return res.status(400).json({ status: 'error', message: 'Instructor not found or user is not an INSTRUCTOR' });
      }
      data.instructorId = instrId;
    }
  }

  try {
    const updated = await prisma.batch.update({
      where: { id: batchId },
      data,
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        courseId: true,
        instructorId: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.json({ status: 'ok', batch: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'Batch not found' });
    }
    console.error('Update batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

async function activateBatch(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) {
    return res.status(400).json({ status: 'error', message: 'Invalid batchId' });
  }

  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
  }

  try {
    const updated = await prisma.batch.update({
      where: { id: batchId },
      data: { isActive },
      select: {
        id: true,
        name: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return res.json({ status: 'ok', batch: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'Batch not found' });
    }
    console.error('Activate batch error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// ENROLLMENT HANDLERS
// ==========================================

/**
 * POST /api/admin/batches/:batchId/enrollments
 * Admin enrolls an existing student into a batch.
 */
async function enrollStudent(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) {
    return res.status(400).json({ status: 'error', message: 'Invalid batchId' });
  }

  const { studentId, status } = req.body || {};
  const sId = parseId(studentId);
  if (!sId) {
    return res.status(400).json({ status: 'error', message: 'Valid studentId is required' });
  }

  // Validate batch exists
  const batch = await prisma.batch.findUnique({
    where: { id: batchId },
    select: { id: true },
  });
  if (!batch) {
    return res.status(404).json({ status: 'error', message: 'Batch not found' });
  }

  // Validate student user exists and has role STUDENT
  const student = await prisma.user.findUnique({
    where: { id: sId },
    select: { id: true, role: true },
  });
  if (!student || student.role !== 'STUDENT') {
    return res.status(400).json({ status: 'error', message: 'User not found or user is not a STUDENT' });
  }

  // Validate optional status
  const allowedStatus = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'];
  const enrollmentStatus = status ? status.toUpperCase() : 'APPROVED';
  if (!allowedStatus.includes(enrollmentStatus)) {
    return res.status(400).json({ status: 'error', message: `Invalid status. Allowed: ${allowedStatus.join(', ')}` });
  }

  try {
    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: sId,
        batchId,
        status: enrollmentStatus,
        isActive: true,
      },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        updatedAt: true,
        isActive: true,
        studentId: true,
        batchId: true,
        student: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
      },
    });

    return res.status(201).json({ status: 'ok', enrollment });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'Student is already enrolled in this batch' });
    }
    console.error('Enroll student error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * GET /api/admin/batches/:batchId/enrollments
 * List students enrolled in this batch.
 */
async function listEnrollments(req, res) {
  const batchId = parseId(req.params.batchId);
  if (!batchId) {
    return res.status(400).json({ status: 'error', message: 'Invalid batchId' });
  }

  try {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      select: { id: true, name: true },
    });
    if (!batch) {
      return res.status(404).json({ status: 'error', message: 'Batch not found' });
    }

    const enrollments = await prisma.enrollment.findMany({
      where: { batchId },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        updatedAt: true,
        isActive: true,
        studentId: true,
        student: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
      },
      orderBy: { enrolledAt: 'asc' },
    });

    return res.json({
      status: 'ok',
      batchId,
      batchName: batch.name,
      count: enrollments.length,
      enrollments,
    });
  } catch (err) {
    console.error('List enrollments error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * GET /api/admin/students/:studentId/enrollments
 * List all enrollments for a specific student.
 */
async function listStudentEnrollments(req, res) {
  const studentId = parseId(req.params.studentId);
  if (!studentId) {
    return res.status(400).json({ status: 'error', message: 'Invalid studentId' });
  }

  try {
    const student = await prisma.user.findUnique({
      where: { id: studentId },
      select: { id: true, email: true, firstName: true, lastName: true, role: true },
    });
    if (!student || student.role !== 'STUDENT') {
      return res.status(404).json({ status: 'error', message: 'Student not found' });
    }

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        updatedAt: true,
        isActive: true,
        batchId: true,
        batch: {
          select: {
            id: true,
            name: true,
            startDate: true,
            endDate: true,
            isActive: true,
            courseId: true,
            course: {
              select: {
                id: true,
                title: true,
                code: true,
              },
            },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });

    return res.json({
      status: 'ok',
      student,
      count: enrollments.length,
      enrollments,
    });
  } catch (err) {
    console.error('List student enrollments error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * PATCH /api/admin/enrollments/:enrollmentId
 * Update enrollment status (e.g. APPROVED, REJECTED, WITHDRAWN, PENDING) and/or isActive.
 */
async function updateEnrollment(req, res) {
  const enrollmentId = parseId(req.params.enrollmentId);
  if (!enrollmentId) {
    return res.status(400).json({ status: 'error', message: 'Invalid enrollmentId' });
  }

  const allowedKeys = ['status', 'isActive'];
  const bodyKeys = Object.keys(req.body || {});
  if (bodyKeys.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields provided for update' });
  }

  const disallowed = bodyKeys.filter((k) => !allowedKeys.includes(k));
  if (disallowed.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: `Disallowed fields: ${disallowed.join(', ')}`,
    });
  }

  const { status, isActive } = req.body;
  const data = {};

  if (status !== undefined) {
    const allowedStatus = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'];
    const normStatus = typeof status === 'string' ? status.toUpperCase() : '';
    if (!allowedStatus.includes(normStatus)) {
      return res.status(400).json({ status: 'error', message: `Invalid status. Allowed: ${allowedStatus.join(', ')}` });
    }
    data.status = normStatus;
  }

  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
    }
    data.isActive = isActive;
  }

  try {
    const updated = await prisma.enrollment.update({
      where: { id: enrollmentId },
      data,
      select: {
        id: true,
        status: true,
        isActive: true,
        enrolledAt: true,
        updatedAt: true,
        studentId: true,
        batchId: true,
      },
    });

    return res.json({ status: 'ok', enrollment: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'Enrollment not found' });
    }
    console.error('Update enrollment error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// USER MANAGEMENT HANDLERS
// ==========================================

/**
 * GET /api/admin/users
 * List users with filtering by role and search by name/email.
 */
async function listUsers(req, res) {
  const { role, search } = req.query || {};

  const where = {};

  if (role) {
    const validRoles = ['STUDENT', 'INSTRUCTOR', 'ADMIN'];
    const normRole = role.toUpperCase();
    if (!validRoles.includes(normRole)) {
      return res.status(400).json({ status: 'error', message: `Invalid role filter. Allowed: ${validRoles.join(', ')}` });
    }
    where.role = normRole;
  }

  if (search && typeof search === 'string' && search.trim()) {
    const q = search.trim();
    where.OR = [
      { email: { contains: q, mode: 'insensitive' } },
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName: { contains: q, mode: 'insensitive' } },
    ];
  }

  try {
    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { id: 'asc' },
    });

    return res.json({ status: 'ok', count: users.length, users });
  } catch (err) {
    console.error('List users error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * GET /api/admin/users/:userId
 * Get detailed profile information for a user.
 */
async function getUser(req, res) {
  const userId = parseId(req.params.userId);
  if (!userId) {
    return res.status(400).json({ status: 'error', message: 'Invalid userId' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            coursesTaught: true,
            batchesInstructed: true,
            enrollments: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }

    return res.json({ status: 'ok', user });
  } catch (err) {
    console.error('Get user error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * POST /api/admin/users
 * Admin creates an instructor or admin account (or student if specified).
 */
async function createUser(req, res) {
  const { email, password, role, firstName, lastName } = req.body || {};

  const allowedRoles = ['INSTRUCTOR', 'ADMIN', 'STUDENT'];
  const normRole = typeof role === 'string' ? role.toUpperCase() : '';
  if (!allowedRoles.includes(normRole)) {
    return res.status(400).json({ status: 'error', message: `Invalid role. Allowed: ${allowedRoles.join(', ')}` });
  }

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ status: 'error', message: 'Valid email is required' });
  }
  const normalized = normalizeEmail(email);
  const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  if (!emailRegex.test(normalized)) {
    return res.status(400).json({ status: 'error', message: 'Invalid email format' });
  }

  if (!password || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ status: 'error', message: 'Password must be at least 8 characters' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email: normalized,
        passwordHash,
        role: normRole,
        firstName: firstName !== undefined && firstName !== null ? trimString(firstName) : null,
        lastName: lastName !== undefined && lastName !== null ? trimString(lastName) : null,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        isActive: true,
        createdAt: true,
      },
    });

    return res.status(201).json({ status: 'ok', user });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'Email already in use' });
    }
    console.error('Create user error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * PATCH /api/admin/users/:userId
 * Update user profile information.
 */
async function updateUser(req, res) {
  const userId = parseId(req.params.userId);
  if (!userId) {
    return res.status(400).json({ status: 'error', message: 'Invalid userId' });
  }

  const allowedKeys = ['firstName', 'lastName', 'email', 'role'];
  const bodyKeys = Object.keys(req.body || {});
  if (bodyKeys.length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields provided for update' });
  }

  const disallowed = bodyKeys.filter((k) => !allowedKeys.includes(k));
  if (disallowed.length > 0) {
    return res.status(400).json({
      status: 'error',
      message: `Disallowed fields: ${disallowed.join(', ')}`,
    });
  }

  const { firstName, lastName, email, role } = req.body;
  const data = {};

  if (firstName !== undefined) {
    data.firstName = firstName !== null ? trimString(firstName) : null;
  }
  if (lastName !== undefined) {
    data.lastName = lastName !== null ? trimString(lastName) : null;
  }
  if (email !== undefined) {
    const normalized = normalizeEmail(email);
    const emailRegex = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    if (!emailRegex.test(normalized)) {
      return res.status(400).json({ status: 'error', message: 'Invalid email format' });
    }
    data.email = normalized;
  }
  if (role !== undefined) {
    const validRoles = ['STUDENT', 'INSTRUCTOR', 'ADMIN'];
    const normRole = typeof role === 'string' ? role.toUpperCase() : '';
    if (!validRoles.includes(normRole)) {
      return res.status(400).json({ status: 'error', message: `Invalid role. Allowed: ${validRoles.join(', ')}` });
    }
    data.role = normRole;
  }

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return res.json({ status: 'ok', user: updated });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ status: 'error', message: 'Email already in use' });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }
    console.error('Update user error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

/**
 * PATCH /api/admin/users/:userId/activate
 * Activate or deactivate user.
 */
async function activateUser(req, res) {
  const userId = parseId(req.params.userId);
  if (!userId) {
    return res.status(400).json({ status: 'error', message: 'Invalid userId' });
  }

  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ status: 'error', message: 'isActive must be a boolean' });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return res.json({ status: 'ok', user: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ status: 'error', message: 'User not found' });
    }
    console.error('Activate user error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

// ==========================================
// ADMIN DASHBOARD STATS
// ==========================================

/**
 * GET /api/admin/dashboard/stats
 * Real database aggregate statistics.
 */
async function getDashboardStats(req, res) {
  try {
    const [
      totalUsers,
      totalStudents,
      totalInstructors,
      totalAdmins,
      totalCourses,
      activeCourses,
      totalBatches,
      activeBatches,
      totalEnrollments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.user.count({ where: { role: 'INSTRUCTOR' } }),
      prisma.user.count({ where: { role: 'ADMIN' } }),
      prisma.course.count(),
      prisma.course.count({ where: { isActive: true } }),
      prisma.batch.count(),
      prisma.batch.count({ where: { isActive: true } }),
      prisma.enrollment.count(),
    ]);

    return res.json({
      status: 'ok',
      stats: {
        totalUsers,
        students: totalStudents,
        instructors: totalInstructors,
        admins: totalAdmins,
        courses: totalCourses,
        activeCourses,
        batches: totalBatches,
        activeBatches,
        enrollments: totalEnrollments,
      },
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    return res.status(500).json({ status: 'error', message: 'Internal server error' });
  }
}

module.exports = {
  // Course
  createCourse,
  listCourses,
  getCourse,
  updateCourse,
  activateCourse,

  // Batch
  createBatch,
  listBatchesForCourse,
  getBatch,
  updateBatch,
  activateBatch,

  // Enrollment
  enrollStudent,
  listEnrollments,
  listStudentEnrollments,
  updateEnrollment,

  // User
  listUsers,
  getUser,
  createUser,
  updateUser,
  activateUser,

  // Dashboard
  getDashboardStats,
};
