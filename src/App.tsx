import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppStoreProvider, useAppStore } from './store/AppStoreContext';
import { ToastContainer } from './components/ui';
import { AppLayout } from './components/AppLayout';
import { RoleRoute } from './components/RoleRoute';
import { SignInPage } from './pages/SignInPage';
import { StudentDashboard } from './pages/dashboards/StudentDashboard';
import { InstructorDashboard } from './pages/dashboards/InstructorDashboard';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { StudentCoursesPage } from './pages/student/StudentCoursesPage';
import { StudentCatalogPage } from './pages/student/StudentCatalogPage';
import { CoursesManagePage } from './pages/courses/CoursesManagePage';
import { CourseDetailPage } from './pages/courses/CourseDetailPage';
import { UsersPage } from './pages/admin/UsersPage';
import { EnrollmentsPage } from './pages/admin/EnrollmentsPage';
import { AssignmentsPage } from './pages/assignments/AssignmentsPage';
import { SubmissionsPage } from './pages/instructor/SubmissionsPage';
import { SchedulePage } from './pages/shared/SchedulePage';
import { ResourcesPage } from './pages/shared/ResourcesPage';
import { AnnouncementsPage } from './pages/shared/AnnouncementsPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';

const HomeRedirect: React.FC = () => {
  const { currentUser } = useAppStore();
  if (!currentUser) return <Navigate to="/signin" replace />;
  return <Navigate to={`/${currentUser.role}`} replace />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/signin" element={<SignInPage />} />
    <Route path="/" element={<HomeRedirect />} />

    {/* Student Routes */}
    <Route
      path="/student"
      element={
        <RoleRoute allowedRole="student">
          <AppLayout />
        </RoleRoute>
      }
    >
      <Route index element={<StudentDashboard />} />
      <Route path="courses" element={<StudentCoursesPage />} />
      <Route path="courses/:courseId" element={<CourseDetailPage />} />
      <Route path="catalog" element={<StudentCatalogPage />} />
      <Route path="assignments" element={<AssignmentsPage />} />
      <Route path="schedule" element={<SchedulePage />} />
      <Route path="resources" element={<ResourcesPage />} />
      <Route path="announcements" element={<AnnouncementsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="profile" element={<ProfilePage />} />
    </Route>

    {/* Instructor Routes */}
    <Route
      path="/instructor"
      element={
        <RoleRoute allowedRole="instructor">
          <AppLayout />
        </RoleRoute>
      }
    >
      <Route index element={<InstructorDashboard />} />
      <Route path="courses" element={<CoursesManagePage />} />
      <Route path="courses/:courseId" element={<CourseDetailPage />} />
      <Route path="assignments" element={<AssignmentsPage />} />
      <Route path="submissions" element={<SubmissionsPage />} />
      <Route path="schedule" element={<SchedulePage />} />
      <Route path="resources" element={<ResourcesPage />} />
      <Route path="announcements" element={<AnnouncementsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="profile" element={<ProfilePage />} />
    </Route>

    {/* Admin Routes */}
    <Route
      path="/admin"
      element={
        <RoleRoute allowedRole="admin">
          <AppLayout />
        </RoleRoute>
      }
    >
      <Route index element={<AdminDashboard />} />
      <Route path="users" element={<UsersPage />} />
      <Route path="courses" element={<CoursesManagePage />} />
      <Route path="courses/:courseId" element={<CourseDetailPage />} />
      <Route path="enrollments" element={<EnrollmentsPage />} />
      <Route path="assignments" element={<AssignmentsPage />} />
      <Route path="schedule" element={<SchedulePage />} />
      <Route path="resources" element={<ResourcesPage />} />
      <Route path="announcements" element={<AnnouncementsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="profile" element={<ProfilePage />} />
    </Route>

    <Route path="*" element={<HomeRedirect />} />
  </Routes>
);

export function App() {
  return (
    <BrowserRouter>
      <AppStoreProvider>
        <AppRoutes />
        <ToastContainer />
      </AppStoreProvider>
    </BrowserRouter>
  );
}

export default App;
