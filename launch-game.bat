@echo off
rem Launches the game locally: the game server and the client dev server, each in its own
rem window, then opens the game in your browser once the client answers.
rem Close the two windows (or press Ctrl+C in them) to stop.
setlocal
cd /d "%~dp0"
set "URL=http://localhost:5173"

where corepack >nul 2>nul || (
  echo Node.js 24 or newer is needed: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies...
  call corepack pnpm install || (pause & exit /b 1)
)

curl -s -o nul "%URL%" && (
  echo The game is already running.
  goto open
)
start "Taxi-be game server" cmd /k corepack pnpm dev:server
start "Taxi-be client" cmd /k corepack pnpm dev:client

echo Waiting for the client at %URL% ...
:wait
timeout /t 1 /nobreak >nul
curl -s -o nul "%URL%" || goto wait
:open
start "" "%URL%"
echo The game is open in your browser. Open a second tab to play the other role.
