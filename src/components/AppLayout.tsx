import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  Compass,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  RotateCcw,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import type { UserRole } from '../types/domain';
import { ConfirmModal } from './ui';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  end?: boolean;
  badge?: number;
}

export const AppLayout: React.FC = () => {
  const { currentUser, db, signOut, resetDemoData } = useAppStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    return db.notifications.filter((n) => n.userId === currentUser.id && !n.read).length;
  }, [db.notifications, currentUser]);

  const pendingRequestsCount = useMemo(
    () => db.enrollmentRequests.filter((r) => r.status === 'Pending').length,
    [db.enrollmentRequests]
  );

  const navItems: NavItem[] = useMemo(() => {
    if (!currentUser) return [];
    const role: UserRole = currentUser.role;
    if (role === 'student') {
      return [
        { label: 'Dashboard', to: '/student', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { label: 'My Courses', to: '/student/courses', icon: <BookOpen className="h-4 w-4" /> },
        { label: 'Course Catalog', to: '/student/catalog', icon: <Compass className="h-4 w-4" /> },
        { label: 'Assignments', to: '/student/assignments', icon: <CheckSquare className="h-4 w-4" /> },
        { label: 'Schedule', to: '/student/schedule', icon: <Calendar className="h-4 w-4" /> },
        { label: 'Resources', to: '/student/resources', icon: <FolderOpen className="h-4 w-4" /> },
        { label: 'Announcements', to: '/student/announcements', icon: <Megaphone className="h-4 w-4" /> },
        {
          label: 'Notifications',
          to: '/student/notifications',
          icon: <Bell className="h-4 w-4" />,
          badge: unreadCount,
        },
        { label: 'Profile', to: '/student/profile', icon: <UserCircle className="h-4 w-4" /> },
      ];
    }
    if (role === 'instructor') {
      return [
        { label: 'Dashboard', to: '/instructor', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { label: 'Assigned Courses', to: '/instructor/courses', icon: <BookOpen className="h-4 w-4" /> },
        { label: 'Assignments', to: '/instructor/assignments', icon: <CheckSquare className="h-4 w-4" /> },
        { label: 'Submissions & Grading', to: '/instructor/submissions', icon: <GraduationCap className="h-4 w-4" /> },
        { label: 'Schedule', to: '/instructor/schedule', icon: <Calendar className="h-4 w-4" /> },
        { label: 'Resources', to: '/instructor/resources', icon: <FolderOpen className="h-4 w-4" /> },
        { label: 'Announcements', to: '/instructor/announcements', icon: <Megaphone className="h-4 w-4" /> },
        {
          label: 'Notifications',
          to: '/instructor/notifications',
          icon: <Bell className="h-4 w-4" />,
          badge: unreadCount,
        },
        { label: 'Profile', to: '/instructor/profile', icon: <UserCircle className="h-4 w-4" /> },
      ];
    }
    return [
      { label: 'Dashboard', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
      { label: 'Users', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
      { label: 'Courses & Batches', to: '/admin/courses', icon: <BookOpen className="h-4 w-4" /> },
      {
        label: 'Enrollments',
        to: '/admin/enrollments',
        icon: <UserCheck className="h-4 w-4" />,
        badge: pendingRequestsCount,
      },
      { label: 'Assignments', to: '/admin/assignments', icon: <CheckSquare className="h-4 w-4" /> },
      { label: 'Schedule', to: '/admin/schedule', icon: <Calendar className="h-4 w-4" /> },
      { label: 'Resources', to: '/admin/resources', icon: <FolderOpen className="h-4 w-4" /> },
      { label: 'Announcements', to: '/admin/announcements', icon: <Megaphone className="h-4 w-4" /> },
      {
        label: 'Notifications',
        to: '/admin/notifications',
        icon: <Bell className="h-4 w-4" />,
        badge: unreadCount,
      },
      { label: 'Profile', to: '/admin/profile', icon: <UserCircle className="h-4 w-4" /> },
    ];
  }, [currentUser, unreadCount, pendingRequestsCount]);

  if (!currentUser) return null;

  const roleColors: Record<UserRole, string> = {
    admin: 'bg-indigo-100 text-indigo-800',
    instructor: 'bg-emerald-100 text-emerald-800',
    student: 'bg-sky-100 text-sky-800',
  };

  const handleSignOut = () => {
    signOut();
    navigate('/signin');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white font-display font-bold shadow-xs">
            SS
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-slate-900">
              SkillShikshya
            </p>
            <p className="truncate text-[11px] font-medium text-indigo-600">Connect LMS</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-3 px-3">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
              roleColors[currentUser.role]
            }`}
          >
            {currentUser.role} workspace
          </span>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-3 space-y-2">
        {currentUser.role === 'admin' && (
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Reset Demo Data</span>
          </button>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {currentUser.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">{currentUser.name}</p>
              <p className="truncate text-[11px] text-slate-500">{currentUser.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-rose-600 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-800">SkillShikshya Connect</span>
              <span>•</span>
              <span className="capitalize">{currentUser.role} Portal</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                Demo Mode (LocalStorage)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigate(`/${currentUser.role}/notifications`)}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-indigo-600 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-rose-600 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Switch Role / Sign Out</span>
              <span className="sm:hidden">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      <ConfirmModal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          resetDemoData();
          navigate('/admin');
        }}
        title="Reset Demo Data?"
        message="This will erase all changes made during your demo session and restore the original SkillShikshya Connect seed courses, users, assignments, and enrollments."
        confirmLabel="Reset All Data"
      />
    </div>
  );
};
