import React, { useEffect, useRef, useState } from 'react';
import { IconArrowRight, IconChat } from '../../components/icons';
import { Button, Card, ErrorState, Notice, PageHeader, Skeleton, Spinner, Textarea, cx } from '../../components/ui';
import { api } from '../../lib/api';
import { formatMoney } from '../../lib/format';
import type { DashboardStats } from '../../lib/types';
import { useApi } from '../../lib/useApi';

interface Message { role: 'user' | 'assistant'; text: string; error?: boolean }

const SUGGESTIONS = [
  'Who arrives today, and is every arrival assigned a room?',
  'Which rooms need cleaning or maintenance right now?',
  'Summarise revenue from completed stays this month.',
  'Which inventory items should we reorder this week?',
];

// Renders the assistant's plain-text answer: paragraphs and "- " bullet lines, no HTML.
const Answer: React.FC<{ text: string }> = ({ text }) => (
  <div className="space-y-2">
    {text.split(/\n{2,}/).map((block, i) => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length && lines.every(l => /^[-*•]\s+/.test(l))) {
        return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{l.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '')}</li>)}</ul>;
      }
      return <p key={i}>{block.replace(/\*\*/g, '')}</p>;
    })}
  </div>
);

const AssistantPage: React.FC = () => {
  const status = useApi<{ enabled: boolean; model: string | null }>('/gemini/status');
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || busy) return;
    setMessages(m => [...m, { role: 'user', text: q }]);
    setPrompt('');
    setBusy(true);
    try {
      const res = await api.post<{ text: string }>('/gemini/insight', { prompt: q });
      setMessages(m => [...m, { role: 'assistant', text: res.text || 'No answer was returned.' }]);
    } catch (err) {
      setMessages(m => [...m, { role: 'assistant', text: (err as Error).message, error: true }]);
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader eyebrow="Assist" title="AI assistant" description="Ask about today's operations. Answers are drafted by Google Gemini from a live snapshot of the data you can see; nothing you type changes any records." />
      {status.loading ? <Skeleton className="h-96 rounded-2xl" /> : status.error ? <Card><ErrorState message={status.error} onRetry={status.reload} /></Card> : !status.data?.enabled ? <AssistantOffline /> : (
        <Card padded={false} className="flex h-[calc(100vh-280px)] min-h-[480px] flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {messages.length === 0 && (
              <div className="mx-auto max-w-xl pt-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brass-50 text-brass-600"><IconChat /></div>
                <p className="mt-4 font-display text-2xl font-semibold">How can I help the team today?</p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map(s => <button key={s} type="button" onClick={() => ask(s)} className="rounded-xl border border-ivory-200 bg-ivory-50 px-4 py-3 text-left text-sm text-charcoal-700 transition hover:border-brass-300 hover:bg-white">{s}</button>)}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed', m.role === 'user' ? 'bg-forest-800 text-ivory-50' : m.error ? 'border border-clay-100 bg-clay-50 text-clay-600' : 'border border-ivory-200 bg-ivory-50 text-charcoal-800')}>
                  {m.role === 'assistant' && !m.error ? <Answer text={m.text} /> : m.text}
                </div>
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-sm text-charcoal-400"><Spinner className="h-4 w-4" />Reading today’s figures…</div>}
            <div ref={end} />
          </div>
          <form onSubmit={e => { e.preventDefault(); ask(prompt); }} className="flex items-end gap-2 border-t border-ivory-200 p-4">
            <Textarea rows={1} maxLength={500} className="min-h-[44px] flex-1 resize-none" placeholder="Ask about arrivals, rooms, revenue or stock…" value={prompt} onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(prompt); } }} aria-label="Question" />
            <Button type="submit" size="lg" className="h-11" disabled={!prompt.trim()} loading={busy} icon={<IconArrowRight className="h-4 w-4" />}>Ask</Button>
          </form>
          <p className="px-4 pb-3 text-[11px] text-charcoal-400">Model: {status.data.model}. Answers can be wrong; check figures before acting on them. Limited to 15 questions per 10 minutes.</p>
        </Card>
      )}
    </>
  );
};

// Shown when the server has no Gemini key: says so plainly and still offers today's figures.
const AssistantOffline: React.FC = () => {
  const { data } = useApi<DashboardStats>('/reports/dashboard');
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <h2 className="font-display text-2xl font-semibold">The assistant is switched off on this server</h2>
        <p className="mt-2 text-sm leading-relaxed text-charcoal-600">It needs a Google Gemini API key in the backend environment (<code className="rounded bg-ivory-100 px-1.5 py-0.5 text-xs">API_KEY</code>). Without one, no question is sent anywhere. Once a key is configured, this page becomes a chat that answers from a live snapshot of reservations, rooms, housekeeping, revenue and stock.</p>
        <Notice className="mt-5">Questions are limited to 500 characters and 15 per 10 minutes per visitor, and the snapshot is built on the server, so a visitor cannot send arbitrary data to the model.</Notice>
      </Card>
      <Card>
        <h3 className="font-display text-xl font-semibold">Meanwhile, today at a glance</h3>
        {!data ? <Skeleton className="mt-4 h-32" /> : (
          <ul className="mt-4 space-y-2 text-sm text-charcoal-700">
            <li>{data.todayCheckIns} arrivals still to check in, {data.todayCheckOuts} departures due.</li>
            <li>{data.currentOccupancy} guests in house; {Math.round(Number(data.occupancyRate))}% of sellable rooms occupied.</li>
            <li>{data.availableRooms} rooms still free tonight; {data.blockedRooms ?? 0} out of service.</li>
            <li>{data.pendingBookings} reservations awaiting confirmation.</li>
            <li>{data.pendingHousekeeping} housekeeping tasks open; {data.lowStockItems} stock items at reorder level.</li>
            <li>{formatMoney(data.todayRevenue)} taken in payments today.</li>
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AssistantPage;
