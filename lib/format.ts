// Formatting helpers. Stay dates are calendar days on the server (UTC), so they are shown in UTC
// to avoid moving an arrival to the previous day for visitors west of Greenwich.

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const money2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

export const formatMoney = (value: number | undefined | null, exact = false) =>
  (exact ? money2 : money).format(Number(value) || 0);

export const DAY_MS = 86_400_000;

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);
export const todayIso = () => isoDay(new Date());
export const addDaysIso = (iso: string, days: number) => isoDay(new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS));
export const dayOf = (value: string | Date) => isoDay(new Date(value));

export const nightsBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

export const formatDate = (value?: string | Date | null, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  value ? new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts }) : '—';

export const formatShortDate = (value?: string | Date | null) => formatDate(value, { day: 'numeric', month: 'short' });

export const formatDayName = (value?: string | Date | null) => formatDate(value, { weekday: 'short', day: 'numeric', month: 'short' });

// Local wall-clock time for events such as "checked in at".
export const formatDateTime = (value?: string | Date | null) =>
  value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('') || '?';

export const pluralize = (n: number, word: string, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`;

export const roomIdOf = (room: unknown): string | undefined =>
  !room ? undefined : typeof room === 'string' ? room : (room as { _id?: string })._id;
