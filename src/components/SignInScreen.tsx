import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ThemeToggle, useTheme } from './ThemeToggle';
import { useLanguage } from '../lib/i18n';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const HERO_IMG = '/src/assets/images/crm_hero_workspace_1798821123275.jpg';
const OWNER_AVATAR = '/src/assets/images/avatar_executive_user_1798821123423.jpg';

export function SignInScreen({ onSignIn, error }: SignInScreenProps) {
  const { t } = useLanguage();
  const { dark, toggle: toggleTheme } = useTheme();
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
          <a href="#security-compliance" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">{t.signInScreen.safetyNav}</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">{t.signInScreen.salesPipelineNav}</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">{t.signInScreen.predictiveAiNav}</a>
          <a href="#platform" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">{t.signInScreen.automationNav}</a>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle dark={dark} onToggle={toggleTheme} />
          <LanguageSwitcher />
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
            {loading ? t.signingIn : t.signIn}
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
            {t.signInScreen.safetyBannerTitle}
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
            {t.signInScreen.eyebrow}
          </p>
          <h1 className="font-display text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] mb-5">
            {t.signInScreen.heroTitle}
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed mb-8 max-w-xl">
            {t.signInScreen.heroSubtitle}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-8">
            <button
              onClick={handleClick}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? t.connectingAccount : t.signInGoogle}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{t.signInScreen.privateWorkspace}</span>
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
              <span>{t.signInScreen.bullet1}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>{t.signInScreen.bullet2}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <span>{t.signInScreen.bullet3}</span>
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
              <p className="text-xs font-medium text-slate-300 mb-1">{t.signInScreen.archLabel}</p>
              <p className="font-display text-lg font-semibold text-white">
                {t.signInScreen.archTitle}
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Full-width capability summary strip */}
      <section className="w-full max-w-7xl mx-auto px-6 lg:px-10 pb-12">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">{t.signInScreen.stat1Title}</p>
            <p className="text-xs text-slate-500">{t.signInScreen.stat1Desc}</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">{t.signInScreen.stat2Title}</p>
            <p className="text-xs text-slate-500">{t.signInScreen.stat2Desc}</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">{t.signInScreen.stat3Title}</p>
            <p className="text-xs text-slate-500">{t.signInScreen.stat3Desc}</p>
          </div>
          <div className="p-5">
            <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mb-1">{t.signInScreen.stat4Title}</p>
            <p className="text-xs text-slate-500">{t.signInScreen.stat4Desc}</p>
          </div>
        </div>
      </section>

      <footer className="w-full border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-500">
        @ All rights reserved to Jamal Ahmed - jamal.ahmed2@gmail.com
      </footer>
    </div>
  );
}
