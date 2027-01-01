import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Menu, Printer, RefreshCw, Search, ShieldCheck, Smartphone, X } from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import { ensureUserProfile, loadAllCrmData } from './lib/crmService';
import { seedEnterpriseSampleData } from './lib/sampleData';
import type {
  AccountRecord,
  CampaignItemRecord,
  ChannelMessageRecord,
  ContactRecord,
  DataAuditLogRecord,
  FieldOpItemRecord,
  ForecastSnapshotRecord,
  IncidentReportRecord,
  LeadRecord,
  NavTab,
  OpportunityRecord,
  PlatformItemRecord,
  ReleaseSnapshotRecord,
  ServiceCaseRecord,
  TeamInviteRecord,
  UserProfile,
  UserSettingsRecord,
  WorkflowLogRecord,
  WorkflowRuleRecord,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { Sidebar } from './components/Sidebar';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { ThemeToggle, useTheme } from './components/ThemeToggle';
import { CommandPalette } from './components/CommandPalette';
import { BoardReportModal } from './components/BoardReportModal';
import { useLanguage } from './lib/i18n';
import { HomeView } from './components/views/HomeView';
import { LeadsView } from './components/views/LeadsView';
import { OpportunitiesView } from './components/views/OpportunitiesView';
import { AccountsView } from './components/views/AccountsView';
import { PartnersView } from './components/views/PartnersView';
import { CasesView } from './components/views/CasesView';
import { MarketingView } from './components/views/MarketingView';
import { AgentsView } from './components/views/AgentsView';
import { WorkflowsView } from './components/views/WorkflowsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { CollaborationView } from './components/views/CollaborationView';
import { PlatformView } from './components/views/PlatformView';
import { ComplianceView } from './components/views/ComplianceView';
import { DataExchangeView } from './components/views/DataExchangeView';
import { HubView } from './components/views/HubView';
import { HorizonView } from './components/views/HorizonView';
import { ReleasesView } from './components/views/ReleasesView';
import { SettingsView } from './components/views/SettingsView';

const OWNER_AVATAR_FALLBACK = '/src/assets/images/avatar_executive_user_1798821123423.jpg';

function WorkspaceApp() {
  const { t } = useLanguage();
  const { dark, toggle: toggleTheme } = useTheme();
  const [compactMode, setCompactMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ledgerlens_compact') === 'true';
    } catch {
      return false;
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [headerAvatarFailed, setHeaderAvatarFailed] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettingsRecord | null>(null);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [cases, setCases] = useState<ServiceCaseRecord[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRuleRecord[]>([]);
  const [workflowLogs, setWorkflowLogs] = useState<WorkflowLogRecord[]>([]);
  const [forecasts, setForecasts] = useState<ForecastSnapshotRecord[]>([]);
  const [releases, setReleases] = useState<ReleaseSnapshotRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentReportRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItemRecord[]>([]);
  const [fieldOps, setFieldOps] = useState<FieldOpItemRecord[]>([]);
  const [platformItems, setPlatformItems] = useState<PlatformItemRecord[]>([]);
  const [messages, setMessages] = useState<ChannelMessageRecord[]>([]);
  const [teamInvites, setTeamInvites] = useState<TeamInviteRecord[]>([]);
  const [dataAuditLogs, setDataAuditLogs] = useState<DataAuditLogRecord[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'neutral' | 'error' } | null>(null);

  const notify = useCallback((message: string, tone: 'neutral' | 'error' = 'neutral') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4200);
  }, []);

  // Validate Firestore connectivity once on boot
  useEffect(() => {
    testConnection();
  }, []);

  // Sync compact field-rep layout class
  useEffect(() => {
    document.documentElement.classList.toggle('compact', compactMode);
    try {
      window.localStorage.setItem('ledgerlens_compact', String(compactMode));
    } catch {
      // Ignore storage errors
    }
  }, [compactMode]);

  // Global Cmd+K / Ctrl+K shortcut for instant search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshData = useCallback(async (uid: string, email?: string | null) => {
    setDataLoading(true);
    try {
      const result = await loadAllCrmData(uid, email);
      setAccounts(result.accounts);
      setContacts(result.contacts);
      setLeads(result.leads);
      setOpportunities(result.opportunities);
      setCases(result.cases);
      setWorkflows(result.workflows);
      setWorkflowLogs(result.workflowLogs);
      setForecasts(result.forecasts);
      setReleases(result.releases);
      setIncidents(result.incidents);
      setCampaigns(result.campaigns);
      setFieldOps(result.fieldOps);
      setPlatformItems(result.platformItems);
      setMessages(result.messages);
      setTeamInvites(result.teamInvites);
      setDataAuditLogs(result.dataAuditLogs);
      setSettings(result.settings);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setAccounts([]);
        setContacts([]);
        setLeads([]);
        setOpportunities([]);
        setCases([]);
        setWorkflows([]);
        setWorkflowLogs([]);
        setForecasts([]);
        setReleases([]);
        setIncidents([]);
        setCampaigns([]);
        setFieldOps([]);
        setPlatformItems([]);
        setMessages([]);
        setTeamInvites([]);
        setDataAuditLogs([]);
        setSettings(null);
        return;
      }

      try {
        const userProf = await ensureUserProfile(
          user.uid,
          user.displayName || user.email?.split('@')[0] || 'Executive User',
          user.email || ''
        );
        setProfile(userProf);
        await refreshData(user.uid, user.email);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to load workspace.', 'error');
      }
    });
    return unsubscribe;
  }, [refreshData, notify]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
      setAuthError(msg);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleRefresh = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [userProf] = await Promise.all([
        ensureUserProfile(
          firebaseUser.uid,
          firebaseUser.displayName || 'Executive User',
          firebaseUser.email || ''
        ),
        refreshData(firebaseUser.uid, firebaseUser.email),
      ]);
      setProfile(userProf);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Refresh failed.', 'error');
    }
  }, [firebaseUser, refreshData, notify]);

  const handleLoadSample = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingSample(true);
    try {
      const status = await seedEnterpriseSampleData(firebaseUser.uid);
      await refreshData(firebaseUser.uid, firebaseUser.email);
      notify(
        status === 'already_exists'
          ? 'Enterprise sample dataset is already loaded in your workspace.'
          : 'Loaded enterprise sample accounts, leads, opportunities, cases, and workflows.'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load sample dataset.', 'error');
    } finally {
      setLoadingSample(false);
    }
  }, [firebaseUser, refreshData, notify]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">{t.loadingApp}</div>
      </div>
    );
  }

  if (!firebaseUser || !profile || !settings) {
    return <SignInScreen onSignIn={handleSignIn} error={authError} />;
  }

  const openCasesCount = cases.filter((c) => c.status !== 'Resolved').length;
  const activeWorkflowsCount = workflows.filter((w) => w.isActive).length;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        user={profile}
        photoUrl={firebaseUser.photoURL}
        onSignOut={handleSignOut}
        counts={{
          leads: leads.length,
          opportunities: opportunities.length,
          openCases: openCasesCount,
          activeWorkflows: activeWorkflowsCount,
        }}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-5 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="hidden sm:inline font-semibold text-slate-700">LedgerLens</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">{t.nav[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Global search (Cmd+K)"
              title="Search everything (Cmd/Ctrl+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 text-xs font-medium text-slate-600 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Search</span>
              <span className="hidden xl:inline font-mono text-[10px] text-slate-400">⌘K</span>
            </button>
            <button
              onClick={() => setReportOpen(true)}
              aria-label="Print Executive Board Report"
              title="Print / Save PDF Board Report"
              className="inline-flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCompactMode((prev) => !prev)}
              aria-label="Toggle compact mobile layout"
              title={compactMode ? 'Comfortable density' : 'Compact field-rep density'}
              className={`inline-flex items-center justify-center p-1.5 border rounded-lg transition-colors cursor-pointer ${
                compactMode
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <ThemeToggle dark={dark} onToggle={toggleTheme} />
            <LanguageSwitcher compact />
            <button
              onClick={() => setActiveTab('compliance')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'compliance'
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden 2xl:inline">{t.securityButton}</span>
            </button>
            <button
              onClick={handleRefresh}
              disabled={dataLoading}
              aria-label={t.sync}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 text-xs font-medium text-slate-700 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">{t.sync}</span>
            </button>
            <div className="flex items-center gap-2 pl-3 border-l border-slate-200 shrink-0">
              <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 border border-slate-200 shrink-0">
                {!headerAvatarFailed ? (
                  <img
                    src={firebaseUser.photoURL || OWNER_AVATAR_FALLBACK}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setHeaderAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-700">
                    {profile.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                  {profile.displayName}
                </p>
                <p className="text-[10.5px] font-medium text-blue-700 whitespace-nowrap">
                  {profile.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-5 lg:px-8 py-6 lg:py-8">
          {activeTab === 'home' && (
            <HomeView
              accounts={accounts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              workflows={workflows}
              currency={settings.currency}
              fiscalQuarter={settings.fiscalQuarter}
              onNavigate={setActiveTab}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
            />
          )}

          {activeTab === 'leads' && (
            <LeadsView
              uid={firebaseUser.uid}
              leads={leads}
              currency={settings.currency}
              autoScoreNewLeads={settings.autoScoreNewLeads}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}

          {activeTab === 'opportunities' && (
            <OpportunitiesView
              uid={firebaseUser.uid}
              opportunities={opportunities}
              accounts={accounts}
              cases={cases}
              currency={settings.currency}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              uid={firebaseUser.uid}
              accounts={accounts}
              contacts={contacts}
              opportunities={opportunities}
              cases={cases}
              currency={settings.currency}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}

          {activeTab === 'partners' && (
            <PartnersView
              uid={firebaseUser.uid}
              fieldOps={fieldOps}
              currency={settings.currency}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'cases' && (
            <CasesView
              uid={firebaseUser.uid}
              cases={cases}
              accounts={accounts}
              fieldOps={fieldOps}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}

          {activeTab === 'marketing' && (
            <MarketingView
              uid={firebaseUser.uid}
              campaigns={campaigns}
              currency={settings.currency}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'agents' && (
            <AgentsView
              uid={firebaseUser.uid}
              platformItems={platformItems}
              accounts={accounts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              approvalThreshold={settings.autonomousApprovalThreshold}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'workflows' && (
            <WorkflowsView
              uid={firebaseUser.uid}
              workflows={workflows}
              workflowLogs={workflowLogs}
              leads={leads}
              opportunities={opportunities}
              accounts={accounts}
              cases={cases}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              uid={firebaseUser.uid}
              accounts={accounts}
              contacts={contacts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              campaigns={campaigns}
              messages={messages}
              forecasts={forecasts}
              currency={settings.currency}
              fiscalQuarter={settings.fiscalQuarter}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'collaboration' && (
            <CollaborationView
              uid={firebaseUser.uid}
              senderName={profile.displayName}
              messages={messages}
              accounts={accounts}
              opportunities={opportunities}
              cases={cases}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'platform' && (
            <PlatformView
              uid={firebaseUser.uid}
              platformItems={platformItems}
              userRole={profile.role}
              recordCounts={{
                accounts: accounts.length,
                opportunities: opportunities.length,
                cases: cases.length,
                workflows: workflows.length,
              }}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'compliance' && (
            <ComplianceView onNavigate={setActiveTab} onNotify={notify} />
          )}

          {activeTab === 'data-exchange' && (
            <DataExchangeView
              uid={firebaseUser.uid}
              profile={profile}
              accounts={accounts}
              contacts={contacts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              workflows={workflows}
              campaigns={campaigns}
              fieldOps={fieldOps}
              platformItems={platformItems}
              messages={messages}
              dataAuditLogs={dataAuditLogs}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'hub' && (
            <HubView
              currency={settings.currency}
              counts={{
                leads: leads.length,
                opportunities: opportunities.length,
                accounts: accounts.length,
                openCases: openCasesCount,
                workflows: workflows.length,
                campaigns: campaigns.length,
                agents: platformItems.filter((i) => i.moduleType === 'Agent').length,
                customObjects: platformItems.filter((i) => i.moduleType === 'CustomObject').length,
              }}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'horizon' && (
            <HorizonView currency={settings.currency} onNotify={notify} />
          )}

          {activeTab === 'releases' && (
            <ReleasesView
              uid={firebaseUser.uid}
              releases={releases}
              incidents={incidents}
              accounts={accounts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              workflows={workflows}
              currency={settings.currency}
              onRefresh={handleRefresh}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              uid={firebaseUser.uid}
              profile={profile}
              settings={settings}
              accounts={accounts}
              leads={leads}
              opportunities={opportunities}
              cases={cases}
              teamInvites={teamInvites}
              onRefresh={handleRefresh}
              onLoadSample={handleLoadSample}
              loadingSample={loadingSample}
              onNotify={notify}
            />
          )}
        </main>

        {/* Persistent global footer across every page */}
        <footer className="mt-auto border-t border-slate-200 bg-white px-5 lg:px-8 py-4 text-center text-xs text-slate-500 no-print">
          @ All rights reserved to Jamal Ahmed - jamal.ahmed2@gmail.com
        </footer>
      </div>

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={setActiveTab}
        onOpenReport={() => setReportOpen(true)}
        onToggleTheme={toggleTheme}
        onToggleCompact={() => setCompactMode((prev) => !prev)}
        compactMode={compactMode}
        accounts={accounts}
        contacts={contacts}
        leads={leads}
        opportunities={opportunities}
        cases={cases}
        campaigns={campaigns}
        currency={settings.currency}
      />

      <BoardReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        profile={profile}
        fiscalQuarter={settings.fiscalQuarter}
        currency={settings.currency}
        accounts={accounts}
        leads={leads}
        opportunities={opportunities}
        cases={cases}
        workflows={workflows}
      />

      {/* Transient toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`px-4 py-3 rounded-lg border text-xs font-medium flex items-start justify-between gap-3 ${
              toast.tone === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-slate-900 border-slate-800 text-white'
            }`}
          >
            <span className="leading-relaxed">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
