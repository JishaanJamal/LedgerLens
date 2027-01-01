import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  type CampaignItemRecord,
  type CampaignModuleType,
  type CampaignStatus,
  type CurrencyCode,
} from '../../types';
import {
  createCampaignItem,
  deleteCampaignItem,
  updateCampaignItem,
} from '../../lib/crmService';
import { Modal } from '../ui/Modal';

interface MarketingViewProps {
  uid: string;
  campaigns: CampaignItemRecord[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const MODULES: Array<{ id: CampaignModuleType; label: string; metricHint: string; amountHint: string }> = [
  { id: 'Campaign', label: 'Campaigns', metricHint: 'Leads Generated', amountHint: 'Budget' },
  { id: 'Journey', label: 'Journeys', metricHint: 'Enrolled Contacts', amountHint: 'Est. Attribution' },
  { id: 'Order', label: 'E-Commerce Orders', metricHint: 'Units Ordered', amountHint: 'Order Value' },
  { id: 'Loyalty', label: 'Loyalty Programs', metricHint: 'Active Members', amountHint: 'Liability / Credits' },
];

const STATUSES: CampaignStatus[] = ['Draft', 'Active', 'Paused', 'Completed'];

export function MarketingView({
  uid,
  campaigns,
  currency,
  onRefresh,
  onNotify,
}: MarketingViewProps) {
  const [moduleTab, setModuleTab] = useState<CampaignModuleType>('Campaign');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<CampaignItemRecord | null>(null);

  const [form, setForm] = useState({
    name: '',
    channel: 'Email',
    status: 'Active' as CampaignStatus,
    budgetOrAmount: '25000',
    metricValue: '0',
    metricLabel: 'Leads Generated',
    notes: '',
  });

  const activeMeta = MODULES.find((m) => m.id === moduleTab)!;

  const filtered = useMemo(
    () => campaigns.filter((c) => c.moduleType === moduleTab),
    [campaigns, moduleTab]
  );

  const totalCampaignBudget = campaigns
    .filter((c) => c.moduleType === 'Campaign')
    .reduce((s, c) => s + c.budgetOrAmount, 0);
  const activeJourneys = campaigns.filter((c) => c.moduleType === 'Journey' && c.status === 'Active').length;
  const orderRevenue = campaigns
    .filter((c) => c.moduleType === 'Order')
    .reduce((s, c) => s + c.budgetOrAmount, 0);
  const loyaltyMembers = campaigns
    .filter((c) => c.moduleType === 'Loyalty')
    .reduce((s, c) => s + c.metricValue, 0);

  const openCreate = () => {
    setForm({
      name: '',
      channel: moduleTab === 'Order' ? 'B2B Storefront' : moduleTab === 'Loyalty' ? 'Member Portal' : 'Email',
      status: 'Active',
      budgetOrAmount: moduleTab === 'Order' ? '18500' : '25000',
      metricValue: '0',
      metricLabel: activeMeta.metricHint,
      notes: '',
    });
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await createCampaignItem(uid, {
        moduleType: moduleTab,
        name: form.name,
        channel: form.channel,
        status: form.status,
        budgetOrAmount: Number(form.budgetOrAmount) || 0,
        metricValue: Number(form.metricValue) || 0,
        metricLabel: form.metricLabel || activeMeta.metricHint,
        notes: form.notes,
      });
      setModalOpen(false);
      await onRefresh();
      onNotify(`${moduleTab} saved.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (item: CampaignItemRecord, status: CampaignStatus) => {
    try {
      await updateCampaignItem(item.id, { status });
      setSelected({ ...item, status });
      await onRefresh();
      onNotify(`Status updated to ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Marketing & Commerce Cloud</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Campaigns, Journeys & Commerce
          </h1>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New {moduleTab}
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Campaign Budget</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatCurrency(totalCampaignBudget, currency, true)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Active Journeys</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700">{activeJourneys}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Commerce Order Value</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {formatCurrency(orderRevenue, currency, true)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Loyalty Members</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {loyaltyMembers.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto">
        {MODULES.map((mod) => {
          const count = campaigns.filter((c) => c.moduleType === mod.id).length;
          return (
            <button
              key={mod.id}
              onClick={() => setModuleTab(mod.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                moduleTab === mod.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mod.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Data table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">No {activeMeta.label.toLowerCase()} yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Orchestrate multi-channel demand generation, B2B/B2C storefront orders, and loyalty programs directly alongside CRM pipeline records.
            </p>
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create {moduleTab}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Name</th>
                  <th className="py-2.5 px-4">Channel</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">{activeMeta.metricHint}</th>
                  <th className="py-2.5 px-5 text-right">{activeMeta.amountHint}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {item.notes && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-md mt-0.5">{item.notes}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{item.channel || 'Omnichannel'}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">{item.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                      {item.metricValue.toLocaleString()}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(item.budgetOrAmount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`New ${moduleTab}`}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={
                moduleTab === 'Campaign'
                  ? 'Q2 Enterprise Executive Dinner'
                  : moduleTab === 'Journey'
                  ? 'Trial-to-Paid 14-Day Nurture'
                  : moduleTab === 'Order'
                  ? 'ORD-4021 Renewal Add-On'
                  : 'Platinum Tier Rewards'
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Channel</label>
              <input
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CampaignStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {activeMeta.amountHint} ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={form.budgetOrAmount}
                onChange={(e) => setForm({ ...form, budgetOrAmount: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{activeMeta.metricHint}</label>
              <input
                type="number"
                min={0}
                value={form.metricValue}
                onChange={(e) => setForm({ ...form, metricValue: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Steps / Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Audience criteria, touchpoint sequence, fulfillment details..."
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
              {saving ? 'Saving...' : `Save ${moduleTab}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ''}
        subtitle={selected ? `${selected.moduleType} · ${selected.channel}` : ''}
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <p className="text-xs text-slate-500 mb-1">{activeMeta.amountHint}</p>
                <p className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                  {formatCurrency(selected.budgetOrAmount, currency)}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <p className="text-xs text-slate-500 mb-1">{selected.metricLabel || activeMeta.metricHint}</p>
                <p className="font-mono tabular-nums text-lg font-semibold text-blue-700">
                  {selected.metricValue.toLocaleString()}
                </p>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {selected.notes || 'No additional notes recorded.'}
            </p>
            <div>
              <p className="text-xs font-medium text-slate-600 mb-2">Status</p>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((st) => (
                  <button
                    key={st}
                    onClick={() => handleStatusChange(selected, st)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                      selected.status === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="pt-2 flex items-center justify-between">
              <button
                onClick={async () => {
                  await deleteCampaignItem(selected.id);
                  setSelected(null);
                  await onRefresh();
                  onNotify(`${selected.moduleType} deleted.`);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
              <button
                onClick={() => setSelected(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
