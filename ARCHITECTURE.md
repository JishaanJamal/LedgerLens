# Architecture

## Overview

LedgerLens is a full-stack TypeScript web application running a unified Express server (`server.ts`) that mounts Vite middleware in development and serves the compiled `dist/` bundle in production. All AI features execute server-side through the `@google/genai` Interactions API so API credentials never reach the browser.

```text
Browser (React 19 + Tailwind CSS v4 + Recharts)
  ├── Firebase Auth (Google Sign-In popup)
  ├── Cloud Firestore (Owner-scoped real-time business records)
  └── Fetch /api/*
        └── Express Server (server.ts, port 3000 / $PORT)
              ├── /api/health               (Cloud readiness & liveness probe)
              ├── /api/ai/*                 (Gemini Interactions API via gemini-helium)
              ├── /api/docs & /api/docs/:name (Allowlisted live Markdown docs reader)
              ├── /api/scripts/:name        (Downloadable macOS / Windows installers)
              └── /api/data/fetch-link      (Public-only URL dataset fetcher, 5 MB / 8s cap)
```

## Directory Structure

| Path | Responsibility |
| --- | --- |
| `server.ts` | Express server entry point, Zod input validation, Gemini routes, docs/script endpoints, safe public link fetcher |
| `src/App.tsx` | Auth readiness gate, sidebar shell, navigation state, workspace sync, toast feedback |
| `src/types.ts` | Shared TypeScript interfaces, enums, stage probabilities, currency formatter |
| `src/lib/firebase.ts` | Firebase SDK initialization (explicit `firestoreDatabaseId`), `handleFirestoreError`, `testConnection` |
| `src/lib/crmService.ts` | Typed Firestore CRUD operations, payload clamping, batch lead conversion, release/incident persistence |
| `src/lib/aiApi.ts` | Client wrapper for all `/api/ai/*` endpoints |
| `src/lib/i18n.tsx` | Multi-language context (11 languages: `en`, `hi`, `bn`, `es`, `pt`, `fr`, `de`, `ja`, `zh`, `ar`, `ur`) with automatic RTL direction & `localStorage` persistence |
| `src/lib/sampleData.ts` | Explicit user-triggered sample dataset seeder |
| `src/components/LanguageSwitcher.tsx` | Header & Sign-In global language dropdown selector |
| `src/components/ThemeToggle.tsx` | Light / Dark theme hook (`ledgerlens_theme`) and toggle button |
| `src/components/CommandPalette.tsx` | Global `Cmd+K` / `Ctrl+K` search palette across modules, CRM records, and quick actions |
| `src/components/BoardReportModal.tsx` | Printable / Save-as-PDF Executive Board Report with live KPIs, stage bars, and top deals |
| `src/components/views/*` | Modular workspace screens (`HomeView`, `LeadsView`, `OpportunitiesView`, `AccountsView`, `PartnersView`, `CasesView`, `MarketingView`, `AgentsView`, `WorkflowsView`, `AnalyticsView`, `CollaborationView`, `PlatformView`, `ComplianceView`, `DataExchangeView`, `HubView`, `HorizonView`, `ReleasesView`, `SettingsView`) |
| `firestore.rules` | Zero-trust Firestore security rules enforcing owner isolation, strict schema keys, and server timestamps |
| `firebase-blueprint.json` | Intermediate representation defining every Firestore entity and collection path |
| `scripts/*` | One-command installers for macOS/Linux and Windows |

## Firestore Collections

Every document enforces `ownerId == request.auth.uid` (or `userId == request.auth.uid` for `/users` and `/settings`), strict key allowlists, string length bounds, and server timestamp integrity:

- `/users/{userId}` — Private user profile & role (PII isolated, `list` denied)
- `/settings/{userId}` — Currency, fiscal quarter, approval threshold, auto-scoring preference
- `/accounts/{accountId}` — Customer accounts, ARR, health status, churn risk
- `/contacts/{contactId}` — Linked stakeholders and influence roles
- `/leads/{leadId}` — Inbound/outbound prospects and predictive conversion score
- `/opportunities/{opportunityId}` — Pipeline deals, stages, amounts, probability, AI risk notes
- `/cases/{caseId}` — Support tickets, priority, SLA channel, terminal-locked when `Resolved`
- `/workflows/{workflowId}` — Trigger-condition-action automation definitions
- `/workflowLogs/{logId}` — Immutable execution audit logs
- `/forecasts/{forecastId}` — Immutable saved quarterly forecast snapshots
- `/releases/{releaseId}` — Versioned release snapshots, record counts, rollback status, notes
- `/incidents/{incidentId}` — Logged issues paired with AI root-cause diagnosis, areas of opportunity, focus metrics, and insights
- `/campaigns/{campaignId}` — Marketing campaigns, multi-step customer journeys, e-commerce orders, and loyalty programs
- `/fieldOps/{itemId}` — Sales territories, channel partners, knowledge base articles, and field service work orders
- `/customObjects/{objId}` — Agentforce autonomous AI agents, low-code custom object schemas, and AppExchange integration connectors
- `/messages/{msgId}` — Immutable Slack-style team collaboration channel messages linked to CRM records
- `/teamInvites/{inviteId}` — Admin-only team member & read-only auditor invite directory (`isDesignatedAdmin()`)
- `/dataAuditLogs/{logId}` — Admin-only immutable audit trail for every Data Exchange upload, link fetch, import, and export (`update: false`, `delete: false`)

## AI Endpoints (`gemini-helium`)

All endpoints validate request payloads with `zod`, call `ai.interactions.create({ model: "gemini-helium", store: false })`, and return structured JSON matching explicit schemas:

- `POST /api/ai/executive-brief`
- `POST /api/ai/score-lead`
- `POST /api/ai/predict-deal`
- `POST /api/ai/draft-resolution`
- `POST /api/ai/account-health`
- `POST /api/ai/generate-workflow`
- `POST /api/ai/forecast`
- `POST /api/ai/ask`
- `POST /api/ai/extract-transcript`
- `POST /api/ai/analyze-incident`
- `POST /api/ai/agent-run`
