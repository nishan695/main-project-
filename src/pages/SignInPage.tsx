import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Info,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Mail,
  Lock,
  Loader2,
} from 'lucide-react';
import { useAppStore } from '../store/AppStoreContext';
import type { UserRole } from '../types/domain';
import { Badge, Card } from '../components/ui';

export const SignInPage: React.FC = () => {
  const { db, signIn, backendSignIn } = useAppStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Demo login
  const handleSelectUser = (userId: string) => {
    const user = signIn(userId);

    if (user) {
      navigate(`/${user.role}`);
    }
  };

  // Real backend login
  const handleRealLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError('');
    setLoading(true);

    try {
      const user = await backendSignIn(email, password);

      if (user) {
        navigate(`/${user.role}`);
      } else {
        setError('Invalid email or password. Please try again.');
      }
    } catch {
      setError('Unable to connect to the server. Please try again.');
    } finally {
      setLoading(false);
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

        {/* Real Backend Login */}
        <Card className="mx-auto mt-7 max-w-md p-6 sm:p-8">
          <div className="text-center">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Welcome Back
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Sign in to your SkillShikshya account
            </p>
          </div>

          <form onSubmit={handleRealLogin} className="mt-6 space-y-4">

            {/* Email */}
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email Address
              </label>

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  id="login-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  id="login-password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4 text-center text-xs text-slate-400">
            Secure authentication powered by SkillShikshya Connect
          </div>
        </Card>

        {/* Demo Notice */}
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-900 shadow-xs">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

            <div>
              <p className="font-semibold">
                Demo Mode Also Available
              </p>

              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                Use the demo accounts below for instant access to the
                Administrator, Instructor, and Student dashboards.
                Demo accounts use simulated authentication and browser
                LocalStorage.
              </p>
            </div>
          </div>
        </div>

        {/* One Click Demo Access */}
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

                      <Badge variant={group.badgeVariant}>
                        {group.title}
                      </Badge>
                    </div>

                    <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
                      Sign in as {group.title}
                    </h2>

                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {group.subtitle}
                    </p>

                    {primaryUser && (
                      <p className="mt-3 text-xs font-medium text-slate-700">
                        Account:{' '}
                        <span className="font-semibold">
                          {primaryUser.name}
                        </span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!primaryUser}
                    onClick={() =>
                      primaryUser && handleSelectUser(primaryUser.id)
                    }
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <span>Enter {group.title} Portal</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </Card>
              );
            })}
          </div>
        </div>

        {/* All Demo Accounts */}
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />

              <span>
                All Demo Accounts ({db.users.length})
              </span>
            </div>

            <span className="text-xs text-slate-500">
              Click any user to sign in
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {roleGroups.map((group) => {
              const users = db.users.filter(
                (u) => u.role === group.role
              );

              return (
                <Card key={group.role} className="p-4">
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="font-display text-sm font-bold text-slate-800">
                      {group.title}s
                    </span>

                    <span className="text-xs font-medium text-slate-500">
                      {users.length}
                    </span>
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
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                            {user.avatarInitials}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {user.name}
                            </p>

                            <p className="truncate text-[11px] text-slate-500">
                              {user.email}
                            </p>
                          </div>
                        </div>

                        {user.status === 'deactivated' ? (
                          <Badge variant="rose">
                            Deactivated
                          </Badge>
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