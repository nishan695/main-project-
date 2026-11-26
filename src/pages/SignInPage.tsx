import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Info,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import type { UserRole } from '../types/domain';
import { Badge, Card } from '../components/ui';

export const SignInPage: React.FC = () => {
  const { db, signIn } = useAppStore();
  const navigate = useNavigate();

  const handleSelectUser = (userId: string) => {
    const user = signIn(userId);
    if (user) {
      navigate(`/${user.role}`);
    }
  };

  const quickUserByRole = (role: UserRole) =>
    db.users.find((u) => u.role === role && u.status === 'active') ??
    db.users.find((u) => u.role === role);

  const roleGroups: {
    role: UserRole;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accentClass: string;
    badgeVariant: 'indigo' | 'emerald' | 'sky';
  }[] = [
    {
      role: 'admin',
      title: 'Administrator',
      subtitle: 'Manage users, courses, batches, enrollments & announcements',
      icon: <ShieldCheck className="h-5 w-5" />,
      accentClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      badgeVariant: 'indigo',
    },
    {
      role: 'instructor',
      title: 'Instructor',
      subtitle: 'Author curriculum, publish assignments, grade work & schedule classes',
      icon: <BookOpenCheck className="h-5 w-5" />,
      accentClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      badgeVariant: 'emerald',
    },
    {
      role: 'student',
      title: 'Student',
      subtitle: 'Enroll in courses, complete lessons, submit projects & track grades',
      icon: <GraduationCap className="h-5 w-5" />,
      accentClass: 'bg-sky-50 text-sky-700 border-sky-200',
      badgeVariant: 'sky',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 font-display text-xl font-extrabold text-white shadow-md shadow-indigo-200">
            SS
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            SkillShikshya Connect
          </h1>
          <p className="mt-1.5 text-sm font-medium text-indigo-600 sm:text-base">
            Learn. Build. Grow. Together.
          </p>
        </div>

        {/* FR-007 Simulated Auth Notice */}
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-900 shadow-xs">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Simulated Demo Authentication (No Backend)</p>
              <p className="mt-0.5 text-xs text-amber-800 leading-relaxed">
                Authentication is simulated for demonstration and certification review. Choose any
                role or seeded user below to enter instantly. All changes persist in your browser’s
                LocalStorage across reloads.
              </p>
            </div>
          </div>
        </div>

        {/* FR-001 One-Click Role Cards */}
        <div className="mt-7">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>One-Click Demo Access</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {roleGroups.map((group) => {
              const primaryUser = quickUserByRole(group.role);
              return (
                <Card
                  key={group.role}
                  className="flex flex-col justify-between p-5 transition-all hover:border-indigo-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${group.accentClass}`}
                      >
                        {group.icon}
                      </div>
                      <Badge variant={group.badgeVariant}>{group.title}</Badge>
                    </div>
                    <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                      Sign in as {group.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{group.subtitle}</p>
                    {primaryUser && (
                      <p className="mt-3 text-xs font-medium text-slate-700">
                        Account: <span className="font-semibold">{primaryUser.name}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!primaryUser}
                    onClick={() => primaryUser && handleSelectUser(primaryUser.id)}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    <span>Enter {group.title} Portal</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </Card>
              );
            })}
          </div>
        </div>

        {/* FR-003 Full Seeded Users Switcher */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              <span>All Demo Accounts ({db.users.length})</span>
            </div>
            <span className="text-xs text-slate-500">Click any user to sign in</span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {roleGroups.map((group) => {
              const users = db.users.filter((u) => u.role === group.role);
              return (
                <Card key={group.role} className="p-4">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="font-display text-sm font-bold text-slate-800">
                      {group.title}s
                    </span>
                    <span className="text-xs font-medium text-slate-500">{users.length}</span>
                  </div>
                  <div className="space-y-2">
                    {users.map((user) => (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => handleSelectUser(user.id)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                          user.status === 'deactivated'
                            ? 'border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                            : 'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                            {user.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {user.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                          </div>
                        </div>
                        {user.status === 'deactivated' ? (
                          <Badge variant="rose">Deactivated</Badge>
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                      </button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
