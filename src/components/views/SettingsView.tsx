import React, { useState } from 'react';
import { Database, Download, Save } from 'lucide-react';
import type {
  AccountRecord,
  CurrencyCode,
  LeadRecord,
  OpportunityRecord,
  ServiceCaseRecord,
  UserProfile,
  UserRole,
  UserSettingsRecord,
} from '../../types';
import { isDesignatedAdminEmail, saveUserSettings, updateUserProfileRole } from '../../lib/crmService';

interface SettingsViewProps {
  uid: string;
  profile: UserProfile;
  settings: UserSettingsRecord;
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const STANDARD_ROLES: UserRole[] = [
  'Revenue Director',
  'Account Executive',
  'RevOps Lead',
  'Service Lead',
];

function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] ?? '';
          const str = String(val).replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(',')
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsView({
  uid,
  profile,
  settings,
  accounts,
  leads,
  opportunities,
  cases,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [role, setRole] = useState<UserRole>(profile.role);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [fiscalQuarter, setFiscalQuarter] = useState(settings.fiscalQuarter);
  const [approvalThreshold, setApprovalThreshold] = useState(String(settings.autonomousApprovalThreshold));
  const [autoScore, setAutoScore] = useState(settings.autoScoreNewLeads);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all([
        updateUserProfileRole(uid, displayName, role),
        saveUserSettings(uid, {
          currency,
          fiscalQuarter,
          autonomousApprovalThreshold: Math.max(0, Number(approvalThreshold) || 0),
          autoScoreNewLeads: autoScore,
        }),
      ]);
      await onRefresh();
      onNotify('Workspace settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs font-medium text-slate-500 mb-1">Workspace Administration</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Settings & Data
        </h1>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="font-display text-base font-semibold text-slate-900">Executive Profile & Preferences</h2>
          <p className="text-xs text-slate-500 mt-0.5">Configure your display identity, reporting currency, and automation guardrails.</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Display Name</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Workspace Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {(isDesignatedAdminEmail(profile.email) ? (['Admin', ...STANDARD_ROLES] as UserRole[]) : STANDARD_ROLES).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Fiscal Quarter</label>
            <input
              value={fiscalQuarter}
              onChange={(e) => setFiscalQuarter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Approval Threshold</label>
            <input
              type="number"
              min={0}
              value={approvalThreshold}
              onChange={(e) => setApprovalThreshold(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={autoScore}
            onChange={(e) => setAutoScore(e.target.checked)}
            className="w-4 h-4 accent-blue-700 rounded"
          />
          <span>Automatically run predictive AI scoring when new leads are created</span>
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Data Export & Sample Dataset</h2>
          <p className="text-xs text-slate-500 mt-0.5">Download CSV snapshots of your live workspace or load curated enterprise sample records.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => downloadCsv('ledgerlens-accounts.csv', accounts.map(({ id, name, industry, tier, annualRevenue, healthStatus, churnRisk }) => ({ id, name, industry, tier, annualRevenue, healthStatus, churnRisk })))}
            disabled={accounts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Accounts CSV
          </button>
          <button
            onClick={() => downloadCsv('ledgerlens-opportunities.csv', opportunities.map(({ id, name, accountName, stage, amount, probability, closeDate, dealRisk }) => ({ id, name, accountName, stage, amount, probability, closeDate, dealRisk })))}
            disabled={opportunities.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Opportunities CSV
          </button>
          <button
            onClick={() => downloadCsv('ledgerlens-leads.csv', leads.map(({ id, name, company, source, status, estimatedValue, aiScore }) => ({ id, name, company, source, status, estimatedValue, aiScore })))}
            disabled={leads.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Leads CSV
          </button>
          <button
            onClick={() => downloadCsv('ledgerlens-cases.csv', cases.map(({ id, subject, accountName, priority, status, channel }) => ({ id, subject, accountName, priority, status, channel })))}
            disabled={cases.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Cases CSV
          </button>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Signed in as <span className="font-medium text-slate-800">{profile.email}</span>
          </p>
          <button
            onClick={onLoadSample}
            disabled={loadingSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg hover:bg-slate-200 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            {loadingSample ? 'Loading sample data...' : 'Load Enterprise Sample Data'}
          </button>
        </div>
      </section>
    </div>
  );
}
