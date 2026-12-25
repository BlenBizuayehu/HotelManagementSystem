import React, { useMemo, useState } from 'react';
import { ColumnChart } from '../../components/admin/ColumnChart';
import { Card, ErrorState, Field, Input, PageHeader, SectionTitle, Segmented, Skeleton, StatCard, Table } from '../../components/ui';
import { qs } from '../../lib/api';
import { addDaysIso, formatMoney, formatShortDate, todayIso } from '../../lib/format';
import { useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

interface Occupancy { totalRooms: number; averageOccupancy: number; occupancyByDay: Record<string, { occupied: number; occupancyRate: string | number }>; totalBookings: number }
interface Revenue { totalRevenue: number; totalRoomRevenue: number; totalServiceRevenue: number; totalBookings: number; revenueByPeriod: Record<string, { totalRevenue: number; bookings: number }>; revenueByRoomType: Record<string, { revenue: number; bookings: number }> }
interface ServiceUsage { totalBookings: number; totalRevenue: number; usageByService: Record<string, { bookings: number; revenue: number; category: string }> }
interface StaffPerformance { performanceData: Array<{ employeeId: string; name: string; department: string; totalTasks: number; avgDuration: number; performanceRating: number }> }
interface InventoryReport { totalItems: number; totalValue: number; lowStockItems: Array<{ name: string; category: string; stock: number; reorderThreshold: number; status: string }>; consumptionByCategory: Record<string, { items: number; totalValue: number; lowStockCount: number }> }

function entries<T>(o: Record<string, T> | null | undefined): Array<[string, T]> { return o ? (Object.entries(o) as Array<[string, T]>) : []; }

const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'custom', label: 'Custom' }];

const ReportsPage: React.FC = () => {
  const { can } = useApp();
  const [range, setRange] = useState('30');
  const [custom, setCustom] = useState({ from: addDaysIso(todayIso(), -30), to: todayIso() });
  const from = range === 'custom' ? custom.from : addDaysIso(todayIso(), -Number(range) + 1);
  const to = range === 'custom' ? custom.to : todayIso();
  const params = qs({ startDate: from, endDate: addDaysIso(to, 1) });

  const occupancy = useApi<Occupancy>(`/reports/occupancy${params}`);
  const revenue = useApi<Revenue>(`/reports/revenue${params}&groupBy=day`);
  const services = useApi<ServiceUsage>(`/reports/service-usage${params}`);
  const staff = useApi<StaffPerformance>(`/reports/staff-performance${params}`);
  const inventory = useApi<InventoryReport>(can('Admin') ? '/reports/inventory' : null);

  const occupancySeries = useMemo(() => entries<Occupancy['occupancyByDay'][string]>(occupancy.data?.occupancyByDay).map(([day, d]) => ({ label: formatShortDate(day), value: Number(d.occupancyRate), detail: `${d.occupied} rooms` })), [occupancy.data]);
  const revenueSeries = useMemo(() => {
    const days: Array<{ label: string; value: number; detail: string }> = [];
    for (let d = from; d <= to; d = addDaysIso(d, 1)) {
      const entry = revenue.data?.revenueByPeriod?.[d];
      days.push({ label: formatShortDate(d), value: Math.round(entry?.totalRevenue || 0), detail: `${entry?.bookings || 0} check-outs` });
    }
    return days;
  }, [revenue.data, from, to]);

  return (
    <>
      <PageHeader eyebrow="Back office" title="Reports" description="Occupancy, revenue and service figures for the period you choose. Revenue counts completed stays on their check-out day." />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <Segmented value={range} onChange={setRange} options={RANGES} />
        {range === 'custom' && (
          <div className="flex gap-2">
            <Field label="From"><Input type="date" value={custom.from} max={custom.to} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} /></Field>
            <Field label="To"><Input type="date" value={custom.to} min={custom.from} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} /></Field>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {revenue.loading || occupancy.loading ? [0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[132px] rounded-2xl" />) : (
          <>
            <StatCard label="Revenue" value={formatMoney(revenue.data?.totalRevenue)} detail={`${revenue.data?.totalBookings ?? 0} completed stays`} />
            <StatCard label="Rooms" value={formatMoney(revenue.data?.totalRoomRevenue)} detail="Room nights, before tax" />
            <StatCard label="Extras" value={formatMoney(revenue.data?.totalServiceRevenue)} detail="Dining, minibar, services" />
            <StatCard label="Avg. occupancy" value={`${Math.round(occupancy.data?.averageOccupancy || 0)}%`} detail={`${occupancy.data?.totalRooms ?? 0} rooms`} />
          </>
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <SectionTitle title="Occupancy by night" subtitle="Share of rooms occupied each night" />
          {occupancy.loading ? <Skeleton className="h-52" /> : occupancy.error ? <ErrorState message={occupancy.error} onRetry={occupancy.reload} />
            : <ColumnChart data={occupancySeries} format={v => `${Math.round(v)}%`} maxValue={100} caption="Occupancy rate per night" />}
        </Card>
        <Card>
          <SectionTitle title="Revenue by check-out day" subtitle="Completed stays, including extras and tax" />
          {revenue.loading ? <Skeleton className="h-52" /> : revenue.error ? <ErrorState message={revenue.error} onRetry={revenue.reload} />
            : <ColumnChart data={revenueSeries} format={v => formatMoney(v)} caption="Revenue per day" />}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card padded={false}>
          <div className="px-6 pt-5"><SectionTitle title="Revenue by room type" /></div>
          <Table head={['Room type', 'Stays', 'Revenue']}>
            {entries<Revenue['revenueByRoomType'][string]>(revenue.data?.revenueByRoomType).sort((a, b) => b[1].revenue - a[1].revenue).map(([type, r]) => (
              <tr key={type}><td className="table-cell">{type}</td><td className="table-cell tabular-nums">{r.bookings}</td><td className="table-cell tabular-nums">{formatMoney(r.revenue)}</td></tr>
            ))}
            {revenue.data && Object.keys(revenue.data.revenueByRoomType).length === 0 && <tr><td className="table-cell text-charcoal-400" colSpan={3}>No completed stays in this period.</td></tr>}
          </Table>
        </Card>
        <Card padded={false}>
          <div className="px-6 pt-5"><SectionTitle title="Services" subtitle={services.data ? `${services.data.totalBookings} appointments · ${formatMoney(services.data.totalRevenue)}` : undefined} /></div>
          {services.error ? <ErrorState message={services.error} onRetry={services.reload} /> : (
            <Table head={['Service', 'Category', 'Bookings', 'Revenue']}>
              {entries<ServiceUsage['usageByService'][string]>(services.data?.usageByService).sort((a, b) => b[1].revenue - a[1].revenue).map(([name, u]) => (
                <tr key={name}><td className="table-cell">{name}</td><td className="table-cell text-charcoal-500">{u.category}</td><td className="table-cell tabular-nums">{u.bookings}</td><td className="table-cell tabular-nums">{formatMoney(u.revenue)}</td></tr>
              ))}
              {services.data && Object.keys(services.data.usageByService).length === 0 && <tr><td className="table-cell text-charcoal-400" colSpan={4}>No appointments in this period.</td></tr>}
            </Table>
          )}
        </Card>
        <Card padded={false}>
          <div className="px-6 pt-5"><SectionTitle title="Housekeeping performance" subtitle="Completed tasks in the period" /></div>
          {staff.error ? <ErrorState message={staff.error} onRetry={staff.reload} /> : (
            <Table head={['Employee', 'Department', 'Tasks', 'Avg. minutes', 'Rating']}>
              {(staff.data?.performanceData || []).sort((a, b) => b.totalTasks - a.totalTasks).map(p => (
                <tr key={p.employeeId}><td className="table-cell">{p.name}</td><td className="table-cell text-charcoal-500">{p.department}</td><td className="table-cell tabular-nums">{p.totalTasks}</td><td className="table-cell tabular-nums">{p.avgDuration || '—'}</td><td className="table-cell tabular-nums">{p.performanceRating ? p.performanceRating.toFixed(1) : '—'}</td></tr>
              ))}
            </Table>
          )}
        </Card>
        {can('Admin') && (
          <Card padded={false}>
            <div className="px-6 pt-5"><SectionTitle title="Stock value" subtitle={inventory.data ? `${inventory.data.totalItems} items · ${formatMoney(inventory.data.totalValue)} on hand` : undefined} /></div>
            {inventory.error ? <ErrorState message={inventory.error} onRetry={inventory.reload} /> : (
              <Table head={['Category', 'Items', 'Value', 'Low']}>
                {entries<InventoryReport['consumptionByCategory'][string]>(inventory.data?.consumptionByCategory).map(([cat, c]) => (
                  <tr key={cat}><td className="table-cell">{cat}</td><td className="table-cell tabular-nums">{c.items}</td><td className="table-cell tabular-nums">{formatMoney(c.totalValue)}</td><td className="table-cell tabular-nums">{c.lowStockCount || '—'}</td></tr>
                ))}
              </Table>
            )}
          </Card>
        )}
      </div>
    </>
  );
};

export default ReportsPage;
