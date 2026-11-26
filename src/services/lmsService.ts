import type {
  Announcement,
  AnnouncementScope,
  AppNotification,
  Assignment,
  AuthSession,
  Batch,
  ClassSession,
  Course,
  CourseLevel,
  CourseStatus,
  DatabaseSchema,
  Enrollment,
  EnrollmentRequest,
  ExternalLink,
  Lesson,
  NotificationCategory,
  NotificationPreferences,
  Resource,
  ResourceType,
  Submission,
  User,
  UserRole,
} from '../types/domain';
import { generateId, storageAdapter } from './storage';

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Mr\.|Ms\.|Mrs\.|Dr\.)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function pushNotification(
  db: DatabaseSchema,
  userId: string,
  category: NotificationCategory,
  title: string,
  message: string,
  link?: string
): void {
  const user = db.users.find((u) => u.id === userId);
  if (!user || user.status !== 'active') return;
  if (user.notificationPrefs && user.notificationPrefs[category] === false) return;

  const notification: AppNotification = {
    id: generateId('not'),
    userId,
    category,
    title,
    message,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notification);
}

function roleDashboardPath(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'instructor') return '/instructor';
  return '/student';
}

export const lmsService = {
  getDatabase(): DatabaseSchema {
    return storageAdapter.loadDatabase();
  },

  getSession(): AuthSession | null {
    return storageAdapter.loadSession();
  },

  signIn(userId: string): { session: AuthSession; user: User } {
    const db = storageAdapter.loadDatabase();
    const user = db.users.find((u) => u.id === userId);
    if (!user) {
      throw new Error('Selected demo account was not found.');
    }
    if (user.status === 'deactivated') {
      throw new Error('This account is deactivated. Please contact an administrator.');
    }
    const session: AuthSession = {
      userId: user.id,
      role: user.role,
      signedInAt: new Date().toISOString(),
    };
    storageAdapter.saveSession(session);
    return { session, user };
  },

  signOut(): void {
    storageAdapter.clearSession();
  },

  resetDemoData(): DatabaseSchema {
    const fresh = storageAdapter.resetDatabase();
    const currentSession = storageAdapter.loadSession();
    if (currentSession) {
      const stillExists = fresh.users.find(
        (u) => u.id === currentSession.userId && u.status === 'active'
      );
      if (!stillExists) {
        storageAdapter.clearSession();
      }
    }
    return fresh;
  },

  // --- Users & Profile ---
  updateProfile(
    userId: string,
    payload: {
      name: string;
      phone?: string;
      bio?: string;
      notificationPrefs?: NotificationPreferences;
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('User not found.');
    const trimmedName = payload.name.trim();
    if (!trimmedName) throw new Error('Name cannot be empty.');

    db.users[idx] = {
      ...db.users[idx],
      name: trimmedName,
      phone: payload.phone?.trim() || '',
      bio: payload.bio?.trim() || '',
      avatarInitials: getInitials(trimmedName),
      notificationPrefs: payload.notificationPrefs ?? db.users[idx].notificationPrefs,
    };
    storageAdapter.saveDatabase(db);
    return db;
  },

  createUser(payload: {
    name: string;
    email: string;
    role: UserRole;
    phone?: string;
    bio?: string;
  }): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const email = payload.email.trim().toLowerCase();
    const name = payload.name.trim();
    if (!name || !email) throw new Error('Name and email are required.');
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('A user with this email already exists.');
    }
    const newUser: User = {
      id: generateId('usr'),
      name,
      email,
      role: payload.role,
      status: 'active',
      phone: payload.phone?.trim() || '',
      bio: payload.bio?.trim() || '',
      avatarInitials: getInitials(name),
      notificationPrefs: {
        enrollment: true,
        assignment: true,
        grade: true,
        announcement: true,
        session: true,
      },
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    storageAdapter.saveDatabase(db);
    return db;
  },

  updateUser(
    userId: string,
    payload: {
      name: string;
      role: UserRole;
      phone?: string;
      bio?: string;
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('User not found.');
    const trimmedName = payload.name.trim();
    if (!trimmedName) throw new Error('Name is required.');

    db.users[idx] = {
      ...db.users[idx],
      name: trimmedName,
      role: payload.role,
      phone: payload.phone?.trim() || '',
      bio: payload.bio?.trim() || '',
      avatarInitials: getInitials(trimmedName),
    };
    storageAdapter.saveDatabase(db);
    return db;
  },

  toggleUserStatus(userId: string, actorUserId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const user = db.users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found.');
    if (user.id === actorUserId && user.status === 'active') {
      throw new Error('You cannot deactivate your own active admin session.');
    }
    if (user.role === 'admin' && user.status === 'active') {
      const otherAdmins = db.users.filter(
        (u) => u.role === 'admin' && u.status === 'active' && u.id !== user.id
      );
      if (otherAdmins.length === 0) {
        throw new Error('At least one active administrator must remain.');
      }
    }
    user.status = user.status === 'active' ? 'deactivated' : 'active';
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Courses & Batches ---
  createCourse(payload: {
    title: string;
    code: string;
    description: string;
    category: string;
    level: CourseLevel;
    duration: string;
    status: CourseStatus;
    instructorIds: string[];
  }): { db: DatabaseSchema; course: Course } {
    const db = storageAdapter.loadDatabase();
    const title = payload.title.trim();
    const code = payload.code.trim().toUpperCase();
    if (!title || !code) throw new Error('Course title and code are required.');
    if (db.courses.some((c) => c.code.toUpperCase() === code)) {
      throw new Error(`Course code "${code}" already exists.`);
    }
    const course: Course = {
      id: generateId('crs'),
      title,
      code,
      description: payload.description.trim(),
      category: payload.category.trim() || 'General',
      level: payload.level,
      duration: payload.duration.trim() || '8 Weeks',
      status: payload.status,
      instructorIds: payload.instructorIds,
      createdAt: new Date().toISOString(),
    };
    db.courses.push(course);
    storageAdapter.saveDatabase(db);
    return { db, course };
  },

  updateCourse(
    courseId: string,
    payload: {
      title: string;
      code: string;
      description: string;
      category: string;
      level: CourseLevel;
      duration: string;
      status: CourseStatus;
      instructorIds: string[];
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const idx = db.courses.findIndex((c) => c.id === courseId);
    if (idx === -1) throw new Error('Course not found.');
    const code = payload.code.trim().toUpperCase();
    if (db.courses.some((c) => c.id !== courseId && c.code.toUpperCase() === code)) {
      throw new Error(`Course code "${code}" is already used by another course.`);
    }
    db.courses[idx] = {
      ...db.courses[idx],
      title: payload.title.trim(),
      code,
      description: payload.description.trim(),
      category: payload.category.trim(),
      level: payload.level,
      duration: payload.duration.trim(),
      status: payload.status,
      instructorIds: payload.instructorIds,
    };
    storageAdapter.saveDatabase(db);
    return db;
  },

  setCourseStatus(courseId: string, status: CourseStatus): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Course not found.');
    course.status = status;
    storageAdapter.saveDatabase(db);
    return db;
  },

  createBatch(payload: {
    courseId: string;
    name: string;
    startDate: string;
    endDate: string;
    capacity: number;
    instructorIds: string[];
  }): { db: DatabaseSchema; batch: Batch } {
    const db = storageAdapter.loadDatabase();
    const course = db.courses.find((c) => c.id === payload.courseId);
    if (!course) throw new Error('Course not found.');
    if (!payload.name.trim()) throw new Error('Batch name is required.');
    if (payload.capacity < 1) throw new Error('Batch capacity must be at least 1.');

    const batch: Batch = {
      id: generateId('bat'),
      courseId: payload.courseId,
      name: payload.name.trim(),
      startDate: payload.startDate,
      endDate: payload.endDate,
      capacity: Number(payload.capacity),
      instructorIds:
        payload.instructorIds.length > 0 ? payload.instructorIds : [...course.instructorIds],
      createdAt: new Date().toISOString(),
    };
    // Ensure course also lists assigned batch instructors
    for (const instId of batch.instructorIds) {
      if (!course.instructorIds.includes(instId)) {
        course.instructorIds.push(instId);
      }
    }
    db.batches.push(batch);
    storageAdapter.saveDatabase(db);
    return { db, batch };
  },

  updateBatch(
    batchId: string,
    payload: {
      name: string;
      startDate: string;
      endDate: string;
      capacity: number;
      instructorIds: string[];
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const batch = db.batches.find((b) => b.id === batchId);
    if (!batch) throw new Error('Batch not found.');
    const currentEnrolled = db.enrollments.filter((e) => e.batchId === batchId).length;
    if (payload.capacity < currentEnrolled) {
      throw new Error(
        `Capacity cannot be less than currently enrolled students (${currentEnrolled}).`
      );
    }
    batch.name = payload.name.trim();
    batch.startDate = payload.startDate;
    batch.endDate = payload.endDate;
    batch.capacity = Number(payload.capacity);
    batch.instructorIds = payload.instructorIds;

    const course = db.courses.find((c) => c.id === batch.courseId);
    if (course) {
      for (const instId of payload.instructorIds) {
        if (!course.instructorIds.includes(instId)) {
          course.instructorIds.push(instId);
        }
      }
    }
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Enrollment Management ---
  requestEnrollment(
    studentId: string,
    courseId: string,
    batchId: string,
    note?: string
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course || course.status !== 'Published') {
      throw new Error('Enrollment is only available for published courses.');
    }
    const batch = db.batches.find((b) => b.id === batchId && b.courseId === courseId);
    if (!batch) {
      throw new Error('Please select a valid batch for this course.');
    }
    // FR-029: block duplicate active requests or existing enrollments
    if (db.enrollments.some((e) => e.studentId === studentId && e.courseId === courseId)) {
      throw new Error('You are already enrolled in this course.');
    }
    if (
      db.enrollmentRequests.some(
        (r) => r.studentId === studentId && r.courseId === courseId && r.status === 'Pending'
      )
    ) {
      throw new Error('You already have a pending enrollment request for this course.');
    }
    // FR-030: block when batch capacity reached
    const enrolledInBatch = db.enrollments.filter((e) => e.batchId === batchId).length;
    if (enrolledInBatch >= batch.capacity) {
      throw new Error(`Batch "${batch.name}" is already at full capacity (${batch.capacity}).`);
    }

    const now = new Date().toISOString();
    const req: EnrollmentRequest = {
      id: generateId('req'),
      studentId,
      courseId,
      batchId,
      status: 'Pending',
      note: note?.trim(),
      createdAt: now,
      updatedAt: now,
    };
    db.enrollmentRequests.unshift(req);

    const student = db.users.find((u) => u.id === studentId);
    db.users
      .filter((u) => u.role === 'admin' && u.status === 'active')
      .forEach((admin) => {
        pushNotification(
          db,
          admin.id,
          'enrollment',
          'New Enrollment Request',
          `${student?.name ?? 'A student'} requested enrollment in ${course.title} (${batch.name}).`,
          '/admin/enrollments'
        );
      });

    storageAdapter.saveDatabase(db);
    return db;
  },

  withdrawEnrollmentRequest(requestId: string, studentId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const req = db.enrollmentRequests.find(
      (r) => r.id === requestId && r.studentId === studentId
    );
    if (!req) throw new Error('Enrollment request not found.');
    if (req.status !== 'Pending') {
      throw new Error('Only pending requests can be withdrawn.');
    }
    req.status = 'Withdrawn';
    req.updatedAt = new Date().toISOString();
    storageAdapter.saveDatabase(db);
    return db;
  },

  approveEnrollmentRequest(requestId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const req = db.enrollmentRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Enrollment request not found.');
    if (req.status !== 'Pending') {
      throw new Error(`Request is already ${req.status}.`);
    }
    if (db.enrollments.some((e) => e.studentId === req.studentId && e.courseId === req.courseId)) {
      throw new Error('Student is already enrolled in this course.');
    }
    const batch = db.batches.find((b) => b.id === req.batchId);
    if (!batch) throw new Error('Target batch no longer exists.');
    const enrolledInBatch = db.enrollments.filter((e) => e.batchId === batch.id).length;
    if (enrolledInBatch >= batch.capacity) {
      throw new Error(`Cannot approve: batch "${batch.name}" has reached capacity (${batch.capacity}).`);
    }

    const now = new Date().toISOString();
    req.status = 'Approved';
    req.updatedAt = now;

    const enrollment: Enrollment = {
      id: generateId('enr'),
      studentId: req.studentId,
      courseId: req.courseId,
      batchId: req.batchId,
      enrolledAt: now,
      source: 'request',
    };
    db.enrollments.push(enrollment);

    const course = db.courses.find((c) => c.id === req.courseId);
    pushNotification(
      db,
      req.studentId,
      'enrollment',
      'Enrollment Approved',
      `Your enrollment request for ${course?.title ?? 'the course'} (${batch.name}) has been approved!`,
      `/student/courses/${req.courseId}`
    );

    storageAdapter.saveDatabase(db);
    return db;
  },

  rejectEnrollmentRequest(requestId: string, rejectionReason?: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const req = db.enrollmentRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Enrollment request not found.');
    if (req.status !== 'Pending') {
      throw new Error(`Request is already ${req.status}.`);
    }
    req.status = 'Rejected';
    req.rejectionReason = rejectionReason?.trim() || undefined;
    req.updatedAt = new Date().toISOString();

    const course = db.courses.find((c) => c.id === req.courseId);
    pushNotification(
      db,
      req.studentId,
      'enrollment',
      'Enrollment Request Declined',
      `Your request for ${course?.title ?? 'the course'} was declined.${
        req.rejectionReason ? ` Reason: ${req.rejectionReason}` : ''
      }`,
      '/student/catalog'
    );

    storageAdapter.saveDatabase(db);
    return db;
  },

  manualEnroll(studentId: string, courseId: string, batchId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const student = db.users.find((u) => u.id === studentId && u.role === 'student');
    if (!student) throw new Error('Student not found.');
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new Error('Course not found.');
    if (course.status === 'Archived') {
      throw new Error('Cannot enroll students into an archived course.');
    }
    const batch = db.batches.find((b) => b.id === batchId && b.courseId === courseId);
    if (!batch) throw new Error('Batch not found for this course.');

    if (db.enrollments.some((e) => e.studentId === studentId && e.courseId === courseId)) {
      throw new Error(`${student.name} is already enrolled in ${course.title}.`);
    }
    const enrolledInBatch = db.enrollments.filter((e) => e.batchId === batchId).length;
    if (enrolledInBatch >= batch.capacity) {
      throw new Error(`Batch "${batch.name}" is at full capacity (${batch.capacity}).`);
    }

    const now = new Date().toISOString();
    // Auto-approve any pending request for same student & course
    const pendingReq = db.enrollmentRequests.find(
      (r) => r.studentId === studentId && r.courseId === courseId && r.status === 'Pending'
    );
    if (pendingReq) {
      pendingReq.status = 'Approved';
      pendingReq.batchId = batchId;
      pendingReq.updatedAt = now;
    }

    db.enrollments.push({
      id: generateId('enr'),
      studentId,
      courseId,
      batchId,
      enrolledAt: now,
      source: 'manual',
    });

    pushNotification(
      db,
      studentId,
      'enrollment',
      'Enrolled in Course',
      `You have been enrolled in ${course.title} (${batch.name}).`,
      `/student/courses/${courseId}`
    );

    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Curriculum: Modules & Lessons ---
  createModule(courseId: string, title: string, description?: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    if (!title.trim()) throw new Error('Module title is required.');
    const existing = db.modules.filter((m) => m.courseId === courseId);
    const maxOrder = existing.reduce((max, m) => Math.max(max, m.order), 0);
    db.modules.push({
      id: generateId('mod'),
      courseId,
      title: title.trim(),
      description: description?.trim(),
      order: maxOrder + 1,
    });
    storageAdapter.saveDatabase(db);
    return db;
  },

  updateModule(moduleId: string, title: string, description?: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const mod = db.modules.find((m) => m.id === moduleId);
    if (!mod) throw new Error('Module not found.');
    if (!title.trim()) throw new Error('Module title is required.');
    mod.title = title.trim();
    mod.description = description?.trim();
    storageAdapter.saveDatabase(db);
    return db;
  },

  reorderModule(moduleId: string, direction: 'up' | 'down'): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const target = db.modules.find((m) => m.id === moduleId);
    if (!target) throw new Error('Module not found.');
    const courseMods = db.modules
      .filter((m) => m.courseId === target.courseId)
      .sort((a, b) => a.order - b.order);
    const idx = courseMods.findIndex((m) => m.id === moduleId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= courseMods.length) return db;
    const tempOrder = courseMods[idx].order;
    courseMods[idx].order = courseMods[swapIdx].order;
    courseMods[swapIdx].order = tempOrder;
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteModule(moduleId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const removedLessonIds = new Set(
      db.lessons.filter((l) => l.moduleId === moduleId).map((l) => l.id)
    );
    db.modules = db.modules.filter((m) => m.id !== moduleId);
    db.lessons = db.lessons.filter((l) => l.moduleId !== moduleId);
    // FR-036: remove related progress records
    db.lessonProgress = db.lessonProgress.filter((p) => !removedLessonIds.has(p.lessonId));
    storageAdapter.saveDatabase(db);
    return db;
  },

  createLesson(payload: {
    moduleId: string;
    courseId: string;
    title: string;
    textContent: string;
    videoUrl?: string;
    externalLinks?: ExternalLink[];
    attachedResourceIds?: string[];
  }): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    if (!payload.title.trim()) throw new Error('Lesson title is required.');
    const existing = db.lessons.filter((l) => l.moduleId === payload.moduleId);
    const maxOrder = existing.reduce((max, l) => Math.max(max, l.order), 0);
    const lesson: Lesson = {
      id: generateId('les'),
      moduleId: payload.moduleId,
      courseId: payload.courseId,
      title: payload.title.trim(),
      textContent: payload.textContent.trim(),
      videoUrl: payload.videoUrl?.trim() || undefined,
      externalLinks: payload.externalLinks ?? [],
      attachedResourceIds: payload.attachedResourceIds ?? [],
      order: maxOrder + 1,
    };
    db.lessons.push(lesson);
    storageAdapter.saveDatabase(db);
    return db;
  },

  updateLesson(
    lessonId: string,
    payload: {
      title: string;
      textContent: string;
      videoUrl?: string;
      externalLinks?: ExternalLink[];
      attachedResourceIds?: string[];
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const lesson = db.lessons.find((l) => l.id === lessonId);
    if (!lesson) throw new Error('Lesson not found.');
    if (!payload.title.trim()) throw new Error('Lesson title is required.');
    lesson.title = payload.title.trim();
    lesson.textContent = payload.textContent.trim();
    lesson.videoUrl = payload.videoUrl?.trim() || undefined;
    lesson.externalLinks = payload.externalLinks ?? [];
    lesson.attachedResourceIds = payload.attachedResourceIds ?? [];
    storageAdapter.saveDatabase(db);
    return db;
  },

  reorderLesson(lessonId: string, direction: 'up' | 'down'): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const target = db.lessons.find((l) => l.id === lessonId);
    if (!target) throw new Error('Lesson not found.');
    const modLessons = db.lessons
      .filter((l) => l.moduleId === target.moduleId)
      .sort((a, b) => a.order - b.order);
    const idx = modLessons.findIndex((l) => l.id === lessonId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= modLessons.length) return db;
    const tempOrder = modLessons[idx].order;
    modLessons[idx].order = modLessons[swapIdx].order;
    modLessons[swapIdx].order = tempOrder;
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteLesson(lessonId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.lessons = db.lessons.filter((l) => l.id !== lessonId);
    // FR-036: remove related progress records
    db.lessonProgress = db.lessonProgress.filter((p) => p.lessonId !== lessonId);
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Progress Tracking ---
  toggleLessonComplete(studentId: string, courseId: string, lessonId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const existingIdx = db.lessonProgress.findIndex(
      (p) => p.studentId === studentId && p.lessonId === lessonId
    );
    if (existingIdx !== -1) {
      db.lessonProgress.splice(existingIdx, 1);
    } else {
      db.lessonProgress.push({
        id: generateId('prg'),
        studentId,
        courseId,
        lessonId,
        completedAt: new Date().toISOString(),
      });
    }
    storageAdapter.saveDatabase(db);
    return db;
  },

  getCourseProgress(
    db: DatabaseSchema,
    studentId: string,
    courseId: string
  ): { completed: number; total: number; percentage: number } {
    const courseLessons = db.lessons.filter((l) => l.courseId === courseId);
    const total = courseLessons.length;
    if (total === 0) return { completed: 0, total: 0, percentage: 0 };
    const lessonIdSet = new Set(courseLessons.map((l) => l.id));
    const completed = db.lessonProgress.filter(
      (p) => p.studentId === studentId && lessonIdSet.has(p.lessonId)
    ).length;
    const percentage = Math.round((completed / total) * 100);
    return { completed, total, percentage };
  },

  // --- Assignments & Submissions & Grading ---
  createAssignment(payload: {
    courseId: string;
    batchId?: string;
    title: string;
    description: string;
    dueDate: string;
    maxMarks: number;
    createdBy: string;
  }): { db: DatabaseSchema; assignment: Assignment } {
    const db = storageAdapter.loadDatabase();
    if (!payload.title.trim()) throw new Error('Assignment title is required.');
    if (!payload.dueDate) throw new Error('Due date is required.');
    if (payload.maxMarks < 1) throw new Error('Max marks must be at least 1.');

    const assignment: Assignment = {
      id: generateId('asg'),
      courseId: payload.courseId,
      batchId: payload.batchId || undefined,
      title: payload.title.trim(),
      description: payload.description.trim(),
      dueDate: payload.dueDate,
      maxMarks: Number(payload.maxMarks),
      createdBy: payload.createdBy,
      createdAt: new Date().toISOString(),
    };
    db.assignments.unshift(assignment);

    const course = db.courses.find((c) => c.id === payload.courseId);
    const targetEnrollments = db.enrollments.filter(
      (e) =>
        e.courseId === payload.courseId &&
        (!payload.batchId || e.batchId === payload.batchId)
    );
    targetEnrollments.forEach((enr) => {
      pushNotification(
        db,
        enr.studentId,
        'assignment',
        'New Assignment Published',
        `"${assignment.title}" was added to ${course?.title ?? 'your course'}.`,
        '/student/assignments'
      );
    });

    storageAdapter.saveDatabase(db);
    return { db, assignment };
  },

  updateAssignment(
    assignmentId: string,
    payload: {
      title: string;
      description: string;
      dueDate: string;
      maxMarks: number;
      batchId?: string;
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const asg = db.assignments.find((a) => a.id === assignmentId);
    if (!asg) throw new Error('Assignment not found.');
    asg.title = payload.title.trim();
    asg.description = payload.description.trim();
    asg.dueDate = payload.dueDate;
    asg.maxMarks = Number(payload.maxMarks);
    asg.batchId = payload.batchId || undefined;
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteAssignment(assignmentId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.assignments = db.assignments.filter((a) => a.id !== assignmentId);
    db.submissions = db.submissions.filter((s) => s.assignmentId !== assignmentId);
    storageAdapter.saveDatabase(db);
    return db;
  },

  submitAssignment(
    studentId: string,
    assignmentId: string,
    payload: { githubUrl: string; deployedUrl?: string; notes?: string }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const assignment = db.assignments.find((a) => a.id === assignmentId);
    if (!assignment) throw new Error('Assignment not found.');
    const enrolled = db.enrollments.some(
      (e) =>
        e.studentId === studentId &&
        e.courseId === assignment.courseId &&
        (!assignment.batchId || e.batchId === assignment.batchId)
    );
    if (!enrolled) throw new Error('You are not enrolled in this course/batch.');
    if (!payload.githubUrl.trim()) throw new Error('GitHub URL is required.');

    const existing = db.submissions.find(
      (s) => s.assignmentId === assignmentId && s.studentId === studentId
    );
    if (existing && existing.status === 'Graded') {
      throw new Error('Graded submissions cannot be modified.');
    }

    const now = new Date();
    const due = new Date(assignment.dueDate);
    const isLate = !Number.isNaN(due.getTime()) && now.getTime() > due.getTime();
    const status = isLate ? 'Late' : 'Submitted';
    const nowIso = now.toISOString();

    if (existing) {
      existing.githubUrl = payload.githubUrl.trim();
      existing.deployedUrl = payload.deployedUrl?.trim() || undefined;
      existing.notes = payload.notes?.trim() || undefined;
      existing.status = status;
      existing.updatedAt = nowIso;
    } else {
      const sub: Submission = {
        id: generateId('sub'),
        assignmentId,
        courseId: assignment.courseId,
        studentId,
        githubUrl: payload.githubUrl.trim(),
        deployedUrl: payload.deployedUrl?.trim() || undefined,
        notes: payload.notes?.trim() || undefined,
        status,
        submittedAt: nowIso,
        updatedAt: nowIso,
      };
      db.submissions.unshift(sub);
    }

    const student = db.users.find((u) => u.id === studentId);
    const course = db.courses.find((c) => c.id === assignment.courseId);
    const instructorIds = new Set<string>(course?.instructorIds ?? []);
    db.batches
      .filter((b) => b.courseId === assignment.courseId)
      .forEach((b) => b.instructorIds.forEach((id) => instructorIds.add(id)));

    instructorIds.forEach((instId) => {
      pushNotification(
        db,
        instId,
        'assignment',
        'New Assignment Submission',
        `${student?.name ?? 'A student'} submitted "${assignment.title}" (${status}).`,
        '/instructor/submissions'
      );
    });

    storageAdapter.saveDatabase(db);
    return db;
  },

  gradeSubmission(
    submissionId: string,
    instructorId: string,
    payload: { marks: number; feedback: string }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const sub = db.submissions.find((s) => s.id === submissionId);
    if (!sub) throw new Error('Submission not found.');
    const assignment = db.assignments.find((a) => a.id === sub.assignmentId);
    if (!assignment) throw new Error('Related assignment not found.');
    if (payload.marks < 0 || payload.marks > assignment.maxMarks) {
      throw new Error(`Marks must be between 0 and ${assignment.maxMarks}.`);
    }
    const feedback = payload.feedback.trim();
    if (!feedback) throw new Error('Please provide feedback for the student.');

    const nowIso = new Date().toISOString();
    sub.marks = Number(payload.marks);
    sub.feedback = feedback;
    sub.status = 'Graded';
    sub.gradedBy = instructorId;
    sub.gradedAt = nowIso;
    sub.updatedAt = nowIso;

    const grader = db.users.find((u) => u.id === instructorId);
    pushNotification(
      db,
      sub.studentId,
      'grade',
      `Assignment Graded: ${assignment.title}`,
      `${grader?.name ?? 'Your instructor'} graded your work (${sub.marks}/${assignment.maxMarks}).`,
      '/student/assignments'
    );

    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Resources ---
  createResource(payload: {
    courseId: string;
    title: string;
    type: ResourceType;
    url: string;
    description?: string;
    createdBy: string;
  }): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    if (!payload.title.trim() || !payload.url.trim()) {
      throw new Error('Resource title and URL are required.');
    }
    const resource: Resource = {
      id: generateId('res'),
      courseId: payload.courseId,
      title: payload.title.trim(),
      type: payload.type,
      url: payload.url.trim(),
      description: payload.description?.trim(),
      createdBy: payload.createdBy,
      createdAt: new Date().toISOString(),
    };
    db.resources.unshift(resource);
    storageAdapter.saveDatabase(db);
    return db;
  },

  updateResource(
    resourceId: string,
    payload: { title: string; type: ResourceType; url: string; description?: string }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const res = db.resources.find((r) => r.id === resourceId);
    if (!res) throw new Error('Resource not found.');
    res.title = payload.title.trim();
    res.type = payload.type;
    res.url = payload.url.trim();
    res.description = payload.description?.trim();
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteResource(resourceId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.resources = db.resources.filter((r) => r.id !== resourceId);
    db.lessons.forEach((l) => {
      l.attachedResourceIds = l.attachedResourceIds.filter((id) => id !== resourceId);
    });
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Announcements ---
  createAnnouncement(payload: {
    title: string;
    content: string;
    scope: AnnouncementScope;
    courseId?: string;
    batchId?: string;
    createdBy: string;
  }): { db: DatabaseSchema; announcement: Announcement } {
    const db = storageAdapter.loadDatabase();
    if (!payload.title.trim() || !payload.content.trim()) {
      throw new Error('Announcement title and content are required.');
    }
    if (payload.scope === 'Course' && !payload.courseId) {
      throw new Error('Select a course for course-scoped announcements.');
    }
    if (payload.scope === 'Batch' && (!payload.courseId || !payload.batchId)) {
      throw new Error('Select a course and batch for batch-scoped announcements.');
    }

    const now = new Date().toISOString();
    const announcement: Announcement = {
      id: generateId('ann'),
      title: payload.title.trim(),
      content: payload.content.trim(),
      scope: payload.scope,
      courseId: payload.scope !== 'Global' ? payload.courseId : undefined,
      batchId: payload.scope === 'Batch' ? payload.batchId : undefined,
      createdBy: payload.createdBy,
      createdAt: now,
      updatedAt: now,
    };
    db.announcements.unshift(announcement);

    // FR-070: Notify relevant users
    const recipientIds = new Set<string>();
    if (payload.scope === 'Global') {
      db.users
        .filter((u) => u.status === 'active' && u.id !== payload.createdBy)
        .forEach((u) => recipientIds.add(u.id));
    } else if (payload.scope === 'Course' && payload.courseId) {
      db.enrollments
        .filter((e) => e.courseId === payload.courseId)
        .forEach((e) => recipientIds.add(e.studentId));
      const crs = db.courses.find((c) => c.id === payload.courseId);
      crs?.instructorIds.forEach((id) => recipientIds.add(id));
    } else if (payload.scope === 'Batch' && payload.batchId) {
      db.enrollments
        .filter((e) => e.batchId === payload.batchId)
        .forEach((e) => recipientIds.add(e.studentId));
      const bat = db.batches.find((b) => b.id === payload.batchId);
      bat?.instructorIds.forEach((id) => recipientIds.add(id));
    }
    recipientIds.delete(payload.createdBy);

    recipientIds.forEach((uid) => {
      const targetUser = db.users.find((u) => u.id === uid);
      if (!targetUser) return;
      pushNotification(
        db,
        uid,
        'announcement',
        `Announcement: ${announcement.title}`,
        announcement.content.slice(0, 110) + (announcement.content.length > 110 ? '...' : ''),
        `${roleDashboardPath(targetUser.role)}/announcements`
      );
    });

    storageAdapter.saveDatabase(db);
    return { db, announcement };
  },

  updateAnnouncement(
    announcementId: string,
    payload: { title: string; content: string }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const ann = db.announcements.find((a) => a.id === announcementId);
    if (!ann) throw new Error('Announcement not found.');
    ann.title = payload.title.trim();
    ann.content = payload.content.trim();
    ann.updatedAt = new Date().toISOString();
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteAnnouncement(announcementId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.announcements = db.announcements.filter((a) => a.id !== announcementId);
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Class Sessions / Schedule ---
  createSession(payload: {
    courseId: string;
    batchId: string;
    title: string;
    topic?: string;
    dateTime: string;
    durationMinutes: number;
    meetingUrl: string;
    createdBy: string;
  }): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    if (!payload.title.trim() || !payload.dateTime || !payload.meetingUrl.trim()) {
      throw new Error('Title, date/time, and meeting URL are required.');
    }
    const session: ClassSession = {
      id: generateId('ses'),
      courseId: payload.courseId,
      batchId: payload.batchId,
      title: payload.title.trim(),
      topic: payload.topic?.trim(),
      dateTime: payload.dateTime,
      durationMinutes: Number(payload.durationMinutes) || 60,
      meetingUrl: payload.meetingUrl.trim(),
      createdBy: payload.createdBy,
      createdAt: new Date().toISOString(),
    };
    db.sessions.push(session);

    const course = db.courses.find((c) => c.id === payload.courseId);
    db.enrollments
      .filter((e) => e.batchId === payload.batchId)
      .forEach((e) => {
        pushNotification(
          db,
          e.studentId,
          'session',
          `Class Scheduled: ${session.title}`,
          `${course?.title ?? 'Course'} live session scheduled for ${session.dateTime.replace('T', ' ')}.`,
          '/student/schedule'
        );
      });

    storageAdapter.saveDatabase(db);
    return db;
  },

  updateSession(
    sessionId: string,
    payload: {
      title: string;
      topic?: string;
      dateTime: string;
      durationMinutes: number;
      meetingUrl: string;
    }
  ): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const ses = db.sessions.find((s) => s.id === sessionId);
    if (!ses) throw new Error('Class session not found.');
    ses.title = payload.title.trim();
    ses.topic = payload.topic?.trim();
    ses.dateTime = payload.dateTime;
    ses.durationMinutes = Number(payload.durationMinutes) || 60;
    ses.meetingUrl = payload.meetingUrl.trim();
    storageAdapter.saveDatabase(db);
    return db;
  },

  deleteSession(sessionId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.sessions = db.sessions.filter((s) => s.id !== sessionId);
    storageAdapter.saveDatabase(db);
    return db;
  },

  // --- Notifications ---
  markNotificationRead(notificationId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    const n = db.notifications.find((item) => item.id === notificationId);
    if (n) {
      n.read = true;
      storageAdapter.saveDatabase(db);
    }
    return db;
  },

  markAllNotificationsRead(userId: string): DatabaseSchema {
    const db = storageAdapter.loadDatabase();
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.read = true;
    });
    storageAdapter.saveDatabase(db);
    return db;
  },
};
