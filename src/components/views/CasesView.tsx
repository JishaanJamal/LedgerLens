import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Headphones, Plus, RefreshCw, Sparkles, Trash2, Wrench } from 'lucide-react';
import type {
  AccountRecord,
  CaseChannel,
  CasePriority,
  CaseStatus,
  FieldOpItemRecord,
  FieldOpStatus,
  ServiceCaseRecord,
} from '../../types';
import {
  createFieldOpItem,
  createServiceCase,
  deleteFieldOpItem,
  deleteServiceCase,
  updateFieldOpItem,
  updateServiceCase,
} from '../../lib/crmService';
import { draftCaseResolutionWithAi } from '../../lib/aiApi';
import { Modal } from '../ui/Modal';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../lib/i18n';

interface CasesViewProps {
  uid: string;
  cases: ServiceCaseRecord[];
  accounts: AccountRecord[];
  fieldOps: FieldOpItemRecord[];
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const PRIORITIES: CasePriority[] = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES: CaseStatus[] = ['New', 'In Progress', 'Escalated', 'Resolved'];
const CHANNELS: CaseChannel[] = ['Email', 'Portal', 'Phone', 'Chat'];

export function CasesView({
  uid,
  cases,
  accounts,
  fieldOps,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: CasesViewProps) {
  const { t } = useLanguage();
  const [serviceTab, setServiceTab] = useState<'cases' | 'omnichannel' | 'knowledge' | 'field'>('cases');
  const [statusFilter, setStatusFilter] = useState<'All' | CaseStatus>('All');
  const [channelFilter, setChannelFilter] = useState<'All' | CaseChannel>('All');
  const [kbQuery, setKbQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [kbModalOpen, setKbModalOpen] = useState(false);
  const [woModalOpen, setWoModalOpen] = useState(false);
  const [selectedCase, setSelectedCase] = useState<ServiceCaseRecord | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    subject: '',
    accountId: '',
    accountName: '',
    description: '',
    priority: 'High' as CasePriority,
    channel: 'Portal' as CaseChannel,
  });

  const [kbForm, setKbForm] = useState({
    name: '',
    regionOrCategory: 'Troubleshooting',
    ownerName: 'Support Team',
    details: '',
  });

  const [woForm, setWoForm] = useState({
    name: '',
    regionOrCategory: 'On-Site Visit',
    ownerName: '',
    targetValue: '1500',
    details: '',
  });

  const filtered = useMemo(() => {
    return cases.filter((c) => (statusFilter === 'All' ? true : c.status === statusFilter));
  }, [cases, statusFilter]);

  const omniFiltered = useMemo(() => {
    return cases.filter((c) => (channelFilter === 'All' ? true : c.channel === channelFilter));
  }, [cases, channelFilter]);

  const articles = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    return fieldOps.filter(
      (i) =>
        i.moduleType === 'Article' &&
        (!q || i.name.toLowerCase().includes(q) || i.details.toLowerCase().includes(q) || i.regionOrCategory.toLowerCase().includes(q))
    );
  }, [fieldOps, kbQuery]);

  const workOrders = useMemo(
    () => fieldOps.filter((i) => i.moduleType === 'WorkOrder'),
    [fieldOps]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    setSaving(true);
    try {
      const matched = accounts.find((a) => a.id === form.accountId);
      await createServiceCase(uid, {
        accountId: matched?.id || '',
        accountName: matched?.name || form.accountName.trim() || 'Customer Account',
        subject: form.subject,
        description: form.description,
        priority: form.priority,
        status: 'New',
        channel: form.channel,
        aiResolutionDraft: '',
      });
      setModalOpen(false);
      setForm({
        subject: '',
        accountId: '',
        accountName: '',
        description: '',
        priority: 'High',
        channel: 'Portal',
      });
      await onRefresh();
      onNotify(`Service case logged.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create case.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDraftResolution = async (item: ServiceCaseRecord) => {
    setDrafting(true);
    try {
      const res = await draftCaseResolutionWithAi(item);
      const draftText = `${res.aiResolutionDraft}\n\nLikely Root Cause: ${res.rootCause}${
        res.escalationRecommended ? '\nNote: Engineering/VP escalation recommended.' : ''
      }`;
      if (item.status !== 'Resolved') {
        await updateServiceCase(item.id, { aiResolutionDraft: draftText });
      }
      setSelectedCase({ ...item, aiResolutionDraft: draftText });
      await onRefresh();
      onNotify('AI resolution draft generated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI draft failed.', 'error');
    } finally {
      setDrafting(false);
    }
  };

  const handleStatusUpdate = async (item: ServiceCaseRecord, nextStatus: CaseStatus) => {
    if (item.status === 'Resolved') return;
    try {
      await updateServiceCase(item.id, { status: nextStatus });
      setSelectedCase({ ...item, status: nextStatus });
      await onRefresh();
      onNotify(`Case status updated to ${nextStatus}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Service Cloud Operations</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.cases}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {serviceTab === 'knowledge' ? (
            <button
              onClick={() => setKbModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Article
            </button>
          ) : serviceTab === 'field' ? (
            <button
              onClick={() => setWoModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Schedule Work Order
            </button>
          ) : (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Case
            </button>
          )}
        </div>
      </div>

      {/* Service Cloud module switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto">
        <button
          onClick={() => setServiceTab('cases')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            serviceTab === 'cases' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Cases Queue ({cases.length})
        </button>
        <button
          onClick={() => setServiceTab('omnichannel')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            serviceTab === 'omnichannel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Headphones className="w-3.5 h-3.5" />
          Omnichannel
        </button>
        <button
          onClick={() => setServiceTab('knowledge')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            serviceTab === 'knowledge' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Knowledge Base ({fieldOps.filter((i) => i.moduleType === 'Article').length})
        </button>
        <button
          onClick={() => setServiceTab('field')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            serviceTab === 'field' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          Field Service ({workOrders.length})
        </button>
      </div>

      {serviceTab === 'cases' && (cases.length === 0 ? (
        <EmptyState
          title="No service cases open"
          description="Track customer incidents, priority escalations, and AI-assisted resolution drafts from one unified service desk."
          primaryLabel="Log First Case"
          onPrimary={() => setModalOpen(true)}
          onLoadSample={onLoadSample}
          loadingSample={loadingSample}
        />
      ) : (
        <>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto">
            {(['All', ...STATUSES] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Subject</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Channel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedCase(item)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900">{item.subject}</p>
                        {item.description && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1 max-w-md">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{item.accountName}</td>
                      <td
                        className={`py-3 px-4 text-xs font-medium ${
                          item.priority === 'Critical'
                            ? 'text-red-700'
                            : item.priority === 'High'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.priority}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">{item.status}</td>
                      <td className="py-3 px-5 text-right text-xs text-slate-500">{item.channel}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                        No cases match this status filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ))}

      {serviceTab === 'omnichannel' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {CHANNELS.map((ch) => {
              const count = cases.filter((c) => c.channel === ch).length;
              const openCount = cases.filter((c) => c.channel === ch && c.status !== 'Resolved').length;
              const active = channelFilter === ch;
              return (
                <button
                  key={ch}
                  onClick={() => setChannelFilter(active ? 'All' : ch)}
                  className={`text-left bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
                    active ? 'border-slate-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-medium text-slate-500 mb-1">{ch}</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">{count}</p>
                  <p className="text-[11px] text-slate-500 mt-1">{openCount} active in queue</p>
                </button>
              );
            })}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-900">
                Unified Routing Queue {channelFilter !== 'All' ? `· ${channelFilter}` : '· All Channels'}
              </p>
              {channelFilter !== 'All' && (
                <button
                  onClick={() => setChannelFilter('All')}
                  className="text-xs text-blue-700 font-medium cursor-pointer"
                >
                  Clear filter
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {omniFiltered.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">No inquiries routed on this channel.</p>
              ) : (
                omniFiltered.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCase(c)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{c.subject}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {c.accountName} · {c.channel} · {c.priority}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-slate-700 shrink-0">{c.status}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {serviceTab === 'knowledge' && (
        <div className="space-y-4">
          <input
            value={kbQuery}
            onChange={(e) => setKbQuery(e.target.value)}
            placeholder="Search help articles, troubleshooting guides, and FAQs..."
            className="w-full max-w-md px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          />
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {articles.length === 0 ? (
              <div className="py-12 px-6 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">No self-service articles yet</p>
                <p className="text-xs text-slate-500">Publish FAQs and step-by-step guides so customers can resolve common issues faster.</p>
              </div>
            ) : (
              articles.map((art) => (
                <div key={art.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-blue-700">{art.regionOrCategory || 'General FAQ'} · {art.status}</p>
                    <h3 className="text-sm font-semibold text-slate-900">{art.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{art.details}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await deleteFieldOpItem(art.id);
                      await onRefresh();
                      onNotify('Article deleted.');
                    }}
                    aria-label="Delete article"
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {serviceTab === 'field' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {workOrders.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No field service work orders scheduled</p>
              <p className="text-xs text-slate-500">Assign on-site technicians, dispatch visits, and track completion status.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Work Order</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Technician</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {workOrders.map((wo) => (
                    <tr key={wo.id}>
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900">{wo.name}</p>
                        {wo.details && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{wo.details}</p>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{wo.regionOrCategory || 'On-Site Visit'}</td>
                      <td className="py-3 px-4 text-xs text-slate-700">{wo.ownerName || 'Unassigned'}</td>
                      <td className="py-3 px-4">
                        <select
                          value={wo.status}
                          onChange={async (e) => {
                            await updateFieldOpItem(wo.id, { status: e.target.value as FieldOpStatus });
                            await onRefresh();
                            onNotify(`Work order updated to ${e.target.value}.`);
                          }}
                          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        >
                          <option value="Scheduled">Scheduled</option>
                          <option value="Active">Active</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          onClick={async () => {
                            await deleteFieldOpItem(wo.id);
                            await onRefresh();
                            onNotify('Work order removed.');
                          }}
                          aria-label="Delete work order"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Case Detail Modal */}
      <Modal
        open={Boolean(selectedCase)}
        onClose={() => setSelectedCase(null)}
        title={selectedCase?.subject || 'Case'}
        subtitle={selectedCase ? `${selectedCase.accountName} · ${selectedCase.priority} Priority · ${selectedCase.channel}` : ''}
        maxWidth="xl"
      >
        {selectedCase && (
          <div className="space-y-5">
            <p className="text-sm text-slate-700 leading-relaxed">
              {selectedCase.description || 'No additional description provided.'}
            </p>

            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Case Status</p>
              {selectedCase.status === 'Resolved' ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Resolved (record locked for audit integrity)
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusUpdate(selectedCase, st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        selectedCase.status === st
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">AI Resolution Draft</p>
                <button
                  onClick={() => handleDraftResolution(selectedCase)}
                  disabled={drafting}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 text-xs font-semibold text-blue-700 rounded-md hover:bg-blue-50 cursor-pointer disabled:opacity-50"
                >
                  {drafting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  {drafting ? 'Drafting...' : 'Generate Draft'}
                </button>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                {selectedCase.aiResolutionDraft || 'Generate a tailored customer response and root-cause hypothesis using AI.'}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button
                onClick={async () => {
                  await deleteServiceCase(selectedCase.id);
                  setSelectedCase(null);
                  await onRefresh();
                  onNotify('Case deleted.');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Case
              </button>
              <button
                onClick={() => setSelectedCase(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Log Case Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Service Case">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Subject *</label>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="SSO login timeout on London region"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account</label>
              <select
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Or type below...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account Name</label>
              <input
                value={form.accountName}
                onChange={(e) => setForm({ ...form, accountName: e.target.value })}
                disabled={Boolean(form.accountId)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as CasePriority })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Channel</label>
              <select
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value as CaseChannel })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Logging...' : 'Log Case'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Knowledge Article Modal */}
      <Modal open={kbModalOpen} onClose={() => setKbModalOpen(false)} title="Publish Knowledge Article">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!kbForm.name.trim()) return;
            await createFieldOpItem(uid, {
              moduleType: 'Article',
              name: kbForm.name,
              regionOrCategory: kbForm.regionOrCategory,
              ownerName: kbForm.ownerName,
              status: 'Active',
              targetValue: 0,
              details: kbForm.details,
            });
            setKbModalOpen(false);
            setKbForm({ name: '', regionOrCategory: 'Troubleshooting', ownerName: 'Support Team', details: '' });
            await onRefresh();
            onNotify('Knowledge article published.');
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              required
              value={kbForm.name}
              onChange={(e) => setKbForm({ ...kbForm, name: e.target.value })}
              placeholder="Resetting SSO SAML Certificates"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
            <input
              value={kbForm.regionOrCategory}
              onChange={(e) => setKbForm({ ...kbForm, regionOrCategory: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Article Body</label>
            <textarea
              rows={4}
              value={kbForm.details}
              onChange={(e) => setKbForm({ ...kbForm, details: e.target.value })}
              placeholder="Step-by-step customer self-service instructions..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setKbModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
              Publish
            </button>
          </div>
        </form>
      </Modal>

      {/* Schedule Field Work Order Modal */}
      <Modal open={woModalOpen} onClose={() => setWoModalOpen(false)} title="Schedule Field Work Order">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!woForm.name.trim()) return;
            await createFieldOpItem(uid, {
              moduleType: 'WorkOrder',
              name: woForm.name,
              regionOrCategory: woForm.regionOrCategory,
              ownerName: woForm.ownerName || 'Field Technician',
              status: 'Scheduled',
              targetValue: Number(woForm.targetValue) || 0,
              details: woForm.details,
            });
            setWoModalOpen(false);
            setWoForm({ name: '', regionOrCategory: 'On-Site Visit', ownerName: '', targetValue: '1500', details: '' });
            await onRefresh();
            onNotify('Field work order scheduled.');
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Work Order Title *</label>
            <input
              required
              value={woForm.name}
              onChange={(e) => setWoForm({ ...woForm, name: e.target.value })}
              placeholder="Gateway Rack Replacement — Chicago HQ"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Technician</label>
              <input
                value={woForm.ownerName}
                onChange={(e) => setWoForm({ ...woForm, ownerName: e.target.value })}
                placeholder="Alex Rivera"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Service Type</label>
              <input
                value={woForm.regionOrCategory}
                onChange={(e) => setWoForm({ ...woForm, regionOrCategory: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Parts / Site Instructions</label>
            <textarea
              rows={3}
              value={woForm.details}
              onChange={(e) => setWoForm({ ...woForm, details: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setWoModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer">
              Schedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
