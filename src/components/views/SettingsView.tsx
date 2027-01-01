import React, { useState } from 'react';
import { Database, Download, Save, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import type {
  AccountRecord,
  CurrencyCode,
  LeadRecord,
  OpportunityRecord,
  ServiceCaseRecord,
  TeamAccessScope,
  TeamInviteRecord,
  TeamInviteRole,
  UserProfile,
  UserRole,
  UserSettingsRecord,
} from '../../types';
import {
  DESIGNATED_ADMIN_EMAIL,
  createTeamInvite,
  deleteTeamInvite,
  isDesignatedAdminEmail,
  saveUserSettings,
  updateTeamInvite,
  updateUserProfileRole,
} from '../../lib/crmService';

interface SettingsViewProps {
  uid: string;
  profile: UserProfile;
  settings: UserSettingsRecord;
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  teamInvites: TeamInviteRecord[];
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
  teamInvites,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: SettingsViewProps) {
  const isAdmin = isDesignatedAdminEmail(profile.email) && profile.role === 'Admin';
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [role, setRole] = useState<UserRole>(profile.role);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [fiscalQuarter, setFiscalQuarter] = useState(settings.fiscalQuarter);
  const [approvalThreshold, setApprovalThreshold] = useState(String(settings.autonomousApprovalThreshold));
  const [autoScore, setAutoScore] = useState(settings.autoScoreNewLeads);
  const [saving, setSaving] = useState(false);

  // Team invite form (Admin only)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamInviteRole>('Account Executive');
  const [inviteScope, setInviteScope] = useState<TeamAccessScope>('Sales & Service');
  const [inviteNotes, setInviteNotes] = useState('');
  const [inviting, setInviting] = useState(false);

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    setInviting(true);
    try {
      await createTeamInvite(uid, {
        email: inviteEmail.trim(),
        displayName: inviteName.trim(),
        role: inviteRole,
        accessScope: inviteScope,
        status: 'Pending',
        notes: inviteNotes.trim(),
      });
      setInviteEmail('');
      setInviteName('');
      setInviteNotes('');
      await onRefresh();
      onNotify(`Saved invite for ${inviteEmail.trim()} (${inviteRole}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create team invite.', 'error');
    } finally {
      setInviting(false);
    }
  };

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

      {/* Admin-Only Team Invites & Read-Only Auditor Access */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              Team Invites & Read-Only Auditor Access
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Admin-controlled access directory assigning roles and scopes ({DESIGNATED_ADMIN_EMAIL}).
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Managed
          </span>
        </div>

        {!isAdmin ? (
          <p className="text-xs text-slate-500">
            Team invitations and read-only auditor links are managed exclusively by Admin ({DESIGNATED_ADMIN_EMAIL}). Your own CRM records remain strictly private to your account.
          </p>
        ) : (
          <>
            <form onSubmit={handleAddInvite} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Full Name</label>
                <input
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Sara Patel"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Work Email</label>
                <input
                  required
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="sara@company.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as TeamInviteRole)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Revenue Director">Revenue Director</option>
                  <option value="Account Executive">Account Executive</option>
                  <option value="RevOps Lead">RevOps Lead</option>
                  <option value="Service Lead">Service Lead</option>
                  <option value="Read-Only Auditor">Read-Only Auditor</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">Access Scope</label>
                <select
                  value={inviteScope}
                  onChange={(e) => setInviteScope(e.target.value as TeamAccessScope)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Full Workspace">Full Workspace</option>
                  <option value="Sales & Service">Sales & Service</option>
                  <option value="Analytics Only">Analytics Only</option>
                  <option value="Compliance Audit">Compliance Audit</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={inviting}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {inviting ? 'Saving...' : 'Add Invite'}
              </button>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 border-b border-slate-200">Member</th>
                    <th className="py-2 px-3 border-b border-slate-200">Role</th>
                    <th className="py-2 px-3 border-b border-slate-200">Scope</th>
                    <th className="py-2 px-3 border-b border-slate-200">Status</th>
                    <th className="py-2 px-3 border-b border-slate-200 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teamInvites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-slate-900">{inv.displayName}</p>
                        <p className="text-[11px] text-slate-500">{inv.email}</p>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{inv.role}</td>
                      <td className="py-2.5 px-3 text-slate-600">{inv.accessScope}</td>
                      <td className={`py-2.5 px-3 font-medium ${inv.status === 'Active' ? 'text-emerald-700' : inv.status === 'Revoked' ? 'text-red-700' : 'text-amber-700'}`}>
                        {inv.status}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={async () => {
                            const next = inv.status === 'Active' ? 'Revoked' : 'Active';
                            await updateTeamInvite(inv.id, { status: next });
                            await onRefresh();
                            onNotify(`${inv.displayName} marked ${next}.`);
                          }}
                          className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          {inv.status === 'Active' ? 'Revoke' : 'Activate'}
                        </button>
                        <button
                          onClick={async () => {
                            await deleteTeamInvite(inv.id);
                            await onRefresh();
                            onNotify(`Removed invite for ${inv.email}.`);
                          }}
                          aria-label={`Remove ${inv.email}`}
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {teamInvites.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 px-3 text-center text-slate-500">
                        No team members or read-only auditors added yet. Add an invite above to start building your access directory.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Note: Each signed-in account currently retains strict record ownership under Firestore security rules; this directory tracks approved team seats, roles, and auditor scopes managed by Admin.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
