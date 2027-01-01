$ErrorActionPreference = "Stop"

Write-Host "=== Meridian CRM Setup (Windows) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Error: Node.js 20+ is required." -ForegroundColor Red
  Write-Host "Install with winget: winget install OpenJS.NodeJS.LTS"
  exit 1
}

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "Error: npm is required." -ForegroundColor Red
  exit 1
}

$nodeVer = node -v
Write-Host "Detected Node.js $nodeVer"

if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
  Copy-Item ".env.example" ".env"
  Write-Host "Created .env from .env.example — remember to add your GEMINI_API_KEY." -ForegroundColor Yellow
}

Write-Host "Installing dependencies..."
npm install

Write-Host "Building Meridian CRM..."
npm run build

if (-not $env:PORT) { $env:PORT = "3000" }
$env:NODE_ENV = "production"

Write-Host "Starting Meridian CRM on http://localhost:$($env:PORT) ..." -ForegroundColor Green
npx tsx server.ts
