# One-Command Installation (macOS, Linux & Windows)

Meridian CRM ships with automated single-command installer scripts that verify prerequisites, install packages, initialize `.env`, build the production bundle, and start the server on port `3000`.

## Prerequisites

- **Node.js 20+** (recommended: Node 22 LTS)
- **npm 10+** (bundled with Node.js)
- A valid `GEMINI_API_KEY` set in `.env` (for AI features)

---

## macOS & Linux

Run from the project root directory:

```bash
curl -fsSL http://localhost:3000/api/scripts/install-mac.sh | bash
```

Or run the bundled script directly after downloading the repository:

```bash
chmod +x scripts/install-mac.sh && ./scripts/install-mac.sh
```

What `install-mac.sh` does:
1. Checks for `node` and `npm` (prints Homebrew guidance on macOS if missing).
2. Copies `.env.example` to `.env` if `.env` does not exist yet.
3. Runs `npm install`.
4. Runs `npm run build` to compile the frontend bundle.
5. Starts Meridian CRM on `http://localhost:3000`.

---

## Windows (PowerShell)

Run from the project root directory:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows.ps1
```

Or download directly from a running instance:

```powershell
iwr http://localhost:3000/api/scripts/install-windows.ps1 -OutFile install-windows.ps1; powershell -ExecutionPolicy Bypass -File .\install-windows.ps1
```

What `install-windows.ps1` does:
1. Verifies `node` and `npm` are available on `PATH` (prints `winget install OpenJS.NodeJS.LTS` guidance if missing).
2. Copies `.env.example` to `.env` if missing.
3. Runs `npm install` and `npm run build`.
4. Launches the Meridian CRM server at `http://localhost:3000`.

---

## Verifying Installation

Once running, confirm the health endpoint responds with `{"ok":true}`:

```bash
curl http://localhost:3000/api/health
```

## Troubleshooting

- **Port 3000 already in use**: Set `PORT=3001` in `.env` and restart.
- **AI requests return 401**: Ensure `GEMINI_API_KEY` is populated in `.env` (or in your cloud platform's secret manager).
- **PowerShell script policy warning**: Always include `-ExecutionPolicy Bypass` on the invocation command.
