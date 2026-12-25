// Single-series column chart: one hue (forest), hairline grid, 4px rounded caps, hover tooltip
// and a table view so no value depends on reading the bars.
import React, { useState } from 'react';
import { cx } from '../ui';

export interface Column { label: string; value: number; detail?: string }

const niceMax = (max: number) => {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find(s => s * pow >= max / 1) || 10;
  return step * pow;
};

export const ColumnChart: React.FC<{ data: Column[]; format?: (v: number) => string; height?: number; caption: string; maxValue?: number }> = ({ data, format = v => String(v), height = 200, caption, maxValue }) => {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = maxValue ?? niceMax(Math.max(0, ...data.map(d => d.value)));
  const ticks = [max, max / 2, 0];
  const labelEvery = data.length > 16 ? Math.ceil(data.length / 8) : data.length > 10 ? 2 : 1;

  return (
    <figure>
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setTable(t => !t)} className="text-xs font-medium text-charcoal-400 hover:text-charcoal-700" aria-pressed={table}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
      {table ? (
        <div className="max-h-[260px] overflow-y-auto rounded-xl border border-ivory-200">
          <table className="min-w-full text-sm">
            <caption className="sr-only">{caption}</caption>
            <tbody className="divide-y divide-ivory-100">
              {data.map(d => <tr key={d.label}><td className="px-4 py-2 text-charcoal-500">{d.label}</td><td className="px-4 py-2 text-right font-medium tabular-nums text-charcoal-800">{format(d.value)}</td></tr>)}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-3" role="img" aria-label={caption}>
          <div className="relative flex flex-col justify-between text-right text-[11px] tabular-nums text-charcoal-400" style={{ height }}>
            {ticks.map(t => <span key={t}>{format(t)}</span>)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="relative" style={{ height }}>
              {ticks.map((t, i) => <div key={t} className="absolute inset-x-0 border-t border-ivory-200" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} />)}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {data.map((d, i) => (
                  <div key={d.label} className="relative flex h-full flex-1 items-end justify-center"
                    onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
                    aria-label={`${d.label}: ${format(d.value)}`}>
                    <div className={cx('w-full max-w-[24px] rounded-t transition-colors', hover === i ? 'bg-brass-500' : 'bg-forest-600')}
                      style={{ height: `${Math.max(d.value > 0 ? 2 : 0, (d.value / max) * 100)}%` }} />
                    {hover === i && (
                      <div className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-charcoal-900 px-3 py-2 text-xs text-ivory-50 shadow-lift">
                        <p className="font-medium">{d.label}</p>
                        <p className="tabular-nums text-ivory-200">{format(d.value)}{d.detail ? ` · ${d.detail}` : ''}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-2 flex gap-[2px]">
              {data.map((d, i) => <span key={d.label} className="flex-1 truncate text-center text-[10px] text-charcoal-400">{i % labelEvery === 0 ? d.label : ''}</span>)}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
};
