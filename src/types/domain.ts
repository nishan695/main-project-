export type UserRole = 'admin' | 'instructor' | 'student';

export type UserStatus = 'active' | 'deactivated';

export type NotificationCategory =
  | 'enrollment'
  | 'assignment'
  | 'grade'
  | 'announcement'
  | 'session';

export interface NotificationPreferences {
  enrollment: boolean;
  assignment: boolean;
  grade: boolean;
  announcement: boolean;
  session: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  bio?: string;
  avatarInitials: string;
  notificationPrefs: NotificationPreferences;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  role: UserRole;
  signedInAt: string;
}

export type CourseStatus = 'Draft' | 'Published' | 'Archived';
export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface Course {
  id: string;
  title: string;
  code: string;
  description: string;
  category: string;
  level: CourseLevel;
  duration: string;
  status: CourseStatus;
  instructorIds: string[];
  createdAt: string;
}

export interface Batch {
  id: string;
  courseId: string;
  name: string;
  startDate: string;
  endDate: string;
  capacity: number;
  instructorIds: string[];
  createdAt: string;
}

export type EnrollmentRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Withdrawn';

export interface EnrollmentRequest {
  id: string;
  studentId: string;
  courseId: string;
  batchId: string;
  status: EnrollmentRequestStatus;
  note?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  batchId: string;
  enrolledAt: string;
  source: 'request' | 'manual';
}

export interface ExternalLink {
  label: string;
  url: string;
}

export interface CourseModule {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  order: number;
}

export interface Lesson {
  id: string;
  moduleId: string;
  courseId: string;
  title: string;
  textContent: string;
  videoUrl?: string;
  externalLinks: ExternalLink[];
  attachedResourceIds: string[];
  order: number;
}

export interface LessonProgress {
  id: string;
  studentId: string;
  courseId: string;
  lessonId: string;
  completedAt: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  batchId?: string;
  title: string;
  description: string;
  dueDate: string; // ISO date or datetime string
  maxMarks: number;
  createdBy: string;
  createdAt: string;
}

export type SubmissionStatus = 'Submitted' | 'Late' | 'Graded';

export interface Submission {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  githubUrl: string;
  deployedUrl?: string;
  notes?: string;
  status: SubmissionStatus;
  submittedAt: string;
  updatedAt: string;
  marks?: number;
  feedback?: string;
  gradedBy?: string;
  gradedAt?: string;
}

export type ResourceType = 'Link' | 'Document' | 'Video' | 'Repository';

export interface Resource {
  id: string;
  courseId: string;
  title: string;
  type: ResourceType;
  url: string;
  description?: string;
  createdBy: string;
  createdAt: string;
}

export type AnnouncementScope = 'Global' | 'Course' | 'Batch';

export interface Announcement {
  id: string;
  title: string;
  content: string;
  scope: AnnouncementScope;
  courseId?: string;
  batchId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClassSession {
  id: string;
  courseId: string;
  batchId: string;
  title: string;
  topic?: string;
  dateTime: string;
  durationMinutes: number;
  meetingUrl: string;
  createdBy: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface DatabaseSchema {
  version: number;
  users: User[];
  courses: Course[];
  batches: Batch[];
  enrollmentRequests: EnrollmentRequest[];
  enrollments: Enrollment[];
  modules: CourseModule[];
  lessons: Lesson[];
  lessonProgress: LessonProgress[];
  assignments: Assignment[];
  submissions: Submission[];
  resources: Resource[];
  announcements: Announcement[];
  sessions: ClassSession[];
  notifications: AppNotification[];
}
