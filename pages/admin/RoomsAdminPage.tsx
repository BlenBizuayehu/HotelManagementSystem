import React, { useMemo, useState } from 'react';
import { BookingDrawer } from '../../components/admin/BookingDrawer';
import { IconBed, IconEdit, IconPlus, IconTrash, IconWrench } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, DetailRow, Drawer, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, Notice, PageHeader, Segmented, Select, StatusBadge, Table, Textarea } from '../../components/ui';
import { api } from '../../lib/api';
import { formatDate, formatMoney } from '../../lib/format';
import type { Room } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';
import { useIsSample } from '../../lib/demo';

const ROOM_TYPES = ['Standard', 'Deluxe', 'Suite', 'Family', 'Executive', 'Presidential'];
const HOUSEKEEPING = ['Clean', 'Needs Cleaning', 'In Progress', 'Inspected'];

const RoomsAdminPage: React.FC = () => {
  const { can } = useApp();
  const { data, loading, error, reload } = useApi<Room[]>('/rooms');
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Room | 'new' | null>(null);
  const [booking, setBooking] = useState<string | null>(null);

  const rooms = data || [];
  const filters = ['All', 'Occupied', 'Arriving', 'Departing', 'Vacant', 'Blocked', 'Needs Cleaning'];
  const shown = useMemo(() => rooms.filter(r => filter === 'All' || r.occupancy?.state === filter || (filter === 'Needs Cleaning' && r.housekeepingStatus === 'Needs Cleaning')), [rooms, filter]);
  const room = rooms.find(r => r._id === selected) || null;

  return (
    <>
      <PageHeader eyebrow="Front office" title="Rooms" description="Tonight's status, housekeeping and maintenance for every room."
        actions={can('Admin', 'Manager') && <Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add room</Button>} />
      <div className="mb-4">
        <Segmented value={filter} onChange={setFilter} options={filters.map(f => ({ value: f, label: f, count: data ? rooms.filter(r => f === 'All' || r.occupancy?.state === f || (f === 'Needs Cleaning' && r.housekeepingStatus === 'Needs Cleaning')).length : undefined }))} />
      </div>
      <Card padded={false}>
        {loading ? <LoadingRows rows={8} /> : error ? <ErrorState message={error} onRetry={reload} /> : shown.length === 0 ? (
          <EmptyState icon={<IconBed />} title="No rooms in this view" />
        ) : (
          <Table head={['Room', 'Tonight', 'Housekeeping', 'Maintenance', 'Rate', '']}>
            {shown.map(r => {
              const open = (r.maintenanceRequests || []).filter(m => ['Open', 'In Progress'].includes(m.status)).length;
              return (
                <tr key={r._id} className="cursor-pointer transition hover:bg-ivory-50" onClick={() => setSelected(r._id)}>
                  <td className="table-cell">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-2xl font-semibold text-charcoal-900">{r.roomNumber}</span>
                      <span><p className="font-medium text-charcoal-800">{r.name}</p><p className="text-xs text-charcoal-400">{r.roomType} · sleeps {r.capacity}</p></span>
                    </div>
                  </td>
                  <td className="table-cell"><StatusBadge status={r.occupancy?.state} />{r.occupancy?.guestName && <p className="mt-1 text-xs text-charcoal-500">{r.occupancy.guestName}</p>}</td>
                  <td className="table-cell"><StatusBadge status={r.housekeepingStatus} /></td>
                  <td className="table-cell">{open ? <Badge tone="clay">{open} open</Badge> : <span className="text-xs text-charcoal-300">None</span>}</td>
                  <td className="table-cell whitespace-nowrap tabular-nums">{formatMoney(r.basePricePerNight)}</td>
                  <td className="table-cell text-right"><span className="text-xs font-medium text-forest-700">Open</span></td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {room && <RoomDrawer room={room} onClose={() => setSelected(null)} onChanged={reload} onEdit={() => setEditing(room)} onOpenBooking={setBooking} />}
      {editing && <RoomForm room={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <BookingDrawer bookingId={booking} onClose={() => setBooking(null)} onChanged={reload} />
    </>
  );
};

const RoomDrawer: React.FC<{ room: Room; onClose: () => void; onChanged: () => void; onEdit: () => void; onOpenBooking: (id: string) => void }> = ({ room, onClose, onChanged, onEdit, onOpenBooking }) => {
  const { can } = useApp();
  const sample = useIsSample()(room);
  const { busy, run } = useAction();
  const [issue, setIssue] = useState({ issue: '', priority: 'Medium' });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const act = async (key: string, fn: () => Promise<unknown>, success: string) => { if (await run(key, fn, success)) onChanged(); };

  const report = async (e: React.FormEvent) => {
    e.preventDefault();
    await act('issue', () => api.post(`/rooms/${room._id}/maintenance`, issue), issue.priority === 'High' || issue.priority === 'Urgent' ? 'Issue logged. The room is out of sale until it is fixed.' : 'Issue logged.');
    setIssue({ issue: '', priority: 'Medium' });
  };

  const remove = async () => {
    const ok = await run('delete', () => api.del(`/rooms/${room._id}`), `Room ${room.roomNumber} deleted.`);
    setConfirmDelete(false);
    if (ok) { onChanged(); onClose(); }
  };

  return (
    <Drawer open onClose={onClose} title={`${room.roomNumber} · ${room.name}`} subtitle={<span className="flex gap-2"><StatusBadge status={room.occupancy?.state} /><StatusBadge status={room.housekeepingStatus} /></span>}
      footer={can('Admin', 'Manager') && !sample && <><Button variant="secondary" icon={<IconEdit className="h-4 w-4" />} onClick={onEdit}>Edit room</Button><span className="flex-1" /><Button variant="ghost" icon={<IconTrash className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>Delete</Button></>}>
      <div className="space-y-6">
        {sample && <Notice>This is a <strong className="font-medium">sample room</strong>: its settings, housekeeping flag and maintenance log are protected in the demo. Add a room of your own to try editing, maintenance and deletion; reservations, check-ins and housekeeping tasks work on every room.</Notice>}
        {room.imageUrls?.[0] && <img src={room.imageUrls[0]} alt="" className="aspect-[16/9] w-full rounded-2xl object-cover" />}
        {room.occupancy?.bookingId && (
          <Notice>
            {room.occupancy.state === 'Arriving' ? 'Arriving today: ' : 'In the room: '}<strong className="font-medium">{room.occupancy.guestName}</strong>{room.occupancy.checkOut ? `, leaving ${formatDate(room.occupancy.checkOut)}` : ''}.{' '}
            <button type="button" className="font-medium text-forest-700 underline-offset-2 hover:underline" onClick={() => room.occupancy?.bookingId && onOpenBooking(room.occupancy.bookingId)}>Open reservation</button>
          </Notice>
        )}
        <section className="rounded-2xl border border-ivory-200 bg-white p-5">
          <div className="divide-y divide-ivory-100">
            <DetailRow label="Type">{room.roomType}</DetailRow>
            <DetailRow label="Sleeps">{room.capacity}{room.bedType ? ` · ${room.bedType} bed` : ''}</DetailRow>
            <DetailRow label="Floor / view">{room.floor ?? '—'}{room.view ? ` · ${room.view}` : ''}</DetailRow>
            <DetailRow label="Weekday rate">{formatMoney(room.basePricePerNight)}</DetailRow>
            <DetailRow label="Weekend rate">{formatMoney(room.basePricePerNight * (room.weekendMultiplier || 1))}</DetailRow>
          </div>
        </section>

        <section className="rounded-2xl border border-ivory-200 bg-white p-5">
          <h3 className="font-display text-lg font-semibold">Housekeeping</h3>
          <div className={sample ? 'hidden' : 'mt-3 flex flex-wrap gap-2'}>
            {HOUSEKEEPING.map(h => (
              <Button key={h} size="sm" variant={room.housekeepingStatus === h ? 'primary' : 'secondary'} loading={busy === h} disabled={room.housekeepingStatus === h}
                onClick={() => act(h, () => api.patch(`/rooms/${room._id}/housekeeping`, { housekeepingStatus: h }), `Room ${room.roomNumber} marked ${h.toLowerCase()}.`)}>{h}</Button>
            ))}
          </div>
          <p className="mt-2 text-xs text-charcoal-400">Housekeeping tasks update this automatically.</p>
        </section>

        <section className="rounded-2xl border border-ivory-200 bg-white p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold"><IconWrench className="h-4 w-4 text-brass-500" />Maintenance</h3>
          <ul className="mt-3 divide-y divide-ivory-100">
            {(room.maintenanceRequests || []).length === 0 && <li className="py-2 text-sm text-charcoal-400">No issues reported.</li>}
            {[...(room.maintenanceRequests || [])].reverse().map(m => (
              <li key={m._id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-charcoal-800">{m.issue}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-charcoal-400"><StatusBadge status={m.priority} /><StatusBadge status={m.status} />Reported {formatDate(m.reportedAt)}</p>
                </div>
                <div className={sample ? 'hidden' : 'flex shrink-0 gap-1'}>
                  {m.status === 'Open' && <Button size="sm" variant="ghost" loading={busy === m._id + 'p'} onClick={() => act(m._id + 'p', () => api.patch(`/rooms/${room._id}/maintenance/${m._id}`, { status: 'In Progress' }), 'Marked in progress.')}>Start</Button>}
                  {['Open', 'In Progress'].includes(m.status) && <Button size="sm" variant="secondary" loading={busy === m._id + 'r'} onClick={() => act(m._id + 'r', () => api.patch(`/rooms/${room._id}/maintenance/${m._id}`, { status: 'Resolved' }), 'Resolved. The room goes back on sale after cleaning.')}>Resolve</Button>}
                </div>
              </li>
            ))}
          </ul>
          <form onSubmit={report} className={sample ? 'hidden' : 'mt-4 border-t border-ivory-100 pt-4'}>
            <p className="label">Report an issue</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input required maxLength={300} placeholder="e.g. Shower drains slowly" value={issue.issue} onChange={e => setIssue(i => ({ ...i, issue: e.target.value }))} aria-label="Issue" />
              <Select className="sm:w-36" value={issue.priority} onChange={e => setIssue(i => ({ ...i, priority: e.target.value }))} aria-label="Priority">{['Low', 'Medium', 'High', 'Urgent'].map(p => <option key={p}>{p}</option>)}</Select>
              <Button type="submit" variant="secondary" loading={busy === 'issue'}>Log</Button>
            </div>
            <p className="mt-1.5 text-xs text-charcoal-400">High and urgent issues take the room out of sale until resolved.</p>
          </form>
        </section>
      </div>
      <ConfirmDialog open={confirmDelete} title={`Delete room ${room.roomNumber}?`} danger confirmLabel="Delete room" busy={busy === 'delete'} onCancel={() => setConfirmDelete(false)} onConfirm={remove}
        message="Rooms with current or upcoming reservations cannot be deleted; move those first." />
    </Drawer>
  );
};

const RoomForm: React.FC<{ room: Room | null; onClose: () => void; onSaved: () => void }> = ({ room, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({
    name: room?.name || '', roomNumber: room?.roomNumber || '', roomType: room?.roomType || 'Deluxe', description: room?.description || '',
    basePricePerNight: String(room?.basePricePerNight ?? ''), capacity: String(room?.capacity ?? 2), bedType: room?.bedType || '', view: room?.view || '',
    floor: room?.floor !== undefined ? String(room.floor) : '', amenities: (room?.amenities || []).join(', '), imageUrls: (room?.imageUrls || []).join('\n'),
  });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const body = { ...form, basePricePerNight: Number(form.basePricePerNight), capacity: Number(form.capacity), floor: form.floor === '' ? undefined : Number(form.floor) };
    const saved = await run('save', () => (room ? api.put(`/rooms/${room._id}`, body) : api.post('/rooms', body)), room ? 'Room updated.' : 'Room added.');
    if (saved) onSaved();
  };

  return (
    <Modal open onClose={onClose} title={room ? `Edit room ${room.roomNumber}` : 'Add a room'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="room-form" loading={busy === 'save'}>{room ? 'Save changes' : 'Add room'}</Button></>}>
      <form id="room-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-6">
        <Field label="Number" className="sm:col-span-2"><Input required maxLength={10} value={form.roomNumber} onChange={set('roomNumber')} /></Field>
        <Field label="Name" className="sm:col-span-4"><Input required maxLength={80} value={form.name} onChange={set('name')} /></Field>
        <Field label="Type" className="sm:col-span-2"><Select value={form.roomType} onChange={set('roomType')}>{ROOM_TYPES.map(t => <option key={t}>{t}</option>)}</Select></Field>
        <Field label="Weekday rate (USD)" className="sm:col-span-2"><Input required type="number" min="1" max="20000" step="1" value={form.basePricePerNight} onChange={set('basePricePerNight')} /></Field>
        <Field label="Sleeps" className="sm:col-span-2"><Input required type="number" min="1" max="12" value={form.capacity} onChange={set('capacity')} /></Field>
        <Field label="Bed" optional className="sm:col-span-2"><Input maxLength={40} placeholder="King" value={form.bedType} onChange={set('bedType')} /></Field>
        <Field label="View" optional className="sm:col-span-2"><Input maxLength={40} placeholder="Garden view" value={form.view} onChange={set('view')} /></Field>
        <Field label="Floor" optional className="sm:col-span-2"><Input type="number" min="0" max="100" value={form.floor} onChange={set('floor')} /></Field>
        <Field label="Description" className="sm:col-span-6"><Textarea required rows={3} maxLength={1000} value={form.description} onChange={set('description')} /></Field>
        <Field label="Amenities" optional hint="Separate with commas." className="sm:col-span-6"><Input value={form.amenities} onChange={set('amenities')} placeholder="Rain shower, Espresso machine, Smart TV" /></Field>
        <Field label="Photo URLs" optional hint="One https:// link per line; the first is the cover photo." className="sm:col-span-6"><Textarea rows={2} value={form.imageUrls} onChange={set('imageUrls')} /></Field>
        {error && <Notice tone="warning" className="sm:col-span-6">{error}</Notice>}
      </form>
    </Modal>
  );
};

export default RoomsAdminPage;
