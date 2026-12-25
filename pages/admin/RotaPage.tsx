import React, { useMemo, useState } from 'react';
import { IconArrowLeft, IconArrowRight, IconClose, IconEdit, IconPlus, IconTrash } from '../../components/icons';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Select, Textarea, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { useIsSample } from '../../lib/demo';
import { addDaysIso, formatDate, todayIso } from '../../lib/format';
import type { Employee, Schedule, Shift } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

type Sched = Schedule & { demoSessionId?: string | null };
type ShiftRow = Shift & { demoSessionId?: string | null };

const shiftOf = (s: Sched): Shift | null => (s.shift && typeof s.shift === 'object' ? s.shift : null);

const RotaPage: React.FC = () => {
  const { can } = useApp();
  const isSample = useIsSample();
  const shifts = useApi<ShiftRow[]>('/shifts');
  const schedules = useApi<Sched[]>('/schedules');
  const employees = useApi<Employee[]>(can('Admin') ? '/employees' : null);
  const { busy, run } = useAction();
  const [weekStart, setWeekStart] = useState(todayIso());
  const [adding, setAdding] = useState<{ employeeId?: string; date: string } | null>(null);
  const [editingShift, setEditingShift] = useState<ShiftRow | 'new' | null>(null);
  const [deletingShift, setDeletingShift] = useState<ShiftRow | null>(null);
  const canPlan = can('Admin', 'Manager');

  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i));
  const people = useMemo(() => {
    const map = new Map<string, { _id: string; name: string; department?: string }>();
    (employees.data || []).filter(e => !e.deletedAt && e.status !== 'Terminated').forEach(e => map.set(e._id, { _id: e._id, name: e.name, department: e.department }));
    (schedules.data || []).forEach(s => { if (s.employeeId && !map.has(s.employeeId._id)) map.set(s.employeeId._id, s.employeeId); });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [employees.data, schedules.data]);
  const byCell = useMemo(() => {
    const map = new Map<string, Sched[]>();
    (schedules.data || []).forEach(s => { if (!s.employeeId) return; const k = `${s.employeeId._id}|${s.date}`; map.set(k, [...(map.get(k) || []), s]); });
    return map;
  }, [schedules.data]);

  const removeEntry = async (s: Sched) => { if (await run(s._id, () => api.del(`/schedules/${s._id}`), 'Removed from the rota.')) schedules.reload(); };

  return (
    <>
      <PageHeader eyebrow="Back office" title="Shifts & rota" description="Who is on, and when. Click an empty day to add a shift." />

      <Card padded={false} className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <h2 className="font-display text-xl font-semibold">{formatDate(days[0], { day: 'numeric', month: 'short' })} – {formatDate(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}</h2>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" aria-label="Previous week" icon={<IconArrowLeft className="h-4 w-4" />} onClick={() => setWeekStart(addDaysIso(weekStart, -7))} />
            <Button size="sm" variant="secondary" onClick={() => setWeekStart(todayIso())}>Today</Button>
            <Button size="sm" variant="secondary" aria-label="Next week" icon={<IconArrowRight className="h-4 w-4" />} onClick={() => setWeekStart(addDaysIso(weekStart, 7))} />
          </div>
        </div>
        {schedules.loading ? <LoadingRows /> : schedules.error ? <ErrorState message={schedules.error} onRetry={schedules.reload} /> : people.length === 0 ? <EmptyState title="No one on the rota yet" /> : (
          <div className="overflow-x-auto border-t border-ivory-200">
            <table className="min-w-full">
              <thead className="bg-ivory-50/70">
                <tr>
                  <th className="table-head sticky left-0 bg-ivory-50">Employee</th>
                  {days.map(d => <th key={d} className={cx('table-head text-center', d === todayIso() && 'text-brass-600')}>{formatDate(d, { weekday: 'short', day: 'numeric' })}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-ivory-100">
                {people.map(p => (
                  <tr key={p._id}>
                    <td className="table-cell sticky left-0 bg-white"><p className="font-medium text-charcoal-900">{p.name}</p>{p.department && <p className="text-xs text-charcoal-400">{p.department}</p>}</td>
                    {days.map(d => {
                      const entries = byCell.get(`${p._id}|${d}`) || [];
                      return (
                        <td key={d} className="px-1.5 py-2 text-center align-middle">
                          {entries.map(s => {
                            const shift = shiftOf(s);
                            return (
                              <span key={s._id} className="group relative mb-1 inline-flex w-full min-w-[84px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-white" style={{ background: shift?.color || '#3E5E4A' }} title={shift ? `${shift.name} ${shift.startTime}–${shift.endTime}` : 'Shift'}>
                                {shift?.name.replace(/ shift/i, '') || 'Shift'}
                                {canPlan && !isSample(s) && (
                                  <button type="button" aria-label="Remove" className="absolute -right-1 -top-1 hidden h-4 w-4 items-center justify-center rounded-full bg-charcoal-900 text-white group-hover:flex" onClick={() => removeEntry(s)} disabled={busy === s._id}><IconClose className="h-3 w-3" /></button>
                                )}
                              </span>
                            );
                          })}
                          {entries.length === 0 && canPlan && (
                            <button type="button" onClick={() => setAdding({ employeeId: p._id, date: d })} className="h-8 w-full min-w-[84px] rounded-lg border border-dashed border-ivory-300 text-xs text-charcoal-300 transition hover:border-brass-400 hover:text-brass-600" aria-label={`Add shift for ${p.name} on ${d}`}>+</button>
                          )}
                          {entries.length === 0 && !canPlan && <span className="text-xs text-charcoal-300">off</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-2xl font-semibold">Shift patterns</h2>
        {can('Admin') && <Button size="sm" icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditingShift('new')}>Add shift</Button>}
      </div>
      {shifts.error ? <Card><ErrorState message={shifts.error} onRetry={shifts.reload} /></Card> : (
        <div className="grid gap-4 md:grid-cols-3">
          {(shifts.data || []).map(s => (
            <Card key={s._id} className="border-l-4" style={{ borderLeftColor: s.color || '#3E5E4A' }}>
              <div className="flex items-start justify-between gap-2">
                <div><h3 className="font-display text-xl font-semibold">{s.name}</h3><p className="mt-0.5 text-sm tabular-nums text-charcoal-500">{s.startTime} – {s.endTime}</p></div>
                {can('Admin') && !isSample(s) && (
                  <div className="flex">
                    <Button size="sm" variant="ghost" aria-label="Edit shift" icon={<IconEdit className="h-4 w-4" />} onClick={() => setEditingShift(s)} />
                    <Button size="sm" variant="ghost" aria-label="Delete shift" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeletingShift(s)} />
                  </div>
                )}
              </div>
              {s.description && <p className="mt-3 text-sm text-charcoal-600">{s.description}</p>}
            </Card>
          ))}
        </div>
      )}

      {adding && <AddEntry initial={adding} people={people} shifts={shifts.data || []} onClose={() => setAdding(null)} onSaved={() => { setAdding(null); schedules.reload(); }} />}
      {editingShift && <ShiftForm shift={editingShift === 'new' ? null : editingShift} onClose={() => setEditingShift(null)} onSaved={() => { setEditingShift(null); shifts.reload(); schedules.reload(); }} />}
      <ConfirmDialog open={Boolean(deletingShift)} title={`Delete ${deletingShift?.name}?`} danger confirmLabel="Delete" busy={busy === 'delshift'} onCancel={() => setDeletingShift(null)}
        onConfirm={async () => { if (deletingShift && await run('delshift', () => api.del(`/shifts/${deletingShift._id}`), 'Shift deleted.')) shifts.reload(); setDeletingShift(null); }}
        message="Rota entries using this shift will show as an unnamed shift." />
    </>
  );
};

const AddEntry: React.FC<{ initial: { employeeId?: string; date: string }; people: Array<{ _id: string; name: string }>; shifts: Shift[]; onClose: () => void; onSaved: () => void }> = ({ initial, people, shifts, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ employeeId: initial.employeeId || '', date: initial.date, shift: shifts[0]?._id || '' });
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (await run('save', () => api.post('/schedules', form), 'Added to the rota.')) onSaved(); };
  return (
    <Modal open onClose={onClose} title="Add to the rota" size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="rota-form" loading={busy === 'save'}>Add</Button></>}>
      <form id="rota-form" onSubmit={submit} className="space-y-4">
        <Field label="Employee"><Select required value={form.employeeId} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))}><option value="">Choose…</option>{people.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}</Select></Field>
        <Field label="Date"><Input type="date" required value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></Field>
        <Field label="Shift"><Select required value={form.shift} onChange={e => setForm(f => ({ ...f, shift: e.target.value }))}>{shifts.filter(s => s.isActive !== false).map(s => <option key={s._id} value={s._id}>{s.name} · {s.startTime}–{s.endTime}</option>)}</Select></Field>
      </form>
    </Modal>
  );
};

const ShiftForm: React.FC<{ shift: Shift | null; onClose: () => void; onSaved: () => void }> = ({ shift, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ name: shift?.name || '', startTime: shift?.startTime || '09:00', endTime: shift?.endTime || '17:00', description: shift?.description || '', color: shift?.color || '#3E5E4A' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (await run('save', () => (shift ? api.put(`/shifts/${shift._id}`, form) : api.post('/shifts', { ...form, isActive: true })), shift ? 'Shift updated.' : 'Shift added.')) onSaved(); };
  return (
    <Modal open onClose={onClose} title={shift ? 'Edit shift' : 'Add a shift'} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="shift-form" loading={busy === 'save'}>Save</Button></>}>
      <form id="shift-form" onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label="Name" className="col-span-2"><Input required maxLength={40} value={form.name} onChange={set('name')} /></Field>
        <Field label="Starts"><Input type="time" required value={form.startTime} onChange={set('startTime')} /></Field>
        <Field label="Ends"><Input type="time" required value={form.endTime} onChange={set('endTime')} /></Field>
        <Field label="Colour"><Input type="color" className="h-10 p-1" value={form.color} onChange={set('color')} /></Field>
        <Field label="Description" optional className="col-span-2"><Textarea rows={2} maxLength={200} value={form.description} onChange={set('description')} /></Field>
      </form>
    </Modal>
  );
};

export default RotaPage;
