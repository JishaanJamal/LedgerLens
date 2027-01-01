import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Globe,
  Lock,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import type { NavTab } from '../../types';

interface ComplianceViewProps {
  onNavigate: (tab: NavTab) => void;
  onNotify: (msg: string, tone?: 'neutral' | 'error') => void;
}

interface FrameworkAct {
  id: string;
  region: string;
  name: string;
  shortTag: string;
  category: 'National Act' | 'International Act' | 'Security Standard';
  authority: string;
  summary: string;
  ledgerLensAlignment: string[];
  controls: Array<{ id: string; text: string }>;
}

const COMPLIANCE_STORAGE_KEY = 'ledgerlens_compliance_checks_v1';

const SAFETY_PILLARS = [
  {
    title: 'Zero-Trust Access Control',
    detail: 'Verified Google identity (`email_verified == true`) and strict Admin restriction for jamal.ahmed2@gmail.com.',
  },
  {
    title: 'Data Isolation & Encryption',
    detail: 'Owner-scoped Firestore rules, TLS 1.3 in transit, and managed AES-256 encryption at rest.',
  },
  {
    title: 'Server-Side AI & Secret Safety',
    detail: 'API keys never reach the browser. Requests pass Zod schema validation and human-in-the-loop guardrails.',
  },
  {
    title: 'Immutable Audit & Rollback',
    detail: 'Workflow logs, forecasts, and messages are append-only with instant version snapshot rollback.',
  },
];

const FRAMEWORKS: FrameworkAct[] = [
  {
    id: 'dpdp',
    region: 'India',
    name: 'Digital Personal Data Protection (DPDP) Act, 2023',
    shortTag: 'DPDP Act',
    category: 'National Act',
    authority: 'Data Protection Board of India (DPB)',
    summary:
      'Governs processing of digital personal data of Data Principals in India (and offshore offerings targeting India), requiring clear itemized notice, free/informed consent, purpose limitation, reasonable security safeguards, and breach reporting.',
    ledgerLensAlignment: [
      'Private per-user workspace isolation limiting exposure to unauthorized fiduciaries.',
      'CSV export and delete controls supporting Data Principal access & erasure requests.',
      'Configurable PII masking toggle and immutable audit trails for accountability.',
    ],
    controls: [
      { id: 'dpdp-1', text: 'Publish itemized privacy notice & capture affirmative consent prior to collection' },
      { id: 'dpdp-2', text: 'Designate a Grievance Officer / DPO contact for Data Principal requests' },
      { id: 'dpdp-3', text: 'Maintain personal data breach notification playbook for DPB & affected individuals' },
      { id: 'dpdp-4', text: 'Verify no restricted cross-border transfers and enforce parental consent for minors' },
    ],
  },
  {
    id: 'gdpr',
    region: 'European Union / EEA',
    name: 'General Data Protection Regulation (GDPR)',
    shortTag: 'GDPR',
    category: 'International Act',
    authority: 'National Supervisory Authorities / EDPB',
    summary:
      'Comprehensive EU privacy law enforcing lawful basis, data minimization, storage limitation, Data Subject Rights (Art. 15–22), DPIAs, Standard Contractual Clauses (SCCs), and 72-hour breach reporting.',
    ledgerLensAlignment: [
      'Structured deletion and CSV export workflows supporting Right of Access & Erasure.',
      'Strict field length caps and allowlisted schemas enforcing data minimization.',
      'Server-side AI processing with `store: false` reducing unnecessary third-party retention.',
    ],
    controls: [
      { id: 'gdpr-1', text: 'Document lawful basis (consent, contract, legitimate interest) for every CRM object' },
      { id: 'gdpr-2', text: 'Execute Data Processing Agreements (DPAs) and SCCs for international transfers' },
      { id: 'gdpr-3', text: 'Test 72-hour supervisory authority breach notification workflow' },
    ],
  },
  {
    id: 'ccpa',
    region: 'United States (California)',
    name: 'CCPA / CPRA (California Privacy Rights Act)',
    shortTag: 'CCPA / CPRA',
    category: 'International Act',
    authority: 'California Privacy Protection Agency (CPPA)',
    summary:
      'Grants California consumers rights to know, delete, correct, limit sensitive personal information, and opt out of sale/sharing of personal data without discrimination.',
    ledgerLensAlignment: [
      'No ad-tech resale or cross-context behavioral sharing embedded in LedgerLens.',
      'Direct contact/lead editing and deletion flows supporting consumer requests.',
    ],
    controls: [
      { id: 'ccpa-1', text: 'Provide clear opt-out / "Do Not Sell or Share" workflow where applicable' },
      { id: 'ccpa-2', text: 'Verify consumer identity before fulfilling deletion or export requests' },
      { id: 'ccpa-3', text: 'Track retention schedules across Leads, Contacts, and Service Cases' },
    ],
  },
  {
    id: 'uk_gdpr',
    region: 'United Kingdom',
    name: 'UK GDPR & Data Protection Act 2018',
    shortTag: 'UK GDPR',
    category: 'International Act',
    authority: 'Information Commissioner’s Office (ICO)',
    summary:
      'UK domestic privacy regime aligned with GDPR principles, requiring accountability documentation, Subject Access Request (SAR) handling within 1 month, and UK IDTA for restricted transfers.',
    ledgerLensAlignment: [
      'Immutable workflow logs and case resolution locking support audit accountability.',
      'Owner-isolated queries prevent accidental cross-tenant data disclosure.',
    ],
    controls: [
      { id: 'uk-1', text: 'Maintain Record of Processing Activities (RoPA) for UK customer records' },
      { id: 'uk-2', text: 'Adopt UK International Data Transfer Agreement (IDTA) where required' },
    ],
  },
  {
    id: 'pdpa_sg',
    region: 'Singapore',
    name: 'Personal Data Protection Act (PDPA 2012, Amended)',
    shortTag: 'SG PDPA',
    category: 'International Act',
    authority: 'Personal Data Protection Commission (PDPC)',
    summary:
      'Regulates collection, use, and disclosure of personal data in Singapore, featuring mandatory breach notification, Data Protection Officer (DPO) appointment, and Do Not Call provisions.',
    ledgerLensAlignment: [
      'Consent-ready campaign tracking and centralized contact preferences.',
      'Incident diagnostics & rollback hub speeds containment and breach reporting.',
    ],
    controls: [
      { id: 'sg-1', text: 'Appoint a Data Protection Officer and publish contact channel' },
      { id: 'sg-2', text: 'Check Do Not Call (DNC) registry prior to outbound phone/SMS campaigns' },
    ],
  },
  {
    id: 'lgpd',
    region: 'Brazil',
    name: 'Lei Geral de Proteção de Dados (LGPD)',
    shortTag: 'Brazil LGPD',
    category: 'International Act',
    authority: 'ANPD (Autoridade Nacional de Proteção de Dados)',
    summary:
      'Brazil’s federal privacy framework establishing 10 legal bases for processing, strong data subject rights, ANPD security incident notification, and appointment of an Encarregado (DPO).',
    ledgerLensAlignment: [
      'Role-based access controls and verified sign-in protect sensitive customer profiles.',
      'Export and correction capabilities support rapid subject-rights fulfillment.',
    ],
    controls: [
      { id: 'lgpd-1', text: 'Map one of the 10 LGPD legal bases to every marketing & sales dataset' },
      { id: 'lgpd-2', text: 'Designate an Encarregado (Data Protection Officer) contact' },
    ],
  },
  {
    id: 'pipeda',
    region: 'Canada',
    name: 'PIPEDA & Federal Privacy Principles',
    shortTag: 'Canada PIPEDA',
    category: 'International Act',
    authority: 'Office of the Privacy Commissioner of Canada (OPC)',
    summary:
      'Built on 10 Fair Information Principles covering accountability, meaningful consent, limiting collection/use, safeguards, openness, and mandatory breach reporting to the OPC.',
    ledgerLensAlignment: [
      'Clear workspace ownership and documented architecture files (`security_spec.md`, `ROLLBACK.md`).',
      'Input validation and schema bounds prevent excessive personal data capture.',
    ],
    controls: [
      { id: 'ca-1', text: 'Document breach-of-security-safeguards log and OPC notification threshold' },
      { id: 'ca-2', text: 'Review consent wording annually for plain-language clarity' },
    ],
  },
  {
    id: 'au_privacy',
    region: 'Australia',
    name: 'Privacy Act 1988 & Australian Privacy Principles (APPs)',
    shortTag: 'AU APPs',
    category: 'International Act',
    authority: 'OAIC (Office of the Australian Information Commissioner)',
    summary:
      'Establishes 13 Australian Privacy Principles governing transparent handling, direct marketing opt-out, cross-border disclosure, and the Notifiable Data Breaches (NDB) scheme.',
    ledgerLensAlignment: [
      'Centralized Account/Lead profiles reduce fragmented duplicate personal records.',
      'Incident reporting workspace captures root cause, impact, and customer notices.',
    ],
    controls: [
      { id: 'au-1', text: 'Publish APP-compliant privacy policy and direct marketing opt-out link' },
      { id: 'au-2', text: 'Assess eligible data breaches under the Notifiable Data Breaches scheme' },
    ],
  },
  {
    id: 'security_stds',
    region: 'Global IT Safety & Security',
    name: 'ISO/IEC 27001, SOC 2 Controls, NIST CSF & OWASP Top 10',
    shortTag: 'IT Safety',
    category: 'Security Standard',
    authority: 'Industry Baseline Frameworks',
    summary:
      'Technical information security safeguards protecting LedgerLens infrastructure, server routes, database rules, AI API calls, and release rollback operations against common cyber threats.',
    ledgerLensAlignment: [
      'Zod request validation, allowlisted doc/script downloads, and no client-exposed secrets.',
      'ESLint security-rules validated `firestore.rules` with default-deny global catch-all.',
      'One-click release snapshot rollback and AI root-cause incident analysis.',
    ],
    controls: [
      { id: 'sec-1', text: 'Rotate server API keys and restrict cloud IAM service accounts to least privilege' },
      { id: 'sec-2', text: 'Review and harden `firestore.rules` prior to broad multi-team rollout' },
      { id: 'sec-3', text: 'Schedule periodic backup exports and test rollback restoration quarterly' },
      { id: 'sec-4', text: 'Keep Node.js, npm dependencies, and container images patched regularly' },
    ],
  },
];

export function ComplianceView({ onNavigate, onNotify }: ComplianceViewProps) {
  const [filter, setFilter] = useState<'All' | 'National Act' | 'International Act' | 'Security Standard'>('All');
  const [selectedId, setSelectedId] = useState<string>('dpdp');
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(COMPLIANCE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(COMPLIANCE_STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // Ignore storage quota issues
    }
  }, [checked]);

  const toggleControl = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const visibleFrameworks = useMemo(
    () => (filter === 'All' ? FRAMEWORKS : FRAMEWORKS.filter((f) => f.category === filter)),
    [filter]
  );

  const activeFramework = useMemo(
    () => visibleFrameworks.find((f) => f.id === selectedId) || visibleFrameworks[0] || FRAMEWORKS[0],
    [visibleFrameworks, selectedId]
  );

  const allControls = useMemo(
    () => FRAMEWORKS.flatMap((f) => f.controls),
    []
  );
  const completedControls = allControls.filter((c) => checked[c.id]).length;

  const handleExportSummary = () => {
    const payload = {
      platform: 'LedgerLens',
      owner: 'Jamal Ahmed (jamal.ahmed2@gmail.com)',
      generatedAt: new Date().toISOString(),
      completedControls,
      totalControls: allControls.length,
      frameworks: FRAMEWORKS.map((f) => ({
        region: f.region,
        name: f.name,
        authority: f.authority,
        controls: f.controls.map((c) => ({ task: c.text, completed: Boolean(checked[c.id]) })),
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ledgerlens-dpdp-global-compliance-report.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded compliance readiness report JSON.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            IT Safety, Security & Global Privacy Governance
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Safety, Security & Compliance (DPDP & Global Acts)
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono tabular-nums text-slate-500 mr-1">
            Readiness: <strong className="text-slate-900">{completedControls}/{allControls.length}</strong>
          </span>
          <button
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Report
          </button>
        </div>
      </div>

      {/* Top IT Safety & Security Safeguards */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SAFETY_PILLARS.map((pillar) => (
          <div key={pillar.title} className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-700">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <h2 className="text-xs font-semibold text-slate-900">{pillar.title}</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{pillar.detail}</p>
          </div>
        ))}
      </section>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
        {(['All', 'National Act', 'International Act', 'Security Standard'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              filter === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Master-Detail Frameworks */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
          {visibleFrameworks.map((fw) => {
            const done = fw.controls.filter((c) => checked[c.id]).length;
            const active = activeFramework.id === fw.id;
            return (
              <button
                key={fw.id}
                onClick={() => setSelectedId(fw.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  active ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] mb-0.5">
                  <span className={active ? 'text-blue-300 font-medium' : 'text-blue-700 font-medium'}>
                    {fw.region}
                  </span>
                  <span className={`font-mono tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                    {done}/{fw.controls.length}
                  </span>
                </div>
                <p className="text-xs font-semibold">{fw.shortTag}</p>
                <p className={`text-[11px] line-clamp-1 mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {fw.name}
                </p>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-blue-700 flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5" />
              {activeFramework.region} · {activeFramework.category}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {activeFramework.name}
            </h2>
            <p className="text-xs text-slate-500">
              Oversight / Authority: <span className="font-medium text-slate-700">{activeFramework.authority}</span>
            </p>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{activeFramework.summary}</p>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
            <p className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-700" />
              How LedgerLens Supports This Framework
            </p>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
              {activeFramework.ledgerLensAlignment.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-slate-900">Operational Readiness Checklist</p>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-4">
              {activeFramework.controls.map((ctrl) => {
                const isDone = Boolean(checked[ctrl.id]);
                return (
                  <label key={ctrl.id} className="flex items-start gap-2.5 py-3 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => toggleControl(ctrl.id)}
                      className="accent-slate-900 mt-0.5 w-3.5 h-3.5"
                    />
                    <span className={isDone ? 'line-through text-slate-400' : 'text-slate-700'}>
                      {ctrl.text}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
            <div className="flex items-center gap-4 text-xs">
              <button
                onClick={() => onNavigate('platform')}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Open RBAC Security Matrix
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('releases')}
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Incident & Rollback Hub
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Saved locally in browser
            </span>
          </div>
        </section>
      </div>

      {/* Transparent legal disclaimer */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-slate-600">
        <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-800">Governance Note:</strong> This module summarizes technical IT safety safeguards and regulatory readiness checklists for India&apos;s DPDP Act 2023 and international privacy frameworks. It does not constitute formal legal advice or an audited third-party compliance certification.
        </p>
      </div>
    </div>
  );
}
