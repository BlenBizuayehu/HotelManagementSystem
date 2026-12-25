import React, { useState } from 'react';
import { IconEdit, IconFeather, IconPlus, IconTrash } from '../../components/icons';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, LoadingRows, Modal, PageHeader, Segmented, Stars, Textarea } from '../../components/ui';
import { api } from '../../lib/api';
import { useIsSample } from '../../lib/demo';
import { formatDate } from '../../lib/format';
import { href } from '../../lib/router';
import type { Post, Testimonial } from '../../lib/types';
import { useAction, useApi } from '../../lib/useApi';

type Row<T> = T & { demoSessionId?: string | null };

const ContentPage: React.FC = () => {
  const [tab, setTab] = useState<'journal' | 'stories'>('journal');
  return (
    <>
      <PageHeader eyebrow="Back office" title="Website content" description="Journal stories and guest reviews shown on the public website."
        actions={<a href={href(tab === 'journal' ? '/journal' : '/stories')} target="_blank" rel="noreferrer" className="text-sm font-medium text-forest-700 hover:underline">View on the website →</a>} />
      <div className="mb-5"><Segmented value={tab} onChange={setTab} options={[{ value: 'journal', label: 'Journal' }, { value: 'stories', label: 'Guest reviews' }]} /></div>
      {tab === 'journal' ? <Journal /> : <Reviews />}
    </>
  );
};

const Journal: React.FC = () => {
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Row<Post>[]>('/posts');
  const { busy, run } = useAction();
  const [editing, setEditing] = useState<Post | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Post | null>(null);
  return (
    <>
      <div className="mb-4 flex justify-end"><Button icon={<IconPlus className="h-4 w-4" />} onClick={() => setEditing('new')}>New story</Button></div>
      {loading ? <Card padded={false}><LoadingRows /></Card> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : !data?.length ? <Card><EmptyState icon={<IconFeather />} title="No stories yet" /></Card> : (
        <div className="space-y-3">
          {data.map(p => (
            <Card key={p._id} className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {p.imageUrl && <img src={p.imageUrl} alt="" className="h-20 w-32 shrink-0 rounded-xl object-cover" loading="lazy" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">{p.isFeatured && <Badge tone="brass">Featured</Badge>}{isSample(p) && <Badge tone="muted">Sample</Badge>}<span className="text-xs text-charcoal-400">{formatDate(p.createdAt)} · {p.author}</span></div>
                <h3 className="mt-1 font-display text-xl font-semibold">{p.title}</h3>
                <p className="line-clamp-1 text-sm text-charcoal-500">{p.content}</p>
              </div>
              {!isSample(p) && (
                <div className="flex gap-1">
                  {!p.isFeatured && <Button size="sm" variant="ghost" loading={busy === p._id} onClick={async () => { if (await run(p._id, () => api.put(`/posts/${p._id}`, { isFeatured: true }), 'Featured on the journal page.')) reload(); }}>Feature</Button>}
                  <Button size="sm" variant="secondary" icon={<IconEdit className="h-4 w-4" />} onClick={() => setEditing(p)}>Edit</Button>
                  <Button size="sm" variant="ghost" aria-label="Delete" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(p)} />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      {editing && <PostForm post={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={Boolean(deleting)} title="Delete this story?" danger confirmLabel="Delete" busy={busy === 'del'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting && await run('del', () => api.del(`/posts/${deleting._id}`), 'Story deleted.')) reload(); setDeleting(null); }} message={deleting?.title} />
    </>
  );
};

const PostForm: React.FC<{ post: Post | null; onClose: () => void; onSaved: () => void }> = ({ post, onClose, onSaved }) => {
  const { busy, run } = useAction();
  const [form, setForm] = useState({ title: post?.title || '', author: post?.author || 'Elysian Hotel Staff', imageUrl: post?.imageUrl || '', content: post?.content || '', isFeatured: Boolean(post?.isFeatured) });
  const set = (k: 'title' | 'author' | 'imageUrl' | 'content') => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (await run('save', () => (post ? api.put(`/posts/${post._id}`, form) : api.post('/posts', form)), post ? 'Story updated.' : 'Story published.')) onSaved(); };
  return (
    <Modal open onClose={onClose} title={post ? 'Edit story' : 'New story'} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="post-form" loading={busy === 'save'}>{post ? 'Save' : 'Publish'}</Button></>}>
      <form id="post-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input required maxLength={140} value={form.title} onChange={set('title')} /></Field>
        <Field label="Author"><Input required maxLength={60} value={form.author} onChange={set('author')} /></Field>
        <Field label="Cover photo URL"><Input required type="url" pattern="https://.*" placeholder="https://" value={form.imageUrl} onChange={set('imageUrl')} /></Field>
        <Field label="Story" hint="Separate paragraphs with a blank line." className="sm:col-span-2"><Textarea required rows={9} maxLength={8000} value={form.content} onChange={set('content')} /></Field>
        <label className="flex items-center gap-2 text-sm text-charcoal-700 sm:col-span-2"><input type="checkbox" className="h-4 w-4 rounded border-ivory-300 text-forest-700 focus:ring-brass-300" checked={form.isFeatured} onChange={e => setForm(f => ({ ...f, isFeatured: e.target.checked }))} />Feature at the top of the journal</label>
      </form>
    </Modal>
  );
};

const Reviews: React.FC = () => {
  const isSample = useIsSample();
  const { data, loading, error, reload } = useApi<Row<Testimonial>[]>('/testimonials');
  const { busy, run } = useAction();
  const [deleting, setDeleting] = useState<Testimonial | null>(null);
  return (
    <>
      {loading ? <Card padded={false}><LoadingRows /></Card> : error ? <Card><ErrorState message={error} onRetry={reload} /></Card> : !data?.length ? <Card><EmptyState title="No reviews yet" /></Card> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map(t => (
            <Card key={t._id}>
              <div className="flex items-start justify-between gap-3">
                <div><Stars rating={t.rating} /><p className="mt-2 text-sm font-medium text-charcoal-900">{t.name} <span className="font-normal text-charcoal-400">· {t.location}</span></p></div>
                {isSample(t) ? <Badge tone="muted">Sample</Badge> : <Button size="sm" variant="ghost" icon={<IconTrash className="h-4 w-4" />} onClick={() => setDeleting(t)}>Remove</Button>}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-charcoal-600">“{t.comment}”</p>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog open={Boolean(deleting)} title="Remove this review?" danger confirmLabel="Remove" busy={busy === 'del'} onCancel={() => setDeleting(null)}
        onConfirm={async () => { if (deleting && await run('del', () => api.del(`/testimonials/${deleting._id}`), 'Review removed from the website.')) reload(); setDeleting(null); }}
        message={deleting ? `“${deleting.comment.slice(0, 120)}” by ${deleting.name}` : ''} />
    </>
  );
};

export default ContentPage;
