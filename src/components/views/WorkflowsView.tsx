import React, { useState } from 'react';
import {
  ArrowRight,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AccountRecord,
  LeadRecord,
  OpportunityRecord,
  ServiceCaseRecord,
  WorkflowAction,
  WorkflowLogRecord,
  WorkflowOperator,
  WorkflowRuleRecord,
  WorkflowTrigger,
} from '../../types';
import {
  createWorkflowRule,
  deleteWorkflowRule,
  recordWorkflowExecution,
  updateWorkflowRule,
} from '../../lib/crmService';
import { generateWorkflowWithAi } from '../../lib/aiApi';
import { Modal } from '../ui/Modal';
import { EmptyState } from '../ui/EmptyState';

interface WorkflowsViewProps {
  uid: string;
  workflows: WorkflowRuleRecord[];
  workflowLogs: WorkflowLogRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  accounts: AccountRecord[];
  cases: ServiceCaseRecord[];
  onRefresh: () => Promise<void>;
  onLoadSample: () => Promise<void>;
  loadingSample: boolean;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

const TRIGGERS: WorkflowTrigger[] = [
  'Lead Created',
  'Deal Stage Changed',
  'Case Escalated',
  'Account Health Drop',
  'Renewal Within 60 Days',
];
const OPERATORS: Array<{ value: WorkflowOperator; label: string }> = [
  { value: 'greater_than', label: '>' },
  { value: 'less_than', label: '<' },
  { value: 'equals', label: '=' },
  { value: 'contains', label: 'contains' },
];
const ACTIONS: WorkflowAction[] = [
  'Create Follow-Up Task',
  'Notify Account Owner',
  'Escalate to VP',
  'Queue AI Brief',
  'Update Risk Flag',
];

function evaluateCondition(actual: unknown, operator: WorkflowOperator, target: string): boolean {
  if (operator === 'greater_than') return Number(actual) > Number(target);
  if (operator === 'less_than') return Number(actual) < Number(target);
  if (operator === 'equals') return String(actual).toLowerCase() === target.toLowerCase();
  return String(actual).toLowerCase().includes(target.toLowerCase());
}

export function WorkflowsView({
  uid,
  workflows,
  workflowLogs,
  leads,
  opportunities,
  accounts,
  cases,
  onRefresh,
  onLoadSample,
  loadingSample,
  onNotify,
}: WorkflowsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    trigger: 'Lead Created' as WorkflowTrigger,
    conditionField: 'aiScore',
    conditionOperator: 'greater_than' as WorkflowOperator,
    conditionValue: '75',
    actionType: 'Queue AI Brief' as WorkflowAction,
    actionTarget: 'Enterprise Sales Desk',
  });

  const handleGenerateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiPrompt.trim().length < 5) return;
    setGenerating(true);
    try {
      const rule = await generateWorkflowWithAi(aiPrompt);
      setForm({
        name: rule.name,
        description: rule.description,
        trigger: rule.trigger,
        conditionField: rule.conditionField,
        conditionOperator: rule.conditionOperator,
        conditionValue: rule.conditionValue,
        actionType: rule.actionType,
        actionTarget: rule.actionTarget,
      });
      setModalOpen(true);
      onNotify('Drafted workflow rule from your description. Review and save.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not generate workflow.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await createWorkflowRule(uid, {
        ...form,
        isActive: true,
        executionCount: 0,
        lastRunSummary: 'Not executed yet',
      });
      setModalOpen(false);
      setAiPrompt('');
      setForm({
        name: '',
        description: '',
        trigger: 'Lead Created',
        conditionField: 'aiScore',
        conditionOperator: 'greater_than',
        conditionValue: '75',
        actionType: 'Queue AI Brief',
        actionTarget: 'Enterprise Sales Desk',
      });
      await onRefresh();
      onNotify(`Workflow "${form.name}" created and activated.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (wf: WorkflowRuleRecord) => {
    try {
      await updateWorkflowRule(wf.id, { isActive: !wf.isActive });
      await onRefresh();
      onNotify(`${wf.name} ${wf.isActive ? 'paused' : 'activated'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update workflow.', 'error');
    }
  };

  const handleSimulate = async (wf: WorkflowRuleRecord) => {
    setRunningId(wf.id);
    try {
      let matchedCount = 0;
      let sampleLabel = 'No matching live records found.';

      if (wf.trigger === 'Lead Created') {
        const hits = leads.filter((l) =>
          evaluateCondition(
            (l as unknown as Record<string, unknown>)[wf.conditionField] ?? l.aiScore,
            wf.conditionOperator,
            wf.conditionValue
          )
        );
        matchedCount = hits.length;
        if (hits[0]) sampleLabel = `Matched lead ${hits[0].company} (${hits[0].name})`;
      } else if (wf.trigger === 'Deal Stage Changed' || wf.trigger === 'Renewal Within 60 Days') {
        const hits = opportunities.filter((o) =>
          evaluateCondition(
            (o as unknown as Record<string, unknown>)[wf.conditionField] ?? o.amount,
            wf.conditionOperator,
            wf.conditionValue
          )
        );
        matchedCount = hits.length;
        if (hits[0]) sampleLabel = `Matched opportunity ${hits[0].name}`;
      } else if (wf.trigger === 'Case Escalated') {
        const hits = cases.filter((c) =>
          evaluateCondition(
            (c as unknown as Record<string, unknown>)[wf.conditionField] ?? c.priority,
            wf.conditionOperator,
            wf.conditionValue
          )
        );
        matchedCount = hits.length;
        if (hits[0]) sampleLabel = `Matched case ${hits[0].subject}`;
      } else {
        const hits = accounts.filter((a) =>
          evaluateCondition(
            (a as unknown as Record<string, unknown>)[wf.conditionField] ?? a.churnRisk,
            wf.conditionOperator,
            wf.conditionValue
          )
        );
        matchedCount = hits.length;
        if (hits[0]) sampleLabel = `Matched account ${hits[0].name}`;
      }

      const outcome =
        matchedCount === 0
          ? 'Skipped'
          : wf.actionType === 'Escalate to VP'
          ? 'Queued Approval'
          : 'Executed';

      const details =
        matchedCount > 0
          ? `${matchedCount} record(s) matched (${wf.conditionField} ${wf.conditionOperator.replace('_', ' ')} ${wf.conditionValue}). Action "${wf.actionType}" targeting ${wf.actionTarget}. ${sampleLabel}`
          : `Evaluated live records against ${wf.conditionField} ${wf.conditionOperator.replace('_', ' ')} ${wf.conditionValue}. Zero matches.`;

      await recordWorkflowExecution(uid, wf, `Simulation · ${wf.trigger}`, outcome, details);
      await onRefresh();
      onNotify(`Simulation finished: ${outcome} (${matchedCount} match${matchedCount === 1 ? '' : 'es'}).`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Simulation failed.', 'error');
    } finally {
      setRunningId(null);
    }
  };

  const opLabel = (op: WorkflowOperator) =>
    OPERATORS.find((o) => o.value === op)?.label || op;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Trigger · Condition · Action</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Workflow Engine
          </h1>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Workflow
        </button>
      </div>

      {/* AI Natural Language Workflow Composer */}
      <form
        onSubmit={handleGenerateRule}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center gap-3"
      >
        <div className="flex-1">
          <label className="block text-xs font-semibold text-slate-900 mb-1">
            Describe an automation in plain English
          </label>
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder='e.g. "When a deal moves stage with amount over 200000, escalate to VP for executive review"'
            className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-600"
          />
        </div>
        <button
          type="submit"
          disabled={generating || aiPrompt.trim().length < 5}
          className="lg:mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          {generating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {generating ? 'Drafting rule...' : 'Generate Rule with AI'}
        </button>
      </form>

      {workflows.length === 0 ? (
        <EmptyState
          title="No automated workflows configured"
          description="Automate lead routing, churn retention playbooks, and executive deal desk escalations using visual rules or AI natural language prompts."
          primaryLabel="Create First Workflow"
          onPrimary={() => setModalOpen(true)}
          onLoadSample={onLoadSample}
          loadingSample={loadingSample}
        />
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">{wf.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{wf.description}</p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      wf.isActive ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {wf.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>

                {/* Flow schematic */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-700">
                  <span className="font-medium text-slate-900">{wf.trigger}</span>
                  <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="font-mono text-[11px] text-slate-600">
                    {wf.conditionField} {opLabel(wf.conditionOperator)} {wf.conditionValue}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="font-medium text-blue-700">{wf.actionType}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {wf.executionCount} runs · {wf.actionTarget}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleSimulate(wf)}
                    disabled={runningId === wf.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer disabled:opacity-50"
                  >
                    {runningId === wf.id ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Play className="w-3 h-3" />
                    )}
                    Simulate
                  </button>
                  <button
                    onClick={() => handleToggle(wf)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                  >
                    {wf.isActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    {wf.isActive ? 'Pause' : 'Resume'}
                  </button>
                  <button
                    onClick={async () => {
                      await deleteWorkflowRule(wf.id);
                      await onRefresh();
                      onNotify(`Deleted workflow "${wf.name}".`);
                    }}
                    aria-label={`Delete ${wf.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Immutable Execution Log */}
      {workflowLogs.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-display text-sm font-semibold text-slate-900">Recent Execution Log</h2>
            <p className="text-xs text-slate-500 mt-0.5">Immutable audit history from simulated and live workflow runs</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5">Workflow</th>
                  <th className="py-2.5 px-4">Trigger</th>
                  <th className="py-2.5 px-4">Outcome</th>
                  <th className="py-2.5 px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {workflowLogs.slice(0, 12).map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                      {log.workflowName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{log.triggerEvent}</td>
                    <td
                      className={`py-3 px-4 font-medium whitespace-nowrap ${
                        log.outcome === 'Executed'
                          ? 'text-emerald-700'
                          : log.outcome === 'Queued Approval'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {log.outcome}
                    </td>
                    <td className="py-3 px-5 text-slate-600 max-w-md">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Create/Edit Rule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Save Workflow Rule"
        subtitle="Configure the event trigger, filter threshold, and automated action."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Workflow Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Trigger Event</label>
            <select
              value={form.trigger}
              onChange={(e) => setForm({ ...form, trigger: e.target.value as WorkflowTrigger })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {TRIGGERS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Field</label>
              <input
                value={form.conditionField}
                onChange={(e) => setForm({ ...form, conditionField: e.target.value })}
                placeholder="aiScore, amount, priority"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Operator</label>
              <select
                value={form.conditionOperator}
                onChange={(e) => setForm({ ...form, conditionOperator: e.target.value as WorkflowOperator })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {OPERATORS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Value</label>
              <input
                value={form.conditionValue}
                onChange={(e) => setForm({ ...form, conditionValue: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Action</label>
              <select
                value={form.actionType}
                onChange={(e) => setForm({ ...form, actionType: e.target.value as WorkflowAction })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                {ACTIONS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Role / Queue</label>
              <input
                value={form.actionTarget}
                onChange={(e) => setForm({ ...form, actionTarget: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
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
              {saving ? 'Saving...' : 'Save & Activate'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
