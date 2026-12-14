@echo off
rem Launches the receveur sandbox: the client dev server in its own window (no game server
rem needed), then opens the sandbox page in your browser once it answers. If the client is
rem already running (e.g. from launch-game.bat), it only opens the page. Close the window to stop.
setlocal
cd /d "%~dp0"
set "ROOT=http://localhost:5173"
set "URL=%ROOT%/src/receveur/sandbox/index.html"

where corepack >nul 2>nul || (
  echo Node.js 24 or newer is needed: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies...
  call corepack pnpm install || (pause & exit /b 1)
)

curl -s -o nul "%ROOT%" && (
  echo The client is already running.
  goto open
)
start "Taxi-be client" cmd /k corepack pnpm dev:client

echo Waiting for the client at %ROOT% ...
:wait
timeout /t 1 /nobreak >nul
curl -s -o nul "%ROOT%" || goto wait
:open
start "" "%URL%"
