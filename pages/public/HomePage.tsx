import React from 'react';
import { IconArrowRight } from '../../components/icons';
import { RoomCard } from '../../components/site/RoomCard';
import { PublicLayout } from '../../components/site/SiteChrome';
import { StayPicker } from '../../components/site/StayPicker';
import { Button, Skeleton, Stars } from '../../components/ui';
import { formatDate, formatMoney } from '../../lib/format';
import { href, navigate } from '../../lib/router';
import type { Post, Room, Service, Testimonial } from '../../lib/types';
import { useApi } from '../../lib/useApi';
import { useApp } from '../../state/AppContext';

const HERO = 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=2400&auto=format&fit=crop';
const INTRO = 'https://images.unsplash.com/photo-1600011689032-8b628b8a8747?q=80&w=1400&auto=format&fit=crop';

const HomePage: React.FC = () => {
  const rooms = useApi<Room[]>('/rooms');
  const services = useApi<Service[]>('/services');
  const testimonials = useApi<Testimonial[]>('/testimonials');
  const posts = useApi<Post[]>('/posts');
  const { user, demoLogin, notify } = useApp();
  const [entering, setEntering] = React.useState(false);

  const featured = (rooms.data || []).filter(r => r.isBookable !== false);
  const showcase = [featured[1], featured[Math.floor(featured.length / 2)], featured[featured.length - 1]].filter((r, i, a) => r && a.indexOf(r) === i) as Room[];

  const enterDemo = async () => {
    if (user) return navigate('/admin');
    setEntering(true);
    try { await demoLogin(); navigate('/admin'); } catch (err) { notify((err as Error).message, 'error'); } finally { setEntering(false); }
  };

  return (
    <PublicLayout overlayHeader>
      {/* Hero */}
      <section className="relative flex min-h-[640px] items-end overflow-hidden bg-forest-900 md:min-h-[86vh]">
        <img src={HERO} alt="The Elysian at dusk" className="absolute inset-0 h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-900/90 via-forest-900/30 to-forest-900/40" />
        <div className="relative mx-auto w-full max-w-7xl px-5 pb-14 pt-40 sm:px-8 md:pb-20">
          <p className="eyebrow text-brass-300">A boutique hotel · Est. 2019</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl font-medium leading-[1.02] text-ivory-50 sm:text-6xl md:text-7xl">Unhurried rooms above a city that never sits still.</h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-ivory-100/85">Twelve rooms and suites, a rooftop table and a quiet hammam, a short drive from Bole International Airport.</p>
          <div className="mt-10 max-w-4xl"><StayPicker variant="hero" /></div>
        </div>
      </section>

      {/* Introduction */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 md:grid-cols-2 md:gap-20">
        <div>
          <p className="eyebrow">The house</p>
          <h2 className="mt-4 font-display text-4xl font-medium leading-tight sm:text-5xl">Small enough to know your name, considered down to the linen.</h2>
          <p className="mt-6 leading-relaxed text-charcoal-600">The Elysian was built for travellers who prefer warmth to spectacle. Rooms are dressed in local cotton and walnut, breakfast is roasted in Yirgacheffe, and our concierge keeps a short list of the places we would send our own families.</p>
          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-ivory-300 pt-8">
            {[['12', 'rooms & suites'], ['4.9', 'average guest rating'], ['24 h', 'concierge']].map(([value, label]) => (
              <div key={label}><dt className="font-display text-4xl font-semibold text-forest-800">{value}</dt><dd className="mt-1 text-xs uppercase tracking-wider text-charcoal-400">{label}</dd></div>
            ))}
          </dl>
        </div>
        <div className="relative">
          <img src={INTRO} alt="A quiet corner of the lobby" className="aspect-[4/5] w-full rounded-2xl object-cover shadow-lift" loading="lazy" />
          <div className="absolute -bottom-6 -left-6 hidden rounded-2xl bg-white p-5 shadow-lift sm:block">
            <p className="eyebrow">Check-in</p><p className="mt-1 font-display text-2xl">from 15:00</p>
            <p className="mt-2 text-xs text-charcoal-400">Check-out until 11:00</p>
          </div>
        </div>
      </section>

      {/* Rooms */}
      <section className="bg-ivory-100/70 py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow">Rooms & suites</p>
              <h2 className="mt-3 font-display text-4xl font-medium sm:text-5xl">Choose your corner of the house</h2>
            </div>
            <Button variant="secondary" onClick={() => navigate('/rooms')} icon={<IconArrowRight className="h-4 w-4" />}>All rooms</Button>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {rooms.loading && [0, 1, 2].map(i => <Skeleton key={i} className="h-[440px] rounded-2xl" />)}
            {!rooms.loading && rooms.error && <p className="text-sm text-charcoal-500 md:col-span-3">Rooms could not be loaded: {rooms.error}</p>}
            {!rooms.loading && !rooms.error && showcase.length === 0 && <p className="text-sm text-charcoal-500 md:col-span-3">Rooms will appear here once the demo data has been loaded.</p>}
            {showcase.map(room => <RoomCard key={room._id} room={room} />)}
          </div>
        </div>
      </section>

      {/* Experiences */}
      <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow">Experiences</p>
          <h2 className="mt-3 font-display text-4xl font-medium sm:text-5xl">Stay in, and still go somewhere</h2>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {(services.data || []).slice(0, 4).map(service => (
            <a key={service._id} href={href(`/experiences?service=${service._id}`)} className="group block">
              <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-ivory-200">
                {service.imageUrls?.[0] && <img src={service.imageUrls[0]} alt={service.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />}
              </div>
              <p className="eyebrow mt-4">{service.category}</p>
              <h3 className="mt-1 font-display text-2xl font-semibold">{service.name}</h3>
              <p className="mt-1 text-sm text-charcoal-500">{service.price > 0 ? `${formatMoney(service.price)} · ${service.duration} min` : 'Included for hotel guests'}</p>
            </a>
          ))}
          {services.loading && [0, 1, 2, 3].map(i => <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />)}
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-forest-900 py-24 text-ivory-100">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="eyebrow text-brass-300">Guest stories</p>
              <h2 className="mt-3 font-display text-4xl font-medium text-ivory-50 sm:text-5xl">In their words</h2>
            </div>
            <a href={href('/stories')} className="inline-flex items-center gap-2 text-sm font-medium text-brass-300 hover:text-brass-100">Read all and share yours <IconArrowRight className="h-4 w-4" /></a>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {(testimonials.data || []).slice(0, 3).map(t => (
              <figure key={t._id} className="flex flex-col rounded-2xl border border-forest-700 bg-forest-800/60 p-7">
                <Stars rating={t.rating} />
                <blockquote className="mt-5 flex-1 font-display text-2xl leading-snug text-ivory-50">“{t.comment}”</blockquote>
                <figcaption className="mt-6 text-sm text-ivory-200/70">{t.name} · {t.location}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Journal */}
      {(posts.data || []).length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <div className="flex items-end justify-between gap-6">
            <div><p className="eyebrow">Journal</p><h2 className="mt-3 font-display text-4xl font-medium sm:text-5xl">Notes from the house</h2></div>
            <a href={href('/journal')} className="hidden items-center gap-2 text-sm font-medium text-forest-700 sm:inline-flex">All stories <IconArrowRight className="h-4 w-4" /></a>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {(posts.data || []).slice(0, 3).map(post => (
              <a key={post._id} href={href(`/journal/${post._id}`)} className="group">
                <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-ivory-200"><img src={post.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
                <p className="mt-4 text-xs uppercase tracking-wider text-charcoal-400">{formatDate(post.createdAt)}</p>
                <h3 className="mt-1 font-display text-2xl font-semibold leading-snug group-hover:text-forest-700">{post.title}</h3>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Portfolio call to action */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-8 overflow-hidden rounded-3xl border border-brass-100 bg-brass-50 p-8 sm:p-12 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="eyebrow">Behind the front desk</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight">The whole hotel runs on the system behind this page.</h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-charcoal-600">Reservations, check-in and check-out, room status, housekeeping, guest profiles, invoices, staff rota, inventory and reports. Step in with a private demo workspace: your changes stay in your browser session and expire on their own.</p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <Button size="lg" onClick={enterDemo} loading={entering} icon={<IconArrowRight className="h-4 w-4" />}>{user ? 'Open the dashboard' : 'Enter the demo as a manager'}</Button>
            <a href={href('/login')} className="text-xs text-charcoal-500 underline-offset-4 hover:underline">or sign in with the demo credentials</a>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
};

export default HomePage;
