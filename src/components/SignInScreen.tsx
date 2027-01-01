import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const HERO_IMG = '/src/assets/images/crm_hero_workspace_1798821123275.jpg';
const OWNER_AVATAR = '/src/assets/images/avatar_executive_user_1798821123423.jpg';

export function SignInScreen({ onSignIn, error }: SignInScreenProps) {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="w-full max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-6 border-b border-slate-200/80">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          LedgerLens
        </span>
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#security-compliance" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Safety & Security</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Sales Pipeline</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Predictive AI</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Automation</a>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 pr-2 border-r border-slate-200">
            <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 border border-slate-200 shrink-0">
              {!avatarFailed ? (
                <img
                  src={OWNER_AVATAR}
                  alt="Jamal Ahmed"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[11px] font-semibold text-slate-700">
                  J
                </div>
              )}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">Jamal Ahmed</p>
              <p className="text-[10px] font-medium text-blue-700 whitespace-nowrap">Admin</p>
            </div>
          </div>
          <button
            onClick={handleClick}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Top Safety, Security & Global Compliance strip */}
      <div
        id="security-compliance"
        className="w-full bg-white border-b border-slate-200/80"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            IT Safety & Security Controls
          </span>
          <span className="text-slate-500">
            DPDP Act 2023 (India) · GDPR (EU) · CCPA / CPRA · UK GDPR · SG PDPA · LGPD · PIPEDA · AU APPs · ISO 27001 / SOC 2 Readiness
          </span>
        </div>
      </div>

      {/* Main split hero */}
      <main id="platform" className="flex-1 w-full max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-center">
          <p className="text-xs font-medium text-slate-500 mb-4 tracking-wide">
            Enterprise Revenue Operations · Predictive Analytics · Workflow Engine
          </p>
          <h1 className="font-display text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] mb-5">
            Run your entire customer lifecycle from one intelligent system.
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed mb-8 max-w-xl">
            Manage leads, pipeline opportunities, Customer 360 accounts, and service cases alongside AI revenue forecasting, automated trigger workflows, and near-future conversation intelligence.
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-8">
            <button
              onClick={handleClick}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? 'Connecting account...' : 'Sign in with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Private workspace synced per account</span>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}

          <div className="pt-6 border-t border-slate-200 space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>End-to-end Leads, Accounts, Contacts, Opportunities Kanban, and Service Cloud.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>Real-time AI scoring, deal risk prediction, churn forecasts, and resolution drafts.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>No-code workflow automation builder plus near-future transcript ingestion and quota simulator.</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col">
          <div className="relative flex-1 min-h-[340px] lg:min-h-[480px] rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
            {!imgFailed ? (
              <img
                src={HERO_IMG}
                alt="Modern enterprise revenue operations conference room overlooking skyline"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-blue-950 flex items-center justify-center p-10 text-slate-200">
                <div className="max-w-sm text-center">
                  <p className="font-display text-xl font-semibold mb-2">LedgerLens Workspace</p>
                  <p className="text-sm text-slate-400">Unified sales pipeline, customer service, and predictive analytics.</p>
                </div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 lg:p-8">
              <p className="text-xs font-medium text-slate-300 mb-1">Unified Revenue Architecture</p>
              <p className="font-display text-lg font-semibold text-white">
                Built for high-velocity sales desks, customer success leaders, and RevOps teams.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Full-width capability summary strip */}
      <section className="w-full max-w-7xl mx-auto px-6 lg:px-10 pb-12">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">6 Stages</p>
            <p className="text-xs text-slate-500">Kanban pipeline with weighted deal math and risk reviews</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">9 AI Flows</p>
            <p className="text-xs text-slate-500">Lead scoring, forecasts, call extraction, and resolution drafting</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">Rule Engine</p>
            <p className="text-xs text-slate-500">Trigger-condition-action automation with live run audit logs</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">Horizon Lab</p>
            <p className="text-xs text-slate-500">Voice note ingestion, usage billing CPQ, and quota simulator</p>
          </div>
        </div>
      </section>

      <footer className="w-full border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500">
        @ All rights reserved to Jamal Ahmed - jamal.ahmed2@gmail.com
      </footer>
    </div>
  );
}
