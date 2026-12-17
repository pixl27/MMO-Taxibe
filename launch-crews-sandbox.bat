@echo off
rem Plays the crew cases (roles and seats, who collects fares, a receveur or driver dropping,
rem a bus emptied with refunds) with scripted players through the real server, and prints a
rem timeline. No game server or browser needed. Optional: a scenario name, e.g. "drop".
setlocal
cd /d "%~dp0"

where corepack >nul 2>nul || (
  echo Node.js 24 or newer is needed: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies...
  call corepack pnpm install || (pause & exit /b 1)
)

call corepack pnpm --filter @taxibe/server sandbox:crew %*
pause
