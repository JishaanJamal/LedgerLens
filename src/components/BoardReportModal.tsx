import React, { useMemo } from 'react';
import { Printer, X } from 'lucide-react';
import {
  DEAL_STAGES,
  formatCurrency,
  type AccountRecord,
  type CurrencyCode,
  type LeadRecord,
  type OpportunityRecord,
  type ServiceCaseRecord,
  type UserProfile,
  type WorkflowRuleRecord,
} from '../types';

interface BoardReportModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  fiscalQuarter: string;
  currency: CurrencyCode;
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  workflows: WorkflowRuleRecord[];
}

export function BoardReportModal({
  open,
  onClose,
  profile,
  fiscalQuarter,
  currency,
  accounts,
  leads,
  opportunities,
  cases,
  workflows,
}: BoardReportModalProps) {
  const report = useMemo(() => {
    const openDeals = opportunities.filter((o) => o.stage !== 'Closed Won' && o.stage !== 'Closed Lost');
    const wonDeals = opportunities.filter((o) => o.stage === 'Closed Won');
    const closedDeals = opportunities.filter((o) => o.stage === 'Closed Won' || o.stage === 'Closed Lost');
    const totalPipeline = openDeals.reduce((sum, o) => sum + o.amount, 0);
    const weightedPipeline = openDeals.reduce((sum, o) => sum + (o.amount * o.probability) / 100, 0);
    const wonRevenue = wonDeals.reduce((sum, o) => sum + o.amount, 0);
    const winRate = closedDeals.length ? Math.round((wonDeals.length / closedDeals.length) * 100) : 0;
    const openCases = cases.filter((c) => c.status !== 'Resolved');
    const atRiskAccounts = accounts.filter((a) => a.healthStatus === 'At Risk');
    const activeWorkflows = workflows.filter((w) => w.isActive);
    const stageBreakdown = DEAL_STAGES.filter((s) => s !== 'Closed Lost').map((stage) => {
      const items = opportunities.filter((o) => o.stage === stage);
      const value = items.reduce((sum, o) => sum + o.amount, 0);
      return { stage, count: items.length, value };
    });
    const maxStageValue = Math.max(1, ...stageBreakdown.map((s) => s.value));
    const topDeals = [...openDeals].sort((a, b) => b.amount - a.amount).slice(0, 8);
    return {
      totalPipeline,
      weightedPipeline,
      wonRevenue,
      winRate,
      openCases,
      atRiskAccounts,
      activeWorkflows,
      stageBreakdown,
      maxStageValue,
      topDeals,
    };
  }, [accounts, opportunities, cases, workflows]);

  if (!open) return null;

  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-start justify-center overflow-y-auto py-8 px-4 print-only-root"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-2xl p-8 space-y-8 print-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal actions (hidden on print) */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 no-print">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Executive Board Report Preview</h2>
            <p className="text-xs text-slate-500">Use your browser print dialog to print or save as a PDF file.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              onClick={onClose}
              aria-label="Close report preview"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg border border-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Report Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">LedgerLens Executive Report</p>
            <h1 className="font-display text-3xl font-bold text-slate-900 mt-1">
              Revenue & Operations Brief · {fiscalQuarter}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Prepared for {profile.displayName} ({profile.role}) · {generatedDate}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p className="font-semibold text-slate-900">LedgerLens Enterprise CRM</p>
            <p>{accounts.length} Accounts · {leads.length} Leads · {opportunities.length} Opportunities</p>
          </div>
        </div>

        {/* KPI Summary Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500">Open Pipeline</p>
            <p className="font-mono tabular-nums text-xl font-bold text-slate-900 mt-1">
              {formatCurrency(report.totalPipeline, currency)}
            </p>
          </div>
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500">Weighted Forecast</p>
            <p className="font-mono tabular-nums text-xl font-bold text-blue-700 mt-1">
              {formatCurrency(report.weightedPipeline, currency)}
            </p>
          </div>
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500">Closed Won ({report.winRate}%)</p>
            <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-1">
              {formatCurrency(report.wonRevenue, currency)}
            </p>
          </div>
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500">Open Cases / Risk Accts</p>
            <p className="font-mono tabular-nums text-xl font-bold text-slate-900 mt-1">
              {report.openCases.length} / {report.atRiskAccounts.length}
            </p>
          </div>
        </div>

        {/* Pipeline by Stage Bars with exact numeric labels */}
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">Pipeline Distribution by Stage</h3>
          <div className="space-y-2.5">
            {report.stageBreakdown.map((item) => (
              <div key={item.stage} className="grid grid-cols-12 items-center gap-3 text-xs">
                <span className="col-span-3 font-medium text-slate-700">{item.stage}</span>
                <div className="col-span-6 h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.max(item.value > 0 ? 3 : 0, (item.value / report.maxStageValue) * 100)}%` }}
                  />
                </div>
                <span className="col-span-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  {formatCurrency(item.value, currency)} ({item.count})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Deals Table */}
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">Top Active Opportunities</h3>
          <table className="w-full text-xs text-left border-collapse border border-slate-200">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="py-2 px-3 border-b border-slate-200">Opportunity</th>
                <th className="py-2 px-3 border-b border-slate-200">Account</th>
                <th className="py-2 px-3 border-b border-slate-200">Stage</th>
                <th className="py-2 px-3 border-b border-slate-200">Risk</th>
                <th className="py-2 px-3 border-b border-slate-200 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.topDeals.map((d) => (
                <tr key={d.id}>
                  <td className="py-2 px-3 font-medium text-slate-900">{d.name}</td>
                  <td className="py-2 px-3 text-slate-600">{d.accountName}</td>
                  <td className="py-2 px-3 text-slate-600">{d.stage}</td>
                  <td className="py-2 px-3 font-medium text-slate-700">{d.dealRisk}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrency(d.amount, currency)}
                  </td>
                </tr>
              ))}
              {report.topDeals.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                    No active opportunities recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Governance & Operational Footnote */}
        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Active Automations: {report.activeWorkflows.length} · DPDP Act 2023 & Global Compliance Readiness Tracked</span>
          <span>@ All rights reserved to Jamal Ahmed - jamal.ahmed2@gmail.com</span>
        </div>
      </div>
    </div>
  );
}
