@echo off
setlocal
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [error] Node.js / npm not found.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [setup] Installing frontend dependencies...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

echo [build] Building frontend...
call npm run build
if errorlevel 1 (
  pause
  exit /b 1
)

if not exist "server\.venv\Scripts\python.exe" (
  echo [setup] Creating server venv...
  python -m venv server\.venv
  if errorlevel 1 (
    pause
    exit /b 1
  )
  server\.venv\Scripts\pip install -r server\requirements.txt
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

if not exist "server\.env" (
  echo [warn] server\.env not found. Chat features will be unavailable.
)

curl -s -o NUL http://127.0.0.1:8000/ 2>nul
if not errorlevel 1 (
  echo [ok] Server is already running at http://127.0.0.1:8000/
  start "" http://127.0.0.1:8000/
  exit /b 0
)

start "Warm Even in Winter" /D "%~dp0server" cmd /k ".venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000"
echo [wait] Starting server...

for /l %%i in (1,1,30) do (
  curl -s -o NUL http://127.0.0.1:8000/ 2>nul
  if not errorlevel 1 goto ready
  timeout /t 1 /nobreak >nul
)

echo [warn] Server did not respond within 30s. Check the server window for errors.
pause
exit /b 1

:ready
echo [ok] http://127.0.0.1:8000/
start "" http://127.0.0.1:8000/
endlocal
