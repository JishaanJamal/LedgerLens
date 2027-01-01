import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  Shield,
} from 'lucide-react';
import { formatCurrency, type CurrencyCode, type NavTab } from '../../types';

interface HubViewProps {
  currency: CurrencyCode;
  counts: {
    leads: number;
    opportunities: number;
    accounts: number;
    openCases: number;
    workflows: number;
    campaigns: number;
    agents: number;
    customObjects: number;
  };
  onNavigate: (tab: NavTab) => void;
}

type Dimension = 'role' | 'cloud' | 'usecase';
type RoleId = 'admin' | 'developer' | 'analyst';
type CloudId = 'sales' | 'service' | 'marketing_ai';
type UseCaseId = 'prep' | 'evaluation' | 'editions';

const CHECKLIST_STORAGE_KEY = 'meridian_crm_hub_checklist_v1';

const ROLE_DATA: Record<
  RoleId,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    focusAreas: string[];
    dailyTools: string[];
    labs: Array<{ label: string; tab: NavTab; task: string }>;
    checklist: Array<{ id: string; text: string }>;
    snippet?: { label: string; code: string };
  }
> = {
  admin: {
    title: 'Salesforce Admin',
    subtitle: 'No-code configuration, users, security controls, and Flow automation',
    icon: Shield,
    focusAreas: [
      'Organization setup, profiles, permission sets, and field-level security (FLS)',
      'Standard & custom object modeling, validation rules, and page layouts',
      'Record-triggered and scheduled Flow automation with approval thresholds',
      'Reports, executive dashboards, and ongoing data hygiene governance',
    ],
    dailyTools: ['Object Manager', 'Flow Builder', 'Permission Sets', 'Reports & Dashboards', 'Audit Trail'],
    labs: [
      { label: 'Workflow Engine', tab: 'workflows', task: 'Build a record-triggered rule and run a dry-run simulation.' },
      { label: 'Platform Builder', tab: 'platform', task: 'Create a custom object schema and inspect the RBAC matrix.' },
      { label: 'Releases & Rollback', tab: 'releases', task: 'Snapshot workspace state before rolling out policy changes.' },
    ],
    checklist: [
      { id: 'adm-1', text: 'Explain Role Hierarchy vs. Sharing Rules vs. Permission Sets' },
      { id: 'adm-2', text: 'Configure field-level security and owner-scoped record access' },
      { id: 'adm-3', text: 'Design a trigger-condition-action Flow without loops or hardcoding' },
      { id: 'adm-4', text: 'Set up executive KPI dashboards and release rollback snapshots' },
    ],
  },
  developer: {
    title: 'Developer',
    subtitle: 'Apex backend logic, Lightning Web Components (LWC), APIs, and integrations',
    icon: Code2,
    focusAreas: [
      'Bulkified Apex triggers, handler classes, and asynchronous batch/queueable jobs',
      'Modern Lightning Web Components (LWC) with reactive state and wire adapters',
      'REST/Webhook integrations, MuleSoft patterns, and secure OAuth 2.0 flows',
      'Governor limits, unit test coverage (>= 75%), and CI/CD release hygiene',
    ],
    dailyTools: ['Apex / TypeScript', 'LWC / React UI', 'REST & GraphQL APIs', 'Git & CI/CD', 'Security Linter'],
    labs: [
      { label: 'Platform Builder', tab: 'platform', task: 'Register an ERP or Telephony connector in AppExchange & APIs.' },
      { label: 'Agentforce', tab: 'agents', task: 'Inspect autonomous agent execution with structured JSON guardrails.' },
      { label: 'Analytics & Data 360', tab: 'analytics', task: 'Trace unified customer graph joins across 6 objects.' },
    ],
    checklist: [
      { id: 'dev-1', text: 'Write bulkified trigger handlers with zero SOQL/DML inside loops' },
      { id: 'dev-2', text: 'Build reusable reactive UI components with clean unidirectional data flow' },
      { id: 'dev-3', text: 'Enforce strict schema validation, auth checks, and payload limits on APIs' },
      { id: 'dev-4', text: 'Implement idempotent webhook retries and automated rollback readiness' },
    ],
    snippet: {
      label: 'Apex Trigger Handler Pattern (Reference)',
      code: `trigger OpportunityTrigger on Opportunity (before insert, before update) {
  OpportunityHandler.enforceStageProbability(Trigger.new, Trigger.oldMap);
}

public with sharing class OpportunityHandler {
  public static void enforceStageProbability(List<Opportunity> records, Map<Id, Opportunity> oldMap) {
    for (Opportunity opp : records) {
      if (opp.StageName == 'Closed Won') opp.Probability = 100;
      else if (opp.StageName == 'Closed Lost') opp.Probability = 0;
    }
  }
}`,
    },
  },
  analyst: {
    title: 'Business Analyst / Consultant',
    subtitle: 'Gathering requirements, mapping processes, and driving measurable ROI',
    icon: Briefcase,
    focusAreas: [
      'Stakeholder discovery workshops, user stories, and acceptance criteria',
      'Current-state vs. future-state lead-to-cash and case-to-resolution mapping',
      'Change management, adoption training, and KPI baseline definition',
      'Translating business pain into declarative vs. custom build decisions',
    ],
    dailyTools: ['Process Maps (BPMN)', 'User Story Backlog', 'UAT Scripts', 'ROI Models', 'Executive Briefs'],
    labs: [
      { label: 'Command Home', tab: 'home', task: 'Review executive KPI baseline and AI revenue summary.' },
      { label: 'Opportunities', tab: 'opportunities', task: 'Audit pipeline stage gates, next steps, and slip risks.' },
      { label: 'Service & Field Ops', tab: 'cases', task: 'Trace omnichannel ticket routing to field dispatch.' },
    ],
    checklist: [
      { id: 'ba-1', text: 'Document end-to-end Lead -> Account -> Opportunity -> Order lifecycle' },
      { id: 'ba-2', text: 'Identify manual handoffs suitable for automation vs. human approval' },
      { id: 'ba-3', text: 'Tie every CRM feature request to a measurable business metric' },
      { id: 'ba-4', text: 'Prepare executive risk review, UAT plan, and rollback criteria' },
    ],
  },
};

const CLOUD_DATA: Record<
  CloudId,
  {
    title: string;
    tagline: string;
    capabilities: Array<{ name: string; detail: string; target: NavTab }>;
    metricsLabel: string[];
  }
> = {
  sales: {
    title: 'Sales Cloud',
    tagline: 'Leads, pipelines, forecasting, territories, and channel partner execution',
    capabilities: [
      { name: 'Lead & Contact Management', detail: 'Centralized profiles, AI conversion scoring, and atomic lead-to-opportunity conversion.', target: 'leads' },
      { name: 'Opportunity & Pipeline Board', detail: 'Visual Kanban & table pipeline stages, probability weighting, and AI deal-risk reviews.', target: 'opportunities' },
      { name: 'Accounts & Forecasting', detail: 'Account health, churn risk scoring, and scenario-based quarterly revenue forecasts.', target: 'accounts' },
      { name: 'Territories & Channel Partners', detail: 'Regional sales pods, assigned revenue quotas, and reseller co-sell commitments.', target: 'partners' },
    ],
    metricsLabel: ['Leads tracked', 'Open opportunities', 'Customer accounts'],
  },
  service: {
    title: 'Service Cloud',
    tagline: 'Support tickets, omnichannel routing, self-service knowledge base, and field ops',
    capabilities: [
      { name: 'Case Management & AI Drafts', detail: 'Priority triage, escalation workflows, audit-locked resolutions, and AI reply drafts.', target: 'cases' },
      { name: 'Omnichannel Routing', detail: 'Unified queue uniting Phone, Email, Chat, and Portal customer inquiries.', target: 'cases' },
      { name: 'Self-Service Knowledge Base', detail: 'Searchable troubleshooting guides and FAQs to deflect repetitive tickets.', target: 'cases' },
      { name: 'Field Service Management', detail: 'Schedule on-site technicians, track service types, and update work order completion.', target: 'cases' },
    ],
    metricsLabel: ['Open cases', 'Active workflows', 'Customer accounts'],
  },
  marketing_ai: {
    title: 'Marketing, Data 360 & Agentforce',
    tagline: 'Multi-channel journeys, commerce, unified profiles, and autonomous AI agents',
    capabilities: [
      { name: 'Campaigns, Journeys & Commerce', detail: 'Demand generation campaigns, nurture journeys, storefront orders, and loyalty programs.', target: 'marketing' },
      { name: 'Agentforce Autonomous Agents', detail: 'AI agents executing lead qualification, triage, and renewal plays under guardrails.', target: 'agents' },
      { name: 'Data 360 Unified Profile', detail: 'Real-time customer graph joining accounts, contacts, deals, cases, and messages.', target: 'analytics' },
      { name: 'Team Channels & Slack Patterns', detail: 'Contextual room messaging linked directly to live Accounts, Deals, and Cases.', target: 'collaboration' },
    ],
    metricsLabel: ['Marketing / Commerce items', 'Agentforce agents', 'Custom objects'],
  },
};

const INTERVIEW_QA: Array<{ id: string; track: string; question: string; answer: string }> = [
  {
    id: 'qa-1',
    track: 'Admin',
    question: 'What is the difference between a Role and a Profile?',
    answer: 'A Profile (plus Permission Sets) defines WHAT a user can do—object CRUD, field-level security, and app access. A Role defines WHO sees whose records vertically in the organization hierarchy.',
  },
  {
    id: 'qa-2',
    track: 'Admin',
    question: 'When should you use a Permission Set instead of cloning a Profile?',
    answer: 'Keep baseline Profiles minimal and grant incremental exceptions through Permission Sets and Permission Set Groups. That avoids profile sprawl and simplifies audits.',
  },
  {
    id: 'qa-3',
    track: 'Developer',
    question: 'Why must SOQL queries and DML statements stay outside loops in Apex?',
    answer: 'Because Salesforce enforces strict per-transaction governor limits (e.g., 100 SOQL queries, 150 DML statements). Collecting IDs into Sets and performing bulk operations handles 200+ records in a single call.',
  },
  {
    id: 'qa-4',
    track: 'Developer',
    question: 'How do you handle integration failures safely between CRM and an ERP?',
    answer: 'Use asynchronous execution, idempotency keys to avoid duplicate records, exponential retry backoff, dead-letter logging, and clear circuit-breaker alerts for ops teams.',
  },
  {
    id: 'qa-5',
    track: 'Business Analyst',
    question: 'How do you decide between no-code configuration (Flow) and custom code (Apex)?',
    answer: 'Default to declarative tools (Flows, validation rules, formula fields) for lower maintenance cost and faster admin ownership. Escalate to code only for complex transactions, high-volume batching, or custom APIs.',
  },
  {
    id: 'qa-6',
    track: 'Data 360 & AI',
    question: 'What guardrails are essential before deploying autonomous Agentforce agents?',
    answer: 'Define explicit approval thresholds for high-value deals or refunds, scope data access to minimum necessary fields, keep immutable audit logs of actions taken, and provide instant human escalation.',
  },
];

const EDITIONS: Array<{
  feature: string;
  starter: string;
  pro: string;
  enterprise: string;
  unlimited: string;
}> = [
  { feature: 'Target Team Size', starter: 'Small teams (<=10)', pro: 'Growing SMBs', enterprise: 'Mid-Market / Corp', unlimited: 'Global Enterprise' },
  { feature: 'Indicative Price / User / Mo*', starter: '$25', pro: '$100', enterprise: '$165', unlimited: '$330' },
  { feature: 'Leads, Contacts & Pipeline', starter: 'Included', pro: 'Included', enterprise: 'Included', unlimited: 'Included' },
  { feature: 'Forecasting & Territories', starter: 'Basic', pro: 'Forecasting', enterprise: 'Territories + Quotas', unlimited: 'Full Multi-Region' },
  { feature: 'Flow & Workflow Automation', starter: 'Limited', pro: 'Standard Flows', enterprise: 'Unlimited Flows', unlimited: 'Unlimited + Orchestrator' },
  { feature: 'Custom Objects & Web API', starter: 'None / Restricted', pro: 'Limited Add-on', enterprise: 'Full API & Objects', unlimited: 'Expanded Limits' },
  { feature: 'Sandboxes & Release Rollback', starter: 'None', pro: 'Developer Sandbox', enterprise: 'Partial + Dev', unlimited: 'Full Copy + Partial' },
  { feature: 'Agentforce / Predictive AI', starter: 'Add-on', pro: 'Add-on', enterprise: 'Foundations / Add-on', unlimited: 'Included Suite' },
  { feature: 'Typical Setup Complexity', starter: '1–2 weeks', pro: '3–6 weeks', enterprise: '2–4 months', unlimited: '4–9+ months' },
];

export function HubView({ currency, counts, onNavigate }: HubViewProps) {
  const [dimension, setDimension] = useState<Dimension>('role');
  const [roleId, setRoleId] = useState<RoleId>('admin');
  const [cloudId, setCloudId] = useState<CloudId>('sales');
  const [useCaseId, setUseCaseId] = useState<UseCaseId>('prep');
  const [expandedQa, setExpandedQa] = useState<string | null>('qa-1');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  // Business Evaluation ROI calculator inputs
  const [seats, setSeats] = useState(25);
  const [tierPrice, setTierPrice] = useState(165);
  const [annualPipeline, setAnnualPipeline] = useState(2400000);
  const [winRateUpliftPct, setWinRateUpliftPct] = useState(4);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedIds]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeRole = ROLE_DATA[roleId];
  const RoleIcon = activeRole.icon;

  const allChecklistIds = useMemo(
    () => [
      ...ROLE_DATA.admin.checklist.map((i) => i.id),
      ...ROLE_DATA.developer.checklist.map((i) => i.id),
      ...ROLE_DATA.analyst.checklist.map((i) => i.id),
    ],
    []
  );
  const completedCount = allChecklistIds.filter((id) => checkedIds[id]).length;

  const roi = useMemo(() => {
    const annualLicense = seats * tierPrice * 12;
    const incrementalRevenue = Math.round(annualPipeline * (winRateUpliftPct / 100));
    const netGain = incrementalRevenue - annualLicense;
    const paybackMonths = incrementalRevenue > 0 ? Math.max(1, Math.round((annualLicense / incrementalRevenue) * 12)) : 0;
    const multiple = annualLicense > 0 ? (incrementalRevenue / annualLicense).toFixed(1) : '0.0';
    return { annualLicense, incrementalRevenue, netGain, paybackMonths, multiple };
  }, [seats, tierPrice, annualPipeline, winRateUpliftPct]);

  const cloudMetrics = useMemo(() => {
    if (cloudId === 'sales') return [counts.leads, counts.opportunities, counts.accounts];
    if (cloudId === 'service') return [counts.openCases, counts.workflows, counts.accounts];
    return [counts.campaigns, counts.agents, counts.customObjects];
  }, [cloudId, counts]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Learning, Architecture & Buying Guide</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            CRM Explorer & Evaluation Hub
          </h1>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Readiness checklist: <span className="font-semibold text-slate-900">{completedCount}/{allChecklistIds.length}</span> complete
        </div>
      </div>

      {/* Primary Dimension Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
        <button
          onClick={() => setDimension('role')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            dimension === 'role' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          By Role / Career Path
        </button>
        <button
          onClick={() => setDimension('cloud')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            dimension === 'cloud' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          By Product Cloud
        </button>
        <button
          onClick={() => setDimension('usecase')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            dimension === 'usecase' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          By Use Case
        </button>
      </div>

      {/* DIMENSION 1: BY ROLE / CAREER PATH */}
      {dimension === 'role' && (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            {(['admin', 'developer', 'analyst'] as RoleId[]).map((id) => {
              const r = ROLE_DATA[id];
              const Icon = r.icon;
              const active = roleId === id;
              const done = r.checklist.filter((c) => checkedIds[c.id]).length;
              return (
                <button
                  key={id}
                  onClick={() => setRoleId(id)}
                  className={`text-left bg-white border rounded-xl p-5 transition-colors cursor-pointer ${
                    active ? 'border-slate-900' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Icon className={`w-5 h-5 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                    <span className="font-mono tabular-nums text-[11px] text-slate-500">
                      {done}/{r.checklist.length} done
                    </span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-slate-900">{r.title}</h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{r.subtitle}</p>
                </button>
              );
            })}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <RoleIcon className="w-5 h-5 text-blue-700" />
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">{activeRole.title} Track</h2>
                  <p className="text-xs text-slate-500">{activeRole.subtitle}</p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-900 mb-2">Core Focus Areas</p>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                  {activeRole.focusAreas.map((area) => (
                    <li key={area}>{area}</li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-900 mb-2">Primary Tools</p>
                <p className="text-xs text-slate-600">{activeRole.dailyTools.join('  ·  ')}</p>
              </div>

              {activeRole.snippet && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-900">{activeRole.snippet.label}</p>
                  <pre className="bg-slate-950 text-slate-100 text-[11.5px] font-mono rounded-lg p-4 overflow-x-auto leading-relaxed">
                    {activeRole.snippet.code}
                  </pre>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-slate-900 mb-2">Skill Mastery Checklist</p>
                <div className="space-y-2">
                  {activeRole.checklist.map((item) => {
                    const checked = Boolean(checkedIds[item.id]);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-2.5 text-xs cursor-pointer py-1"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheck(item.id)}
                          className="accent-slate-900 mt-0.5 w-3.5 h-3.5"
                        />
                        <span className={checked ? 'line-through text-slate-400' : 'text-slate-700'}>
                          {item.text}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 self-start">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900">Hands-On Labs in This App</h3>
                <p className="text-xs text-slate-500 mt-0.5">Practice directly inside live LedgerLens modules</p>
              </div>
              <div className="divide-y divide-slate-100">
                {activeRole.labs.map((lab) => (
                  <div key={lab.label + lab.task} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <p className="text-xs text-slate-700 leading-relaxed">{lab.task}</p>
                    <button
                      onClick={() => onNavigate(lab.tab)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      Open {lab.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* DIMENSION 2: BY PRODUCT CLOUD */}
      {dimension === 'cloud' && (
        <div className="space-y-6">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(
              [
                { id: 'sales', label: 'Sales Cloud' },
                { id: 'service', label: 'Service Cloud' },
                { id: 'marketing_ai', label: 'Marketing / Data 360 / Agentforce' },
              ] as Array<{ id: CloudId; label: string }>
            ).map((c) => (
              <button
                key={c.id}
                onClick={() => setCloudId(c.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  cloudId === c.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">{CLOUD_DATA[cloudId].title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{CLOUD_DATA[cloudId].tagline}</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 border-y border-slate-100 py-4">
              {CLOUD_DATA[cloudId].metricsLabel.map((label, idx) => (
                <div key={label}>
                  <p className="text-xs text-slate-500 mb-0.5">{label} (live)</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    {cloudMetrics[idx]}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {CLOUD_DATA[cloudId].capabilities.map((cap) => (
                <div key={cap.name} className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{cap.name}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{cap.detail}</p>
                  </div>
                  <button
                    onClick={() => onNavigate(cap.target)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer self-start"
                  >
                    Launch Module
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DIMENSION 3: BY USE CASE */}
      {dimension === 'usecase' && (
        <div className="space-y-6">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            <button
              onClick={() => setUseCaseId('prep')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                useCaseId === 'prep' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Interview & Cert Prep
            </button>
            <button
              onClick={() => setUseCaseId('evaluation')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                useCaseId === 'evaluation' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              Business Evaluation & ROI
            </button>
            <button
              onClick={() => setUseCaseId('editions')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                useCaseId === 'editions' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Edition Comparison
            </button>
          </div>

          {useCaseId === 'prep' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4 self-start">
                <h2 className="font-display text-base font-semibold text-slate-900">4-Week Study Roadmap</h2>
                <ol className="space-y-3 text-xs text-slate-700 list-decimal pl-4 leading-relaxed">
                  <li><span className="font-semibold text-slate-900">Week 1 — Data Model & Security:</span> Objects, relationships, Profiles, Permission Sets, Sharing Rules, and Field-Level Security.</li>
                  <li><span className="font-semibold text-slate-900">Week 2 — Sales & Service Clouds:</span> Lead conversion, opportunity stage forecasting, omnichannel routing, and Knowledge Base.</li>
                  <li><span className="font-semibold text-slate-900">Week 3 — Automation & Analytics:</span> Record-triggered Flows, approval rules, custom reports, and Data 360 identity resolution.</li>
                  <li><span className="font-semibold text-slate-900">Week 4 — Code, AI & Governance:</span> Bulkified Apex/LWC basics, API integrations, Agentforce guardrails, and sandbox rollback drills.</li>
                </ol>
              </section>

              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                <div className="px-6 py-4">
                  <h2 className="font-display text-base font-semibold text-slate-900">Common Interview Questions</h2>
                </div>
                {INTERVIEW_QA.map((qa) => {
                  const open = expandedQa === qa.id;
                  return (
                    <div key={qa.id} className="px-6 py-4">
                      <button
                        onClick={() => setExpandedQa(open ? null : qa.id)}
                        className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <div>
                          <p className="text-[11px] font-medium text-blue-700 mb-0.5">{qa.track}</p>
                          <p className="text-sm font-medium text-slate-900">{qa.question}</p>
                        </div>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      {open && (
                        <p className="text-xs text-slate-600 leading-relaxed mt-2.5 pr-6">
                          {qa.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {useCaseId === 'evaluation' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">CRM ROI & Budget Estimator</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Adjust team size, edition benchmark, and projected win-rate lift</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Licensed Users</label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={seats}
                      onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Edition Tier (Monthly / User)</label>
                    <select
                      value={tierPrice}
                      onChange={(e) => setTierPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value={25}>Starter ($25)</option>
                      <option value={100}>Pro Suite ($100)</option>
                      <option value={165}>Enterprise ($165)</option>
                      <option value={330}>Unlimited ($330)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Annual Qualified Pipeline ({currency})</label>
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={annualPipeline}
                      onChange={(e) => setAnnualPipeline(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Expected Win-Rate Uplift (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={winRateUpliftPct}
                      onChange={(e) => setWinRateUpliftPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Illustrative planning benchmark based on standard public CRM edition pricing tiers. Actual quotes vary by contract term and add-ons.
                </p>
              </section>

              <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-slate-900">Projected Annual Impact</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <p className="text-xs text-slate-500 mb-1">Est. Annual License</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                      {formatCurrency(roi.annualLicense, currency)}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <p className="text-xs text-slate-500 mb-1">Projected Revenue Lift</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-blue-700">
                      {formatCurrency(roi.incrementalRevenue, currency)}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <p className="text-xs text-slate-500 mb-1">Net First-Year Gain</p>
                    <p className={`font-mono tabular-nums text-xl font-semibold ${roi.netGain >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatCurrency(roi.netGain, currency)}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                    <p className="text-xs text-slate-500 mb-1">Est. Payback / Multiple</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                      {roi.paybackMonths > 0 ? `${roi.paybackMonths} mo` : 'N/A'} · {roi.multiple}x
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-xs text-slate-600 pt-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    LedgerLens runs self-hosted or single-click cloud with zero per-seat markup, letting teams prototype Flows, Data 360, and Agentforce before committing enterprise contracts.
                  </span>
                </div>
              </section>
            </div>
          )}

          {useCaseId === 'editions' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Edition Comparison: Starter vs. Pro vs. Enterprise vs. Unlimited
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Side-by-side capability overview for scoping licensing and rollout complexity
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 font-semibold text-slate-700">
                      <th className="py-3 px-5">Capability</th>
                      <th className="py-3 px-4">Starter</th>
                      <th className="py-3 px-4">Pro Suite</th>
                      <th className="py-3 px-4 text-blue-700">Enterprise</th>
                      <th className="py-3 px-5">Unlimited</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {EDITIONS.map((row) => (
                      <tr key={row.feature} className="hover:bg-slate-50/60">
                        <td className="py-3 px-5 font-medium text-slate-900">{row.feature}</td>
                        <td className="py-3 px-4 text-slate-600">{row.starter}</td>
                        <td className="py-3 px-4 text-slate-600">{row.pro}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{row.enterprise}</td>
                        <td className="py-3 px-5 text-slate-700">{row.unlimited}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-6 py-3 text-[11px] text-slate-400 border-t border-slate-100">
                *Indicative benchmark list prices shown for planning comparisons only. Verify final commercial terms directly with your vendor.
              </p>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
