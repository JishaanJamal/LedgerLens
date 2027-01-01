import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatCurrency,
  type AccountRecord,
  type CurrencyCode,
  type IncidentAnalysisResult,
  type IncidentReportRecord,
  type IncidentSeverity,
  type LeadRecord,
  type OpportunityRecord,
  type ReleaseSnapshotRecord,
  type ServiceCaseRecord,
  type WorkflowRuleRecord,
} from '../../types';
import {
  createIncidentReport,
  createReleaseSnapshot,
  deleteIncidentReport,
  deleteReleaseSnapshot,
  restoreWorkspaceBackup,
  rollbackToRelease,
  updateIncidentStatus,
} from '../../lib/crmService';
import {
  analyzeIncidentWithAi,
  fetchProjectDoc,
  listProjectDocs,
} from '../../lib/aiApi';
import { Modal } from '../ui/Modal';

interface ReleasesViewProps {
  uid: string;
  releases: ReleaseSnapshotRecord[];
  incidents: IncidentReportRecord[];
  accounts: AccountRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  workflows: WorkflowRuleRecord[];
  currency: CurrencyCode;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

type SubView = 'rollback' | 'incidents' | 'deploy' | 'docs';

const BACKUP_STORAGE_KEY = 'meridian_release_backups_v1';

function saveLocalBackup(releaseId: string, versionTag: string, payload: Record<string, unknown>) {
  try {
    const raw = localStorage.getItem(BACKUP_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    map[releaseId] = { versionTag, savedAt: new Date().toISOString(), payload };
    localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

function getLocalBackup(releaseId: string): { payload: Record<string, unknown> } | null {
  try {
    const raw = localStorage.getItem(BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, { payload: Record<string, unknown> }>;
    return map[releaseId] || null;
  } catch {
    return null;
  }
}

function triggerJsonDownload(filename: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReleasesView({
  uid,
  releases,
  incidents,
  accounts,
  leads,
  opportunities,
  cases,
  workflows,
  currency,
  onRefresh,
  onNotify,
}: ReleasesViewProps) {
  const [subView, setSubView] = useState<SubView>('rollback');
  const [snapshotModal, setSnapshotModal] = useState(false);
  const [rollbackTarget, setRollbackTarget] = useState<ReleaseSnapshotRecord | null>(null);
  const [rollbackReason, setRollbackReason] = useState('');
  const [restoreRecordsFlag, setRestoreRecordsFlag] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [snapForm, setSnapForm] = useState({
    versionTag: `v1.${releases.length + 2}.0`,
    title: 'Stable Workspace Snapshot',
    notes: '',
  });

  // Incident diagnosis state
  const [incForm, setIncForm] = useState({
    title: '',
    severity: 'High' as IncidentSeverity,
    area: 'Sales Pipeline',
    description: '',
  });
  const [analyzing, setAnalyzing] = useState(false);
  const [latestAnalysis, setLatestAnalysis] = useState<IncidentAnalysisResult | null>(null);

  // Docs browser state
  const [docsList, setDocsList] = useState<string[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<string>('README.md');
  const [docContent, setDocContent] = useState<string>('');
  const [docLoading, setDocLoading] = useState(false);

  const liveMetrics = useMemo(() => {
    const pipelineValue = opportunities
      .filter((o) => o.stage !== 'Closed Lost')
      .reduce((sum, o) => sum + o.amount, 0);
    const openCasesCount = cases.filter((c) => c.status !== 'Resolved').length;
    const escalatedCasesCount = cases.filter((c) => c.status === 'Escalated').length;
    const avgChurnRisk =
      accounts.length > 0
        ? Math.round(accounts.reduce((sum, a) => sum + a.churnRisk, 0) / accounts.length)
        : 0;
    const activeWorkflowsCount = workflows.filter((w) => w.isActive).length;
    return {
      accountsCount: accounts.length,
      leadsCount: leads.length,
      opportunitiesCount: opportunities.length,
      casesCount: cases.length,
      workflowsCount: workflows.length,
      pipelineValue,
      openCasesCount,
      escalatedCasesCount,
      avgChurnRisk,
      activeWorkflowsCount,
    };
  }, [accounts, leads, opportunities, cases, workflows]);

  const activeRelease = useMemo(
    () => releases.find((r) => r.status === 'Active') || releases[0] || null,
    [releases]
  );

  const sortedReleases = useMemo(
    () =>
      [...releases].sort((a, b) => {
        const at = a.createdAt?.toMillis?.() || 0;
        const bt = b.createdAt?.toMillis?.() || 0;
        return bt - at;
      }),
    [releases]
  );

  useEffect(() => {
    if (subView !== 'docs') return;
    let active = true;
    listProjectDocs()
      .then((list) => {
        if (!active) return;
        setDocsList(list);
        if (list.length > 0 && !list.includes(selectedDoc)) {
          setSelectedDoc(list[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [subView, selectedDoc]);

  useEffect(() => {
    if (subView !== 'docs' || !selectedDoc) return;
    let active = true;
    setDocLoading(true);
    fetchProjectDoc(selectedDoc)
      .then((text) => {
        if (active) setDocContent(text);
      })
      .catch((err) => {
        if (active) setDocContent(err instanceof Error ? err.message : 'Unable to read document.');
      })
      .finally(() => {
        if (active) setDocLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subView, selectedDoc]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
      onNotify('Copied command to clipboard.');
    } catch {
      onNotify('Could not access clipboard.', 'error');
    }
  };

  const buildBackupPayload = () => ({
    exportedAt: new Date().toISOString(),
    version: activeRelease?.versionTag || snapForm.versionTag,
    accounts: accounts.map(({ id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    leads: leads.map(({ id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    opportunities: opportunities.map(({ id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    cases: cases.map(({ id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    workflows: workflows.map(({ id: _id, ownerId: _o, createdAt: _c, updatedAt: _u, ...rest }) => rest),
  });

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapForm.versionTag.trim() || !snapForm.title.trim()) return;
    setSaving(true);
    try {
      const id = await createReleaseSnapshot(uid, releases, {
        versionTag: snapForm.versionTag.trim(),
        title: snapForm.title.trim(),
        notes: snapForm.notes.trim(),
        accountsCount: liveMetrics.accountsCount,
        leadsCount: liveMetrics.leadsCount,
        opportunitiesCount: liveMetrics.opportunitiesCount,
        casesCount: liveMetrics.casesCount,
        workflowsCount: liveMetrics.workflowsCount,
        pipelineValue: liveMetrics.pipelineValue,
        openCasesCount: liveMetrics.openCasesCount,
        avgChurnRisk: liveMetrics.avgChurnRisk,
      });
      saveLocalBackup(id, snapForm.versionTag.trim(), buildBackupPayload());
      setSnapshotModal(false);
      setSnapForm({
        versionTag: `v1.${releases.length + 3}.0`,
        title: 'Stable Workspace Snapshot',
        notes: '',
      });
      await onRefresh();
      onNotify(`Saved release snapshot ${snapForm.versionTag.trim()}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Snapshot creation failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRollback = async () => {
    if (!rollbackTarget) return;
    setSaving(true);
    try {
      await rollbackToRelease(releases, rollbackTarget.id, rollbackReason.trim());
      if (restoreRecordsFlag) {
        const local = getLocalBackup(rollbackTarget.id);
        if (local?.payload) {
          const count = await restoreWorkspaceBackup(uid, local.payload as Record<string, Array<Record<string, unknown>>>);
          onNotify(`Rolled back to ${rollbackTarget.versionTag} and restored ${count} records.`);
        } else {
          onNotify(`Version pointer rolled back to ${rollbackTarget.versionTag}. No local JSON backup found for this ID.`);
        }
      } else {
        onNotify(`Rolled back active release to ${rollbackTarget.versionTag}.`);
      }
      setRollbackTarget(null);
      setRollbackReason('');
      setRestoreRecordsFlag(false);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Rollback failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        accounts?: Array<Record<string, unknown>>;
        leads?: Array<Record<string, unknown>>;
        opportunities?: Array<Record<string, unknown>>;
      };
      const restored = await restoreWorkspaceBackup(uid, parsed);
      await onRefresh();
      onNotify(`Imported backup file and restored ${restored} CRM records.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invalid backup JSON file.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAnalyzeIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incForm.title.trim() || incForm.description.trim().length < 5) return;
    setAnalyzing(true);
    try {
      const result = await analyzeIncidentWithAi({
        title: incForm.title.trim(),
        severity: incForm.severity,
        area: incForm.area,
        description: incForm.description.trim(),
        releaseVersion: activeRelease?.versionTag || 'v1.2.0',
        metrics: {
          accountsCount: liveMetrics.accountsCount,
          leadsCount: liveMetrics.leadsCount,
          opportunitiesCount: liveMetrics.opportunitiesCount,
          pipelineValue: liveMetrics.pipelineValue,
          openCasesCount: liveMetrics.openCasesCount,
          escalatedCasesCount: liveMetrics.escalatedCasesCount,
          avgChurnRisk: liveMetrics.avgChurnRisk,
          activeWorkflowsCount: liveMetrics.activeWorkflowsCount,
        },
      });
      setLatestAnalysis(result);

      await createIncidentReport(uid, {
        releaseVersion: activeRelease?.versionTag || 'v1.2.0',
        title: incForm.title.trim(),
        severity: incForm.severity,
        area: incForm.area,
        description: incForm.description.trim(),
        rootCause: result.rootCause,
        areasOfOpportunity: result.areasOfOpportunity.join(' | '),
        focusMetricsSummary: result.focusMetrics
          .map((m) => `${m.metric}: ${m.currentSignal} (target ${m.targetThreshold})`)
          .join(' | '),
        insights: result.insights.join(' | '),
        customerNotice: result.customerNotice,
        status: result.rollbackRecommended ? 'Open' : 'Mitigated',
      });

      await onRefresh();
      onNotify('Incident analyzed and saved with opportunity areas and focus metrics.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Incident diagnosis failed.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCheckHealth = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealthStatus(res.ok && data.ok ? 'Server healthy (HTTP 200)' : `Degraded (HTTP ${res.status})`);
    } catch {
      setHealthStatus('Health probe unreachable');
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const macCmd = `curl -fsSL ${origin}/api/scripts/install-mac.sh -o install-mac.sh && bash install-mac.sh`;
  const winCmd = `iwr ${origin}/api/scripts/install-windows.ps1 -OutFile install-windows.ps1; powershell -ExecutionPolicy Bypass -File .\\install-windows.ps1`;
  const dockerCmd = `docker compose up -d --build`;
  const cloudRunCmd = `gcloud run deploy meridian-crm --source . --region us-central1 --allow-unauthenticated --port 3000`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            Versioning · Recovery · Multi-Cloud Portability
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Releases & Rollback
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => triggerJsonDownload(`meridian-backup-${activeRelease?.versionTag || 'latest'}.json`, buildBackupPayload())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Backup
          </button>
          <button
            onClick={() => setSnapshotModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Snapshot
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
        {(
          [
            { id: 'rollback', label: 'Versions & Rollback' },
            { id: 'incidents', label: 'Issue Insights' },
            { id: 'deploy', label: 'Install & Deploy' },
            { id: 'docs', label: 'Docs & Changelog' },
          ] as Array<{ id: SubView; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubView(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subView === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VERSIONS & ROLLBACK */}
      {subView === 'rollback' && (
        <div className="space-y-5">
          {/* Health metrics baseline strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">Active Version</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {activeRelease?.versionTag || 'v1.2.0'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{releases.length} saved snapshot(s)</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">Tracked Pipeline</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-blue-700">
                {formatCurrency(liveMetrics.pipelineValue, currency, true)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{liveMetrics.opportunitiesCount} opportunities</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">Avg Account Churn Risk</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {liveMetrics.avgChurnRisk}%
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{liveMetrics.accountsCount} accounts</p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">Open Escalated Cases</p>
              <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {liveMetrics.escalatedCasesCount}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{liveMetrics.openCasesCount} total open</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">Release History</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Move back to any previous stable snapshot with one click, or restore from a downloaded JSON backup.
                </p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleBackupUpload}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Restore JSON Backup
                </button>
              </div>
            </div>

            {sortedReleases.length === 0 ? (
              <div className="p-12 text-center">
                <History className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-800 mb-1">No release snapshots saved yet</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto mb-5">
                  Save your first snapshot to lock in current CRM metrics and create a rollback point before deploying updates or bulk edits.
                </p>
                <button
                  onClick={() => setSnapshotModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create First Snapshot
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Version</th>
                      <th className="py-2.5 px-4">Snapshot & Notes</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Records</th>
                      <th className="py-2.5 px-4 text-right">Pipeline</th>
                      <th className="py-2.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {sortedReleases.map((rel) => (
                      <tr key={rel.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3.5 px-5 font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {rel.versionTag}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{rel.title}</p>
                          {rel.notes && (
                            <p className="text-xs text-slate-500 mt-0.5 max-w-md">{rel.notes}</p>
                          )}
                        </td>
                        <td
                          className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${
                            rel.status === 'Active'
                              ? 'text-emerald-700'
                              : rel.status === 'Rolled Back'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {rel.status}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                          {rel.accountsCount}A · {rel.leadsCount}L · {rel.opportunitiesCount}O
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                          {formatCurrency(rel.pipelineValue, currency, true)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {rel.status !== 'Active' && (
                              <button
                                onClick={() => setRollbackTarget(rel)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Roll Back
                              </button>
                            )}
                            <button
                              onClick={async () => {
                                await deleteReleaseSnapshot(rel.id);
                                await onRefresh();
                                onNotify(`Removed snapshot ${rel.versionTag}.`);
                              }}
                              aria-label={`Delete ${rel.versionTag}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ISSUE DIAGNOSIS, OPPORTUNITY AREAS & FOCUS METRICS */}
      {subView === 'incidents' && (
        <div className="space-y-6">
          <form onSubmit={handleAnalyzeIncident} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Identify Issue, Areas of Opportunity & Focus Metrics
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Describe any bug, workflow failure, or customer impact. AI evaluates root cause against your live metrics and recommends whether to roll back.
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">Issue Title *</label>
                <input
                  required
                  value={incForm.title}
                  onChange={(e) => setIncForm({ ...incForm, title: e.target.value })}
                  placeholder="Workflow escalations stopped firing"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
                <select
                  value={incForm.severity}
                  onChange={(e) => setIncForm({ ...incForm, severity: e.target.value as IncidentSeverity })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Impacted Area</label>
                <select
                  value={incForm.area}
                  onChange={(e) => setIncForm({ ...incForm, area: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Sales Pipeline">Sales Pipeline</option>
                  <option value="Lead Conversion">Lead Conversion</option>
                  <option value="Workflow Automation">Workflow Automation</option>
                  <option value="Service Cases">Service Cases</option>
                  <option value="AI Forecasting">AI Forecasting</option>
                  <option value="Deployment / Sync">Deployment / Sync</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Issue Description *</label>
              <textarea
                required
                rows={3}
                value={incForm.description}
                onChange={(e) => setIncForm({ ...incForm, description: e.target.value })}
                placeholder="Describe what changed, which customers are affected, and any error messages observed..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 cursor-pointer disabled:opacity-60"
              >
                {analyzing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {analyzing ? 'Diagnosing issue...' : 'Diagnose & Generate Insights'}
              </button>
            </div>
          </form>

          {latestAnalysis && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[11px] font-medium text-blue-700 mb-0.5">Root Cause Assessment</p>
                  <p className="text-sm font-medium text-slate-900 leading-relaxed max-w-2xl">
                    {latestAnalysis.rootCause}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-slate-500">Rollback Advice</p>
                  <p className={`text-sm font-semibold ${latestAnalysis.rollbackRecommended ? 'text-red-700' : 'text-emerald-700'}`}>
                    {latestAnalysis.rollbackRecommended ? 'Rollback Recommended' : 'Mitigate Forward'}
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Areas of Opportunity</h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                    {latestAnalysis.areasOfOpportunity.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Actionable Insights</h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                    {latestAnalysis.insights.map((ins, i) => <li key={i}>{ins}</li>)}
                  </ul>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Metrics to Focus On</h3>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                        <th className="py-2 px-4">Metric</th>
                        <th className="py-2 px-4">Current Signal</th>
                        <th className="py-2 px-4">Target Threshold</th>
                        <th className="py-2 px-4">Why It Matters</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {latestAnalysis.focusMetrics.map((m, i) => (
                        <tr key={i}>
                          <td className="py-2.5 px-4 font-semibold text-slate-900">{m.metric}</td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">{m.currentSignal}</td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-emerald-700">{m.targetThreshold}</td>
                          <td className="py-2.5 px-4 text-slate-600">{m.whyItMatters}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                <p className="text-[11px] font-semibold text-slate-700 mb-1">Customer Notice Draft</p>
                <p className="text-xs text-slate-700 leading-relaxed">{latestAnalysis.customerNotice}</p>
              </div>
            </section>
          )}

          {incidents.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="font-display text-sm font-semibold text-slate-900">Logged Incidents & Opportunities</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-2.5 px-5">Incident</th>
                      <th className="py-2.5 px-4">Area · Version</th>
                      <th className="py-2.5 px-4">Focus Metrics</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {incidents.map((inc) => (
                      <tr key={inc.id} className="align-top">
                        <td className="py-3 px-5">
                          <p className="font-semibold text-slate-900">{inc.title}</p>
                          <p className="text-slate-500 mt-0.5 max-w-sm line-clamp-2">{inc.rootCause}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {inc.area} · {inc.releaseVersion}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-xs line-clamp-2">
                          {inc.focusMetricsSummary}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <select
                            value={inc.status}
                            onChange={async (e) => {
                              await updateIncidentStatus(inc.id, e.target.value as IncidentReportRecord['status']);
                              await onRefresh();
                              onNotify('Updated incident status.');
                            }}
                            className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                          >
                            <option value="Open">Open</option>
                            <option value="Mitigated">Mitigated</option>
                            <option value="Rolled Back">Rolled Back</option>
                          </select>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            onClick={async () => {
                              await deleteIncidentReport(inc.id);
                              await onRefresh();
                              onNotify('Deleted incident report.');
                            }}
                            aria-label="Delete incident"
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
        </div>
      )}

      {/* TAB 3: ONE-COMMAND INSTALL & CLOUD DEPLOY */}
      {subView === 'deploy' && (
        <div className="space-y-5">
          <div className="grid lg:grid-cols-2 gap-5">
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium text-blue-700 mb-0.5">One-Command Download & Run</p>
                <h2 className="font-display text-base font-semibold text-slate-900">macOS / Linux</h2>
                <p className="text-xs text-slate-500 mt-0.5">Verifies Node.js 20+, prepares `.env`, installs packages, builds, and launches on port 3000.</p>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                {macCmd}
              </pre>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => copyText('mac', macCmd)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'mac' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Command
                </button>
                <a
                  href="/api/scripts/install-mac.sh"
                  download="install-mac.sh"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download install-mac.sh
                </a>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <p className="text-[11px] font-medium text-blue-700 mb-0.5">One-Command Download & Run</p>
                <h2 className="font-display text-base font-semibold text-slate-900">Windows (PowerShell)</h2>
                <p className="text-xs text-slate-500 mt-0.5">Checks Node.js LTS, configures `.env`, runs `npm install`, builds, and starts LedgerLens.</p>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                {winCmd}
              </pre>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => copyText('win', winCmd)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'win' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Command
                </button>
                <a
                  href="/api/scripts/install-windows.ps1"
                  download="install-windows.ps1"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download install-windows.ps1
                </a>
              </div>
            </section>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Cloud & Server Deployment Blueprints
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Included in repository root: `Dockerfile`, `docker-compose.yml`, `render.yaml`, `railway.json`, `fly.toml`, and `app.json`.
                </p>
              </div>
              <div className="flex items-center gap-3">
                {healthStatus && (
                  <span className="text-xs font-medium text-emerald-700">{healthStatus}</span>
                )}
                <button
                  onClick={handleCheckHealth}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Check Server Health
                </button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 pt-2">
              <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Docker / Any VPS</span>
                  <button
                    onClick={() => copyText('docker', dockerCmd)}
                    className="text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    {copiedKey === 'docker' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <code className="block text-[11px] font-mono text-slate-600 break-all">{dockerCmd}</code>
              </div>

              <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Google Cloud Run</span>
                  <button
                    onClick={() => copyText('cloudrun', cloudRunCmd)}
                    className="text-[11px] font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    {copiedKey === 'cloudrun' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <code className="block text-[11px] font-mono text-slate-600 break-all">{cloudRunCmd}</code>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: LIVE DOCS & CHANGELOG */}
      {subView === 'docs' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-2 space-y-0.5">
            {docsList.map((docName) => (
              <button
                key={docName}
                onClick={() => setSelectedDoc(docName)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg text-left transition-colors cursor-pointer ${
                  selectedDoc === docName
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="truncate">{docName}</span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <span className="font-mono text-xs font-semibold text-slate-900">{selectedDoc}</span>
              <a
                href={`/api/docs/${encodeURIComponent(selectedDoc)}`}
                download={selectedDoc}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                <Download className="w-3.5 h-3.5" />
                Download .md
              </a>
            </div>
            <div className="p-5 overflow-x-auto">
              {docLoading ? (
                <p className="text-xs text-slate-500">Loading document...</p>
              ) : (
                <pre className="text-xs font-mono text-slate-800 leading-relaxed whitespace-pre-wrap">
                  {docContent}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Snapshot Modal */}
      <Modal
        open={snapshotModal}
        onClose={() => setSnapshotModal(false)}
        title="Create Release Snapshot"
        subtitle="Capture your current CRM metrics and create a rollback checkpoint."
      >
        <form onSubmit={handleCreateSnapshot} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Version Tag *</label>
              <input
                required
                value={snapForm.versionTag}
                onChange={(e) => setSnapForm({ ...snapForm, versionTag: e.target.value })}
                placeholder="v1.2.0"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Release Title *</label>
              <input
                required
                value={snapForm.title}
                onChange={(e) => setSnapForm({ ...snapForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Change Notes</label>
            <textarea
              rows={3}
              value={snapForm.notes}
              onChange={(e) => setSnapForm({ ...snapForm, notes: e.target.value })}
              placeholder="Summary of changes included in this version..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSnapshotModal(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Snapshot'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Rollback Confirmation Modal */}
      <Modal
        open={Boolean(rollbackTarget)}
        onClose={() => setRollbackTarget(null)}
        title={`Roll Back to ${rollbackTarget?.versionTag || ''}`}
        subtitle="Switch the active release version back to this known-good snapshot."
      >
        {rollbackTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Rolling back sets <span className="font-mono font-semibold text-slate-900">{rollbackTarget.versionTag}</span> as the Active version and flags the current version as Rolled Back.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reason for Rollback</label>
              <input
                value={rollbackReason}
                onChange={(e) => setRollbackReason(e.target.value)}
                placeholder="e.g. High escalated ticket count after workflow update"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={restoreRecordsFlag}
                onChange={(e) => setRestoreRecordsFlag(e.target.checked)}
                className="accent-blue-700"
              />
              <span>Also restore CRM records from this snapshot&apos;s local backup (if available)</span>
            </label>
            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setRollbackTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRollback}
                disabled={saving}
                className="px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Rolling back...' : 'Confirm Rollback'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
