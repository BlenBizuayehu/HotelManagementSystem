import React from 'react';
import { IconBed } from '../../components/icons';
import { RoomCard } from '../../components/site/RoomCard';
import { PublicLayout } from '../../components/site/SiteChrome';
import { StayPicker, stayQuery, validateStay, type Stay } from '../../components/site/StayPicker';
import { Button, EmptyState, ErrorState, Segmented, Skeleton } from '../../components/ui';
import { qs } from '../../lib/api';
import { formatShortDate, nightsBetween, pluralize } from '../../lib/format';
import { navigate, useRoute } from '../../lib/router';
import type { Room } from '../../lib/types';
import { useApi } from '../../lib/useApi';

const RoomsPage: React.FC = () => {
  const { query } = useRoute();
  const stay: Stay | null = query.get('in') && query.get('out')
    ? { checkIn: query.get('in')!, checkOut: query.get('out')!, guests: Number(query.get('guests')) || 2 }
    : null;
  const stayError = stay ? validateStay(stay) : null;
  const searching = Boolean(stay && !stayError);
  const [type, setType] = React.useState('All');

  const path = searching
    ? `/rooms/available${qs({ checkInDate: stay!.checkIn, checkOutDate: stay!.checkOut, guests: stay!.guests })}`
    : '/rooms';
  const { data, loading, error, reload } = useApi<Room[]>(path);

  const rooms = (data || []).filter(r => r.isBookable !== false);
  const types: string[] = ['All', ...Array.from(new Set<string>(rooms.map(r => r.roomType)))];
  const shown = type === 'All' ? rooms : rooms.filter(r => r.roomType === type);

  return (
    <PublicLayout>
      <section className="border-b border-ivory-200 bg-ivory-100/60">
        <div className="mx-auto max-w-7xl px-5 pb-10 pt-14 sm:px-8">
          <p className="eyebrow">Rooms & suites</p>
          <h1 className="mt-3 font-display text-5xl font-medium">{searching ? 'Available for your stay' : 'Every room, considered'}</h1>
          <p className="mt-3 max-w-2xl text-charcoal-500">
            {searching
              ? `${formatShortDate(stay!.checkIn)} – ${formatShortDate(stay!.checkOut)} · ${pluralize(nightsBetween(stay!.checkIn, stay!.checkOut), 'night')} · ${pluralize(stay!.guests, 'guest')}. Prices include weekend rates; tax is added at checkout.`
              : 'Choose your dates to see live availability and the exact price of your stay.'}
          </p>
          <div className="mt-8 max-w-4xl">
            <StayPicker key={path} initial={stay || undefined} submitLabel={searching ? 'Update' : 'Check availability'} onSearch={s => navigate(`/rooms?${stayQuery(s)}`)} />
          </div>
          {stayError && <p className="mt-3 text-sm text-clay-600">{stayError}</p>}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        {types.length > 2 && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <Segmented value={type} onChange={setType} options={types.map(t => ({ value: t, label: t }))} />
            <p className="text-sm text-charcoal-400">{pluralize(shown.length, 'room')}</p>
          </div>
        )}
        {loading ? (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-[440px] rounded-2xl" />)}</div>
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : shown.length === 0 ? (
          <EmptyState icon={<IconBed />} title={searching ? 'Fully booked for those dates' : 'No rooms to show yet'}
            message={searching ? 'Try moving your dates by a day or two, or reducing the number of guests.' : 'Rooms appear here once the demo data has been loaded on the server.'}
            action={searching ? <Button variant="secondary" onClick={() => navigate('/rooms')}>See all rooms</Button> : undefined} />
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {shown.map(room => <RoomCard key={room._id} room={room} query={searching ? stayQuery(stay!) : undefined} />)}
          </div>
        )}
      </section>
    </PublicLayout>
  );
};

export default RoomsPage;
