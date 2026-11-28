const express = require('express');
const { verifyToken, requireRole } = require('../auth/middleware');
const {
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
} = require('./controller');

const router = express.Router();

// Enforce authentication & STUDENT role server-side for all /api/student routes
router.use(verifyToken, requireRole('STUDENT'));

// 1. Dashboard
router.get('/dashboard', getDashboard);

// 2. My Courses & Batches
router.get('/courses', listMyCourses);
router.get('/courses/:courseId', getMyCourse);
router.get('/batches/:batchId', getMyBatch);

// 3. Curriculum
router.get('/courses/:courseId/modules', listCourseModules);
router.get('/modules/:moduleId/lessons', listModuleLessons);
router.get('/lessons/:lessonId', getLesson);

// 4. Lesson Progress
router.get('/progress', listMyProgress);
router.get('/lessons/:lessonId/progress', getLessonProgress);
router.post('/lessons/:lessonId/progress', updateLessonProgress);

// 5. Resources
router.get('/courses/:courseId/resources', listCourseResources);
router.get('/lessons/:lessonId/resources', listLessonResources);

// 6. Assignments
router.get('/assignments', listAssignments);
router.get('/assignments/:assignmentId', getAssignment);

// 7. Submissions
router.post('/assignments/:assignmentId/submit', submitAssignment);
router.get('/assignments/:assignmentId/submission', getMyAssignmentSubmission);
router.get('/submissions/:submissionId', getMySubmission);

// 8. Grades
router.get('/grades', listMyGrades);

// 9. Announcements
router.get('/announcements', listMyAnnouncements);

// 10. Schedules
router.get('/schedules', listMySchedules);

// 11. Notifications
router.get('/notifications', listMyNotifications);
router.patch('/notifications/:notificationId/read', markNotificationRead);

module.exports = router;
