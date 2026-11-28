const express = require('express');
const { verifyToken, requireRole } = require('../auth/middleware');
const {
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
} = require('./controller');

const router = express.Router();

// Enforce authentication & INSTRUCTOR role server-side for all /api/instructor routes
router.use(verifyToken, requireRole('INSTRUCTOR'));

// 1. Dashboard
router.get('/dashboard', getDashboard);

// 2. Courses & Batches
router.get('/courses', listMyCourses);
router.get('/batches', listMyBatches);
router.get('/batches/:batchId', getMyBatch);
router.get('/batches/:batchId/students', getBatchStudents);

// 3. Curriculum (Modules & Lessons)
router.get('/courses/:courseId/modules', listModules);
router.post('/courses/:courseId/modules', createModule);
router.patch('/modules/:moduleId', updateModule);
router.delete('/modules/:moduleId', deleteModule);

router.get('/modules/:moduleId/lessons', listLessons);
router.post('/modules/:moduleId/lessons', createLesson);
router.patch('/lessons/:lessonId', updateLesson);
router.delete('/lessons/:lessonId', deleteLesson);

// 4. Resources
router.get('/courses/:courseId/resources', listResources);
router.post('/courses/:courseId/resources', createResource);
router.patch('/resources/:resourceId', updateResource);
router.delete('/resources/:resourceId', deleteResource);

// 5. Assignments
router.get('/batches/:batchId/assignments', listBatchAssignments);
router.post('/lessons/:lessonId/assignments', createAssignment);
router.get('/assignments/:assignmentId', getAssignment);
router.patch('/assignments/:assignmentId', updateAssignment);

// 6. Submissions & Grading
router.get('/assignments/:assignmentId/submissions', listAssignmentSubmissions);
router.get('/submissions/:submissionId', getSubmission);
router.patch('/submissions/:submissionId/grade', gradeSubmission);

// 7. Announcements
router.get('/courses/:courseId/announcements', listAnnouncements);
router.post('/courses/:courseId/announcements', createAnnouncement);

// 8. Schedules
router.get('/batches/:batchId/schedules', listSchedules);
router.post('/batches/:batchId/schedules', createSchedule);

module.exports = router;
