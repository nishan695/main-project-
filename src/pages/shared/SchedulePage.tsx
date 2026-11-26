import React, { useMemo, useState } from 'react';
import { Calendar, Edit2, ExternalLink, Plus, Trash2, Video } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { ClassSession } from '../../types/domain';
import { Badge, Card, ConfirmModal, EmptyState, Modal } from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

export const SchedulePage: React.FC = () => {
  const { db, currentUser, createSession, updateSession, deleteSession } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ClassSession | null>(null);

  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [dateTime, setDateTime] = useState('2026-11-30T08:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [meetingUrl, setMeetingUrl] = useState('https://meet.google.com/');

  const manageableCourses = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return db.courses;
    if (currentUser.role === 'instructor') {
      const batchCourseIds = new Set(
        db.batches
          .filter((b) => b.instructorIds.includes(currentUser.id))
          .map((b) => b.courseId)
      );
      return db.courses.filter(
        (c) => c.instructorIds.includes(currentUser.id) || batchCourseIds.has(c.id)
      );
    }
    return [];
  }, [db.courses, db.batches, currentUser]);

  const visibleSessions = useMemo(() => {
    if (!currentUser) return [];
    let list = db.sessions;
    if (currentUser.role === 'instructor') {
      const ids = new Set(manageableCourses.map((c) => c.id));
      list = list.filter((s) => ids.has(s.courseId));
    } else if (currentUser.role === 'student') {
      const myBatchIds = new Set(
        db.enrollments.filter((e) => e.studentId === currentUser.id).map((e) => e.batchId)
      );
      list = list.filter((s) => myBatchIds.has(s.batchId));
    }
    return [...list].sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  }, [db.sessions, db.enrollments, manageableCourses, currentUser]);

  if (!currentUser) return null;

  const canManage = currentUser.role === 'admin' || currentUser.role === 'instructor';

  const openCreate = () => {
    const firstCourse = manageableCourses[0]?.id ?? '';
    const firstBatch = db.batches.find((b) => b.courseId === firstCourse)?.id ?? '';
    setEditingSession(null);
    setCourseId(firstCourse);
    setBatchId(firstBatch);
    setTitle('');
    setTopic('');
    setDateTime('2026-11-30T08:00');
    setDurationMinutes(60);
    setMeetingUrl('https://meet.google.com/skillshikshya-live');
    setModalOpen(true);
  };

  const openEdit = (ses: ClassSession) => {
    setEditingSession(ses);
    setCourseId(ses.courseId);
    setBatchId(ses.batchId);
    setTitle(ses.title);
    setTopic(ses.topic ?? '');
    setDateTime(ses.dateTime);
    setDurationMinutes(ses.durationMinutes);
    setMeetingUrl(ses.meetingUrl);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingSession
      ? updateSession(editingSession.id, { title, topic, dateTime, durationMinutes, meetingUrl })
      : createSession({
          courseId,
          batchId,
          title,
          topic,
          dateTime,
          durationMinutes,
          meetingUrl,
        });
    if (ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Class Schedule</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {canManage
              ? 'Schedule live sessions with meeting links and notify enrolled cohorts.'
              : 'Join upcoming live workshops, mentoring clinics, and lectures.'}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={manageableCourses.length === 0}
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Schedule Class</span>
          </button>
        )}
      </div>

      {visibleSessions.length === 0 ? (
        <EmptyState
          icon={<Calendar className="h-5 w-5" />}
          title="No scheduled sessions"
          description="Live class sessions and meeting links will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleSessions.map((ses) => {
            const course = db.courses.find((c) => c.id === ses.courseId);
            const batch = db.batches.find((b) => b.id === ses.batchId);
            return (
              <Card key={ses.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{course?.code}</Badge>
                    <Badge variant="neutral">{batch?.name}</Badge>
                    <Badge variant="sky">{ses.durationMinutes} min</Badge>
                  </div>
                  <h2 className="font-display text-lg font-bold text-slate-900">{ses.title}</h2>
                  {ses.topic && <p className="text-xs text-slate-600">{ses.topic}</p>}
                  <p className="text-xs font-semibold text-slate-700">
                    {formatDateTime(ses.dateTime)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={ses.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Join Meeting</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(ses)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        title="Edit session"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(ses)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                        title="Delete session"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSession ? 'Edit Class Session' : 'Schedule Live Class Session'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingSession && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
                <select
                  required
                  value={courseId}
                  onChange={(e) => {
                    const nextCourse = e.target.value;
                    setCourseId(nextCourse);
                    setBatchId(db.batches.find((b) => b.courseId === nextCourse)?.id ?? '');
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {manageableCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.code}] {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Batch *</label>
                <select
                  required
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {db.batches
                    .filter((b) => b.courseId === courseId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Session Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Sprint Review & Q&A"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Topic (Optional)
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Duration (Minutes) *
              </label>
              <input
                type="number"
                min={15}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Meeting URL *
            </label>
            <input
              type="url"
              required
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!editingSession && !batchId}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {editingSession ? 'Save Session' : 'Schedule & Notify'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteSession(confirmDelete.id)}
        title="Delete Class Session?"
        message={`Remove "${confirmDelete?.title}" from the schedule?`}
        confirmLabel="Remove"
      />
    </div>
  );
};
