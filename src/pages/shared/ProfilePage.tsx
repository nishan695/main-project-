import React, { useEffect, useState } from 'react';
import { Bell, Lock, Save, UserCircle } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { NotificationPreferences } from '../../types/domain';
import { Badge, Card } from '../../components/ui';

export const ProfilePage: React.FC = () => {
  const { currentUser, updateProfile } = useAppStore();
  const [name, setName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    currentUser?.notificationPrefs ?? {
      enrollment: true,
      assignment: true,
      grade: true,
      announcement: true,
      session: true,
    }
  );

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setPhone(currentUser.phone ?? '');
      setBio(currentUser.bio ?? '');
      setPrefs(currentUser.notificationPrefs);
    }
  }, [currentUser]);

  if (!currentUser) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, phone, bio, notificationPrefs: prefs });
  };

  const togglePref = (key: keyof NotificationPreferences) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const prefLabels: { key: keyof NotificationPreferences; label: string; desc: string }[] = [
    { key: 'enrollment', label: 'Enrollment Updates', desc: 'Approvals, rejections, and manual enrollments' },
    { key: 'assignment', label: 'Assignments', desc: 'New assignments published and submission alerts' },
    { key: 'grade', label: 'Grades & Feedback', desc: 'When your submitted work is graded' },
    { key: 'announcement', label: 'Announcements', desc: 'Global, course, and batch announcements' },
    { key: 'session', label: 'Class Sessions', desc: 'Upcoming live class session schedules' },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">My Profile & Preferences</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Update your personal details and notification preferences.
        </p>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 font-display text-xl font-bold text-white">
            {currentUser.avatarInitials}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">{currentUser.name}</h2>
              <Badge variant="indigo" className="capitalize">
                {currentUser.role}
              </Badge>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">{currentUser.email}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <div className="relative">
                <UserCircle className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email Address (Read-only)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  readOnly
                  disabled
                  value={currentUser.email}
                  className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Phone Number (Optional)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+977-98XXXXXXXX"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell your instructors and peers a little about yourself..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* FR-014 Notification Preferences */}
          <div className="border-t border-slate-100 pt-5">
            <div className="mb-3 flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Notification Preferences
              </h3>
            </div>
            <div className="space-y-2.5">
              {prefLabels.map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={() => togglePref(item.key)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Save className="h-4 w-4" />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
};
