import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Globe2, Handshake } from 'lucide-react';
import {
  formatCurrency,
  type CurrencyCode,
  type FieldOpItemRecord,
  type FieldOpModuleType,
  type FieldOpStatus,
} from '../../types';
import {
  createFieldOpItem,
  deleteFieldOpItem,
  updateFieldOpItem,
} from '../../lib/crmService';
import { Modal } from '../ui/Modal';

interface PartnersViewProps {
  uid: string;
  fieldOps: FieldOpItemRecord[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const STATUSES: FieldOpStatus[] = ['Active', 'Scheduled', 'Draft', 'Completed'];

export function PartnersView({
  uid,
  fieldOps,
  currency,
  onRefresh,
  onNotify,
}: PartnersViewProps) {
  const [tab, setTab] = useState<'Territory' | 'Partner'>('Territory');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<FieldOpItemRecord | null>(null);
  const [form, setForm] = useState({
    moduleType: 'Territory' as 'Territory' | 'Partner',
    name: '',
    regionOrCategory: 'North America',
    ownerName: '',
    status: 'Active' as FieldOpStatus,
    targetValue: '500000',
    details: '',
  });

  const territories = useMemo(
    () => fieldOps.filter((i) => i.moduleType === 'Territory'),
    [fieldOps]
  );
  const partners = useMemo(
    () => fieldOps.filter((i) => i.moduleType === 'Partner'),
    [fieldOps]
  );

  const items = tab === 'Territory' ? territories : partners;
  const totalQuota = territories.reduce((s, t) => s + (t.targetValue || 0), 0);
  const totalPartnerTarget = partners.reduce((s, p) => s + (p.targetValue || 0), 0);

  const openCreate = (kind: 'Territory' | 'Partner') => {
    setForm({
      moduleType: kind,
      name: '',
      regionOrCategory: kind === 'Territory' ? 'North America' : 'Systems Integrator',
      ownerName: '',
      status: 'Active',
      targetValue: kind === 'Territory' ? '500000' : '150000',
      details: '',
    });
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await createFieldOpItem(uid, {
        moduleType: form.moduleType as FieldOpModuleType,
        name: form.name,
        regionOrCategory: form.regionOrCategory,
        ownerName: form.ownerName,
        status: form.status,
        targetValue: Number(form.targetValue) || 0,
        details: form.details,
      });
      setModalOpen(false);
      setTab(form.moduleType);
      await onRefresh();
      onNotify(`${form.moduleType} added to Sales Cloud.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (item: FieldOpItemRecord, status: FieldOpStatus) => {
    try {
      await updateFieldOpItem(item.id, { status });
      setSelected({ ...item, status });
      await onRefresh();
      onNotify(`Updated ${item.name} to ${status}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Sales Cloud Coverage</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Territories & Partners
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => openCreate('Partner')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Partner
          </button>
          <button
            onClick={() => openCreate('Territory')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Territory
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Active Territories</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">{territories.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Assigned Quota</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700">
            {formatCurrency(totalQuota, currency, true)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Channel Partners</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">{partners.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-1">Partner Commit</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {formatCurrency(totalPartnerTarget, currency, true)}
          </p>
        </div>
      </div>

      {/* Segmented switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
        <button
          onClick={() => setTab('Territory')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'Territory' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Globe2 className="w-3.5 h-3.5" />
          Territories ({territories.length})
        </button>
        <button
          onClick={() => setTab('Partner')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            tab === 'Partner' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Handshake className="w-3.5 h-3.5" />
          Channel Partners ({partners.length})
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {items.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              No {tab === 'Territory' ? 'sales territories' : 'channel partners'} configured yet
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {tab === 'Territory'
                ? 'Organize regional pods, assign territory owners, and track revenue quotas.'
                : 'Manage resellers, VARs, and systems integrators contributing co-sell pipeline.'}
            </p>
            <button
              onClick={() => openCreate(tab)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First {tab}
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">{tab === 'Territory' ? 'Territory' : 'Partner Name'}</th>
                  <th className="py-2.5 px-4">{tab === 'Territory' ? 'Region' : 'Tier / Type'}</th>
                  <th className="py-2.5 px-4">Owner / Lead</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-5 text-right">{tab === 'Territory' ? 'Quota Target' : 'Annual Commit'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {item.details && (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-md mt-0.5">{item.details}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{item.regionOrCategory || 'Global'}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{item.ownerName || 'Unassigned'}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700">{item.status}</td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-sm font-medium text-slate-900">
                      {formatCurrency(item.targetValue, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.moduleType === 'Territory' ? 'New Sales Territory' : 'New Channel Partner'}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={form.moduleType === 'Territory' ? 'EMEA Enterprise Pod A' : 'CloudBridge Consulting'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {form.moduleType === 'Territory' ? 'Region' : 'Partner Category'}
              </label>
              <input
                value={form.regionOrCategory}
                onChange={(e) => setForm({ ...form, regionOrCategory: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Owner / Contact Lead</label>
              <input
                value={form.ownerName}
                onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                placeholder="Jordan Ellis"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {form.moduleType === 'Territory' ? `Quota (${currency})` : `Annual Commit (${currency})`}
              </label>
              <input
                type="number"
                min={0}
                value={form.targetValue}
                onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as FieldOpStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Coverage Notes & Rules</label>
            <textarea
              rows={3}
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              placeholder="Named accounts, commission tier, or co-sell rules..."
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
              {saving ? 'Saving...' : `Save ${form.moduleType}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ''}
        subtitle={selected ? `${selected.moduleType} · ${selected.regionOrCategory || 'Global'} · ${selected.ownerName || 'Unassigned'}` : ''}
      >
        {selected && (
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
              <p className="text-xs text-slate-500 mb-1">
                {selected.moduleType === 'Territory' ? 'Quota Target' : 'Annual Partner Commit'}
              </p>
              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {formatCurrency(selected.targetValue, currency)}
              </p>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {selected.details || 'No coverage notes recorded.'}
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
                  await deleteFieldOpItem(selected.id);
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
