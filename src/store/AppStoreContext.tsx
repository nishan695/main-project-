import { api } from '../services/api';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
  AnnouncementScope,
  AuthSession,
  CourseLevel,
  CourseStatus,
  DatabaseSchema,
  ExternalLink,
  NotificationPreferences,
  ResourceType,
  User,
  UserRole,
} from '../types/domain';
import { lmsService } from '../services/lmsService';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

interface AppStoreValue {
  db: DatabaseSchema;
  session: AuthSession | null;
  currentUser: User | null;
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  refresh: () => void;

  // Auth
  signIn: (userId: string) => User | null;
  backendSignIn: (email: string, password: string) => Promise<User | null>;
  signOut: () => void;
  resetDemoData: () => void;
  
  

  // Profile & Users
  updateProfile: (payload: {
    name: string;
    phone?: string;
    bio?: string;
    notificationPrefs?: NotificationPreferences;
  }) => boolean;
  createUser: (payload: {
    name: string;
    email: string;
    role: UserRole;
    phone?: string;
    bio?: string;
  }) => boolean;
  updateUser: (
    userId: string,
    payload: { name: string; role: UserRole; phone?: string; bio?: string }
  ) => boolean;
  toggleUserStatus: (userId: string) => boolean;

  // Courses & Batches
  createCourse: (payload: {
    title: string;
    code: string;
    description: string;
    category: string;
    level: CourseLevel;
    duration: string;
    status: CourseStatus;
    instructorIds: string[];
  }) => string | null;
  updateCourse: (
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
  ) => boolean;
  setCourseStatus: (courseId: string, status: CourseStatus) => boolean;
  createBatch: (payload: {
    courseId: string;
    name: string;
    startDate: string;
    endDate: string;
    capacity: number;
    instructorIds: string[];
  }) => boolean;
  updateBatch: (
    batchId: string,
    payload: {
      name: string;
      startDate: string;
      endDate: string;
      capacity: number;
      instructorIds: string[];
    }
  ) => boolean;

  // Enrollments
  requestEnrollment: (courseId: string, batchId: string, note?: string) => boolean;
  withdrawEnrollmentRequest: (requestId: string) => boolean;
  approveEnrollmentRequest: (requestId: string) => boolean;
  rejectEnrollmentRequest: (requestId: string, reason?: string) => boolean;
  manualEnroll: (studentId: string, courseId: string, batchId: string) => boolean;

  // Curriculum & Progress
  createModule: (courseId: string, title: string, description?: string) => boolean;
  updateModule: (moduleId: string, title: string, description?: string) => boolean;
  reorderModule: (moduleId: string, direction: 'up' | 'down') => void;
  deleteModule: (moduleId: string) => void;
  createLesson: (payload: {
    moduleId: string;
    courseId: string;
    title: string;
    textContent: string;
    videoUrl?: string;
    externalLinks?: ExternalLink[];
    attachedResourceIds?: string[];
  }) => boolean;
  updateLesson: (
    lessonId: string,
    payload: {
      title: string;
      textContent: string;
      videoUrl?: string;
      externalLinks?: ExternalLink[];
      attachedResourceIds?: string[];
    }
  ) => boolean;
  reorderLesson: (lessonId: string, direction: 'up' | 'down') => void;
  deleteLesson: (lessonId: string) => void;
  toggleLessonComplete: (courseId: string, lessonId: string) => void;

  // Assignments, Submissions, Grading
  createAssignment: (payload: {
    courseId: string;
    batchId?: string;
    title: string;
    description: string;
    dueDate: string;
    maxMarks: number;
  }) => boolean;
  updateAssignment: (
    assignmentId: string,
    payload: {
      title: string;
      description: string;
      dueDate: string;
      maxMarks: number;
      batchId?: string;
    }
  ) => boolean;
  deleteAssignment: (assignmentId: string) => void;
  submitAssignment: (
    assignmentId: string,
    payload: { githubUrl: string; deployedUrl?: string; notes?: string }
  ) => boolean;
  gradeSubmission: (
    submissionId: string,
    payload: { marks: number; feedback: string }
  ) => boolean;

  // Resources, Announcements, Sessions, Notifications
  createResource: (payload: {
    courseId: string;
    title: string;
    type: ResourceType;
    url: string;
    description?: string;
  }) => boolean;
  updateResource: (
    resourceId: string,
    payload: { title: string; type: ResourceType; url: string; description?: string }
  ) => boolean;
  deleteResource: (resourceId: string) => void;

  createAnnouncement: (payload: {
    title: string;
    content: string;
    scope: AnnouncementScope;
    courseId?: string;
    batchId?: string;
  }) => boolean;
  updateAnnouncement: (announcementId: string, payload: { title: string; content: string }) => boolean;
  deleteAnnouncement: (announcementId: string) => void;

  createSession: (payload: {
    courseId: string;
    batchId: string;
    title: string;
    topic?: string;
    dateTime: string;
    durationMinutes: number;
    meetingUrl: string;
  }) => boolean;
  updateSession: (
    sessionId: string,
    payload: {
      title: string;
      topic?: string;
      dateTime: string;
      durationMinutes: number;
      meetingUrl: string;
    }
  ) => boolean;
  deleteSession: (sessionId: string) => void;

  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<DatabaseSchema>(() => lmsService.getDatabase());
  const [session, setSession] = useState<AuthSession | null>(() => lmsService.getSession());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastMessage['type'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const refresh = useCallback(() => {
    setDb(lmsService.getDatabase());
    setSession(lmsService.getSession());
  }, []);

  const currentUser = useMemo(() => {
    if (!session) return null;
    const found = db.users.find((u) => u.id === session.userId);
    if (!found || found.status === 'deactivated') return null;
    return found;
  }, [db.users, session]);

  const runMutation = useCallback(
    (fn: () => DatabaseSchema, successMsg?: string): boolean => {
      try {
        const nextDb = fn();
        setDb({ ...nextDb });
        if (successMsg) notify(successMsg, 'success');
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Action failed.', 'error');
        return false;
      }
    },
    [notify]
  );

  const signIn = useCallback(
    (userId: string): User | null => {
      try {
        const res = lmsService.signIn(userId);
        setSession(res.session);
        setDb(lmsService.getDatabase());
        notify(`Signed in as ${res.user.name} (${res.user.role})`, 'success');
        return res.user;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to sign in.', 'error');
        return null;
      }
    },
    [notify]
  );
    const backendSignIn = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      try {
        await api.login(email, password);

        const response = await api.me();
        const backendUser = response.user;

        const role = backendUser.role.toLowerCase() as UserRole;

        const user: User = {
          id: String(backendUser.id),
          name: `${backendUser.firstName ?? ''} ${backendUser.lastName ?? ''}`.trim() || email,
          email: backendUser.email,
          role,
          status: 'active',
          avatarInitials: email.substring(0, 2).toUpperCase(),
          notificationPrefs: {
            enrollment: true,
            assignment: true,
            grade: true,
            announcement: true,
            session: true,
          },
          createdAt: new Date().toISOString(),
        };

        const newSession: AuthSession = {
          userId: user.id,
          role: user.role,
          signedInAt: new Date().toISOString(),
        };

        setDb((previousDb) => ({
          ...previousDb,
          users: [
            ...previousDb.users.filter((existing) => existing.id !== user.id),
            user,
          ],
        }));

        setSession(newSession);

        notify(`Welcome ${user.name}!`, 'success');

        return user;
      } catch (err) {
        api.clearToken();
        notify(err instanceof Error ? err.message : 'Login failed.', 'error');
        return null;
      }
    },
    [notify]
  );

  const signOut = useCallback(() => {
    lmsService.signOut();
    api.clearToken();
    setSession(null);
    notify('Signed out successfully.', 'info');
  }, [notify]);

  const resetDemoData = useCallback(() => {
    const nextDb = lmsService.resetDemoData();
    setDb({ ...nextDb });
    setSession(lmsService.getSession());
    notify('Demo data restored to initial seed state.', 'success');
  }, [notify]);

  const updateProfile = useCallback(
    (payload: {
      name: string;
      phone?: string;
      bio?: string;
      notificationPrefs?: NotificationPreferences;
    }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.updateProfile(currentUser.id, payload),
        'Profile updated.'
      );
    },
    [currentUser, runMutation]
  );

  const createUser = useCallback(
    (payload: { name: string; email: string; role: UserRole; phone?: string; bio?: string }) =>
      runMutation(() => lmsService.createUser(payload), 'User created.'),
    [runMutation]
  );

  const updateUser = useCallback(
    (userId: string, payload: { name: string; role: UserRole; phone?: string; bio?: string }) =>
      runMutation(() => lmsService.updateUser(userId, payload), 'User updated.'),
    [runMutation]
  );

  const toggleUserStatus = useCallback(
    (userId: string) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.toggleUserStatus(userId, currentUser.id),
        'User status updated.'
      );
    },
    [currentUser, runMutation]
  );

  const createCourse = useCallback(
    (payload: {
      title: string;
      code: string;
      description: string;
      category: string;
      level: CourseLevel;
      duration: string;
      status: CourseStatus;
      instructorIds: string[];
    }): string | null => {
      try {
        const res = lmsService.createCourse(payload);
        setDb({ ...res.db });
        notify(`Course "${res.course.title}" created.`, 'success');
        return res.course.id;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not create course.', 'error');
        return null;
      }
    },
    [notify]
  );

  const updateCourse = useCallback(
    (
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
    ) => runMutation(() => lmsService.updateCourse(courseId, payload), 'Course updated.'),
    [runMutation]
  );

  const setCourseStatus = useCallback(
    (courseId: string, status: CourseStatus) =>
      runMutation(() => lmsService.setCourseStatus(courseId, status), `Course marked as ${status}.`),
    [runMutation]
  );

  const createBatch = useCallback(
    (payload: {
      courseId: string;
      name: string;
      startDate: string;
      endDate: string;
      capacity: number;
      instructorIds: string[];
    }) => runMutation(() => lmsService.createBatch(payload).db, 'Batch created.'),
    [runMutation]
  );

  const updateBatch = useCallback(
    (
      batchId: string,
      payload: {
        name: string;
        startDate: string;
        endDate: string;
        capacity: number;
        instructorIds: string[];
      }
    ) => runMutation(() => lmsService.updateBatch(batchId, payload), 'Batch updated.'),
    [runMutation]
  );

  const requestEnrollment = useCallback(
    (courseId: string, batchId: string, note?: string) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.requestEnrollment(currentUser.id, courseId, batchId, note),
        'Enrollment request submitted!'
      );
    },
    [currentUser, runMutation]
  );

  const withdrawEnrollmentRequest = useCallback(
    (requestId: string) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.withdrawEnrollmentRequest(requestId, currentUser.id),
        'Enrollment request withdrawn.'
      );
    },
    [currentUser, runMutation]
  );

  const approveEnrollmentRequest = useCallback(
    (requestId: string) =>
      runMutation(
        () => lmsService.approveEnrollmentRequest(requestId),
        'Enrollment request approved and student notified.'
      ),
    [runMutation]
  );

  const rejectEnrollmentRequest = useCallback(
    (requestId: string, reason?: string) =>
      runMutation(
        () => lmsService.rejectEnrollmentRequest(requestId, reason),
        'Enrollment request rejected.'
      ),
    [runMutation]
  );

  const manualEnroll = useCallback(
    (studentId: string, courseId: string, batchId: string) =>
      runMutation(
        () => lmsService.manualEnroll(studentId, courseId, batchId),
        'Student enrolled successfully.'
      ),
    [runMutation]
  );

  const createModule = useCallback(
    (courseId: string, title: string, description?: string) =>
      runMutation(() => lmsService.createModule(courseId, title, description), 'Module added.'),
    [runMutation]
  );

  const updateModule = useCallback(
    (moduleId: string, title: string, description?: string) =>
      runMutation(() => lmsService.updateModule(moduleId, title, description), 'Module updated.'),
    [runMutation]
  );

  const reorderModule = useCallback(
    (moduleId: string, direction: 'up' | 'down') => {
      runMutation(() => lmsService.reorderModule(moduleId, direction));
    },
    [runMutation]
  );

  const deleteModule = useCallback(
    (moduleId: string) => {
      runMutation(() => lmsService.deleteModule(moduleId), 'Module deleted.');
    },
    [runMutation]
  );

  const createLesson = useCallback(
    (payload: {
      moduleId: string;
      courseId: string;
      title: string;
      textContent: string;
      videoUrl?: string;
      externalLinks?: ExternalLink[];
      attachedResourceIds?: string[];
    }) => runMutation(() => lmsService.createLesson(payload), 'Lesson added.'),
    [runMutation]
  );

  const updateLesson = useCallback(
    (
      lessonId: string,
      payload: {
        title: string;
        textContent: string;
        videoUrl?: string;
        externalLinks?: ExternalLink[];
        attachedResourceIds?: string[];
      }
    ) => runMutation(() => lmsService.updateLesson(lessonId, payload), 'Lesson updated.'),
    [runMutation]
  );

  const reorderLesson = useCallback(
    (lessonId: string, direction: 'up' | 'down') => {
      runMutation(() => lmsService.reorderLesson(lessonId, direction));
    },
    [runMutation]
  );

  const deleteLesson = useCallback(
    (lessonId: string) => {
      runMutation(() => lmsService.deleteLesson(lessonId), 'Lesson deleted.');
    },
    [runMutation]
  );

  const toggleLessonComplete = useCallback(
    (courseId: string, lessonId: string) => {
      if (!currentUser) return;
      runMutation(() => lmsService.toggleLessonComplete(currentUser.id, courseId, lessonId));
    },
    [currentUser, runMutation]
  );

  const createAssignment = useCallback(
    (payload: {
      courseId: string;
      batchId?: string;
      title: string;
      description: string;
      dueDate: string;
      maxMarks: number;
    }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.createAssignment({ ...payload, createdBy: currentUser.id }).db,
        'Assignment published and students notified.'
      );
    },
    [currentUser, runMutation]
  );

  const updateAssignment = useCallback(
    (
      assignmentId: string,
      payload: {
        title: string;
        description: string;
        dueDate: string;
        maxMarks: number;
        batchId?: string;
      }
    ) => runMutation(() => lmsService.updateAssignment(assignmentId, payload), 'Assignment updated.'),
    [runMutation]
  );

  const deleteAssignment = useCallback(
    (assignmentId: string) => {
      runMutation(() => lmsService.deleteAssignment(assignmentId), 'Assignment deleted.');
    },
    [runMutation]
  );

  const submitAssignment = useCallback(
    (
      assignmentId: string,
      payload: { githubUrl: string; deployedUrl?: string; notes?: string }
    ) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.submitAssignment(currentUser.id, assignmentId, payload),
        'Assignment submitted successfully!'
      );
    },
    [currentUser, runMutation]
  );

  const gradeSubmission = useCallback(
    (submissionId: string, payload: { marks: number; feedback: string }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.gradeSubmission(submissionId, currentUser.id, payload),
        'Submission graded and student notified.'
      );
    },
    [currentUser, runMutation]
  );

  const createResource = useCallback(
    (payload: {
      courseId: string;
      title: string;
      type: ResourceType;
      url: string;
      description?: string;
    }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.createResource({ ...payload, createdBy: currentUser.id }),
        'Resource added.'
      );
    },
    [currentUser, runMutation]
  );

  const updateResource = useCallback(
    (
      resourceId: string,
      payload: { title: string; type: ResourceType; url: string; description?: string }
    ) => runMutation(() => lmsService.updateResource(resourceId, payload), 'Resource updated.'),
    [runMutation]
  );

  const deleteResource = useCallback(
    (resourceId: string) => {
      runMutation(() => lmsService.deleteResource(resourceId), 'Resource deleted.');
    },
    [runMutation]
  );

  const createAnnouncement = useCallback(
    (payload: {
      title: string;
      content: string;
      scope: AnnouncementScope;
      courseId?: string;
      batchId?: string;
    }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.createAnnouncement({ ...payload, createdBy: currentUser.id }).db,
        'Announcement published!'
      );
    },
    [currentUser, runMutation]
  );

  const updateAnnouncement = useCallback(
    (announcementId: string, payload: { title: string; content: string }) =>
      runMutation(
        () => lmsService.updateAnnouncement(announcementId, payload),
        'Announcement updated.'
      ),
    [runMutation]
  );

  const deleteAnnouncement = useCallback(
    (announcementId: string) => {
      runMutation(() => lmsService.deleteAnnouncement(announcementId), 'Announcement deleted.');
    },
    [runMutation]
  );

  const createSession = useCallback(
    (payload: {
      courseId: string;
      batchId: string;
      title: string;
      topic?: string;
      dateTime: string;
      durationMinutes: number;
      meetingUrl: string;
    }) => {
      if (!currentUser) return false;
      return runMutation(
        () => lmsService.createSession({ ...payload, createdBy: currentUser.id }),
        'Class session scheduled and students notified.'
      );
    },
    [currentUser, runMutation]
  );

  const updateSession = useCallback(
    (
      sessionId: string,
      payload: {
        title: string;
        topic?: string;
        dateTime: string;
        durationMinutes: number;
        meetingUrl: string;
      }
    ) => runMutation(() => lmsService.updateSession(sessionId, payload), 'Class session updated.'),
    [runMutation]
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      runMutation(() => lmsService.deleteSession(sessionId), 'Class session removed.');
    },
    [runMutation]
  );

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      runMutation(() => lmsService.markNotificationRead(notificationId));
    },
    [runMutation]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    runMutation(
      () => lmsService.markAllNotificationsRead(currentUser.id),
      'All notifications marked as read.'
    );
  }, [currentUser, runMutation]);

  const value = useMemo<AppStoreValue>(
    () => ({
      db,
      session,
      currentUser,
      toasts,
      notify,
      dismissToast,
      refresh,
      signIn,
      backendSignIn,
      signOut,
      resetDemoData,
      updateProfile,
      createUser,
      updateUser,
      toggleUserStatus,
      createCourse,
      updateCourse,
      setCourseStatus,
      createBatch,
      updateBatch,
      requestEnrollment,
      withdrawEnrollmentRequest,
      approveEnrollmentRequest,
      rejectEnrollmentRequest,
      manualEnroll,
      createModule,
      updateModule,
      reorderModule,
      deleteModule,
      createLesson,
      updateLesson,
      reorderLesson,
      deleteLesson,
      toggleLessonComplete,
      createAssignment,
      updateAssignment,
      deleteAssignment,
      submitAssignment,
      gradeSubmission,
      createResource,
      updateResource,
      deleteResource,
      createAnnouncement,
      updateAnnouncement,
      deleteAnnouncement,
      createSession,
      updateSession,
      deleteSession,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      db,
      session,
      currentUser,
      toasts,
      notify,
      dismissToast,
      refresh,
      signIn,
      backendSignIn,
      signOut,
      resetDemoData,
      updateProfile,
      createUser,
      updateUser,
      toggleUserStatus,
      createCourse,
      updateCourse,
      setCourseStatus,
      createBatch,
      updateBatch,
      requestEnrollment,
      withdrawEnrollmentRequest,
      approveEnrollmentRequest,
      rejectEnrollmentRequest,
      manualEnroll,
      createModule,
      updateModule,
      reorderModule,
      deleteModule,
      createLesson,
      updateLesson,
      reorderLesson,
      deleteLesson,
      toggleLessonComplete,
      createAssignment,
      updateAssignment,
      deleteAssignment,
      submitAssignment,
      gradeSubmission,
      createResource,
      updateResource,
      deleteResource,
      createAnnouncement,
      updateAnnouncement,
      deleteAnnouncement,
      createSession,
      updateSession,
      deleteSession,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
