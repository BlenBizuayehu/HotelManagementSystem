import React, { useState } from 'react';
import { IconBroom, IconPlus, IconTrash } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, Select, Skeleton, StatusBadge, Textarea, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { SAMPLE_HINT, useIsSample } from '../../lib/demo';
import { formatDateTime } from '../../lib/format';
import type { Employee, HousekeepingTask, Room } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

type Task = HousekeepingTask & { demoSessionId?: string | null };

const COLUMNS: Array<{ status: Task['status'][]; title: string }> = [
  { status: ['Pending', 'Failed'], title: 'To do' },
  { status: ['In Progress'], title: 'In progress' },
  { status: ['Completed'], title: 'Awaiting inspection' },
  { status: ['Inspected'], title: 'Ready' },
];
const PRIORITY_RANK = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

const HousekeepingPage: React.FC = () => {
  const { can } = useApp();
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Task[]>('/housekeeping/tasks');
  const { busy, run } = useAction();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => { if (await run(key, fn, success)) reload(); };
  const tasks = [...(data || [])].sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  return (
    <>
      <PageHeader eyebrow="Front office" title="Housekeeping" description="Cleaning and inspection tasks. Checking a guest out adds a checkout clean automatically."
        actions={<Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>New task</Button>} />
      {error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map(col => {
            const items = tasks.filter(t => col.status.includes(t.status));
            return (
              <section key={col.title} className="rounded-2xl bg-ivory-100/70 p-3">
                <div className="flex items-center justify-between px-2 pb-3 pt-1">
                  <h2 className="font-display text-lg font-semibold">{col.title}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium tabular-nums text-charcoal-500">{loading ? '–' : items.length}</span>
                </div>
                <div className="space-y-3">
                  {loading && [0, 1].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
                  {!loading && items.length === 0 && <p className="px-2 pb-4 text-sm text-charcoal-400">Nothing here.</p>}
                  {items.map(t => {
                    const sample = isSample(t);
                    return (
                      <article key={t._id} className={cx('rounded-xl border bg-white p-4 shadow-sm', t.priority === 'Urgent' || t.priority === 'High' ? 'border-l-4 border-ivory-200 border-l-brass-400' : 'border-ivory-200')}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-xl font-semibold leading-none">Room {t.roomNumber}</p>
                            <p className="mt-1 text-xs text-charcoal-500">{t.taskType}</p>
                          </div>
                          <StatusBadge status={t.priority} />
                        </div>
                        {t.notes && <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-charcoal-600">{t.notes}</p>}
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-charcoal-400">
                          {t.status === 'Failed' && <StatusBadge status="Failed" />}
                          <span>{t.assignedTo?.name || 'Unassigned'}</span>
                          {t.completedAt && <span>· done {formatDateTime(t.completedAt)}</span>}
                          {sample && <Badge tone="muted">Sample</Badge>}
                        </div>
                        {sample ? <p className="mt-3 text-[11px] text-charcoal-400">{SAMPLE_HINT}</p> : (
                          <div className="mt-3 flex flex-wrap gap-2 border-t border-ivory-100 pt-3">
                            {['Pending', 'Failed'].includes(t.status) && <Button size="sm" variant="secondary" loading={busy === t._id + 's'} onClick={() => act(t._id + 's', () => api.patch(`/housekeeping/tasks/${t._id}/status`, { status: 'In Progress' }), `Room ${t.roomNumber}: started.`)}>Start</Button>}
                            {['Pending', 'In Progress', 'Failed'].includes(t.status) && <Button size="sm" loading={busy === t._id + 'c'} onClick={() => act(t._id + 'c', () => api.patch(`/housekeeping/tasks/${t._id}/status`, { status: 'Completed' }), `Room ${t.roomNumber} is clean.`)}>Done</Button>}
                            {t.status === 'Completed' && can('Admin', 'Manager') && (
                              <>
                                <Button size="sm" loading={busy === t._id + 'p'} onClick={() => act(t._id + 'p', () => api.patch(`/housekeeping/tasks/${t._id}/inspect`, { passed: true }), `Room ${t.roomNumber} inspected and ready.`)}>Pass</Button>
                                <Button size="sm" variant="ghost" loading={busy === t._id + 'f'} onClick={() => act(t._id + 'f', () => api.patch(`/housekeeping/tasks/${t._id}/inspect`, { passed: false, notes: 'Needs another pass.' }), `Room ${t.roomNumber} sent back for cleaning.`)}>Fail</Button>
                              </>
                            )}
                            {can('Admin', 'Manager') && <Button size="sm" variant="ghost" className="ml-auto" aria-label="Delete task" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(t)} />}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {!loading && !error && tasks.length === 0 && <Card className="mt-4"><EmptyState icon={<IconBroom />} title="All rooms are in order" message="Create a task, or check a guest out to generate one." /></Card>}
      {creating && <NewTask onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />}
      <ConfirmDialog open={Boolean(deleting)} title="Delete this task?" danger confirmLabel="Delete" busy={busy === 'delete'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting) await act('delete', () => api.del(`/housekeeping/tasks/${deleting._id}`), 'Task deleted.'); setDeleting(null); }}
        message={deleting ? `${deleting.taskType} for room ${deleting.roomNumber}.` : ''} />
    </>
  );
};

const NewTask: React.FC<{ onClose: () => void; onCreated: () => void }> = ({ onClose, onCreated }) => {
  const { can } = useApp();
  const rooms = useApi<Room[]>('/rooms');
  const staff = useApi<Employee[]>(can('Admin') ? '/employees' : null);
  const { busy, run } = useAction();
  const [form, setForm] = useState({ roomId: '', taskType: 'Stayover Clean', priority: 'Medium', assignedTo: '', notes: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const housekeepers = (staff.data || []).filter(e => e.status === 'Active' && /house|clean/i.test(e.department));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run('create', () => api.post('/housekeeping/tasks', { ...form, assignedTo: form.assignedTo || undefined }), 'Task created.')) onCreated();
  };

  return (
    <Modal open onClose={onClose} title="New housekeeping task"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="task-form" loading={busy === 'create'}>Create task</Button></>}>
      <form id="task-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Room"><Select required value={form.roomId} onChange={set('roomId')}><option value="">{rooms.loading ? 'Loading…' : 'Choose a room'}</option>{(rooms.data || []).map(r => <option key={r._id} value={r._id}>{r.roomNumber} · {r.name}</option>)}</Select></Field>
        <Field label="Task"><Select value={form.taskType} onChange={set('taskType')}>{['Checkout Clean', 'Stayover Clean', 'Deep Clean', 'Inspection', 'Maintenance Clean'].map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Priority"><Select value={form.priority} onChange={set('priority')}>{['Low', 'Medium', 'High', 'Urgent'].map(p => <option key={p}>{p}</option>)}</Select></Field>
        {can('Admin') && <Field label="Assign to" optional><Select value={form.assignedTo} onChange={set('assignedTo')}><option value="">Unassigned</option>{(housekeepers.length ? housekeepers : staff.data || []).map(e => <option key={e._id} value={e._id}>{e.name}</option>)}</Select></Field>}
        <Field label="Notes" optional className="sm:col-span-2"><Textarea rows={2} maxLength={500} value={form.notes} onChange={set('notes')} /></Field>
      </form>
    </Modal>
  );
};

export default HousekeepingPage;
