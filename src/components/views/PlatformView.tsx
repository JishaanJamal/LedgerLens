import React, { useMemo, useState } from 'react';
import { Boxes, PlugZap, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  PlatformItemRecord,
  PlatformStatus,
  UserRole,
} from '../../types';
import {
  createPlatformItem,
  deletePlatformItem,
  updatePlatformItem,
} from '../../lib/crmService';
import { Modal } from '../ui/Modal';

interface PlatformViewProps {
  uid: string;
  platformItems: PlatformItemRecord[];
  userRole: UserRole;
  recordCounts: {
    accounts: number;
    opportunities: number;
    cases: number;
    workflows: number;
  };
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const INTEGRATION_CATALOG = [
  { name: 'SAP S/4HANA ERP', category: 'ERP & Finance', configSummary: 'Sync billing invoices, credit holds, and fulfilled order status via REST webhook.' },
  { name: 'NetSuite Accounting', category: 'Accounting', configSummary: 'Push Closed Won opportunities to generate revenue recognition schedules.' },
  { name: 'Twilio Cloud Voice', category: 'Telephony', configSummary: 'Log inbound calls and SMS threads directly into Service Cloud omnichannel queues.' },
  { name: 'Slack Enterprise Grid', category: 'Messaging', configSummary: 'Mirror #deal-desk and #escalations approvals into external Slack workspaces.' },
];

const RBAC_MATRIX: Array<{ role: UserRole; leads: string; deals: string; cases: string; security: string }> = [
  { role: 'Admin', leads: 'Full Owner Admin', deals: 'Full + Approve + Rollback', cases: 'Full Admin Control', security: 'Full Admin (Jamal Ahmed)' },
  { role: 'Revenue Director', leads: 'Read / Write / Delete', deals: 'Full + Approve', cases: 'Read / Escalate', security: 'Executive Scope' },
  { role: 'Account Executive', leads: 'Owned + Convert', deals: 'Owned Read / Write', cases: 'Read Linked', security: 'Restricted' },
  { role: 'RevOps Lead', leads: 'Full Read / Score', deals: 'Full Forecast Edit', cases: 'Read Analytics', security: 'Workflow & Schema' },
  { role: 'Service Lead', leads: 'Read Only', deals: 'Read Linked', cases: 'Full + Resolve Lock', security: 'KB & Field Ops' },
];

export function PlatformView({
  uid,
  platformItems,
  userRole,
  recordCounts,
  onRefresh,
  onNotify,
}: PlatformViewProps) {
  const [tab, setTab] = useState<'CustomObject' | 'Integration' | 'Security'>('CustomObject');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [maskPii, setMaskPii] = useState(false);
  const [requireMfa, setRequireMfa] = useState(true);
  const [immutableAudit, setImmutableAudit] = useState(true);

  const [form, setForm] = useState({
    name: '',
    category: 'Asset',
    configSummary: '',
  });

  const customObjects = useMemo(
    () => platformItems.filter((i) => i.moduleType === 'CustomObject'),
    [platformItems]
  );
  const integrations = useMemo(
    () => platformItems.filter((i) => i.moduleType === 'Integration'),
    [platformItems]
  );

  const handleCreateObject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await createPlatformItem(uid, {
        moduleType: 'CustomObject',
        name: form.name,
        category: form.category || 'Custom Schema',
        status: 'Active',
        configSummary: form.configSummary || 'Fields: name (text), status (picklist), owner (ref), amount (number)',
        runsCount: 0,
        lastOutput: '',
      });
      setModalOpen(false);
      setForm({ name: '', category: 'Asset', configSummary: '' });
      await onRefresh();
      onNotify(`Custom object ${form.name} created.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create object.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectIntegration = async (item: typeof INTEGRATION_CATALOG[number]) => {
    const existing = integrations.find((i) => i.name === item.name);
    if (existing) {
      const next: PlatformStatus = existing.status === 'Connected' ? 'Paused' : 'Connected';
      await updatePlatformItem(existing.id, { status: next });
      await onRefresh();
      onNotify(`${item.name} set to ${next}.`);
      return;
    }
    try {
      await createPlatformItem(uid, {
        moduleType: 'Integration',
        name: item.name,
        category: item.category,
        status: 'Connected',
        configSummary: item.configSummary,
        runsCount: 0,
        lastOutput: '',
      });
      await onRefresh();
      onNotify(`${item.name} connected in AppExchange registry.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Connection failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Platform, Customization & Security</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Platform Builder
          </h1>
        </div>
        {tab === 'CustomObject' && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Custom Object
          </button>
        )}
      </div>

      {/* Segmented tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        <button
          onClick={() => setTab('CustomObject')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            tab === 'CustomObject' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          Custom Objects ({customObjects.length})
        </button>
        <button
          onClick={() => setTab('Integration')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            tab === 'Integration' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <PlugZap className="w-3.5 h-3.5" />
          AppExchange & APIs ({integrations.length})
        </button>
        <button
          onClick={() => setTab('Security')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            tab === 'Security' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Enterprise Security
        </button>
      </div>

      {/* Tab 1: Low-code Custom Objects */}
      {tab === 'CustomObject' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {customObjects.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900">No custom objects defined</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Extend LedgerLens with point-and-click schemas like Hardware Assets, Onboarding Projects, Partner Rebates, or Vendor Contracts.
              </p>
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create First Object
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {customObjects.map((obj) => (
                <div key={obj.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-blue-700">{obj.category} · {obj.status}</p>
                    <h2 className="text-sm font-semibold text-slate-900">{obj.name}</h2>
                    <p className="text-xs text-slate-600 font-mono leading-relaxed">{obj.configSummary}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await deletePlatformItem(obj.id);
                      await onRefresh();
                      onNotify('Custom object removed.');
                    }}
                    aria-label="Delete custom object"
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: AppExchange & Integrations */}
      {tab === 'Integration' && (
        <div className="grid md:grid-cols-2 gap-4">
          {INTEGRATION_CATALOG.map((cat) => {
            const linked = integrations.find((i) => i.name === cat.name);
            const connected = linked?.status === 'Connected';
            return (
              <div key={cat.name} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-500">
                    {cat.category} · {connected ? 'Connected' : linked ? 'Paused' : 'Available'}
                  </p>
                  <h2 className="text-sm font-semibold text-slate-900">{cat.name}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{cat.configSummary}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-mono text-slate-400">REST / Webhook Connector</span>
                  <button
                    onClick={() => handleConnectIntegration(cat)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      connected
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {connected ? 'Pause' : linked ? 'Resume' : 'Connect'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: Enterprise Security */}
      {tab === 'Security' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500 mb-1">Active Role</p>
              <p className="text-sm font-semibold text-slate-900">{userRole}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500 mb-1">Protected Records</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {recordCounts.accounts + recordCounts.opportunities + recordCounts.cases + recordCounts.workflows}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500 mb-1">Transport & Storage</p>
              <p className="text-sm font-semibold text-emerald-700">TLS 1.3 · Encrypted</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500 mb-1">Firestore Isolation</p>
              <p className="text-sm font-semibold text-slate-900">Owner-Scoped Rules</p>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Role-Based Access Control (RBAC) Matrix
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                    <th className="py-2.5 px-5">Role</th>
                    <th className="py-2.5 px-4">Leads</th>
                    <th className="py-2.5 px-4">Opportunities</th>
                    <th className="py-2.5 px-4">Service Cases</th>
                    <th className="py-2.5 px-5">Admin Scope</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {RBAC_MATRIX.map((row) => (
                    <tr key={row.role} className={row.role === userRole ? 'bg-blue-50/40' : ''}>
                      <td className="py-3 px-5 font-semibold text-slate-900">
                        {row.role}{row.role === userRole ? ' (You)' : ''}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{row.leads}</td>
                      <td className="py-3 px-4 text-slate-600">{row.deals}</td>
                      <td className="py-3 px-4 text-slate-600">{row.cases}</td>
                      <td className="py-3 px-5 text-slate-700 font-medium">{row.security}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">Field-Level Controls & Audit Policy</h2>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-slate-700">Mask contact emails & phone numbers in exported summaries</span>
                <input
                  type="checkbox"
                  checked={maskPii}
                  onChange={(e) => {
                    setMaskPii(e.target.checked);
                    onNotify(`PII masking preference ${e.target.checked ? 'enabled' : 'disabled'} for session.`);
                  }}
                  className="accent-slate-900 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-slate-700">Require verified Google identity (`email_verified == true`) for all writes</span>
                <input
                  type="checkbox"
                  checked={requireMfa}
                  onChange={() => setRequireMfa(true)}
                  readOnly
                  className="accent-slate-900 w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-slate-700">Lock workflow logs, forecasts, and messages as immutable audit trails</span>
                <input
                  type="checkbox"
                  checked={immutableAudit}
                  onChange={() => setImmutableAudit(true)}
                  readOnly
                  className="accent-slate-900 w-4 h-4"
                />
              </label>
            </div>
          </section>
        </div>
      )}

      {/* Custom object modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Custom Object">
        <form onSubmit={handleCreateObject} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Object Label *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Hardware_Asset__c"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Domain Category</label>
            <input
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Asset / Finance / Legal"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Field Schema Definition</label>
            <textarea
              rows={3}
              value={form.configSummary}
              onChange={(e) => setForm({ ...form, configSummary: e.target.value })}
              placeholder="serialNumber: string, warrantyEnd: date, accountRef: lookup(Account), replacementValue: currency"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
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
              {saving ? 'Saving...' : 'Create Object'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
