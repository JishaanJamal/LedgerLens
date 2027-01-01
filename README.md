# LedgerLens

LedgerLens is an end-to-end enterprise customer relationship management platform combining sales pipelines, Customer 360 accounts, service cloud case management, automated workflow orchestration, AI predictive analytics, near-future revenue tools, and built-in release rollback & incident diagnostics.

## Core Capabilities

- **Sales Cloud**: Command Home dashboard, Leads with AI conversion scoring and atomic conversion, Opportunities Kanban/table pipeline with AI deal-risk reviews, Customer 360 Accounts & Contacts, and **Territories & Channel Partners** quota management.
- **Service Cloud**: Case management with AI resolution drafts, **Omnichannel Routing** queue (`Email`, `Portal`, `Phone`, `Chat`), searchable **Self-Service Knowledge Base**, and **Field Service** technician work order scheduling.
- **Marketing & Commerce Cloud**: **Campaigns & Journeys**, B2B/B2C **E-Commerce Orders**, and **Loyalty Programs** tracking alongside core pipeline records.
- **AI & Automation**: **Agentforce** autonomous AI agents executing against live CRM data under approval guardrails, plus the **Workflow Engine** with AI natural-language rule generation, simulation runner, and immutable audit logs.
- **Analytics, Data 360 & Collaboration**: Quarterly AI revenue forecasting, **Custom Report Builder**, unified **Data 360 Customer Profile**, Ask Revenue Analyst Q&A, always-visible numeric values on every chart, and Slack-style **Team Channels** linked to CRM records.
- **Data Exchange (Admin Only)**: Restricted exclusively to verified Admin (`jamal.ahmed2@gmail.com`). Upload, preview, visually remap columns, detect/resolve duplicates (`skip`, `update`, `import_all`), and bulk-import **Excel (`.xlsx`, `.xls`)**, **CSV/TSV**, **JSON**, **Parquet (`.parquet`)**, **ZIP archives (`.zip`)**, and **direct public links**. Download full workspace data in **Excel**, **JSON**, **ZIP bundle**, **binary Apache Parquet (`.parquet`)**, or per-dataset **CSV**, with every action captured in an immutable downloadable **Audit Log**.
- **Multi-Language Support (11 Languages + RTL)**: Instant language switcher in the header and sign-in screen supporting English, Hindi (हिन्दी), Bengali (বাংলা), Spanish (Español), Portuguese (Português), French (Français), German (Deutsch), Japanese (日本語), Simplified Chinese (中文), Arabic (العربية, RTL), and Urdu (اردو, RTL) with saved preferences and RTL layout switching.
- **Global Command Palette, PDF Board Report & Display Controls**: Press `Cmd+K` / `Ctrl+K` to search any module or live CRM record, export a one-click **Print / Save PDF Executive Board Report**, switch between **Light & Dark Mode**, and toggle **Compact Mobile Field-Rep Density**.
- **Team Invites & Read-Only Auditor Directory (Admin Only)**: Manage collaborator and external auditor invites inside **Settings** with role, access scope, and active/revoked status controls.
- **Safety, Security & Global Compliance**: Prominent top-bar access to **IT Safety & Security Controls** and readiness checklists covering **India's DPDP Act 2023**, **EU GDPR**, **CCPA/CPRA**, **UK GDPR**, **SG PDPA**, **Brazil LGPD**, **Canada PIPEDA**, **Australia Privacy Act (APPs)**, and **ISO 27001 / SOC 2 / NIST CSF / OWASP Top 10** safeguards with JSON report export.
- **Platform, Customization & Security**: Low-code **Custom Objects** builder, **AppExchange & Integrations** connector registry, **Enterprise Security** RBAC matrix & field-level controls, plus **Coming Features (Horizon Lab)**.
- **Explorer & ROI Hub**: Structured learning and buying guide organized **By Role / Career Path** (Admin, Developer, Business Analyst), **By Product Cloud** (Sales, Service, Marketing / Data 360 / Agentforce), and **By Use Case** (Interview & Certification Prep, Business Evaluation ROI Calculator, and Starter vs. Pro vs. Enterprise vs. Unlimited Edition Comparison).
- **Releases, Rollback & Incident Insights**: Create versioned release snapshots, download full JSON backups, roll back instantly to a prior stable version, and run AI-powered issue diagnostics highlighting root causes, areas of opportunity, focus metrics, and actionable insights.

## Documentation Index

| File | Purpose |
| --- | --- |
| [CHANGELOG.md](./CHANGELOG.md) | Living chronological log of all releases, features, and fixes |
| [INSTALL.md](./INSTALL.md) | One-command setup scripts for macOS/Linux and Windows |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Cloud & server deployment blueprints (Cloud Run, Docker, Render, Railway, Fly.io) |
| [ROLLBACK.md](./ROLLBACK.md) | Version snapshot, rollback procedure, incident analysis, and key recovery metrics |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | System architecture, API endpoints, database collections, and security model |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Local development workflow, validation checks, and documentation update standards |
| [security_spec.md](./security_spec.md) | Firestore security invariants and adversarial payload checks |

## Quick Start (One Command)

### macOS / Linux
```bash
bash scripts/install-mac.sh
```

### Windows (PowerShell)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

See [INSTALL.md](./INSTALL.md) for prerequisite checks, curl/iwr one-liners, and troubleshooting.

## Environment Variables

Copy `.env.example` to `.env` and supply your runtime values:

```env
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"
PORT=3000
```

## Production Build & Run

```bash
npm install
npm run build
npx tsx server.ts
```

Or deploy anywhere using the included [Dockerfile](./Dockerfile), [docker-compose.yml](./docker-compose.yml), [render.yaml](./render.yaml), [railway.json](./railway.json), or [fly.toml](./fly.toml). See [DEPLOYMENT.md](./DEPLOYMENT.md) for step-by-step cloud guides.

## Version & Rollback Guarantee

Every major change is recorded in [CHANGELOG.md](./CHANGELOG.md). Inside the application, navigate to **Releases & Rollback** to:
1. Snapshot your current CRM workspace before major changes or rollouts.
2. Restore/roll back to any previous stable release point in one click.
3. Log any issue to receive AI-identified **areas of opportunity**, **focus metrics**, **insights**, and a customer notice draft.
