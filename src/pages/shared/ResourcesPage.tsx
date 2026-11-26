import React, { useMemo, useState } from 'react';
import { Edit2, ExternalLink, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { useAppStore } from '../../store/AppStoreContext';
import type { Resource, ResourceType } from '../../types/domain';
import { Badge, Card, ConfirmModal, EmptyState, Modal } from '../../components/ui';

export const ResourcesPage: React.FC = () => {
  const { db, currentUser, createResource, updateResource, deleteResource } = useAppStore();
  const [courseFilter, setCourseFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRes, setEditingRes] = useState<Resource | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Resource | null>(null);

  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ResourceType>('Link');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');

  const accessibleCourses = useMemo(() => {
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
    const enrolledIds = new Set(
      db.enrollments.filter((e) => e.studentId === currentUser.id).map((e) => e.courseId)
    );
    return db.courses.filter((c) => enrolledIds.has(c.id));
  }, [db.courses, db.batches, db.enrollments, currentUser]);

  const visibleResources = useMemo(() => {
    const ids = new Set(accessibleCourses.map((c) => c.id));
    return db.resources.filter((r) => {
      if (!ids.has(r.courseId)) return false;
      if (courseFilter !== 'All' && r.courseId !== courseFilter) return false;
      return true;
    });
  }, [db.resources, accessibleCourses, courseFilter]);

  if (!currentUser) return null;

  const canManage = currentUser.role === 'admin' || currentUser.role === 'instructor';

  const openCreate = () => {
    setEditingRes(null);
    setCourseId(accessibleCourses[0]?.id ?? '');
    setTitle('');
    setType('Link');
    setUrl('');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (res: Resource) => {
    setEditingRes(res);
    setCourseId(res.courseId);
    setTitle(res.title);
    setType(res.type);
    setUrl(res.url);
    setDescription(res.description ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = editingRes
      ? updateResource(editingRes.id, { title, type, url, description })
      : createResource({ courseId, title, type, url, description });
    if (ok) setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Learning Resources</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Curated guides, code repositories, documentation links, and reference videos.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            disabled={accessibleCourses.length === 0}
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Add Resource</span>
          </button>
        )}
      </div>

      <Card className="p-4">
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="w-full max-w-sm rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        >
          <option value="All">All Courses</option>
          {accessibleCourses.map((c) => (
            <option key={c.id} value={c.id}>
              [{c.code}] {c.title}
            </option>
          ))}
        </select>
      </Card>

      {visibleResources.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No resources available"
          description="Shared links, repositories, and reference materials will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleResources.map((res) => {
            const course = db.courses.find((c) => c.id === res.courseId);
            return (
              <Card key={res.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="indigo">{course?.code}</Badge>
                    <Badge variant="sky">{res.type}</Badge>
                  </div>
                  <h2 className="mt-2.5 font-display text-base font-bold text-slate-900">
                    {res.title}
                  </h2>
                  {res.description && (
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {res.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <span>Open Resource</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(res)}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(res)}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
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
        title={editingRes ? 'Edit Resource' : 'Add Course Resource'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editingRes && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
              <select
                required
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {accessibleCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.code}] {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ResourceType)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="Link">Link</option>
                <option value="Document">Document</option>
                <option value="Repository">Repository</option>
                <option value="Video">Video</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              External URL *
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
              {editingRes ? 'Save Resource' : 'Add Resource'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteResource(confirmDelete.id)}
        title="Delete Resource?"
        message={`Delete "${confirmDelete?.title}"? It will also be detached from any lessons.`}
        confirmLabel="Delete"
      />
    </div>
  );
};
