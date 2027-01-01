import React, { useMemo, useState } from 'react';
import { Bot, Play, Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  AccountRecord,
  AgentRunResult,
  LeadRecord,
  OpportunityRecord,
  PlatformItemRecord,
  ServiceCaseRecord,
} from '../../types';
import { runAgentforceAgent } from '../../lib/aiApi';
import {
  createPlatformItem,
  deletePlatformItem,
  updatePlatformItem,
} from '../../lib/crmService';
import { Modal } from '../ui/Modal';

interface AgentsViewProps {
  uid: string;
  platformItems: PlatformItemRecord[];
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  approvalThreshold: number;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const PRESET_TEMPLATES = [
  {
    name: 'Lead Qualifier Agent',
    category: 'Sales SDR',
    configSummary:
      'Evaluate incoming leads against ICP criteria, flag high-value prospects for AE outreach, and never auto-disqualify Enterprise leads without human review.',
  },
  {
    name: 'Support Triage Agent',
    category: 'Service Desk',
    configSummary:
      'Review open and escalated service cases, prioritize critical SLA risks, draft safe remediation steps, and require escalation approval for refunds.',
  },
  {
    name: 'Renewal Defense Agent',
    category: 'Customer Success',
    configSummary:
      'Identify accounts with elevated churn risk or linked open cases, propose executive outreach plays, and respect autonomous discount limits.',
  },
];

export function AgentsView({
  uid,
  platformItems,
  accounts,
  leads,
  opportunities,
  cases,
  approvalThreshold,
  onRefresh,
  onNotify,
}: AgentsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [latestRun, setLatestRun] = useState<{ agentId: string; result: AgentRunResult } | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Sales SDR',
    configSummary: '',
  });

  const agents = useMemo(
    () => platformItems.filter((i) => i.moduleType === 'Agent'),
    [platformItems]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.configSummary.trim()) return;
    setSaving(true);
    try {
      await createPlatformItem(uid, {
        moduleType: 'Agent',
        name: form.name,
        category: form.category,
        status: 'Active',
        configSummary: form.configSummary,
        runsCount: 0,
        lastOutput: '',
      });
      setModalOpen(false);
      setForm({ name: '', category: 'Sales SDR', configSummary: '' });
      await onRefresh();
      onNotify('Autonomous Agent deployed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to deploy agent.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeployTemplate = async (tpl: typeof PRESET_TEMPLATES[number]) => {
    try {
      await createPlatformItem(uid, {
        moduleType: 'Agent',
        name: tpl.name,
        category: tpl.category,
        status: 'Active',
        configSummary: tpl.configSummary,
        runsCount: 0,
        lastOutput: '',
      });
      await onRefresh();
      onNotify(`${tpl.name} added to Agentforce.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Template deploy failed.', 'error');
    }
  };

  const handleRunAgent = async (agent: PlatformItemRecord) => {
    setRunningId(agent.id);
    try {
      const result = await runAgentforceAgent({
        agentName: agent.name,
        roleCategory: agent.category || 'Operations',
        instructions: `${agent.configSummary}\nAutonomous approval threshold: ${approvalThreshold}`,
        crmSnapshot: {
          accountsCount: accounts.length,
          atRiskAccounts: accounts
            .filter((a) => a.healthStatus === 'At Risk' || a.churnRisk >= 50)
            .slice(0, 8)
            .map((a) => ({ name: a.name, churnRisk: a.churnRisk, arr: a.annualRevenue })),
          leads: leads.slice(0, 10).map((l) => ({
            name: l.name,
            company: l.company,
            status: l.status,
            aiScore: l.aiScore,
            estimatedValue: l.estimatedValue,
          })),
          opportunities: opportunities.slice(0, 10).map((o) => ({
            name: o.name,
            accountName: o.accountName,
            stage: o.stage,
            amount: o.amount,
            dealRisk: o.dealRisk,
          })),
          openCases: cases
            .filter((c) => c.status !== 'Resolved')
            .slice(0, 10)
            .map((c) => ({
              subject: c.subject,
              accountName: c.accountName,
              priority: c.priority,
              status: c.status,
            })),
        },
      });
      const formattedOutput = [
        result.summary,
        '',
        'Actions Taken:',
        ...result.actionsTaken.map((a) => `- ${a}`),
        '',
        `Guardrail Check: ${result.guardrailCheck}`,
        `Next Review: ${result.recommendedFollowUp}`,
      ].join('\n');

      await updatePlatformItem(agent.id, {
        runsCount: (agent.runsCount || 0) + 1,
        lastOutput: formattedOutput.slice(0, 2000),
      });
      setLatestRun({ agentId: agent.id, result });
      await onRefresh();
      onNotify(`${agent.name} completed run against live CRM records.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Agent run failed.', 'error');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">AI & Automation Suite</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Agentforce Agents
          </h1>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New AI Agent
        </button>
      </div>

      {/* Guardrail policy banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Human-in-the-loop guardrails active. Deals above{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {approvalThreshold.toLocaleString()}
            </span>{' '}
            require manual approval before external action.
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
          {agents.length} agents · {agents.reduce((s, a) => s + (a.runsCount || 0), 0)} total runs
        </span>
      </div>

      {/* Quick templates when empty or compact row */}
      {agents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Deploy a starter autonomous agent
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Each agent reads your live CRM snapshot and executes structured triage, qualification, or retention playbooks within strict guardrails.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {PRESET_TEMPLATES.map((tpl) => (
              <div key={tpl.name} className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-blue-700">{tpl.category}</p>
                  <p className="text-sm font-semibold text-slate-900">{tpl.name}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{tpl.configSummary}</p>
                </div>
                <button
                  onClick={() => handleDeployTemplate(tpl)}
                  className="w-full py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Deploy Agent
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-5">
          {agents.map((agent) => {
            const isRunning = runningId === agent.id;
            const liveRes = latestRun?.agentId === agent.id ? latestRun.result : null;
            return (
              <article
                key={agent.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500">
                      {agent.category || 'Autonomous Agent'} · {agent.status} ·{' '}
                      <span className="font-mono tabular-nums">{agent.runsCount || 0} runs</span>
                    </p>
                    <h2 className="font-display text-base font-semibold text-slate-900 mt-0.5 flex items-center gap-2">
                      <Bot className="w-4 h-4 text-blue-700 shrink-0" />
                      <span className="truncate">{agent.name}</span>
                    </h2>
                  </div>
                  <button
                    onClick={async () => {
                      await deletePlatformItem(agent.id);
                      await onRefresh();
                      onNotify('Agent removed.');
                    }}
                    aria-label="Delete agent"
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{agent.configSummary}</p>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRunAgent(agent)}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    {isRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    {isRunning ? 'Executing...' : 'Run Agent Now'}
                  </button>
                  <button
                    onClick={async () => {
                      const next = agent.status === 'Active' ? 'Paused' : 'Active';
                      await updatePlatformItem(agent.id, { status: next });
                      await onRefresh();
                      onNotify(`${agent.name} ${next.toLowerCase()}.`);
                    }}
                    className="px-3 py-2 bg-white border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    {agent.status === 'Active' ? 'Pause' : 'Resume'}
                  </button>
                </div>

                {(liveRes || agent.lastOutput) && (
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 space-y-2">
                    <p className="font-semibold text-slate-900">Latest Execution Output</p>
                    {liveRes ? (
                      <>
                        <p className="leading-relaxed">{liveRes.summary}</p>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600">
                          {liveRes.actionsTaken.map((a, idx) => (
                            <li key={idx}>{a}</li>
                          ))}
                        </ul>
                        <p className="text-emerald-700 font-medium">{liveRes.guardrailCheck}</p>
                        <p className="text-slate-600">
                          <span className="font-semibold text-slate-800">Human Review:</span>{' '}
                          {liveRes.recommendedFollowUp}
                        </p>
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap leading-relaxed">{agent.lastOutput}</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Deploy Agentforce AI Agent">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Agent Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Deal Desk Risk Reviewer"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role / Domain</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option>Sales SDR</option>
              <option>Service Desk</option>
              <option>Customer Success</option>
              <option>Deal Desk</option>
              <option>Marketing Ops</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Instructions & Guardrails *</label>
            <textarea
              required
              rows={4}
              value={form.configSummary}
              onChange={(e) => setForm({ ...form, configSummary: e.target.value })}
              placeholder="Define what CRM records this agent analyzes, actions to recommend, and strict approval boundaries..."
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
              {saving ? 'Deploying...' : 'Deploy Agent'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
