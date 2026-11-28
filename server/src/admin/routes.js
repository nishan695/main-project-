const express = require('express');
const { verifyToken, requireRole } = require('../auth/middleware');
const {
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
} = require('./controller');

const router = express.Router();

// Enforce authentication & ADMIN role server-side for all /api/admin routes
router.use(verifyToken, requireRole('ADMIN'));

// ---------- Dashboard ----------
router.get('/dashboard/stats', getDashboardStats);

// ---------- Users ----------
router.get('/users', listUsers);
router.post('/users', createUser);
router.get('/users/:userId', getUser);
router.patch('/users/:userId', updateUser);
router.patch('/users/:userId/activate', activateUser);

// ---------- Courses ----------
router.post('/courses', createCourse);
router.get('/courses', listCourses);
router.get('/courses/:courseId', getCourse);
router.patch('/courses/:courseId', updateCourse);
router.patch('/courses/:courseId/activate', activateCourse);

// ---------- Batches ----------
router.post('/courses/:courseId/batches', createBatch);
router.get('/courses/:courseId/batches', listBatchesForCourse);
router.get('/batches/:batchId', getBatch);
router.patch('/batches/:batchId', updateBatch);
router.patch('/batches/:batchId/activate', activateBatch);

// ---------- Enrollments ----------
router.post('/batches/:batchId/enrollments', enrollStudent);
router.get('/batches/:batchId/enrollments', listEnrollments);
router.get('/students/:studentId/enrollments', listStudentEnrollments);
router.patch('/enrollments/:enrollmentId', updateEnrollment);

module.exports = router;
