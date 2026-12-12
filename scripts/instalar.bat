@echo off
setlocal
cd /d "%~dp0.."
where node >nul 2>nul || (echo Instale Node.js 22 ou 24. & exit /b 1)
where py >nul 2>nul || (echo Instale Python 3.12 com o launcher py. & exit /b 1)
if not exist ".venv\Scripts\python.exe" py -3.12 -m venv .venv
if errorlevel 1 exit /b 1
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 exit /b 1
if exist frontend\package-lock.json (
  call npm --prefix frontend ci
) else (
  call npm --prefix frontend install
)
if errorlevel 1 exit /b 1
