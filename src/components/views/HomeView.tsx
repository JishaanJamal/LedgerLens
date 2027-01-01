import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, RefreshCw, Sparkles, Database } from 'lucide-react';
import {
  DEAL_STAGES,
  formatCurrency,
  type AccountRecord,
  type CurrencyCode,
  type ExecutiveBriefResult,
  type LeadRecord,
  type NavTab,
  type OpportunityRecord,
  type ServiceCaseRecord,
  type WorkflowRuleRecord,
} from '../../types';
import { fetchExecutiveBrief } from '../../lib/aiApi';

interface HomeViewProps {
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  workflows: WorkflowRuleRecord[];
  currency: CurrencyCode;
  fiscalQuarter: string;
  onNavigate: (tab: NavTab) => void;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
}

const STAGE_COLORS: Record<string, string> = {
  Qualification: '#94a3b8',
  Discovery: '#64748b',
  Proposal: '#2563eb',
  Negotiation: '#1d4ed8',
  'Closed Won': '#16a34a',
  'Closed Lost': '#cbd5e1',
};

export function HomeView({
  accounts,
  leads,
  opportunities,
  cases,
  workflows,
  currency,
  fiscalQuarter,
  onNavigate,
  onLoadSample,
  loadingSample,
}: HomeViewProps) {
  const [brief, setBrief] = useState<ExecutiveBriefResult | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const openDeals = opportunities.filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost');
    const wonDeals = opportunities.filter((o) => o.stage === 'Closed Won');
    const closedDeals = opportunities.filter((o) => o.stage === 'Closed Won' || o.stage === 'Closed Lost');
    const totalPipeline = openDeals.reduce((sum, o) => sum + o.amount, 0);
    const weightedPipeline = openDeals.reduce((sum, o) => sum + (o.amount * o.probability) / 100, 0);
    const wonRevenue = wonDeals.reduce((sum, o) => sum + o.amount, 0);
    const winRate = closedDeals.length > 0 ? Math.round((wonDeals.length / closedDeals.length) * 100) : 0;
    const openCases = cases.filter((c) => c.status !== 'Resolved').length;
    const atRiskAccounts = accounts.filter((a) => a.healthStatus === 'At Risk').length;
    const activeWorkflows = workflows.filter((w) => w.isActive).length;
    const totalRuns = workflows.reduce((sum, w) => sum + (w.executionCount || 0), 0);

    const stageData = DEAL_STAGES.filter((s) => s !== 'Closed Lost').map((stage) => {
      const items = opportunities.filter((o) => o.stage === stage);
      return {
        stage,
        value: Math.round(items.reduce((sum, o) => sum + o.amount, 0)),
        count: items.length,
      };
    });

    const priorityDeals = [...openDeals]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);

    return {
      totalPipeline,
      weightedPipeline,
      wonRevenue,
      winRate,
      openCases,
      atRiskAccounts,
      activeWorkflows,
      totalRuns,
      stageData,
      priorityDeals,
    };
  }, [accounts, opportunities, cases, workflows]);

  const hasData =
    accounts.length > 0 || leads.length > 0 || opportunities.length > 0 || cases.length > 0;

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const result = await fetchExecutiveBrief({
        totalPipeline: metrics.totalPipeline,
        weightedPipeline: metrics.weightedPipeline,
        winRate: metrics.winRate,
        openCases: metrics.openCases,
        atRiskAccounts: metrics.atRiskAccounts,
        topOpportunities: metrics.priorityDeals.map((d) => ({
          name: d.name,
          accountName: d.accountName,
          stage: d.stage,
          amount: d.amount,
          dealRisk: d.dealRisk,
        })),
      });
      setBrief(result);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Unable to generate executive brief.');
    } finally {
      setBriefLoading(false);
    }
  };

  if (!hasData) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-8 lg:p-10 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-slate-500 mb-2">Workspace Ready · {fiscalQuarter}</p>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight mb-3 [text-wrap:balance]">
              Start building your revenue workspace
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6 max-w-xl">
              Your private CRM database is connected and empty. Load a realistic enterprise dataset to explore live pipelines, AI forecasting, service escalations, and automated workflows—or begin by adding your first lead.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onLoadSample}
                disabled={loadingSample}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Database className="w-4 h-4" />
                {loadingSample ? 'Loading sample dataset...' : 'Load Enterprise Sample Data'}
              </button>
              <button
                onClick={() => onNavigate('leads')}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-semibold rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>Add First Lead</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 rounded-lg overflow-hidden border border-slate-200 aspect-[16/10] bg-slate-100">
            <img
              src="/src/assets/images/crm_ai_abstract_1798821124033.jpg"
              alt="Optical glass prisms representing predictive analytics"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            Executive Overview · {fiscalQuarter}
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Revenue Command
          </h1>
        </div>
        <button
          onClick={handleGenerateBrief}
          disabled={briefLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {briefLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{briefLoading ? 'Generating brief...' : 'Generate AI Executive Brief'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Open Pipeline</p>
          <p className="font-mono tabular-nums text-xl lg:text-2xl font-semibold text-slate-900">
            {formatCurrency(metrics.totalPipeline, currency, true)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{metrics.priorityDeals.length} active deals</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Weighted Forecast</p>
          <p className="font-mono tabular-nums text-xl lg:text-2xl font-semibold text-blue-700">
            {formatCurrency(metrics.weightedPipeline, currency, true)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Probability adjusted</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Closed Won</p>
          <p className="font-mono tabular-nums text-xl lg:text-2xl font-semibold text-slate-900">
            {formatCurrency(metrics.wonRevenue, currency, true)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Win rate {metrics.winRate}%</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Open Service Cases</p>
          <p className="font-mono tabular-nums text-xl lg:text-2xl font-semibold text-slate-900">
            {metrics.openCases}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{metrics.atRiskAccounts} accounts at risk</p>
        </div>
        <div className="p-5 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Active Workflows</p>
          <p className="font-mono tabular-nums text-xl lg:text-2xl font-semibold text-slate-900">
            {metrics.activeWorkflows}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">{metrics.totalRuns} total runs</p>
        </div>
      </div>

      {/* AI Executive Brief output */}
      {briefError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {briefError}
        </div>
      )}
      {brief && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
            <div>
              <p className="text-[11px] font-medium text-blue-700 mb-0.5">AI Executive Brief</p>
              <h2 className="font-display text-base font-semibold text-slate-900">{brief.headline}</h2>
            </div>
            <p className="text-xs text-slate-500">{brief.outlook}</p>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed mb-4">{brief.summary}</p>
          <div className="grid md:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
            {brief.priorities.slice(0, 3).map((item, idx) => (
              <div key={idx} className="text-xs text-slate-700 leading-relaxed">
                <span className="font-mono text-slate-400 mr-1.5">0{idx + 1}.</span>
                {item}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-column chart + attention panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Pipeline by Stage</h2>
              <p className="text-xs text-slate-500 mt-0.5">Total opportunity value across active funnel stages</p>
            </div>
            <button
              onClick={() => onNavigate('opportunities')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
            >
              Open board
            </button>
          </div>
          <div className="flex-1 min-h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.stageData} margin={{ top: 24, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="stage"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatCurrency(Number(v), currency, true)}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatCurrency(Number(value), currency), 'Pipeline Value']}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={54}>
                  {metrics.stageData.map((entry) => (
                    <Cell key={entry.stage} fill={STAGE_COLORS[entry.stage] || '#2563eb'} />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="top"
                    formatter={(val: unknown) => formatCurrency(Number(val) || 0, currency, true)}
                    style={{ fill: '#0f172a', fontSize: 11, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Attention Required</h2>
              <p className="text-xs text-slate-500 mt-0.5">At-risk accounts and escalated cases</p>
            </div>
            <button
              onClick={() => onNavigate('cases')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
            >
              View cases
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {cases
              .filter((c) => c.status !== 'Resolved')
              .slice(0, 3)
              .map((c) => (
                <div key={c.id} className="py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900 leading-snug">{c.subject}</p>
                    <span
                      className={`text-[11px] font-medium shrink-0 ${
                        c.priority === 'Critical'
                          ? 'text-red-700'
                          : c.priority === 'High'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {c.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {c.accountName} · {c.status} · {c.channel}
                  </p>
                </div>
              ))}

            {accounts
              .filter((a) => a.healthStatus !== 'Healthy')
              .slice(0, 2)
              .map((a) => (
                <div key={a.id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900">{a.name}</p>
                    <span className="font-mono tabular-nums text-xs text-amber-700 shrink-0">
                      {a.churnRisk}% risk
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {a.healthStatus} · {formatCurrency(a.annualRevenue, currency)} ARR
                  </p>
                </div>
              ))}

            {cases.filter((c) => c.status !== 'Resolved').length === 0 &&
              accounts.filter((a) => a.healthStatus !== 'Healthy').length === 0 && (
                <p className="text-sm text-slate-500 py-8 text-center">
                  All accounts are healthy and no cases are open.
                </p>
              )}
          </div>
        </section>
      </div>

      {/* Priority Deals Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Top Active Opportunities</h2>
            <p className="text-xs text-slate-500 mt-0.5">Sorted by deal value across open pipeline stages</p>
          </div>
          <button
            onClick={() => onNavigate('analytics')}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
          >
            Run AI Forecast
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6">Opportunity</th>
                <th className="py-2.5 px-4">Account</th>
                <th className="py-2.5 px-4">Stage</th>
                <th className="py-2.5 px-4">Risk</th>
                <th className="py-2.5 px-4">Close Date</th>
                <th className="py-2.5 px-6 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {metrics.priorityDeals.map((deal) => (
                <tr key={deal.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-6 font-medium text-slate-900">{deal.name}</td>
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
                  <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500">{deal.closeDate || '—'}</td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(deal.amount, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
