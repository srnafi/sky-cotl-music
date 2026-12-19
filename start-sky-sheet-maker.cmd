@echo off
cd /d "%~dp0app\sky-sheet-maker"
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
echo Starting Sky Sheet Maker on http://127.0.0.1:5175/
call npm run dev
