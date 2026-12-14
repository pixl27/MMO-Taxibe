@echo off
rem Launches Taxi-be Studio (the bus interior editor) in its own window, then opens it in your
rem browser once it answers. Close the window (or press Ctrl+C in it) to stop.
setlocal
cd /d "%~dp0"
set "URL=http://localhost:5174"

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
  echo The Studio is already running.
  goto open
)
start "Taxi-be Studio" cmd /k corepack pnpm studio

echo Waiting for the Studio at %URL% ...
:wait
timeout /t 1 /nobreak >nul
curl -s -o nul "%URL%" || goto wait
:open
start "" "%URL%"
