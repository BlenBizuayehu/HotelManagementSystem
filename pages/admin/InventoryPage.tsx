import React, { useState } from 'react';
import { IconBox, IconDownload, IconEdit, IconPlus, IconSearch, IconTrash } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Segmented, StatusBadge, Table } from '../../components/ui';
import { api } from '../../lib/api';
import { useIsSample } from '../../lib/demo';
import { formatDate, formatMoney } from '../../lib/format';
import type { InventoryItem } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';

type Item = InventoryItem & { demoSessionId?: string | null };

const InventoryPage: React.FC = () => {
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<{ items: Item[] }>('/inventory?limit=500&sortBy=name');
  const { busy, run } = useAction();
  const [view, setView] = useState<'all' | 'low'>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [adjusting, setAdjusting] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);

  const items = data?.items || [];
  const needle = search.trim().toLowerCase();
  const rows = items.filter(i => view === 'all' || i.status !== 'In Stock').filter(i => !needle || [i.name, i.category, i.supplier?.name || ''].some(f => f.toLowerCase().includes(needle)));
  const value = items.reduce((s, i) => s + i.stock * (i.pricePerUnit || 0), 0);

  const exportCsv = async () => {
    const csv = await run('csv', () => api.get<string>('/inventory/export'));
    if (typeof csv !== 'string') return;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = `elysian-inventory-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader eyebrow="Back office" title="Inventory" description={data ? `${items.length} items · ${formatMoney(value)} on hand · reorder alerts when stock reaches the threshold.` : 'Linen, amenities, food & beverage and maintenance stock.'}
        actions={<><Button variant="secondary" icon={<IconDownload className="h-4 w-4" />} loading={busy === 'csv'} onClick={exportCsv}>Export CSV</Button><Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>Add item</Button></>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented value={view} onChange={setView} options={[{ value: 'all', label: 'All items', count: data ? items.length : undefined }, { value: 'low', label: 'Reorder', count: data ? items.filter(i => i.status !== 'In Stock').length : undefined }]} />
        <div className="relative w-full sm:w-72">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-300" />
          <Input className="pl-9" placeholder="Item, category or supplier" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search inventory" />
        </div>
      </div>
      <Card padded={false}>
        {loading ? <LoadingRows /> : error ? <ErrorState message={error} onRetry={reload} /> : rows.length === 0 ? <EmptyState icon={<IconBox />} title={view === 'low' ? 'Nothing to reorder' : 'No items'} /> : (
          <Table head={['Item', 'Stock', 'Reorder at', 'Status', 'Unit price', 'Supplier', '']}>
            {rows.map(i => (
              <tr key={i._id}>
                <td className="table-cell"><p className="font-medium text-charcoal-900">{i.name}</p><p className="text-xs text-charcoal-400">{i.category}{i.location ? ` · ${i.location}` : ''}</p></td>
                <td className="table-cell whitespace-nowrap tabular-nums"><span className="font-medium">{i.stock}</span> <span className="text-xs text-charcoal-400">{i.unit}</span></td>
                <td className="table-cell tabular-nums">{i.reorderThreshold}</td>
                <td className="table-cell"><StatusBadge status={i.status} /></td>
                <td className="table-cell tabular-nums">{i.pricePerUnit ? formatMoney(i.pricePerUnit, true) : '—'}</td>
                <td className="table-cell"><p>{i.supplier?.name || '—'}</p>{i.lastRestockDate && <p className="text-xs text-charcoal-400">Restocked {formatDate(i.lastRestockDate)}</p>}</td>
                <td className="table-cell">
                  {isSample(i) ? <Badge tone="muted">Sample</Badge> : (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setAdjusting(i)}>Adjust</Button>
                      <Button size="sm" variant="ghost" aria-label="Edit" icon={<IconEdit className="h-4 w-4" />} onClick={() => setEditing(i)} />
                      <Button size="sm" variant="ghost" aria-label="Delete" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(i)} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {editing && <ItemForm item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {adjusting && <AdjustStock item={adjusting} onClose={() => setAdjusting(null)} onSaved={() => { setAdjusting(null); reload(); }} />}
      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${deleting?.name}?`} danger confirmLabel="Delete" busy={busy === 'del'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting && await run('del', () => api.del(`/inventory/${deleting._id}`), 'Item deleted.')) reload(); setDeleting(null); }} message="The item and its stock level are removed." />
    </>
  );
};

const AdjustStock: React.FC<{ item: Item; onClose: () => void; onSaved: () => void }> = ({ item, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [mode, setMode] = useState<'receive' | 'use'>('receive');
  const [qty, setQty] = useState('');
  const next = Math.max(0, item.stock + (mode === 'receive' ? 1 : -1) * (Number(qty) || 0));
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (await run('save', () => api.patch(`/inventory/${item._id}`, { stock: next }), `${item.name}: ${next} ${item.unit} in stock.`)) onSaved(); };
  return (
    <Modal open onClose={onClose} title={`Adjust ${item.name}`} description={`${item.stock} ${item.unit} in stock now.`} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="adjust-form" loading={busy === 'save'} disabled={!qty}>Save</Button></>}>
      <form id="adjust-form" onSubmit={submit} className="space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'receive', label: 'Delivery received' }, { value: 'use', label: 'Used / issued' }]} />
        <Field label={`Quantity (${item.unit})`} hint={`New stock level: ${next}`}><Input type="number" min="1" max="100000" required value={qty} onChange={e => setQty(e.target.value)} /></Field>
      </form>
    </Modal>
  );
};

const ItemForm: React.FC<{ item: Item | null; onClose: () => void; onSaved: () => void }> = ({ item, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ name: item?.name || '', category: item?.category || 'Amenities', unit: item?.unit || 'pieces', stock: String(item?.stock ?? 0), reorderThreshold: String(item?.reorderThreshold ?? 10), pricePerUnit: String(item?.pricePerUnit ?? ''), location: item?.location || '', supplierName: item?.supplier?.name || '', supplierEmail: item?.supplier?.email || '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { name: form.name, category: form.category, unit: form.unit, stock: Number(form.stock), reorderThreshold: Number(form.reorderThreshold), pricePerUnit: form.pricePerUnit ? Number(form.pricePerUnit) : undefined, location: form.location, supplier: { name: form.supplierName, email: form.supplierEmail } };
    if (await run('save', () => (item ? api.patch(`/inventory/${item._id}`, body) : api.post('/inventory', body)), item ? 'Item updated.' : 'Item added.')) onSaved();
  };
  return (
    <Modal open onClose={onClose} title={item ? 'Edit item' : 'Add an item'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="item-form" loading={busy === 'save'}>Save</Button></>}>
      <form id="item-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2"><Input required maxLength={80} value={form.name} onChange={set('name')} /></Field>
        <Field label="Category"><Input required list="inv-categories" maxLength={40} value={form.category} onChange={set('category')} /></Field>
        <datalist id="inv-categories">{['Linen', 'Amenities', 'Food & Beverage', 'Cleaning', 'Maintenance'].map(c => <option key={c} value={c} />)}</datalist>
        <Field label="Unit"><Input required maxLength={20} value={form.unit} onChange={set('unit')} /></Field>
        <Field label="In stock"><Input required type="number" min="0" value={form.stock} onChange={set('stock')} /></Field>
        <Field label="Reorder at"><Input required type="number" min="0" value={form.reorderThreshold} onChange={set('reorderThreshold')} /></Field>
        <Field label="Unit price (USD)" optional><Input type="number" min="0" step="0.01" value={form.pricePerUnit} onChange={set('pricePerUnit')} /></Field>
        <Field label="Location" optional><Input maxLength={40} value={form.location} onChange={set('location')} /></Field>
        <Field label="Supplier" optional><Input maxLength={80} value={form.supplierName} onChange={set('supplierName')} /></Field>
        <Field label="Supplier email" optional><Input type="email" value={form.supplierEmail} onChange={set('supplierEmail')} /></Field>
      </form>
    </Modal>
  );
};

export default InventoryPage;
