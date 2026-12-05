@echo off
setlocal
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
  echo [setup] Creating Python venv...
  python -m venv .venv
  if errorlevel 1 exit /b 1
  .venv\Scripts\pip install -r requirements.txt
  if errorlevel 1 exit /b 1
)

if not exist "..\dist\index.html" (
  echo [warn] ..\dist\index.html not found.
  echo        Run "npm run build" at the repo root first.
)

start "Warm Even in Winter Server" cmd /k ".venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
timeout /t 2 /nobreak >nul
start "" http://127.0.0.1:8000/
