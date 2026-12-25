import React from 'react';
import { formatMoney, pluralize } from '../../lib/format';
import { href } from '../../lib/router';
import type { Room } from '../../lib/types';
import { IconArrowRight, IconUsers } from '../icons';

export const FALLBACK_ROOM_IMAGE = 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?q=80&w=1400&auto=format&fit=crop';

export const RoomCard: React.FC<{ room: Room; query?: string }> = ({ room, query }) => {
  const priced = room.stayTotal !== undefined && room.nights;
  return (
    <a href={href(`/rooms/${room._id}${query ? `?${query}` : ''}`)} className="group flex flex-col overflow-hidden rounded-2xl border border-ivory-200 bg-white shadow-soft transition duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <div className="relative aspect-[4/3] overflow-hidden bg-ivory-200">
        <img src={room.imageUrls?.[0] || FALLBACK_ROOM_IMAGE} alt={room.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" />
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-eyebrow text-charcoal-700 backdrop-blur">{room.roomType}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="font-display text-2xl font-semibold leading-tight text-charcoal-900">{room.name}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-charcoal-500">{room.description}</p>
        <div className="mb-6 mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-charcoal-500">
          <span className="inline-flex items-center gap-1.5"><IconUsers className="h-4 w-4 text-brass-500" />Up to {room.capacity}</span>
          {room.bedType && <span>{room.bedType} bed</span>}
          {room.view && <span>{room.view}</span>}
        </div>
        <div className="mt-auto flex items-end justify-between border-t border-ivory-200 pt-5">
          <div>
            {priced ? (
              <>
                <p className="font-display text-2xl font-semibold text-charcoal-900">{formatMoney(room.stayTotal)}</p>
                <p className="text-xs text-charcoal-400">{pluralize(room.nights!, 'night')} · before tax</p>
              </>
            ) : (
              <>
                <p className="text-xs text-charcoal-400">From</p>
                <p className="font-display text-2xl font-semibold text-charcoal-900">{formatMoney(room.basePricePerNight)}<span className="ml-1 font-sans text-xs font-normal text-charcoal-400">/ night</span></p>
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-forest-700 transition group-hover:gap-2.5">{priced ? 'Reserve' : 'View room'} <IconArrowRight className="h-4 w-4" /></span>
        </div>
      </div>
    </a>
  );
};
