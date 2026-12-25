import React, { useState } from 'react';
import { addDaysIso, nightsBetween, todayIso } from '../../lib/format';
import { navigate } from '../../lib/router';
import { IconSearch } from '../icons';
import { Button, cx } from '../ui';

export interface Stay { checkIn: string; checkOut: string; guests: number }

export const defaultStay = (): Stay => ({ checkIn: addDaysIso(todayIso(), 1), checkOut: addDaysIso(todayIso(), 3), guests: 2 });

export const validateStay = (stay: Stay): string | null => {
  if (!stay.checkIn || !stay.checkOut) return 'Choose your arrival and departure dates.';
  if (stay.checkIn < todayIso()) return 'Arrival cannot be in the past.';
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  if (nights < 1) return 'Departure must be after arrival.';
  if (nights > 30) return 'Stays can be booked for up to 30 nights.';
  return null;
};

export const stayQuery = (stay: Stay) => `in=${stay.checkIn}&out=${stay.checkOut}&guests=${stay.guests}`;

// Arrival, departure and guests; on submit goes to the rooms page with live availability.
export const StayPicker: React.FC<{ initial?: Partial<Stay>; onSearch?: (stay: Stay) => void; variant?: 'hero' | 'bar'; submitLabel?: string }> = ({ initial, onSearch, variant = 'bar', submitLabel = 'Check availability' }) => {
  const [stay, setStay] = useState<Stay>({ ...defaultStay(), ...initial });
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validateStay(stay);
    setError(problem);
    if (problem) return;
    if (onSearch) onSearch(stay);
    else navigate(`/rooms?${stayQuery(stay)}`);
  };

  const setCheckIn = (checkIn: string) => setStay(s => ({ ...s, checkIn, checkOut: s.checkOut <= checkIn ? addDaysIso(checkIn, 1) : s.checkOut }));
  const label = 'block text-[10px] font-semibold uppercase tracking-eyebrow text-charcoal-400';
  const input = 'mt-1 w-full border-0 bg-transparent p-0 text-[15px] font-medium text-charcoal-900 focus:outline-none focus:ring-0';

  return (
    <form onSubmit={submit} className={cx('w-full', variant === 'hero' ? 'rounded-2xl bg-white/95 p-2 shadow-lift backdrop-blur' : 'rounded-2xl border border-ivory-200 bg-white p-2 shadow-soft')}>
      <div className="grid grid-cols-2 gap-1 md:grid-cols-[1fr_1fr_0.8fr_auto]">
        <div className="rounded-xl px-4 py-2.5 transition focus-within:bg-ivory-100/70 hover:bg-ivory-50">
          <label htmlFor="stay-in" className={label}>Arrival</label>
          <input id="stay-in" type="date" className={input} min={todayIso()} value={stay.checkIn} onChange={e => setCheckIn(e.target.value)} required />
        </div>
        <div className="rounded-xl px-4 py-2.5 transition focus-within:bg-ivory-100/70 hover:bg-ivory-50">
          <label htmlFor="stay-out" className={label}>Departure</label>
          <input id="stay-out" type="date" className={input} min={addDaysIso(stay.checkIn || todayIso(), 1)} value={stay.checkOut} onChange={e => setStay(s => ({ ...s, checkOut: e.target.value }))} required />
        </div>
        <div className="rounded-xl px-4 py-2.5 transition focus-within:bg-ivory-100/70 hover:bg-ivory-50">
          <label htmlFor="stay-guests" className={label}>Guests</label>
          <select id="stay-guests" className={input} value={stay.guests} onChange={e => setStay(s => ({ ...s, guests: Number(e.target.value) }))}>
            {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} {n === 1 ? 'guest' : 'guests'}</option>)}
          </select>
        </div>
        <Button type="submit" size="lg" className="h-auto min-h-[56px] rounded-xl" icon={<IconSearch className="h-4 w-4" />}>{submitLabel}</Button>
      </div>
      {error && <p role="alert" className="px-4 pb-2 pt-1 text-xs text-clay-600">{error}</p>}
    </form>
  );
};
