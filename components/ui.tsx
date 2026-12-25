// The Elysian UI kit: quiet, warm and consistent across the public site and the back office.
import React, { useEffect, useId, useRef } from 'react';
import { IconAlert, IconClose, IconStar } from './icons';

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');
export { cx };

// ---------- Buttons ----------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'brass' | 'danger' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-forest-800 text-ivory-50 hover:bg-forest-700 shadow-sm',
  brass: 'bg-brass-500 text-white hover:bg-brass-600 shadow-sm',
  secondary: 'bg-white text-charcoal-800 border border-ivory-300 hover:border-charcoal-300 hover:bg-ivory-50 shadow-sm',
  ghost: 'text-charcoal-600 hover:bg-ivory-200/60 hover:text-charcoal-900',
  danger: 'bg-white text-clay-600 border border-clay-100 hover:bg-clay-50 shadow-sm',
  link: 'text-forest-700 underline-offset-4 hover:underline px-0',
};
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, type = 'button', ...rest }) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={cx(
      'inline-flex shrink-0 items-center justify-center rounded-lg font-medium tracking-wide transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
      VARIANTS[variant], variant !== 'link' && SIZES[size], className,
    )}
    {...rest}
  >
    {loading ? <Spinner className="h-4 w-4" /> : icon}
    {children}
  </button>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({ label, className, children, ...rest }) => (
  <button type="button" aria-label={label} title={label} className={cx('inline-flex h-9 w-9 items-center justify-center rounded-lg text-charcoal-500 transition hover:bg-ivory-200/70 hover:text-charcoal-900', className)} {...rest}>
    {children}
  </button>
);

export const Spinner: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg className={cx('animate-spin', className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

// ---------- Surfaces ----------
export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { padded?: boolean }> = ({ padded = true, className, children, ...rest }) => (
  <div className={cx('rounded-2xl border border-ivory-200 bg-white shadow-soft', padded && 'p-5 sm:p-6', className)} {...rest}>{children}</div>
);

export const SectionTitle: React.FC<{ title: string; action?: React.ReactNode; subtitle?: string }> = ({ title, subtitle, action }) => (
  <div className="mb-4 flex items-end justify-between gap-4">
    <div>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      {subtitle && <p className="mt-0.5 text-sm text-charcoal-500">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const PageHeader: React.FC<{ eyebrow?: string; title: string; description?: string; actions?: React.ReactNode }> = ({ eyebrow, title, description, actions }) => (
  <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      <h1 className="font-display text-3xl font-semibold leading-tight sm:text-4xl">{title}</h1>
      {description && <p className="mt-2 max-w-2xl text-sm text-charcoal-500">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

// ---------- Badges ----------
export type Tone = 'neutral' | 'forest' | 'brass' | 'clay' | 'amber' | 'sky' | 'muted';
const TONES: Record<Tone, string> = {
  neutral: 'bg-ivory-100 text-charcoal-700 ring-ivory-300',
  forest: 'bg-forest-50 text-forest-700 ring-forest-100',
  brass: 'bg-brass-50 text-brass-700 ring-brass-100',
  clay: 'bg-clay-50 text-clay-600 ring-clay-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  sky: 'bg-[#EEF2F6] text-[#3C5266] ring-[#DCE3EA]',
  muted: 'bg-white text-charcoal-400 ring-ivory-300',
};

export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; className?: string; dot?: boolean }> = ({ tone = 'neutral', children, className, dot }) => (
  <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset', TONES[tone], className)}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
    {children}
  </span>
);

const STATUS_TONES: Record<string, Tone> = {
  // bookings
  Pending: 'amber', Confirmed: 'sky', 'Checked In': 'forest', 'Checked Out': 'muted', Cancelled: 'clay', 'No Show': 'clay',
  // payments
  Paid: 'forest', Partial: 'amber', Refunded: 'muted',
  // housekeeping
  'In Progress': 'sky', Completed: 'forest', Inspected: 'forest', Failed: 'clay', Clean: 'forest', 'Needs Cleaning': 'amber',
  // rooms / occupancy
  Occupied: 'forest', Departing: 'brass', Arriving: 'sky', Vacant: 'neutral', Blocked: 'clay', Available: 'forest', Reserved: 'sky',
  'Under Maintenance': 'clay', 'Out of Order': 'clay', Cleaning: 'amber',
  // stock / staff / services
  'In Stock': 'forest', 'Low Stock': 'amber', 'Out of Stock': 'clay', Active: 'forest', 'On Leave': 'amber', Terminated: 'muted',
  Upcoming: 'sky', 'No-Show': 'clay', Open: 'amber', Resolved: 'forest', Closed: 'muted',
  // priorities
  Low: 'muted', Medium: 'neutral', High: 'amber', Urgent: 'clay',
};

export const StatusBadge: React.FC<{ status?: string; className?: string }> = ({ status, className }) =>
  status ? <Badge tone={STATUS_TONES[status] || 'neutral'} dot className={className}>{status}</Badge> : null;

// ---------- Form fields ----------
export const Field: React.FC<{ label: string; hint?: string; error?: string; children: React.ReactElement<any>; className?: string; optional?: boolean }> = ({ label, hint, error, children, className, optional }) => {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={children.props.id || id} className="label">
        {label}{optional && <span className="ml-1 normal-case tracking-normal text-charcoal-300">(optional)</span>}
      </label>
      {React.cloneElement(children, { id: children.props.id || id, 'aria-invalid': Boolean(error) || undefined })}
      {error ? <p className="mt-1.5 text-xs text-clay-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-charcoal-400">{hint}</p> : null}
    </div>
  );
};

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...rest }, ref) => (
  <input ref={ref} className={cx('field', className)} {...rest} />
));
Input.displayName = 'Input';

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className, children, ...rest }) => (
  <select className={cx('field appearance-none bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-9', className)}
    style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238E887E' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")" }}
    {...rest}>
    {children}
  </select>
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, rows = 3, ...rest }) => (
  <textarea rows={rows} className={cx('field resize-y', className)} {...rest} />
);

export const Segmented = <T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string; count?: number }> }) => (
  <div className="inline-flex flex-wrap gap-1 rounded-xl border border-ivory-200 bg-ivory-100/70 p-1">
    {options.map(o => (
      <button key={o.value} type="button" onClick={() => onChange(o.value)}
        className={cx('rounded-lg px-3 py-1.5 text-xs font-medium transition', value === o.value ? 'bg-white text-charcoal-900 shadow-sm' : 'text-charcoal-500 hover:text-charcoal-800')}>
        {o.label}{o.count !== undefined && <span className={cx('ml-1.5 tabular-nums', value === o.value ? 'text-brass-600' : 'text-charcoal-300')}>{o.count}</span>}
      </button>
    ))}
  </div>
);

// ---------- Overlays ----------
const useEscape = (open: boolean, onClose: () => void) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
};

export const Modal: React.FC<{ open: boolean; onClose: () => void; title: string; description?: string; children: React.ReactNode; footer?: React.ReactNode; size?: 'sm' | 'md' | 'lg' }> = ({ open, onClose, title, description, children, footer, size = 'md' }) => {
  useEscape(open, onClose);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) panel.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')?.focus(); }, [open]);
  if (!open) return null;
  const width = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl';
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal-900/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-lift animate-fade-up sm:rounded-2xl', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-ivory-200 px-6 py-5">
          <div>
            <h2 className="font-display text-2xl font-semibold">{title}</h2>
            {description && <p className="mt-1 text-sm text-charcoal-500">{description}</p>}
          </div>
          <IconButton label="Close" onClick={onClose} data-close><IconClose /></IconButton>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-ivory-200 bg-ivory-50/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
};

export const Drawer: React.FC<{ open: boolean; onClose: () => void; title: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }> = ({ open, onClose, title, subtitle, children, footer }) => {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-charcoal-900/30 backdrop-blur-[1px]" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" className="flex h-full w-full max-w-xl flex-col bg-ivory-50 shadow-lift animate-slide-in">
        <div className="flex items-start justify-between gap-4 border-b border-ivory-200 bg-white px-6 py-5">
          <div className="min-w-0">
            <div className="font-display text-2xl font-semibold leading-tight">{title}</div>
            {subtitle && <div className="mt-1 text-sm text-charcoal-500">{subtitle}</div>}
          </div>
          <IconButton label="Close" onClick={onClose}><IconClose /></IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="flex flex-wrap gap-2 border-t border-ivory-200 bg-white px-6 py-4">{footer}</div>}
      </aside>
    </div>
  );
};

export const ConfirmDialog: React.FC<{ open: boolean; title: string; message: React.ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void }> = ({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }) => (
  <Modal open={open} onClose={onCancel} title={title} size="sm"
    footer={<><Button variant="secondary" onClick={onCancel}>Keep as is</Button><Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Button></>}>
    <div className="text-sm leading-relaxed text-charcoal-600">{message}</div>
  </Modal>
);

// ---------- States ----------
export const Skeleton: React.FC<{ className?: string }> = ({ className }) => <div className={cx('animate-pulse rounded-lg bg-ivory-200/70', className)} />;

export const LoadingRows: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-3 p-5">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
);

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; message?: string; action?: React.ReactNode }> = ({ icon, title, message, action }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    {icon && <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-ivory-100 text-brass-500">{icon}</div>}
    <p className="font-display text-xl font-semibold text-charcoal-800">{title}</p>
    {message && <p className="mt-1.5 max-w-sm text-sm text-charcoal-500">{message}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-clay-50 text-clay-500"><IconAlert /></div>
    <p className="text-sm text-charcoal-700">{message}</p>
    {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
  </div>
);

export const Notice: React.FC<{ tone?: 'info' | 'warning' | 'success'; children: React.ReactNode; className?: string }> = ({ tone = 'info', children, className }) => (
  <div className={cx('rounded-xl border px-4 py-3 text-sm leading-relaxed',
    tone === 'warning' ? 'border-amber-100 bg-amber-50 text-amber-600' : tone === 'success' ? 'border-forest-100 bg-forest-50 text-forest-700' : 'border-ivory-300 bg-ivory-100/70 text-charcoal-600', className)}>
    {children}
  </div>
);

// ---------- Data display ----------
export const StatCard: React.FC<{ label: string; value: React.ReactNode; detail?: React.ReactNode; icon?: React.ReactNode; onClick?: () => void }> = ({ label, value, detail, icon, onClick }) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cx('group flex w-full flex-col rounded-2xl border border-ivory-200 bg-white p-5 text-left shadow-soft transition', onClick && 'hover:border-brass-300 hover:shadow-lift')}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-charcoal-400">{label}</span>
        {icon && <span className="text-brass-500">{icon}</span>}
      </div>
      <span className="mt-3 font-display text-4xl font-semibold leading-none text-charcoal-900 tabular-nums">{value}</span>
      {detail && <span className="mt-2 text-xs text-charcoal-500">{detail}</span>}
    </Tag>
  );
};

export const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start justify-between gap-4 py-2 text-sm">
    <span className="text-charcoal-400">{label}</span>
    <span className="text-right font-medium text-charcoal-800">{children}</span>
  </div>
);

export const Stars: React.FC<{ rating: number; className?: string }> = ({ rating, className = 'h-4 w-4' }) => (
  <span className="inline-flex gap-0.5 text-brass-500" aria-label={`${rating} out of 5`}>
    {[1, 2, 3, 4, 5].map(i => <IconStar key={i} className={className} fill={i <= Math.round(rating) ? 'currentColor' : 'none'} />)}
  </span>
);

export const Avatar: React.FC<{ name: string; className?: string }> = ({ name, className }) => {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
  return <span className={cx('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest-50 text-xs font-semibold text-forest-700 ring-1 ring-forest-100', className)}>{initials || '?'}</span>;
};

export const Table: React.FC<{ head: React.ReactNode[]; children: React.ReactNode; className?: string }> = ({ head, children, className }) => (
  <div className={cx('overflow-x-auto', className)}>
    <table className="min-w-full divide-y divide-ivory-200">
      <thead className="bg-ivory-50/70"><tr>{head.map((h, i) => <th key={i} className="table-head whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-ivory-100">{children}</tbody>
    </table>
  </div>
);
