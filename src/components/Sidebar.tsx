import React, { useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Kanban,
  Building2,
  Handshake,
  LifeBuoy,
  Megaphone,
  Bot,
  Workflow,
  LineChart,
  MessageSquare,
  Boxes,
  ShieldCheck,
  Database,
  GraduationCap,
  Compass,
  Settings,
  History,
  LogOut,
  X,
} from 'lucide-react';
import type { NavTab, UserProfile } from '../types';
import { useLanguage } from '../lib/i18n';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  user: UserProfile;
  photoUrl?: string | null;
  onSignOut: () => void;
  counts: {
    leads: number;
    opportunities: number;
    openCases: number;
    activeWorkflows: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const AVATAR_FALLBACK = '/src/assets/images/avatar_executive_user_1798821123423.jpg';

export function Sidebar({
  activeTab,
  onSelect,
  user,
  photoUrl,
  onSignOut,
  counts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { t } = useLanguage();
  const [avatarFailed, setAvatarFailed] = useState(false);

  const navGroups: Array<{
    label: string;
    items: Array<{ id: NavTab; title: string; icon: React.ComponentType<{ className?: string }>; count?: number }>;
  }> = [
    {
      label: t.navGroups.salesService,
      items: [
        { id: 'home', title: t.nav.home, icon: LayoutDashboard },
        { id: 'leads', title: t.nav.leads, icon: UserPlus, count: counts.leads },
        { id: 'opportunities', title: t.nav.opportunities, icon: Kanban, count: counts.opportunities },
        { id: 'accounts', title: t.nav.accounts, icon: Building2 },
        { id: 'partners', title: t.nav.partners, icon: Handshake },
        { id: 'cases', title: t.nav.cases, icon: LifeBuoy, count: counts.openCases },
      ],
    },
    {
      label: t.navGroups.marketingAiData,
      items: [
        { id: 'marketing', title: t.nav.marketing, icon: Megaphone },
        { id: 'agents', title: t.nav.agents, icon: Bot },
        { id: 'workflows', title: t.nav.workflows, icon: Workflow, count: counts.activeWorkflows },
        { id: 'analytics', title: t.nav.analytics, icon: LineChart },
        { id: 'collaboration', title: t.nav.collaboration, icon: MessageSquare },
      ],
    },
    {
      label: t.navGroups.platformGovernance,
      items: [
        { id: 'compliance', title: t.nav.compliance, icon: ShieldCheck },
        { id: 'data-exchange', title: t.nav['data-exchange'], icon: Database },
        { id: 'platform', title: t.nav.platform, icon: Boxes },
        { id: 'hub', title: t.nav.hub, icon: GraduationCap },
        { id: 'horizon', title: t.nav.horizon, icon: Compass },
        { id: 'releases', title: t.nav.releases, icon: History },
        { id: 'settings', title: t.nav.settings, icon: Settings },
      ],
    },
  ];

  const handleNav = (id: NavTab) => {
    onSelect(id);
    onCloseMobile();
  };

  const content = (
    <aside className="flex flex-col h-full w-[248px] bg-white border-r border-slate-200 select-none">
      {/* Brand header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
        <button
          onClick={() => handleNav('home')}
          className="font-display text-[17px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          LedgerLens
        </button>
        <button
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation lists */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13.5px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
                      <span className="truncate">{item.title}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Signed-in profile footer */}
      <div className="p-3 border-t border-slate-100 shrink-0">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-200 border border-slate-200 shrink-0">
            {!avatarFailed ? (
              <img
                src={photoUrl || AVATAR_FALLBACK}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-700">
                {user.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user.displayName}</p>
            <p className="text-[11px] text-slate-500 truncate">{user.role}</p>
          </div>
          <button
            onClick={onSignOut}
            title={t.signOut}
            aria-label={t.signOut}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/40" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
