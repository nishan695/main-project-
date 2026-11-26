import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Circle } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import { Badge, Card, EmptyState } from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

export const NotificationsPage: React.FC = () => {
  const { db, currentUser, markNotificationRead, markAllNotificationsRead } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const navigate = useNavigate();

  const myNotifications = useMemo(() => {
    if (!currentUser) return [];
    const list = db.notifications.filter((n) => n.userId === currentUser.id);
    if (filter === 'unread') return list.filter((n) => !n.read);
    return list;
  }, [db.notifications, currentUser, filter]);

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    return db.notifications.filter((n) => n.userId === currentUser.id && !n.read).length;
  }, [db.notifications, currentUser]);

  if (!currentUser) return null;

  const categoryVariant = {
    enrollment: 'indigo',
    assignment: 'amber',
    grade: 'emerald',
    announcement: 'sky',
    session: 'neutral',
  } as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Stay up to date on enrollments, assignments, grades, classes, and announcements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                filter === 'unread'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </div>

      {myNotifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Updates from your courses, instructors, and administrators will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {myNotifications.map((notif) => (
            <Card
              key={notif.id}
              className={`p-4 transition-colors ${
                notif.read ? 'bg-white' : 'border-indigo-200 bg-indigo-50/30'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!notif.read && <Circle className="h-2.5 w-2.5 fill-indigo-600 text-indigo-600" />}
                    <Badge variant={categoryVariant[notif.category]} className="capitalize">
                      {notif.category}
                    </Badge>
                    <span className="text-xs text-slate-400">
                      {formatDateTime(notif.createdAt)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900">{notif.title}</h3>
                  <p className="mt-0.5 text-sm text-slate-600">{notif.message}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {notif.link && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!notif.read) markNotificationRead(notif.id);
                        navigate(notif.link!);
                      }}
                      className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Open
                    </button>
                  )}
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(notif.id)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
