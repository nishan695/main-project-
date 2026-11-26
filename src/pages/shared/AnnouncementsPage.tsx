import React, { useMemo, useState } from 'react';
import { Edit2, Megaphone, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Announcement, AnnouncementScope } from '../../types/domain';
import { Badge, Card, ConfirmModal, EmptyState, Modal } from '../../components/ui';
import { formatDateTime } from '../../utils/formatters';

export const AnnouncementsPage: React.FC = () => {
  const { db, currentUser, createAnnouncement, updateAnnouncement, deleteAnnouncement } =
    useAppStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [scope, setScope] = useState<AnnouncementScope>('Global');
  const [courseId, setCourseId] = useState('');
  const [batchId, setBatchId] = useState('');

  const assignedCourses = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return db.courses;
    const batchCourseIds = new Set(
      db.batches
        .filter((b) => b.instructorIds.includes(currentUser.id))
        .map((b) => b.courseId)
    );
    return db.courses.filter(
      (c) => c.instructorIds.includes(currentUser.id) || batchCourseIds.has(c.id)
    );
  }, [db.courses, db.batches, currentUser]);

  const visibleAnnouncements = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return db.announcements;
    if (currentUser.role === 'instructor') {
      const assignedIds = new Set(assignedCourses.map((c) => c.id));
      return db.announcements.filter(
        (a) =>
          a.scope === 'Global' ||
          a.createdBy === currentUser.id ||
          (a.courseId && assignedIds.has(a.courseId))
      );
    }
    // Student
    const myCourseIds = new Set(
      db.enrollments.filter((e) => e.studentId === currentUser.id).map((e) => e.courseId)
    );
    const myBatchIds = new Set(
      db.enrollments.filter((e) => e.studentId === currentUser.id).map((e) => e.batchId)
    );
    return db.announcements.filter(
      (a) =>
        a.scope === 'Global' ||
        (a.scope === 'Course' && a.courseId && myCourseIds.has(a.courseId)) ||
        (a.scope === 'Batch' && a.batchId && myBatchIds.has(a.batchId))
    );
  }, [db.announcements, db.enrollments, assignedCourses, currentUser]);

  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'admin';
  const canCreate = isAdmin || currentUser.role === 'instructor';

  const openCreate = () => {
    setEditingAnn(null);
    setTitle('');
    setContent('');
    const defaultScope: AnnouncementScope = isAdmin ? 'Global' : 'Course';
    const firstCourse = assignedCourses[0]?.id ?? '';
    setScope(defaultScope);
    setCourseId(firstCourse);
    setBatchId(db.batches.find((b) => b.courseId === firstCourse)?.id ?? '');
    setModalOpen(true);
  };

  const openEdit = (ann: Announcement) => {
    setEditingAnn(ann);
    setTitle(ann.title);
    setContent(ann.content);
    setScope(ann.scope);
    setCourseId(ann.courseId ?? '');
    setBatchId(ann.batchId ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingAnn
      ? updateAnnouncement(editingAnn.id, { title, content })
      : createAnnouncement({
          title,
          content,
          scope,
          courseId: scope !== 'Global' ? courseId : undefined,
          batchId: scope === 'Batch' ? batchId : undefined,
        });
    if (ok) setModalOpen(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Announcements</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Platform-wide updates, course notices, and batch-specific reminders.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            disabled={!isAdmin && assignedCourses.length === 0}
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Publish Announcement</span>
          </button>
        )}
      </div>

      {visibleAnnouncements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="h-5 w-5" />}
          title="No announcements yet"
          description="Published announcements for your courses and cohorts will appear here."
        />
      ) : (
        <div className="space-y-4">
          {visibleAnnouncements.map((ann) => {
            const author = db.users.find((u) => u.id === ann.createdBy);
            const course = ann.courseId ? db.courses.find((c) => c.id === ann.courseId) : null;
            const batch = ann.batchId ? db.batches.find((b) => b.id === ann.batchId) : null;
            const canEditThis =
              isAdmin || (currentUser.role === 'instructor' && ann.createdBy === currentUser.id);

            return (
              <Card key={ann.id} className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          ann.scope === 'Global'
                            ? 'indigo'
                            : ann.scope === 'Course'
                            ? 'emerald'
                            : 'sky'
                        }
                      >
                        {ann.scope}
                      </Badge>
                      {course && <Badge variant="neutral">{course.code}</Badge>}
                      {batch && <Badge variant="neutral">{batch.name}</Badge>}
                      <span className="text-xs text-slate-400">
                        {formatDateTime(ann.createdAt)}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-900">{ann.title}</h2>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {ann.content}
                    </p>
                    <p className="text-xs text-slate-500">
                      Posted by <span className="font-semibold">{author?.name ?? 'Staff'}</span>
                    </p>
                  </div>

                  {canEditThis && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(ann)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        title="Edit announcement"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(ann)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
                        title="Delete announcement"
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
        title={editingAnn ? 'Edit Announcement' : 'Publish Announcement'}
        subtitle="Relevant users will automatically receive an in-app notification"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingAnn && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Audience Scope *</label>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as AnnouncementScope)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {isAdmin && <option value="Global">Global (All Students & Instructors)</option>}
                  <option value="Course">Specific Course</option>
                  <option value="Batch">Specific Batch</option>
                </select>
              </div>

              {scope !== 'Global' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
                    <select
                      required
                      value={courseId}
                      onChange={(e) => {
                        const next = e.target.value;
                        setCourseId(next);
                        setBatchId(db.batches.find((b) => b.courseId === next)?.id ?? '');
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {assignedCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          [{c.code}] {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {scope === 'Batch' && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Batch *
                      </label>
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
                  )}
                </div>
              )}
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Hackathon Demo Day Schedule"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Message *</label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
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
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {editingAnn ? 'Save Changes' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteAnnouncement(confirmDelete.id)}
        title="Delete Announcement?"
        message={`Delete "${confirmDelete?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
};
