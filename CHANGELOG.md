# Changelog

All notable changes to **LedgerLens** are documented in this file.
Every new feature, bug fix, schema update, or deployment change should be appended under the current version heading.

## [3.0.0] - 2027-01-01

### Added
- **Team Collaboration, Invites & Read-Only Auditor Access** inside **Settings** (`SettingsView.tsx`), strictly Admin-only (`jamal.ahmed2@gmail.com`) and backed by `/teamInvites/{inviteId}` in Firestore. Allows adding team members and external auditors with role & scope controls, toggling active/revoked status, and deleting entries while preserving strict owner isolation on live records.
- **Upgraded Admin Data Exchange** (`DataExchangeView.tsx`):
  - **Visual Column Mapping** with automatic header matching and manual dropdown remapping before import.
  - **Duplicate Record Detection** flagging matching rows with selectable handling (`skip`, `update`, or `import_all`).
  - **Real Binary Apache Parquet Export** (`.parquet` via `hyparquet-writer`) for opportunities and individual CRM datasets.
  - **Immutable Audit Trail** backed by `/dataAuditLogs/{logId}` logging every upload, link fetch, import, and export with one-click **Audit CSV** download.
- **Expanded Multi-Language Support (11 Languages + RTL)**: Added **Bengali (`bn` — বাংলা)**, **Portuguese (`pt` — Português)**, and **Japanese (`ja` — 日本語)** alongside the existing 8 languages, plus translated primary page headings inside core daily views (`Leads`, `Opportunities`, `Accounts & Contacts`, `Service & Field Ops`, and `Predictive Analytics`).
- **Global Search Command Palette (`Cmd+K` / `Ctrl+K`)** (`CommandPalette.tsx`) searching across all 18 modules, accounts, contacts, leads, opportunities, cases, campaigns, and quick workspace actions.
- **One-Click Print / Save PDF Executive Board Report** (`BoardReportModal.tsx`) with live KPIs, pipeline stage distribution bars with exact numeric labels, top 8 opportunities table, and DPDP governance/copyright footer.
- **Light & Dark Appearance Theme Switcher** (`ThemeToggle.tsx`) persisted in `localStorage` (`ledgerlens_theme`) with Tailwind v4 `@custom-variant dark` and cohesive dark-surface overrides for charts, tables, forms, and cards.
- **Compact Mobile Field-Rep Density Toggle** (`ledgerlens_compact` in `localStorage`) accessible from the header bar and command palette to tighten spacing and tables for smaller mobile/field screens.

### Security
- Added strict Admin-only Firestore rules for `/teamInvites` and immutable `/dataAuditLogs` (`update: false`, `delete: false`), validated with ESLint and deployed. Client-side reads only run for verified Admin `jamal.ahmed2@gmail.com`.

## [2.5.0] - 2027-01-01

### Added
- **Multi-Language Support (8 Languages + RTL)** powered by `src/lib/i18n.tsx` and `src/components/LanguageSwitcher.tsx`.
  - Languages included: **English (`en`)**, **Hindi (`hi` — हिन्दी)**, **Spanish (`es` — Español)**, **French (`fr` — Français)**, **German (`de` — Deutsch)**, **Arabic (`ar` — العربية, RTL)**, **Simplified Chinese (`zh` — 中文)**, and **Urdu (`ur` — اردو, RTL)**.
  - Automatic `localStorage` persistence (`ledgerlens_lang`) and dynamic `<html lang dir>` switching for right-to-left scripts.
  - Integrated language switcher in both the authenticated top header (`App.tsx`) and the `SignInScreen.tsx` header, translating all sidebar navigation groups and items, sign-in hero & safety strip, Command Home KPIs/charts/tables, and Data Exchange headers.

## [2.4.0] - 2027-01-01

### Added
- **Admin-Only Data Exchange** (`DataExchangeView.tsx`) locked exclusively to verified Admin **Jamal Ahmed** (`jamal.ahmed2@gmail.com`).
  - Upload, parse, preview, and bulk-import records (up to 50 rows per batch) from **Excel (`.xlsx`, `.xls`)**, **CSV/TSV**, **JSON**, **Parquet (`.parquet` via `hyparquet`)**, **ZIP archives (`.zip` via `jszip`)**, and **direct public links**.
  - Added `POST /api/data/fetch-link` in `server.ts` enforcing public-only `http://`/`https://` URLs, private/internal network blocking, redirect rejection, 8-second timeout, and a 5 MB response cap.
  - Full workspace downloads for Admin in **Excel (`.xlsx`)**, **JSON (`.json`)**, **ZIP bundle (`.zip` with CSV + JSON + manifest)**, and per-dataset **CSV (`.csv`)**.
- Clear numeric data labels (`<LabelList>`) displayed directly on every bar and area point across all dashboard and analytics graphs (`HomeView.tsx` and `AnalyticsView.tsx`).

## [2.3.0] - 2027-01-01

### Added
- **Safety, Security & Compliance** module (`ComplianceView.tsx`) covering **India DPDP Act 2023**, **EU GDPR**, **California CCPA/CPRA**, **UK GDPR & DPA 2018**, **Singapore PDPA**, **Brazil LGPD**, **Canada PIPEDA**, **Australia Privacy Act (APPs)**, and **ISO/IEC 27001 / SOC 2 / NIST CSF / OWASP Top 10** IT safety controls.
- Persistent **Safety & Security · DPDP** quick-access button right in the top header bar and a top **IT Safety & Security Controls** banner on the sign-in screen.
- Interactive readiness checklists saved locally (`localStorage`) with one-click JSON compliance report export.

## [2.2.0] - 2027-01-01

### Changed
- Rebranded application UI, page title, OpenGraph metadata, CSV exports, and documentation from Meridian CRM to **LedgerLens**.
- Added **Jamal Ahmed** (`jamal.ahmed2@gmail.com`) with portrait avatar and **Admin** role badge in the top header and Sign-In screen.
- Added `'Admin'` to `UserRole` and hardened `firestore.rules` + `firebase-blueprint.json` so only verified `jamal.ahmed2@gmail.com` can hold or assign Admin privileges.
- Added persistent copyright footer across every page: `@ All rights reserved to Jamal Ahmed - jamal.ahmed2@gmail.com`.

## [2.1.0] - 2027-01-01

### Added
- **Explorer & ROI Hub** (`HubView.tsx`) accessible under Platform & Governance with three interactive dimensions:
  - **By Role / Career Path**: Guided tracks for Salesforce Admin, Developer (including Apex trigger handler reference), and Business Analyst / Consultant with live CRM hands-on labs and persistent skill checklists (`localStorage`).
  - **By Product Cloud**: Deep-dive maps for Sales Cloud, Service Cloud, and Marketing / Data 360 / Agentforce wired to live workspace record counts and one-click module launchers.
  - **By Use Case**: 4-week Interview & Certification Prep roadmap with expandable Q&A, interactive **Business Evaluation & ROI Calculator** (seats, edition benchmarks, pipeline uplift, payback period), and side-by-side **Edition Comparison** matrix (Starter vs. Pro Suite vs. Enterprise vs. Unlimited).

## [2.0.0] - 2027-01-01

### Added
- **Sales Cloud Coverage**: New **Territories & Partners** workspace (`PartnersView.tsx`) tracking regional sales territories, revenue quotas, resellers, and channel partner commits.
- **Service Cloud Expansion**: Upgraded **Service & Field Ops** (`CasesView.tsx`) with tabbed **Omnichannel Routing** (Email, Portal, Phone, Chat unified queue), searchable **Self-Service Knowledge Base** articles, and **Field Service Management** work order scheduling.
- **Marketing & Commerce Cloud**: New **Campaigns, Journeys & Commerce** workspace (`MarketingView.tsx`) covering multi-channel campaigns, customer journeys, B2B/B2C e-commerce orders, and loyalty programs.
- **Agentforce Autonomous AI Agents**: New **Agentforce** view (`AgentsView.tsx`) backed by `POST /api/ai/agent-run` executing autonomous agents (Lead Qualifier, Support Triage, Renewal Defense, or custom agents) against live CRM data under human-in-the-loop approval guardrails.
- **Analytics, Data 360 & Collaboration**: Upgraded **Analytics & Data 360** (`AnalyticsView.tsx`) with a dynamic **Custom Report Builder** and unified **Data 360 Customer Profile** merging Accounts, Contacts, Opportunities, Cases, Orders, and Messages. Added Slack-style **Team Channels** (`CollaborationView.tsx`) with record linking.
- **Platform, Customization & Security**: New **Platform Builder** (`PlatformView.tsx`) featuring a low-code **Custom Objects** designer, **AppExchange & Integrations** connector registry, and **Enterprise Security** RBAC matrix with field-level privacy controls.
- New Firestore collections `/campaigns/{campaignId}`, `/fieldOps/{itemId}`, `/customObjects/{objId}`, and `/messages/{msgId}` added to `firebase-blueprint.json` and hardened in `firestore.rules` (ESLint verified and deployed).

### Changed
- Reorganized `Sidebar.tsx` and `App.tsx` navigation into **Sales & Service**, **Marketing, AI & Data**, and **Platform & Governance** pillars across 15 total modules.

## [1.2.0] - 2027-01-01

### Added
- Complete Markdown documentation suite: `README.md`, `CHANGELOG.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md`, `INSTALL.md`, `ROLLBACK.md`, and `CONTRIBUTING.md`.
- One-command download/setup installers for macOS/Linux (`scripts/install-mac.sh`) and Windows (`scripts/install-windows.ps1`).
- Multi-cloud one-click deployment configurations: `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `render.yaml`, `railway.json`, `fly.toml`, and `app.json`.
- **Releases & Rollback** workspace view featuring:
  - Release snapshot creation and one-click rollback with downloadable/restorable JSON workspace backups.
  - One-command macOS and Windows download copy tools plus cloud deployment blueprints and live server health checks.
  - Built-in Documentation & Changelog reader powered by an allowlisted `/api/docs/:name` endpoint.
  - **AI Incident & Opportunity Diagnostics** (`/api/ai/analyze-incident`) identifying root cause, areas of opportunity, priority focus metrics with target thresholds, recovery insights, and a customer notice draft.
- New Firestore collections `/releases/{releaseId}` and `/incidents/{incidentId}` protected by owner-scoped security rules and synced with `firebase-blueprint.json`.

### Changed
- Updated `server.ts` to expose `/api/docs`, `/api/docs/:name`, `/api/scripts/:name`, and `/api/ai/analyze-incident`.

## [1.1.0] - 2027-01-01

### Fixed
- Fixed Firestore `Missing or insufficient permissions.` error during explicit sample data seeding (`src/lib/sampleData.ts`) caused by spreading an extra `id` field into contact, lead, opportunity, case, and workflow documents rejected by strict `keys().hasOnly(...)` security rules.
- Replaced single-document missing-ID `getDoc` sentinel check with an owner-scoped `getDocs` query so repeat clicks on **Load Enterprise Sample Data** exit cleanly with an informational toast.

## [1.0.0] - 2027-01-01

### Added
- Initial full-stack release of **Meridian CRM** (React 19, Vite 8, Tailwind CSS v4, Express, TypeScript, Firebase Auth & Firestore, Gemini Interactions API).
- Core CRM modules: Command Home dashboard, Leads with AI predictive conversion scoring & atomic conversion, Opportunities Kanban/Table pipeline with AI deal-risk reviews, Customer 360 Accounts & Contacts with churn forecasts, and Service Cloud Cases with AI resolution drafting.
- Workflow Automation Engine with visual trigger-condition-action rules, AI natural-language rule generator, live simulation runner, and immutable execution audit logs.
- Predictive Analytics Studio with Recharts quarterly scenario forecasting, churn exposure chart, saved forecast snapshots, and Ask Revenue Analyst Q&A.
- Coming Features (Horizon Lab): autonomous call transcript extraction, territory & quota attainment simulator, hybrid usage-based CPQ calculator, and buyer intent signal routing.
- Hardened Firestore security rules across all 10 initial collections with zero-trust `ownerId` isolation, server timestamp enforcement, and ESLint security validation.
