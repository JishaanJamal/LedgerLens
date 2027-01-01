import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Kanban,
  List,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DEAL_STAGES,
  STAGE_PROBABILITY,
  formatCurrency,
  type AccountRecord,
  type CurrencyCode,
  type DealStage,
  type OpportunityRecord,
  type ServiceCaseRecord,
} from '../../types';
import {
  createOpportunity,
  deleteOpportunity,
  updateOpportunity,
} from '../../lib/crmService';
import { predictDealWithAi } from '../../lib/aiApi';
import { Modal } from '../ui/Modal';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../lib/i18n';

interface OpportunitiesViewProps {
  uid: string;
  opportunities: OpportunityRecord[];
  accounts: AccountRecord[];
  cases: ServiceCaseRecord[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

export function OpportunitiesView({
  uid,
  opportunities,
  accounts,
  cases,
  currency,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: OpportunitiesViewProps) {
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<OpportunityRecord | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    accountId: '',
    accountName: '',
    stage: 'Discovery' as DealStage,
    amount: '120000',
    closeDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
    nextStep: 'Schedule stakeholder alignment meeting',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return opportunities;
    return opportunities.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.accountName.toLowerCase().includes(q) ||
        o.stage.toLowerCase().includes(q)
    );
  }, [opportunities, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const matched = accounts.find((a) => a.id === form.accountId);
      const accountName = matched?.name || form.accountName.trim() || 'Enterprise Account';
      await createOpportunity(uid, {
        accountId: matched?.id || '',
        accountName,
        name: form.name,
        stage: form.stage,
        amount: Math.max(0, Number(form.amount) || 0),
        probability: STAGE_PROBABILITY[form.stage],
        closeDate: form.closeDate,
        nextStep: form.nextStep,
        dealRisk: 'Medium',
        aiInsight: 'Run AI deal analysis to evaluate risk and next best action.',
      });
      setModalOpen(false);
      setForm({
        name: '',
        accountId: '',
        accountName: '',
        stage: 'Discovery',
        amount: '120000',
        closeDate: new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
        nextStep: 'Schedule stakeholder alignment meeting',
      });
      await onRefresh();
      onNotify(`Opportunity "${form.name}" created.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create opportunity.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStageChange = async (deal: OpportunityRecord, nextStage: DealStage) => {
    try {
      const prob = STAGE_PROBABILITY[nextStage];
      await updateOpportunity(deal.id, {
        stage: nextStage,
        probability: prob,
      });
      if (selectedDeal?.id === deal.id) {
        setSelectedDeal({ ...deal, stage: nextStage, probability: prob });
      }
      await onRefresh();
      onNotify(`Moved "${deal.name}" to ${nextStage}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update stage.', 'error');
    }
  };

  const handlePredictDeal = async (deal: OpportunityRecord) => {
    setPredicting(true);
    try {
      const relatedCases = cases.filter(
        (c) =>
          (deal.accountId && c.accountId === deal.accountId) ||
          c.accountName.toLowerCase() === deal.accountName.toLowerCase()
      ).length;
      const res = await predictDealWithAi(deal, relatedCases);
      await updateOpportunity(deal.id, {
        dealRisk: res.dealRisk,
        probability: res.probability,
        aiInsight: res.aiInsight,
        nextStep: res.nextBestAction,
      });
      setSelectedDeal({
        ...deal,
        dealRisk: res.dealRisk,
        probability: res.probability,
        aiInsight: res.aiInsight,
        nextStep: res.nextBestAction,
      });
      await onRefresh();
      onNotify(`AI risk analysis refreshed for "${deal.name}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'AI analysis failed.', 'error');
    } finally {
      setPredicting(false);
    }
  };

  const handleDelete = async (deal: OpportunityRecord) => {
    try {
      await deleteOpportunity(deal.id);
      setSelectedDeal(null);
      await onRefresh();
      onNotify(`Deleted opportunity "${deal.name}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Active Sales Funnel</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.opportunities}
          </h1>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New Opportunity
        </button>
      </div>

      {opportunities.length === 0 ? (
        <EmptyState
          title="Your pipeline is empty"
          description="Track opportunities across every stage from qualification to close, and use AI deal desk reviews to surface risk before renewal dates."
          primaryLabel="Create Opportunity"
          onPrimary={() => setModalOpen(true)}
          onLoadSample={onLoadSample}
          loadingSample={loadingSample}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewMode === 'board'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Board
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search deal or account..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {viewMode === 'board' ? (
            <div className="overflow-x-auto pb-2">
              <div className="grid grid-flow-col auto-cols-[268px] gap-4 min-w-max">
                {DEAL_STAGES.map((stage) => {
                  const stageDeals = filtered.filter((d) => d.stage === stage);
                  const stageTotal = stageDeals.reduce((sum, d) => sum + d.amount, 0);
                  return (
                    <div key={stage} className="flex flex-col bg-slate-100/75 border border-slate-200/80 rounded-xl p-3">
                      <div className="px-1.5 pb-3 mb-2 border-b border-slate-200/80 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800">{stage}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          {formatCurrency(stageTotal, currency, true)}
                        </span>
                      </div>
                      <div className="space-y-2.5 flex-1 min-h-[120px]">
                        {stageDeals.map((deal) => (
                          <button
                            key={deal.id}
                            onClick={() => setSelectedDeal(deal)}
                            className="w-full text-left bg-white border border-slate-200 rounded-lg p-3.5 hover:border-blue-400 transition-colors cursor-pointer"
                          >
                            <p className="text-xs text-slate-500 mb-1 truncate">{deal.accountName}</p>
                            <p className="text-sm font-semibold text-slate-900 leading-snug mb-2.5">
                              {deal.name}
                            </p>
                            <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {formatCurrency(deal.amount, currency)}
                              </span>
                              <span
                                className={`font-medium ${
                                  deal.dealRisk === 'High'
                                    ? 'text-red-700'
                                    : deal.dealRisk === 'Medium'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {deal.dealRisk} risk
                              </span>
                            </div>
                          </button>
                        ))}
                        {stageDeals.length === 0 && (
                          <p className="text-xs text-slate-400 text-center py-6">No deals</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Opportunity</th>
                      <th className="py-2.5 px-4">Account</th>
                      <th className="py-2.5 px-4">Stage</th>
                      <th className="py-2.5 px-4">Risk</th>
                      <th className="py-2.5 px-4 text-right">Prob.</th>
                      <th className="py-2.5 px-4">Close Date</th>
                      <th className="py-2.5 px-5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filtered.map((deal) => (
                      <tr
                        key={deal.id}
                        onClick={() => setSelectedDeal(deal)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-5 font-medium text-slate-900">{deal.name}</td>
                        <td className="py-3 px-4 text-slate-600">{deal.accountName}</td>
                        <td className="py-3 px-4 text-slate-700">{deal.stage}</td>
                        <td
                          className={`py-3 px-4 text-xs font-medium ${
                            deal.dealRisk === 'High'
                              ? 'text-red-700'
                              : deal.dealRisk === 'Medium'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {deal.dealRisk}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                          {deal.probability}%
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">
                          {deal.closeDate || '—'}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrency(deal.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Deal Detail & AI Review Modal */}
      <Modal
        open={Boolean(selectedDeal)}
        onClose={() => setSelectedDeal(null)}
        title={selectedDeal?.name || 'Opportunity'}
        subtitle={selectedDeal ? `${selectedDeal.accountName} · Target close ${selectedDeal.closeDate || 'TBD'}` : ''}
        maxWidth="xl"
      >
        {selectedDeal && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-[11px] font-medium text-slate-500 mb-1">Amount</p>
                <p className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                  {formatCurrency(selectedDeal.amount, currency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 mb-1">Probability</p>
                <p className="font-mono tabular-nums text-lg font-semibold text-blue-700">
                  {selectedDeal.probability}%
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500 mb-1">Deal Risk</p>
                <p
                  className={`text-lg font-semibold ${
                    selectedDeal.dealRisk === 'High'
                      ? 'text-red-700'
                      : selectedDeal.dealRisk === 'Medium'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {selectedDeal.dealRisk}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Pipeline Stage</p>
              <div className="flex flex-wrap gap-1.5">
                {DEAL_STAGES.map((stage) => (
                  <button
                    key={stage}
                    onClick={() => handleStageChange(selectedDeal, stage)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      selectedDeal.stage === stage
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {stage}
                    {stage !== 'Closed Lost' && selectedDeal.stage !== stage && (
                      <ChevronRight className="w-3 h-3 opacity-50" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-900">AI Deal Desk Insight</p>
                <button
                  onClick={() => handlePredictDeal(selectedDeal)}
                  disabled={predicting}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 text-xs font-semibold text-blue-700 rounded-md hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {predicting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  {predicting ? 'Analyzing...' : 'Refresh Prediction'}
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedDeal.aiInsight || 'No prediction generated yet.'}
              </p>
              <p className="text-xs text-slate-600 pt-2 border-t border-slate-200/80">
                <span className="font-semibold text-slate-800">Next Best Action:</span>{' '}
                {selectedDeal.nextStep || 'Add next step.'}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button
                onClick={() => handleDelete(selectedDeal)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Opportunity
              </button>
              <button
                onClick={() => setSelectedDeal(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Opportunity Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Opportunity"
        subtitle="Add a qualified sales opportunity to your pipeline."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Opportunity Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Global Forecasting Rollout"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Linked Account</label>
              <select
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="">Or type below...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account Name (if new)</label>
              <input
                value={form.accountName}
                onChange={(e) => setForm({ ...form, accountName: e.target.value })}
                disabled={Boolean(form.accountId)}
                placeholder="Apex Logistics"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Stage</label>
              <select
                value={form.stage}
                onChange={(e) => setForm({ ...form, stage: e.target.value as DealStage })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {DEAL_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount</label>
              <input
                type="number"
                min={0}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Close Date</label>
              <input
                type="date"
                value={form.closeDate}
                onChange={(e) => setForm({ ...form, closeDate: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Next Step</label>
            <input
              value={form.nextStep}
              onChange={(e) => setForm({ ...form, nextStep: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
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
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Create Opportunity'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
