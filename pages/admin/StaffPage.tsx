import React, { useState } from 'react';
import { IconBriefcase, IconEdit, IconPlus, IconSearch } from '../../components/icons';
import { Avatar, Badge, Button, Card, ConfirmDialog, DetailRow, Drawer, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Segmented, Select, Stars, StatusBadge, Table, Textarea } from '../../components/ui';
import { api } from '../../lib/api';
import { useIsSample } from '../../lib/demo';
import { formatDate, formatMoney } from '../../lib/format';
import type { Employee } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';

type Emp = Employee & { demoSessionId?: string | null };

const StaffPage: React.FC = () => {
  const [view, setView] = useState<'current' | 'former'>('current');
  const [search, setSearch] = useState('');
  const { data, loading, error, reload } = useApi<Emp[]>('/employees?includeDeleted=true&sortBy=name');
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Emp | 'new' | null>(null);

  const needle = search.trim().toLowerCase();
  const rows = (data || []).filter(e => (view === 'current' ? !e.deletedAt : e.deletedAt))
    .filter(e => !needle || [e.name, e.department, e.contactInfo?.email || ''].some(f => f.toLowerCase().includes(needle)));
  const employee = (data || []).find(e => e._id === selected) || null;

  return (
    <>
      <PageHeader eyebrow="Back office" title="Staff" description="The team, their roles, contact details and reviews."
        actions={<Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add employee</Button>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'current', label: 'Current', count: data?.filter(e => !e.deletedAt).length }, { value: 'former', label: 'Former', count: data?.filter(e => e.deletedAt).length }]} />
        <div className="relative w-full sm:w-72">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300" />
          <Input className="pl-9" placeholder="Name, department or email" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search staff" />
        </div>
      </div>
      <Card padded={false}>
        {loading ? <LoadingRows /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? <EmptyState icon={<IconBriefcase />} title="No one here" /> : (
          <Table head={['Name', 'Department', 'Role', 'Contact', 'Rating', 'Status']}>
            {rows.map(e => (
              <tr key={e._id} className="cursor-pointer transition hover:bg-ivory-50" onClick={() => setSelected(e._id)}>
                <td className="table-cell"><div className="flex items-center gap-3"><Avatar name={e.name} /><span className="font-medium text-charcoal-900">{e.name}</span></div></td>
                <td className="table-cell">{e.department}</td>
                <td className="table-cell"><Badge tone={e.role === 'Admin' ? 'forest' : e.role === 'Manager' ? 'brass' : 'neutral'}>{e.role}</Badge></td>
                <td className="table-cell"><p>{e.contactInfo?.email || '—'}</p><p className="text-xs text-charcoal-400">{e.contactInfo?.phone}</p></td>
                <td className="table-cell">{e.performanceMetrics?.rating ? <Stars rating={e.performanceMetrics.rating} className="h-3.5 w-3.5" /> : <span className="text-xs text-charcoal-300">No reviews</span>}</td>
                <td className="table-cell">{e.deletedAt ? <Badge tone="muted">Left</Badge> : <StatusBadge status={e.status} />}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {employee && <EmployeeDrawer employee={employee} onClose={() => setSelected(null)} onChanged={reload} onEdit={() => setEditing(employee)} />}
      {editing && <EmployeeForm employee={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
};

const EmployeeDrawer: React.FC<{ employee: Emp; onClose: () => void; onChanged: () => void; onEdit: () => void }> = ({ employee, onClose, onChanged, onEdit }) => {
  const sample = useIsSample()(employee);
  const { busy, run } = useAction();
  const [review, setReview] = useState({ reviewer: '', rating: '5', comment: '' });
  const [confirm, setConfirm] = useState(false);
  const act = async (key: string, fn: () => Promise<unknown>, success: string) => { const ok = await run(key, fn, success); if (ok) onChanged(); return ok; };

  return (
    <Drawer open onClose={onClose} title={employee.name} subtitle={`${employee.role} · ${employee.department}`}
      footer={!sample && (employee.deletedAt
        ? <Button loading={busy === 'restore'} onClick={() => act('restore', () => api.patch(`/employees/${employee._id}/restore`), `${employee.name} restored.`)}>Restore employee</Button>
        : <><Button variant="secondary" icon={<IconEdit className="h-4 w-4" />} onClick={onEdit}>Edit</Button><span className="flex-1" /><Button variant="ghost" onClick={() => setConfirm(true)}>Mark as left</Button></>)}>
      <div className="space-y-6">
        {sample && <p className="rounded-xl bg-ivory-100/70 px-4 py-3 text-sm text-charcoal-600">Sample employee: protected in the demo. Add your own employee to try editing, reviews and leaving.</p>}
        <section className="rounded-2xl border border-ivory-200 bg-white p-5">
          <div className="divide-y divide-ivory-100">
            <DetailRow label="Email">{employee.contactInfo?.email || '—'}</DetailRow>
            <DetailRow label="Phone">{employee.contactInfo?.phone || '—'}</DetailRow>
            <DetailRow label="Joined">{formatDate(employee.dateJoined)}</DetailRow>
            <DetailRow label="Salary">{employee.salary ? `${formatMoney(employee.salary)} / month` : '—'}</DetailRow>
            <DetailRow label="Status"><StatusBadge status={employee.status} /></DetailRow>
          </div>
        </section>
        <section className="rounded-2xl border border-ivory-200 bg-white p-5">
          <h3 className="font-display text-lg font-semibold">Reviews {employee.performanceMetrics?.rating ? `· ${employee.performanceMetrics.rating.toFixed(1)}` : ''}</h3>
          <ul className="mt-2 divide-y divide-ivory-100">
            {(employee.performanceMetrics?.reviews || []).length === 0 && <li className="py-2 text-sm text-charcoal-400">No reviews yet.</li>}
            {(employee.performanceMetrics?.reviews || []).map((r, i) => (
              <li key={i} className="py-3"><div className="flex items-center justify-between"><Stars rating={r.rating} className="h-3.5 w-3.5" /><span className="text-xs text-charcoal-400">{r.reviewer} · {formatDate(r.date)}</span></div><p className="mt-1 text-sm text-charcoal-700">{r.comment}</p></li>
            ))}
          </ul>
          {!sample && !employee.deletedAt && (
            <form className="mt-4 space-y-2 border-t border-ivory-100 pt-4" onSubmit={async e => { e.preventDefault(); if (await act('review', () => api.post(`/employees/${employee._id}/reviews`, { ...review, rating: Number(review.rating) }), 'Review added.')) setReview({ reviewer: '', rating: '5', comment: '' }); }}>
              <p className="label">Add a review</p>
              <div className="grid grid-cols-[1fr_110px] gap-2">
                <Input required placeholder="Reviewer" maxLength={60} value={review.reviewer} onChange={e => setReview(r => ({ ...r, reviewer: e.target.value }))} aria-label="Reviewer" />
                <Select value={review.rating} onChange={e => setReview(r => ({ ...r, rating: e.target.value }))} aria-label="Rating">{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} stars</option>)}</Select>
              </div>
              <Textarea required rows={2} maxLength={500} placeholder="What went well, what to work on" value={review.comment} onChange={e => setReview(r => ({ ...r, comment: e.target.value }))} aria-label="Comment" />
              <Button type="submit" variant="secondary" loading={busy === 'review'}>Add review</Button>
            </form>
          )}
        </section>
      </div>
      <ConfirmDialog open={confirm} title={`Mark ${employee.name} as having left?`} confirmLabel="Mark as left" busy={busy === 'delete'} onCancel={() => setConfirm(false)}
        onConfirm={async () => { await act('delete', () => api.del(`/employees/${employee._id}`), `${employee.name} moved to former staff.`); setConfirm(false); }}
        message="Their record is kept under Former and can be restored at any time." />
    </Drawer>
  );
};

const EmployeeForm: React.FC<{ employee: Emp | null; onClose: () => void; onSaved: () => void }> = ({ employee, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({
    name: employee?.name || '', role: employee?.role || 'Staff', department: employee?.department || 'Front Office', status: employee?.status || 'Active',
    salary: employee?.salary ? String(employee.salary) : '', email: employee?.contactInfo?.email || '', phone: employee?.contactInfo?.phone || '',
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { name: form.name, role: form.role, department: form.department, status: form.status, salary: form.salary ? Number(form.salary) : undefined, contactInfo: { ...(employee?.contactInfo || {}), email: form.email, phone: form.phone } };
    if (await run('save', () => (employee ? api.put(`/employees/${employee._id}`, body) : api.post('/employees', body)), employee ? 'Employee updated.' : 'Employee added.')) onSaved();
  };
  return (
    <Modal open onClose={onClose} title={employee ? 'Edit employee' : 'Add an employee'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="emp-form" loading={busy === 'save'}>Save</Button></>}>
      <form id="emp-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" className="sm:col-span-2"><Input required maxLength={80} value={form.name} onChange={set('name')} /></Field>
        <Field label="Department"><Select value={form.department} onChange={set('department')}>{['Front Office', 'Housekeeping', 'Food & Beverage', 'Spa & Wellness', 'Maintenance', 'Management', 'Security'].map(d => <option key={d}>{d}</option>)}</Select></Field>
        <Field label="System role"><Select value={form.role} onChange={set('role')}>{['Staff', 'Manager', 'Admin'].map(r => <option key={r}>{r}</option>)}</Select></Field>
        <Field label="Email" optional><Input type="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Phone" optional><Input value={form.phone} onChange={set('phone')} /></Field>
        <Field label="Monthly salary (USD)" optional><Input type="number" min="0" max="100000" value={form.salary} onChange={set('salary')} /></Field>
        <Field label="Status"><Select value={form.status} onChange={set('status')}>{['Active', 'On Leave', 'Terminated'].map(s => <option key={s}>{s}</option>)}</Select></Field>
      </form>
    </Modal>
  );
};

export default StaffPage;
