import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, Save, Send, Sparkles, Trash2 } from 'lucide-react';
import {
  formatCurrency,
  type AccountRecord,
  type CampaignItemRecord,
  type ChannelMessageRecord,
  type ContactRecord,
  type CurrencyCode,
  type ForecastAnalysisResult,
  type ForecastSnapshotRecord,
  type LeadRecord,
  type OpportunityRecord,
  type ServiceCaseRecord,
} from '../../types';
import { askRevenueAnalyst, generateForecastWithAi } from '../../lib/aiApi';
import { deleteForecastSnapshot, saveForecastSnapshot } from '../../lib/crmService';
import { useLanguage } from '../../lib/i18n';

interface AnalyticsViewProps {
  uid: string;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  campaigns: CampaignItemRecord[];
  messages: ChannelMessageRecord[];
  forecasts: ForecastSnapshotRecord[];
  currency: CurrencyCode;
  fiscalQuarter: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

export function AnalyticsView({
  uid,
  accounts,
  contacts,
  leads,
  opportunities,
  cases,
  campaigns,
  messages,
  forecasts,
  currency,
  fiscalQuarter,
  onRefresh,
  onNotify,
}: AnalyticsViewProps) {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<'forecast' | 'builder' | 'data360'>('forecast');
  const [reportEntity, setReportEntity] = useState<'opportunities' | 'leads' | 'accounts' | 'cases'>('opportunities');
  const [reportChartType, setReportChartType] = useState<'bar' | 'area'>('bar');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [forecast, setForecast] = useState<ForecastAnalysisResult | null>(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [savingSnap, setSavingSnap] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const customReportData = useMemo(() => {
    const map = new Map<string, number>();
    if (reportEntity === 'opportunities') {
      for (const o of opportunities) map.set(o.stage, (map.get(o.stage) || 0) + o.amount);
    } else if (reportEntity === 'leads') {
      for (const l of leads) map.set(l.status, (map.get(l.status) || 0) + l.estimatedValue);
    } else if (reportEntity === 'accounts') {
      for (const a of accounts) map.set(a.tier, (map.get(a.tier) || 0) + a.annualRevenue);
    } else {
      for (const c of cases) map.set(c.channel, (map.get(c.channel) || 0) + 1);
    }
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [reportEntity, opportunities, leads, accounts, cases]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || accounts[0] || null,
    [accounts, selectedAccountId]
  );

  const profile360 = useMemo(() => {
    if (!activeAccount) return null;
    const nameLower = activeAccount.name.toLowerCase();
    return {
      account: activeAccount,
      contacts: contacts.filter((c) => c.accountId === activeAccount.id || c.accountName.toLowerCase() === nameLower),
      opportunities: opportunities.filter((o) => o.accountId === activeAccount.id || o.accountName.toLowerCase() === nameLower),
      cases: cases.filter((c) => c.accountId === activeAccount.id || c.accountName.toLowerCase() === nameLower),
      orders: campaigns.filter((c) => c.moduleType === 'Order'),
      messages: messages.filter((m) => m.recordRef.toLowerCase().includes(nameLower) || m.body.toLowerCase().includes(nameLower)),
    };
  }, [activeAccount, contacts, opportunities, cases, campaigns, messages]);

  const churnChartData = useMemo(
    () =>
      [...accounts]
        .sort((a, b) => b.churnRisk - a.churnRisk)
        .slice(0, 6)
        .map((a) => ({
          name: a.name.split(' ').slice(0, 2).join(' '),
          churnRisk: a.churnRisk,
        })),
    [accounts]
  );

  const baselineProjections = useMemo(() => {
    const openTotal = opportunities
      .filter((o) => o.stage !== 'Closed Lost' && o.stage !== 'Closed Won')
      .reduce((s, o) => s + o.amount, 0);
    const weightedTotal = opportunities
      .filter((o) => o.stage !== 'Closed Lost' && o.stage !== 'Closed Won')
      .reduce((s, o) => s + (o.amount * o.probability) / 100, 0);
    const won = opportunities.filter((o) => o.stage === 'Closed Won').reduce((s, o) => s + o.amount, 0);

    return [
      { month: 'Jan', conservative: Math.round(won + weightedTotal * 0.15), expected: Math.round(won + weightedTotal * 0.25), bestCase: Math.round(won + openTotal * 0.25) },
      { month: 'Feb', conservative: Math.round(won + weightedTotal * 0.35), expected: Math.round(won + weightedTotal * 0.52), bestCase: Math.round(won + openTotal * 0.48) },
      { month: 'Mar', conservative: Math.round(won + weightedTotal * 0.62), expected: Math.round(won + weightedTotal * 0.8), bestCase: Math.round(won + openTotal * 0.72) },
      { month: 'Apr', conservative: Math.round(won + weightedTotal * 0.82), expected: Math.round(won + weightedTotal), bestCase: Math.round(won + openTotal * 0.92) },
    ];
  }, [opportunities]);

  const activeChartData = forecast?.monthlyProjections?.length
    ? forecast.monthlyProjections
    : baselineProjections;

  const handleRunForecast = async () => {
    if (opportunities.length === 0) {
      onNotify('Add at least one opportunity before running an AI forecast.', 'error');
      return;
    }
    setForecastLoading(true);
    try {
      const res = await generateForecastWithAi(fiscalQuarter, opportunities);
      setForecast(res);
      onNotify('AI predictive revenue forecast updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Forecast failed.', 'error');
    } finally {
      setForecastLoading(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (!forecast) return;
    setSavingSnap(true);
    try {
      await saveForecastSnapshot(uid, {
        title: forecast.title,
        horizon: fiscalQuarter,
        expectedTotal: forecast.expectedTotal,
        bestCaseTotal: forecast.bestCaseTotal,
        conservativeTotal: forecast.conservativeTotal,
        summary: forecast.summary,
      });
      await onRefresh();
      onNotify('Forecast snapshot saved to workspace history.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save snapshot.', 'error');
    } finally {
      setSavingSnap(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 3) return;
    setAsking(true);
    try {
      const res = await askRevenueAnalyst(question, {
        fiscalQuarter,
        currency,
        accountCount: accounts.length,
        atRiskAccounts: accounts.filter((a) => a.healthStatus === 'At Risk').map((a) => ({ name: a.name, arr: a.annualRevenue, churnRisk: a.churnRisk })),
        openLeads: leads.slice(0, 15).map((l) => ({ company: l.company, status: l.status, aiScore: l.aiScore, estimatedValue: l.estimatedValue })),
        opportunities: opportunities.slice(0, 20).map((o) => ({ name: o.name, accountName: o.accountName, stage: o.stage, amount: o.amount, probability: o.probability, dealRisk: o.dealRisk })),
        openCases: cases.filter((c) => c.status !== 'Resolved').map((c) => ({ accountName: c.accountName, priority: c.priority, status: c.status, subject: c.subject })),
      });
      setAnswer(res.answer);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Analyst query failed.', 'error');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">AI Forecasting & Risk Modeling · {fiscalQuarter}</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.analytics}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {forecast && (
            <button
              onClick={handleSaveSnapshot}
              disabled={savingSnap}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Save Snapshot
            </button>
          )}
          <button
            onClick={handleRunForecast}
            disabled={forecastLoading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {forecastLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {forecastLoading ? 'Computing forecast...' : 'Run AI Revenue Forecast'}
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        <button
          onClick={() => setSubTab('forecast')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'forecast' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Predictive Forecast
        </button>
        <button
          onClick={() => setSubTab('builder')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'builder' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Custom Report Builder
        </button>
        <button
          onClick={() => setSubTab('data360')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
            subTab === 'data360' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Data 360 Profile
        </button>
      </div>

      {subTab === 'builder' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Custom Report Builder</h2>
              <p className="text-xs text-slate-500 mt-0.5">Visualize live CRM slices by object and chart type</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reportEntity}
                onChange={(e) => setReportEntity(e.target.value as typeof reportEntity)}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="opportunities">Opportunities by Stage (Value)</option>
                <option value="leads">Leads by Status (Est. Value)</option>
                <option value="accounts">Accounts by Tier (ARR)</option>
                <option value="cases">Cases by Channel (Count)</option>
              </select>
              <select
                value={reportChartType}
                onChange={(e) => setReportChartType(e.target.value as 'bar' | 'area')}
                className="text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="bar">Bar Chart</option>
                <option value="area">Area Chart</option>
              </select>
            </div>
          </div>
          <div className="h-[300px]">
            {customReportData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                {reportChartType === 'bar' ? (
                  <BarChart data={customReportData} margin={{ top: 24, right: 20, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => reportEntity === 'cases' ? String(v) : formatCurrency(Number(v), currency, true)} />
                    <Tooltip formatter={(val: unknown) => reportEntity === 'cases' ? String(val) : formatCurrency(Number(val), currency)} />
                    <Bar dataKey="value" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={48}>
                      <LabelList
                        dataKey="value"
                        position="top"
                        formatter={(val: unknown) =>
                          reportEntity === 'cases' ? String(val ?? 0) : formatCurrency(Number(val) || 0, currency, true)
                        }
                        style={{ fill: '#0f172a', fontSize: 11, fontWeight: 600 }}
                      />
                    </Bar>
                  </BarChart>
                ) : (
                  <AreaChart data={customReportData} margin={{ top: 24, right: 24, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => reportEntity === 'cases' ? String(v) : formatCurrency(Number(v), currency, true)} />
                    <Tooltip formatter={(val: unknown) => reportEntity === 'cases' ? String(val) : formatCurrency(Number(val), currency)} />
                    <Area type="monotone" dataKey="value" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.14} strokeWidth={2} dot={{ r: 3, fill: '#1d4ed8' }}>
                      <LabelList
                        dataKey="value"
                        position="top"
                        offset={8}
                        formatter={(val: unknown) =>
                          reportEntity === 'cases' ? String(val ?? 0) : formatCurrency(Number(val) || 0, currency, true)
                        }
                        style={{ fill: '#0f172a', fontSize: 11, fontWeight: 600 }}
                      />
                    </Area>
                  </AreaChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No live records exist for this dataset yet.
              </div>
            )}
          </div>
        </section>
      )}

      {subTab === 'data360' && (
        <section className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Data 360 Customer Profile</h2>
              <p className="text-xs text-slate-500 mt-0.5">Unified real-time graph joining Accounts, Contacts, Deals, Cases, Orders, and Messages</p>
            </div>
            <select
              value={activeAccount?.id || ''}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white min-w-[220px]"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          {!profile360 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              Add an account to inspect its unified Data 360 profile.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500 mb-1">ARR & Tier</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                    {formatCurrency(profile360.account.annualRevenue, currency, true)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{profile360.account.tier}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500 mb-1">Health & Churn Risk</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                    {profile360.account.churnRisk}%
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{profile360.account.healthStatus}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500 mb-1">Linked Opportunities</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-blue-700">
                    {profile360.opportunities.length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500 mb-1">Linked Cases & Contacts</p>
                  <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                    {profile360.cases.length} / {profile360.contacts.length}
                  </p>
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Opportunities & Contacts</h3>
                  {profile360.opportunities.map((o) => (
                    <div key={o.id} className="text-xs flex justify-between gap-2 py-1.5 border-b border-slate-100">
                      <span className="text-slate-800 font-medium">{o.name} · {o.stage}</span>
                      <span className="font-mono tabular-nums text-slate-700">{formatCurrency(o.amount, currency)}</span>
                    </div>
                  ))}
                  {profile360.contacts.map((c) => (
                    <div key={c.id} className="text-xs text-slate-600 py-1">
                      {c.firstName} {c.lastName} · {c.title || 'Contact'} · {c.influence}
                    </div>
                  ))}
                  {profile360.opportunities.length === 0 && profile360.contacts.length === 0 && (
                    <p className="text-xs text-slate-400">No linked deals or contacts yet.</p>
                  )}
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Cases & Team Context</h3>
                  {profile360.cases.map((c) => (
                    <div key={c.id} className="text-xs flex justify-between gap-2 py-1.5 border-b border-slate-100">
                      <span className="text-slate-800">{c.subject}</span>
                      <span className="text-slate-500">{c.status}</span>
                    </div>
                  ))}
                  {profile360.messages.map((m) => (
                    <div key={m.id} className="text-xs text-slate-600 py-1">
                      <span className="font-medium text-slate-800">#{m.channel}:</span> {m.body}
                    </div>
                  ))}
                  {profile360.cases.length === 0 && profile360.messages.length === 0 && (
                    <p className="text-xs text-slate-400">No open service tickets or channel mentions for this account.</p>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {subTab === 'forecast' && (
      <>
      {/* Scenario KPI strip when AI forecast exists */}
      {forecast && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid sm:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500 mb-1">Conservative Scenario</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-slate-700">
                {formatCurrency(forecast.conservativeTotal, currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-blue-700 font-medium mb-1">Expected Attainment</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-blue-700">
                {formatCurrency(forecast.expectedTotal, currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Best-Case Upside</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700">
                {formatCurrency(forecast.bestCaseTotal, currency)}
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{forecast.summary}</p>
          <div className="grid md:grid-cols-2 gap-6 pt-2">
            <div>
              <p className="text-xs font-semibold text-slate-900 mb-2">Win Drivers</p>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {forecast.winDrivers.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-900 mb-2">Key Forecast Risks</p>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {forecast.keyRisks.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Scenario Trajectory ({forecast ? 'AI Forecast' : 'Weighted Baseline'})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Conservative, expected, and best-case cumulative bookings</p>
          </div>
          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activeChartData} margin={{ top: 24, right: 24, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#e2e8f0' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCurrency(Number(v), currency, true)} />
                <Tooltip formatter={(val: unknown) => formatCurrency(Number(val), currency)} />
                <Area type="monotone" dataKey="bestCase" name="Best Case" stroke="#16a34a" fill="#16a34a" fillOpacity={0.08} strokeWidth={2} dot={{ r: 3, fill: '#16a34a' }}>
                  <LabelList
                    dataKey="bestCase"
                    position="top"
                    offset={8}
                    formatter={(val: unknown) => formatCurrency(Number(val) || 0, currency, true)}
                    style={{ fill: '#15803d', fontSize: 10.5, fontWeight: 600 }}
                  />
                </Area>
                <Area type="monotone" dataKey="expected" name="Expected" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.12} strokeWidth={2} dot={{ r: 3, fill: '#1d4ed8' }}>
                  <LabelList
                    dataKey="expected"
                    position="top"
                    offset={6}
                    formatter={(val: unknown) => formatCurrency(Number(val) || 0, currency, true)}
                    style={{ fill: '#1d4ed8', fontSize: 10.5, fontWeight: 600 }}
                  />
                </Area>
                <Area type="monotone" dataKey="conservative" name="Conservative" stroke="#64748b" fill="#64748b" fillOpacity={0.06} strokeWidth={1.5} dot={{ r: 2.5, fill: '#64748b' }}>
                  <LabelList
                    dataKey="conservative"
                    position="bottom"
                    offset={6}
                    formatter={(val: unknown) => formatCurrency(Number(val) || 0, currency, true)}
                    style={{ fill: '#475569', fontSize: 10, fontWeight: 500 }}
                  />
                </Area>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Account Churn Risk (%)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Highest predicted 90-day retention exposure</p>
          </div>
          <div className="flex-1 min-h-[260px]">
            {churnChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={churnChartData} layout="vertical" margin={{ top: 4, right: 44, left: 10, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#334155', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(val: unknown) => [`${val}%`, 'Churn Risk']} />
                  <Bar dataKey="churnRisk" fill="#d97706" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    <LabelList
                      dataKey="churnRisk"
                      position="right"
                      formatter={(val: unknown) => `${val ?? 0}%`}
                      style={{ fill: '#0f172a', fontSize: 11, fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Add accounts to visualize retention exposure.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Interactive Ask Revenue Analyst */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">Ask Revenue Analyst</h2>
          <p className="text-xs text-slate-500 mt-0.5">Query your live pipeline, churn risk, and escalated tickets in natural language</p>
        </div>
        <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2.5">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Which deals pose the largest Q1 slip risk and why?"
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {asking ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Ask Analyst
          </button>
        </form>
        {answer && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
            {answer}
          </div>
        )}
      </section>

      {/* Saved Forecast Snapshots */}
      {forecasts.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-display text-sm font-semibold text-slate-900">Saved Forecast Snapshots</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Snapshot</th>
                  <th className="py-2.5 px-4">Horizon</th>
                  <th className="py-2.5 px-4 text-right">Conservative</th>
                  <th className="py-2.5 px-4 text-right">Expected</th>
                  <th className="py-2.5 px-4 text-right">Best Case</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {forecasts.map((snap) => (
                  <tr key={snap.id}>
                    <td className="py-3 px-5 font-medium text-slate-900">{snap.title}</td>
                    <td className="py-3 px-4 text-slate-500">{snap.horizon}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatCurrency(snap.conservativeTotal, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                      {formatCurrency(snap.expectedTotal, currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatCurrency(snap.bestCaseTotal, currency)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        onClick={async () => {
                          await deleteForecastSnapshot(snap.id);
                          await onRefresh();
                          onNotify('Deleted forecast snapshot.');
                        }}
                        aria-label="Delete snapshot"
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
        </section>
      )}
      </>
      )}
    </div>
  );
}
