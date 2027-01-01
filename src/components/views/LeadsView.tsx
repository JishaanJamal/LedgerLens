import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  type CurrencyCode,
  type LeadRecord,
  type LeadSource,
  type LeadStatus,
} from '../../types';
import {
  convertLeadToOpportunity,
  createLead,
  deleteLead,
  updateLead,
} from '../../lib/crmService';
import { scoreLeadWithAi } from '../../lib/aiApi';
import { Modal } from '../ui/Modal';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../lib/i18n';

interface LeadsViewProps {
  uid: string;
  leads: LeadRecord[];
  currency: CurrencyCode;
  autoScoreNewLeads: boolean;
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const SOURCES: LeadSource[] = [
  'Inbound Web',
  'Partner Referral',
  'Executive Event',
  'Outbound',
  'Product Trial',
];
const STATUSES: LeadStatus[] = ['New', 'Working', 'Qualified', 'Disqualified'];

export function LeadsView({
  uid,
  leads,
  currency,
  autoScoreNewLeads,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: LeadsViewProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | LeadStatus>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    company: '',
    title: '',
    email: '',
    source: 'Inbound Web' as LeadSource,
    status: 'New' as LeadStatus,
    estimatedValue: '75000',
  });

  const filtered = useMemo(() => {
    return leads
      .filter((l) => (statusFilter === 'All' ? true : l.status === statusFilter))
      .filter((l) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          l.name.toLowerCase().includes(q) ||
          l.company.toLowerCase().includes(q) ||
          l.title.toLowerCase().includes(q) ||
          l.source.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.aiScore - a.aiScore);
  }, [leads, search, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.company.trim()) return;
    setSaving(true);
    try {
      const estimatedValue = Math.max(0, Number(form.estimatedValue) || 0);
      const id = await createLead(uid, {
        name: form.name,
        company: form.company,
        title: form.title,
        email: form.email,
        source: form.source,
        status: form.status,
        estimatedValue,
        aiScore: 50,
        aiRationale: 'Awaiting predictive scoring run.',
      });

      if (autoScoreNewLeads) {
        try {
          const scored = await scoreLeadWithAi({
            id,
            ownerId: uid,
            name: form.name,
            company: form.company,
            title: form.title,
            email: form.email,
            source: form.source,
            status: form.status,
            estimatedValue,
            aiScore: 50,
            aiRationale: '',
          });
          await updateLead(id, {
            aiScore: scored.aiScore,
            aiRationale: `${scored.aiRationale} Next: ${scored.recommendedAction}`,
          });
        } catch {
          // Lead is still saved cleanly if AI scoring is unavailable
        }
      }

      setModalOpen(false);
      setForm({
        name: '',
        company: '',
        title: '',
        email: '',
        source: 'Inbound Web',
        status: 'New',
        estimatedValue: '75000',
      });
      await onRefresh();
      onNotify(`Lead ${form.name} created.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create lead.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAiScore = async (lead: LeadRecord) => {
    setBusyId(lead.id);
    try {
      const res = await scoreLeadWithAi(lead);
      await updateLead(lead.id, {
        aiScore: res.aiScore,
        aiRationale: `${res.aiRationale} Next: ${res.recommendedAction}`,
      });
      await onRefresh();
      onNotify(`Updated predictive score for ${lead.name}: ${res.aiScore}/100.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI scoring failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleConvert = async (lead: LeadRecord) => {
    setBusyId(lead.id);
    try {
      await convertLeadToOpportunity(uid, lead);
      await onRefresh();
      onNotify(`Converted ${lead.company} into an Account, Contact, and Opportunity.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Conversion failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (lead: LeadRecord) => {
    setBusyId(lead.id);
    try {
      await deleteLead(lead.id);
      await onRefresh();
      onNotify(`Removed lead ${lead.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Inbound & Outbound Pipeline</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">{t.nav.leads}</h1>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New Lead
        </button>
      </div>

      {leads.length === 0 ? (
        <EmptyState
          title="No leads captured yet"
          description="Add prospective buyers to automatically score conversion intent and promote qualified leads directly into your opportunities pipeline."
          primaryLabel="Create First Lead"
          onPrimary={() => setModalOpen(true)}
          onLoadSample={onLoadSample}
          loadingSample={loadingSample}
        />
      ) : (
        <>
          {/* Filter toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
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
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, company, source..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Lead</th>
                    <th className="py-2.5 px-4">Company</th>
                    <th className="py-2.5 px-4">Source · Status</th>
                    <th className="py-2.5 px-4 text-right">Est. Value</th>
                    <th className="py-2.5 px-4 text-right">AI Score</th>
                    <th className="py-2.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((lead) => {
                    const busy = busyId === lead.id;
                    return (
                      <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-3.5 px-5">
                          <p className="font-medium text-slate-900">{lead.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{lead.title || lead.email || '—'}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-slate-800">{lead.company}</p>
                          {lead.aiRationale && (
                            <p className="text-[11px] text-slate-500 mt-1 max-w-xs line-clamp-2">
                              {lead.aiRationale}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          <span>{lead.source}</span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span
                            className={
                              lead.status === 'Qualified'
                                ? 'text-emerald-700 font-medium'
                                : lead.status === 'Disqualified'
                                ? 'text-slate-400'
                                : 'text-slate-700 font-medium'
                            }
                          >
                            {lead.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCurrency(lead.estimatedValue, currency)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`font-semibold ${
                              lead.aiScore >= 75
                                ? 'text-emerald-700'
                                : lead.aiScore >= 50
                                ? 'text-blue-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {lead.aiScore}
                          </span>
                          <span className="text-slate-400 text-xs">/100</span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleAiScore(lead)}
                              disabled={busy}
                              title="Run predictive lead scoring"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                              Score
                            </button>
                            {lead.status !== 'Qualified' && (
                              <button
                                onClick={() => handleConvert(lead)}
                                disabled={busy}
                                title="Convert to Account & Opportunity"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                              >
                                Convert
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(lead)}
                              disabled={busy}
                              aria-label={`Delete ${lead.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        No leads match the current search or status filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New Lead"
        subtitle="Capture a prospect and optionally run predictive AI scoring on save."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Jordan Patel"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Company *</label>
              <input
                required
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="Harbor Cloud Corp"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Job Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VP of Operations"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="jordan@harborcloud.example"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value as LeadSource })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Estimated Value</label>
              <input
                type="number"
                min={0}
                value={form.estimatedValue}
                onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="pt-3 flex items-center justify-end gap-2">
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
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving lead...' : 'Save Lead'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
