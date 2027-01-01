#!/usr/bin/env bash
set -euo pipefail

echo "=== Meridian CRM Setup (macOS / Linux) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 20+ is required."
  if [[ "$(uname)" == "Darwin" ]]; then
    echo "Install with Homebrew: brew install node@22"
  else
    echo "Install Node.js LTS from https://nodejs.org/"
  fi
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Error: npm is required."
  exit 1
fi

NODE_VER=$(node -v)
echo "Detected Node.js $NODE_VER"

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
  echo "Created .env from .env.example — remember to add your GEMINI_API_KEY."
fi

echo "Installing dependencies..."
npm install

echo "Building Meridian CRM..."
npm run build

echo "Starting Meridian CRM on http://localhost:${PORT:-3000} ..."
NODE_ENV=production npx tsx server.ts
