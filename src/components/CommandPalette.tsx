import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  FileSpreadsheet,
  Kanban,
  LifeBuoy,
  Megaphone,
  Moon,
  Printer,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  formatCurrency,
  type AccountRecord,
  type CampaignItemRecord,
  type ContactRecord,
  type CurrencyCode,
  type LeadRecord,
  type NavTab,
  type OpportunityRecord,
  type ServiceCaseRecord,
} from '../types';
import { useLanguage } from '../lib/i18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenReport: () => void;
  onToggleTheme: () => void;
  onToggleCompact: () => void;
  compactMode: boolean;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  leads: LeadRecord[];
  opportunities: OpportunityRecord[];
  cases: ServiceCaseRecord[];
  campaigns: CampaignItemRecord[];
  currency: CurrencyCode;
}

interface SearchHit {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

const ALL_TABS: NavTab[] = [
  'home',
  'leads',
  'opportunities',
  'accounts',
  'partners',
  'cases',
  'marketing',
  'agents',
  'workflows',
  'analytics',
  'collaboration',
  'platform',
  'compliance',
  'data-exchange',
  'hub',
  'horizon',
  'releases',
  'settings',
];

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onOpenReport,
  onToggleTheme,
  onToggleCompact,
  compactMode,
  accounts,
  contacts,
  leads,
  opportunities,
  cases,
  campaigns,
  currency,
}: CommandPaletteProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const hits: SearchHit[] = [];

    const actions: SearchHit[] = [
      {
        id: 'act-report',
        group: 'Quick Actions',
        title: 'Print / PDF Executive Board Report',
        subtitle: 'Generate printable board summary with KPIs and pipeline',
        icon: Printer,
        onSelect: () => {
          onClose();
          onOpenReport();
        },
      },
      {
        id: 'act-theme',
        group: 'Quick Actions',
        title: 'Toggle Light / Dark Theme',
        subtitle: 'Switch interface appearance',
        icon: Moon,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'act-density',
        group: 'Quick Actions',
        title: compactMode ? 'Switch to Comfortable Layout' : 'Switch to Compact Mobile Density',
        subtitle: 'Optimize table and card spacing for field sales reps',
        icon: FileSpreadsheet,
        onSelect: () => {
          onToggleCompact();
          onClose();
        },
      },
    ];

    for (const a of actions) {
      if (!q || a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)) {
        hits.push(a);
      }
    }

    for (const tab of ALL_TABS) {
      const label = t.nav[tab];
      if (!q || label.toLowerCase().includes(q) || tab.toLowerCase().includes(q)) {
        hits.push({
          id: `nav-${tab}`,
          group: 'Modules',
          title: label,
          subtitle: `Go to ${label}`,
          icon: ArrowRight,
          onSelect: () => {
            onNavigate(tab);
            onClose();
          },
        });
      }
    }

    if (q) {
      for (const acc of accounts) {
        if (acc.name.toLowerCase().includes(q) || acc.industry.toLowerCase().includes(q)) {
          hits.push({
            id: `acc-${acc.id}`,
            group: 'Accounts',
            title: acc.name,
            subtitle: `${acc.tier} · ${formatCurrency(acc.annualRevenue, currency)} · ${acc.healthStatus}`,
            icon: Building2,
            onSelect: () => {
              onNavigate('accounts');
              onClose();
            },
          });
        }
      }
      for (const cnt of contacts) {
        const full = `${cnt.firstName} ${cnt.lastName}`;
        if (full.toLowerCase().includes(q) || cnt.email.toLowerCase().includes(q) || cnt.accountName.toLowerCase().includes(q)) {
          hits.push({
            id: `cnt-${cnt.id}`,
            group: 'Contacts',
            title: full,
            subtitle: `${cnt.title || 'Contact'} · ${cnt.accountName}`,
            icon: Users,
            onSelect: () => {
              onNavigate('accounts');
              onClose();
            },
          });
        }
      }
      for (const lead of leads) {
        if (lead.name.toLowerCase().includes(q) || lead.company.toLowerCase().includes(q) || lead.email.toLowerCase().includes(q)) {
          hits.push({
            id: `lead-${lead.id}`,
            group: 'Leads',
            title: lead.name,
            subtitle: `${lead.company} · ${lead.status} · AI ${lead.aiScore}`,
            icon: UserPlus,
            onSelect: () => {
              onNavigate('leads');
              onClose();
            },
          });
        }
      }
      for (const opp of opportunities) {
        if (opp.name.toLowerCase().includes(q) || opp.accountName.toLowerCase().includes(q) || opp.stage.toLowerCase().includes(q)) {
          hits.push({
            id: `opp-${opp.id}`,
            group: 'Opportunities',
            title: opp.name,
            subtitle: `${opp.accountName} · ${opp.stage} · ${formatCurrency(opp.amount, currency)}`,
            icon: Kanban,
            onSelect: () => {
              onNavigate('opportunities');
              onClose();
            },
          });
        }
      }
      for (const c of cases) {
        if (c.subject.toLowerCase().includes(q) || c.accountName.toLowerCase().includes(q)) {
          hits.push({
            id: `case-${c.id}`,
            group: 'Cases',
            title: c.subject,
            subtitle: `${c.accountName} · ${c.priority} · ${c.status}`,
            icon: LifeBuoy,
            onSelect: () => {
              onNavigate('cases');
              onClose();
            },
          });
        }
      }
      for (const cmp of campaigns) {
        if (cmp.name.toLowerCase().includes(q) || cmp.channel.toLowerCase().includes(q)) {
          hits.push({
            id: `cmp-${cmp.id}`,
            group: 'Campaigns',
            title: cmp.name,
            subtitle: `${cmp.moduleType} · ${cmp.channel} · ${cmp.status}`,
            icon: Megaphone,
            onSelect: () => {
              onNavigate('marketing');
              onClose();
            },
          });
        }
      }
    }

    return hits.slice(0, 20);
  }, [query, accounts, contacts, leads, opportunities, cases, campaigns, currency, compactMode, onClose, onNavigate, onOpenReport, onToggleTheme, onToggleCompact, t.nav]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) results[0].onSelect();
            }}
            placeholder="Search accounts, leads, deals, cases, pages, or actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-slate-900 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
          {results.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No matching records or actions found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((hit) => {
              const Icon = hit.icon;
              return (
                <button
                  key={hit.id}
                  onClick={hit.onSelect}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-slate-600" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{hit.title}</p>
                    <p className="text-xs text-slate-500 truncate">{hit.subtitle}</p>
                  </div>
                  <span className="text-[11px] font-medium text-slate-400 shrink-0">{hit.group}</span>
                </button>
              );
            })
          )}
        </div>
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Press Enter to open top result</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
