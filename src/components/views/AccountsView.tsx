import React, { useMemo, useState } from 'react';
import { Plus, RefreshCw, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  type AccountRecord,
  type AccountTier,
  type ContactInfluence,
  type ContactRecord,
  type CurrencyCode,
  type OpportunityRecord,
  type ServiceCaseRecord,
} from '../../types';
import {
  createAccount,
  createContact,
  deleteAccount,
  deleteContact,
  updateAccount,
} from '../../lib/crmService';
import { evaluateAccountHealthWithAi } from '../../lib/aiApi';
import { Modal } from '../ui/Modal';
import { EmptyState } from '../ui/EmptyState';
import { useLanguage } from '../../lib/i18n';

interface AccountsViewProps {
  uid: string;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const TIERS: AccountTier[] = ['Enterprise', 'Mid-Market', 'Commercial'];
const INFLUENCES: ContactInfluence[] = [
  'Economic Buyer',
  'Champion',
  'Technical Evaluator',
  'Stakeholder',
];

export function AccountsView({
  uid,
  accounts,
  contacts,
  opportunities,
  cases,
  currency,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: AccountsViewProps) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<'accounts' | 'contacts'>('accounts');
  const [search, setSearch] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<AccountRecord | null>(null);
  const [accountModal, setAccountModal] = useState(false);
  const [contactModal, setContactModal] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [accForm, setAccForm] = useState({
    name: '',
    industry: 'Technology',
    tier: 'Enterprise' as AccountTier,
    annualRevenue: '250000',
    city: '',
    country: 'United States',
    website: '',
  });

  const [cntForm, setCntForm] = useState({
    firstName: '',
    lastName: '',
    accountId: '',
    title: '',
    email: '',
    phone: '',
    influence: 'Champion' as ContactInfluence,
  });

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts
      .filter((a) =>
        !q
          ? true
          : a.name.toLowerCase().includes(q) ||
            a.industry.toLowerCase().includes(q) ||
            a.country.toLowerCase().includes(q)
      )
      .sort((a, b) => b.annualRevenue - a.annualRevenue);
  }, [accounts, search]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) =>
      !q
        ? true
        : `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
          c.accountName.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q)
    );
  }, [contacts, search]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accForm.name.trim()) return;
    setSaving(true);
    try {
      await createAccount(uid, {
        name: accForm.name,
        industry: accForm.industry,
        tier: accForm.tier,
        annualRevenue: Math.max(0, Number(accForm.annualRevenue) || 0),
        healthStatus: 'Healthy',
        churnRisk: 15,
        city: accForm.city,
        country: accForm.country,
        website: accForm.website,
        aiSummary: 'Run AI account health evaluation to assess retention risk and expansion plays.',
      });
      setAccountModal(false);
      setAccForm({
        name: '',
        industry: 'Technology',
        tier: 'Enterprise',
        annualRevenue: '250000',
        city: '',
        country: 'United States',
        website: '',
      });
      await onRefresh();
      onNotify(`Account "${accForm.name}" created.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create account.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cntForm.firstName.trim() || !cntForm.lastName.trim()) return;
    setSaving(true);
    try {
      const matched = accounts.find((a) => a.id === cntForm.accountId);
      await createContact(uid, {
        accountId: matched?.id || '',
        accountName: matched?.name || 'Unassigned',
        firstName: cntForm.firstName,
        lastName: cntForm.lastName,
        title: cntForm.title,
        email: cntForm.email,
        phone: cntForm.phone,
        influence: cntForm.influence,
      });
      setContactModal(false);
      setCntForm({
        firstName: '',
        lastName: '',
        accountId: '',
        title: '',
        email: '',
        phone: '',
        influence: 'Champion',
      });
      await onRefresh();
      onNotify(`Contact ${cntForm.firstName} ${cntForm.lastName} added.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create contact.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEvaluateHealth = async (account: AccountRecord) => {
    setEvaluating(true);
    try {
      const linkedCases = cases.filter(
        (c) => c.accountId === account.id || c.accountName === account.name
      );
      const openCases = linkedCases.filter((c) => c.status !== 'Resolved').length;
      const escalatedCases = linkedCases.filter((c) => c.status === 'Escalated').length;
      const openPipelineValue = opportunities
        .filter(
          (o) =>
            (o.accountId === account.id || o.accountName === account.name) &&
            o.stage !== 'Closed Won' &&
            o.stage !== 'Closed Lost'
        )
        .reduce((sum, o) => sum + o.amount, 0);

      const res = await evaluateAccountHealthWithAi(
        account,
        openCases,
        escalatedCases,
        openPipelineValue
      );
      const summary = `${res.aiSummary} Expansion play: ${res.expansionPlay}`;
      await updateAccount(account.id, {
        healthStatus: res.healthStatus,
        churnRisk: res.churnRisk,
        aiSummary: summary,
      });
      setSelectedAccount({
        ...account,
        healthStatus: res.healthStatus,
        churnRisk: res.churnRisk,
        aiSummary: summary,
      });
      await onRefresh();
      onNotify(`Health forecast updated for ${account.name}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Health evaluation failed.', 'error');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Customer 360 Directory</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.accounts}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setContactModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Contact
          </button>
          <button
            onClick={() => setAccountModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Account
          </button>
        </div>
      </div>

      {accounts.length === 0 && contacts.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          description="Centralize customer accounts, stakeholders, ARR, open cases, and AI churn forecasts in one Customer 360 directory."
          primaryLabel="Create First Account"
          onPrimary={() => setAccountModal(true)}
          onLoadSample={onLoadSample}
          loadingSample={loadingSample}
        />
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                onClick={() => setSubTab('accounts')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  subTab === 'accounts'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Accounts ({accounts.length})
              </button>
              <button
                onClick={() => setSubTab('contacts')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  subTab === 'contacts'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Contacts ({contacts.length})
              </button>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={subTab === 'accounts' ? 'Search accounts...' : 'Search contacts...'}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {subTab === 'accounts' ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Account</th>
                      <th className="py-2.5 px-4">Tier · Industry</th>
                      <th className="py-2.5 px-4">Health</th>
                      <th className="py-2.5 px-4 text-right">Churn Risk</th>
                      <th className="py-2.5 px-5 text-right">ARR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredAccounts.map((acc) => (
                      <tr
                        key={acc.id}
                        onClick={() => setSelectedAccount(acc)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900">{acc.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {[acc.city, acc.country].filter(Boolean).join(', ') || acc.website || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {acc.tier} · {acc.industry}
                        </td>
                        <td
                          className={`py-3 px-4 text-xs font-medium ${
                            acc.healthStatus === 'At Risk'
                              ? 'text-red-700'
                              : acc.healthStatus === 'Watch'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {acc.healthStatus}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                          {acc.churnRisk}%
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrency(acc.annualRevenue, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Contact</th>
                      <th className="py-2.5 px-4">Account</th>
                      <th className="py-2.5 px-4">Role Influence</th>
                      <th className="py-2.5 px-4">Email · Phone</th>
                      <th className="py-2.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredContacts.map((cnt) => (
                      <tr key={cnt.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900">
                            {cnt.firstName} {cnt.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{cnt.title || '—'}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{cnt.accountName}</td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-600">{cnt.influence}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {[cnt.email, cnt.phone].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            onClick={async () => {
                              await deleteContact(cnt.id);
                              await onRefresh();
                              onNotify(`Deleted contact ${cnt.firstName} ${cnt.lastName}.`);
                            }}
                            aria-label="Delete contact"
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* Account 360 Detail Modal */}
      <Modal
        open={Boolean(selectedAccount)}
        onClose={() => setSelectedAccount(null)}
        title={selectedAccount?.name || 'Account'}
        subtitle={
          selectedAccount
            ? `${selectedAccount.tier} · ${selectedAccount.industry} · ${formatCurrency(selectedAccount.annualRevenue, currency)} ARR`
            : ''
        }
        maxWidth="xl"
      >
        {selectedAccount && (
          <div className="space-y-5">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-900">
                  AI Health & Churn Forecast ({selectedAccount.healthStatus} · {selectedAccount.churnRisk}% risk)
                </div>
                <button
                  onClick={() => handleEvaluateHealth(selectedAccount)}
                  disabled={evaluating}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 text-xs font-semibold text-blue-700 rounded-md hover:bg-blue-50 cursor-pointer disabled:opacity-50"
                >
                  {evaluating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  {evaluating ? 'Evaluating...' : 'Evaluate Health'}
                </button>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedAccount.aiSummary}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">Linked Opportunities</h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-3">
                  {opportunities
                    .filter((o) => o.accountId === selectedAccount.id || o.accountName === selectedAccount.name)
                    .map((o) => (
                      <div key={o.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-800 truncate">{o.name}</span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {formatCurrency(o.amount, currency)}
                        </span>
                      </div>
                    ))}
                  {opportunities.filter(
                    (o) => o.accountId === selectedAccount.id || o.accountName === selectedAccount.name
                  ).length === 0 && (
                    <p className="py-4 text-xs text-slate-400">No linked deals.</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-800 mb-2">Linked Service Cases</h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-3">
                  {cases
                    .filter((c) => c.accountId === selectedAccount.id || c.accountName === selectedAccount.name)
                    .map((c) => (
                      <div key={c.id} className="py-2.5 text-xs">
                        <p className="text-slate-800 truncate">{c.subject}</p>
                        <p className="text-slate-400 mt-0.5">{c.priority} · {c.status}</p>
                      </div>
                    ))}
                  {cases.filter(
                    (c) => c.accountId === selectedAccount.id || c.accountName === selectedAccount.name
                  ).length === 0 && (
                    <p className="py-4 text-xs text-slate-400">No linked cases.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button
                onClick={async () => {
                  await deleteAccount(selectedAccount.id);
                  setSelectedAccount(null);
                  await onRefresh();
                  onNotify(`Deleted account "${selectedAccount.name}".`);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Account
              </button>
              <button
                onClick={() => setSelectedAccount(null)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* New Account Modal */}
      <Modal open={accountModal} onClose={() => setAccountModal(false)} title="Create Account">
        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Account Name *</label>
            <input
              required
              value={accForm.name}
              onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Industry</label>
              <input
                value={accForm.industry}
                onChange={(e) => setAccForm({ ...accForm, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tier</label>
              <select
                value={accForm.tier}
                onChange={(e) => setAccForm({ ...accForm, tier: e.target.value as AccountTier })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {TIERS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ARR</label>
              <input
                type="number"
                min={0}
                value={accForm.annualRevenue}
                onChange={(e) => setAccForm({ ...accForm, annualRevenue: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                value={accForm.city}
                onChange={(e) => setAccForm({ ...accForm, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
              <input
                value={accForm.country}
                onChange={(e) => setAccForm({ ...accForm, country: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
              <input
                value={accForm.website}
                onChange={(e) => setAccForm({ ...accForm, website: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAccountModal(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Contact Modal */}
      <Modal open={contactModal} onClose={() => setContactModal(false)} title="Add Contact">
        <form onSubmit={handleCreateContact} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">First Name *</label>
              <input
                required
                value={cntForm.firstName}
                onChange={(e) => setCntForm({ ...cntForm, firstName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Last Name *</label>
              <input
                required
                value={cntForm.lastName}
                onChange={(e) => setCntForm({ ...cntForm, lastName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account</label>
              <select
                value={cntForm.accountId}
                onChange={(e) => setCntForm({ ...cntForm, accountId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Unassigned</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Influence Role</label>
              <select
                value={cntForm.influence}
                onChange={(e) => setCntForm({ ...cntForm, influence: e.target.value as ContactInfluence })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {INFLUENCES.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <input
                value={cntForm.title}
                onChange={(e) => setCntForm({ ...cntForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={cntForm.email}
                onChange={(e) => setCntForm({ ...cntForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setContactModal(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Contact'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
