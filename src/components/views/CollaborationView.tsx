import React, { useMemo, useState } from 'react';
import { Hash, Link2, Send, Trash2 } from 'lucide-react';
import type {
  AccountRecord,
  ChannelMessageRecord,
  ChannelName,
  OpportunityRecord,
  ServiceCaseRecord,
} from '../../types';
import { createChannelMessage, deleteChannelMessage } from '../../lib/crmService';

interface CollaborationViewProps {
  uid: string;
  senderName: string;
  messages: ChannelMessageRecord[];
  accounts: AccountRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const CHANNELS: Array<{ id: ChannelName; label: string; purpose: string }> = [
  { id: 'general', label: 'general', purpose: 'Cross-functional revenue announcements and daily syncs' },
  { id: 'deal-desk', label: 'deal-desk', purpose: 'Opportunity reviews, pricing approvals, and legal escalations' },
  { id: 'escalations', label: 'escalations', purpose: 'Critical service tickets, churn risks, and field dispatch' },
  { id: 'marketing-ops', label: 'marketing-ops', purpose: 'Campaign launches, scoring tuning, and commerce orders' },
];

export function CollaborationView({
  uid,
  senderName,
  messages,
  accounts,
  opportunities,
  cases,
  onRefresh,
  onNotify,
}: CollaborationViewProps) {
  const [activeChannel, setActiveChannel] = useState<ChannelName>('deal-desk');
  const [recordRef, setRecordRef] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const channelMeta = CHANNELS.find((c) => c.id === activeChannel)!;

  const channelMessages = useMemo(
    () =>
      messages
        .filter((m) => m.channel === activeChannel)
        .sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return ta - tb;
        }),
    [messages, activeChannel]
  );

  const recordOptions = useMemo(() => {
    const opts: string[] = [];
    opportunities.slice(0, 15).forEach((o) => opts.push(`Opportunity: ${o.name}`));
    accounts.slice(0, 15).forEach((a) => opts.push(`Account: ${a.name}`));
    cases.slice(0, 10).forEach((c) => opts.push(`Case: ${c.subject}`));
    return opts;
  }, [accounts, opportunities, cases]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    try {
      await createChannelMessage(uid, {
        channel: activeChannel,
        senderName: senderName || 'Team Member',
        recordRef,
        body: body.trim(),
      });
      setBody('');
      setRecordRef('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 mb-1">Analytics, Data & Collaboration</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Team Channels
        </h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid md:grid-cols-12 min-h-[540px]">
        {/* Channel list */}
        <aside className="md:col-span-3 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 p-3 space-y-1">
          <p className="px-2.5 pt-1 pb-2 text-[11px] font-semibold tracking-wider text-slate-400">
            CRM Rooms
          </p>
          {CHANNELS.map((ch) => {
            const count = messages.filter((m) => m.channel === ch.id).length;
            const active = activeChannel === ch.id;
            return (
              <button
                key={ch.id}
                onClick={() => setActiveChannel(ch.id)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 opacity-75" />
                  {ch.label}
                </span>
                <span className={`font-mono tabular-nums text-[11px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Conversation area */}
        <section className="md:col-span-9 flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Hash className="w-4 h-4 text-slate-400" />
              {channelMeta.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{channelMeta.purpose}</p>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[420px]">
            {channelMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center py-16">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700">No messages in #{channelMeta.label} yet</p>
                  <p className="text-xs text-slate-500">
                    Share an update and optionally attach an Account, Opportunity, or Case record.
                  </p>
                </div>
              </div>
            ) : (
              channelMessages.map((msg) => (
                <div key={msg.id} className="group flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{msg.senderName}</span>
                      {msg.recordRef && (
                        <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                          <Link2 className="w-3 h-3" />
                          {msg.recordRef}
                        </span>
                      )}
                      {msg.createdAt?.toDate && (
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          {msg.createdAt.toDate().toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{msg.body}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await deleteChannelMessage(msg.id);
                      await onRefresh();
                      onNotify('Message removed.');
                    }}
                    aria-label="Delete message"
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-600 transition-opacity cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-slate-100 bg-slate-50/50 space-y-2.5">
            <div className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={recordRef}
                onChange={(e) => setRecordRef(e.target.value)}
                className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-slate-200 rounded-md text-slate-700"
              >
                <option value="">Optional: link a CRM record...</option>
                {recordOptions.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={`Message #${channelMeta.label}...`}
                className="flex-1 px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={sending || !body.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
