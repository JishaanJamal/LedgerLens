# Deployment Guide

Meridian CRM is container-ready and portable across any Linux server, VPS, or cloud hosting platform. All hosting blueprints read `PORT` (default `3000`), expose a health probe at `/api/health`, and serve the compiled Vite frontend alongside the Express API server.

## Required Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Gemini API key for predictive analytics, workflow generation, and incident insights |
| `APP_URL` | Recommended | Public HTTPS URL of your deployment |
| `NODE_ENV` | Production | Set to `production` |
| `PORT` | Optional | Defaults to `3000` (platforms like Cloud Run/Render inject this automatically) |

---

## 1. Docker (Any Server / VPS / Kubernetes)

```bash
docker compose up -d --build
```

Or build and run manually:

```bash
docker build -t meridian-crm:latest .
docker run -d -p 3000:3000 --env-file .env --name meridian-crm meridian-crm:latest
```

## 2. Google Cloud Run (One Command)

```bash
gcloud run deploy meridian-crm \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars NODE_ENV=production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
```

Cloud Run maintains immutable revisions automatically so you can also shift traffic back to any prior revision via `gcloud run services update-traffic` alongside the in-app rollback workflow.

## 3. Render (Blueprint)

This repository includes [`render.yaml`](./render.yaml). Connect your GitHub repository in Render, choose **New Blueprint Instance**, set `GEMINI_API_KEY`, and deploy in one click.

## 4. Railway

This repository includes [`railway.json`](./railway.json). Connect your repository in Railway, add `GEMINI_API_KEY` in **Variables**, and click **Deploy**.

## 5. Fly.io

This repository includes [`fly.toml`](./fly.toml):

```bash
fly launch --copy-config
fly secrets set GEMINI_API_KEY="your-key"
fly deploy
```

## 6. Bare-Metal Linux / Self-Hosted Server

```bash
git clone <your-repo-url>
cd meridian-crm
chmod +x scripts/install-mac.sh && ./scripts/install-mac.sh
```

For process supervision, run under `pm2` or `systemd`:

```bash
NODE_ENV=production pm2 start "npx tsx server.ts" --name meridian-crm
```

## Pre-Deployment Checklist

1. Run `npm run lint && npm run build`.
2. Verify `firestore.rules` passes ESLint (`npx eslint firestore.rules`).
3. Create a Release Snapshot in **Releases & Rollback** before promoting changes.
4. Update [CHANGELOG.md](./CHANGELOG.md) with the new version number and summary.
5. After deploy, confirm `GET /api/health` returns HTTP `200` with `{"ok":true}`.
