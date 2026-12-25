import React from 'react';
import { IconArrowLeft, IconFeather } from '../../components/icons';
import { PublicLayout } from '../../components/site/SiteChrome';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui';
import { formatDate } from '../../lib/format';
import { href } from '../../lib/router';
import type { Post } from '../../lib/types';
import { useApi } from '../../lib/useApi';

const excerpt = (text: string, n = 180) => (text.length > n ? `${text.slice(0, n).replace(/\s+\S*$/, '')}…` : text);

export const JournalPage: React.FC = () => {
  const { data, loading, error, reload } = useApi<Post[]>('/posts');
  const posts = [...(data || [])].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
  const [lead, ...rest] = posts;

  return (
    <PublicLayout>
      <section className="mx-auto max-w-7xl px-5 pb-6 pt-14 sm:px-8">
        <p className="eyebrow">Journal</p>
        <h1 className="mt-3 font-display text-5xl font-medium">Notes from the house</h1>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        {loading ? <Skeleton className="h-96 rounded-3xl" />
          : error ? <ErrorState message={error} onRetry={reload} />
          : !lead ? <EmptyState icon={<IconFeather />} title="No stories yet" message="New stories are published from the management suite." />
          : (
            <>
              <a href={href(`/journal/${lead._id}`)} className="group grid overflow-hidden rounded-3xl border border-ivory-200 bg-white shadow-soft md:grid-cols-2">
                <div className="aspect-[16/10] overflow-hidden bg-ivory-200 md:aspect-auto"><img src={lead.imageUrl} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
                <div className="flex flex-col justify-center p-8 sm:p-12">
                  <p className="text-xs uppercase tracking-wider text-charcoal-400">{formatDate(lead.createdAt)} · {lead.author}</p>
                  <h2 className="mt-3 font-display text-4xl font-medium leading-tight group-hover:text-forest-700">{lead.title}</h2>
                  <p className="mt-4 leading-relaxed text-charcoal-500">{excerpt(lead.content, 260)}</p>
                </div>
              </a>
              <div className="mt-12 grid gap-10 md:grid-cols-3">
                {rest.map(post => (
                  <a key={post._id} href={href(`/journal/${post._id}`)} className="group">
                    <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-ivory-200"><img src={post.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" /></div>
                    <p className="mt-4 text-xs uppercase tracking-wider text-charcoal-400">{formatDate(post.createdAt)}</p>
                    <h3 className="mt-1 font-display text-2xl font-semibold leading-snug group-hover:text-forest-700">{post.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-charcoal-500">{excerpt(post.content)}</p>
                  </a>
                ))}
              </div>
            </>
          )}
      </section>
    </PublicLayout>
  );
};

export const JournalPostPage: React.FC<{ id: string }> = ({ id }) => {
  const { data, loading, error, reload } = useApi<Post[]>('/posts');
  const post = data?.find(p => p._id === id);
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <a href={href('/journal')} className="inline-flex items-center gap-2 text-sm text-charcoal-500 hover:text-charcoal-900"><IconArrowLeft className="h-4 w-4" /> Journal</a>
        {loading ? <Skeleton className="mt-8 h-96 rounded-3xl" />
          : error ? <ErrorState message={error} onRetry={reload} />
          : !post ? <EmptyState title="Story not found" message="It may have been unpublished." />
          : (
            <>
              <p className="mt-10 text-xs uppercase tracking-wider text-charcoal-400">{formatDate(post.createdAt)} · {post.author}</p>
              <h1 className="mt-3 font-display text-5xl font-medium leading-tight">{post.title}</h1>
              <img src={post.imageUrl} alt="" className="mt-10 aspect-[16/9] w-full rounded-3xl object-cover" />
              <div className="mt-10 space-y-5 text-lg leading-relaxed text-charcoal-700">
                {post.content.split(/\n{2,}|\n/).filter(Boolean).map((para, i) => <p key={i}>{para}</p>)}
              </div>
            </>
          )}
      </article>
    </PublicLayout>
  );
};
