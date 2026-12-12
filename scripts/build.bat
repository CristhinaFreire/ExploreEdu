@echo off
setlocal
cd /d "%~dp0.."
if not exist "frontend\public\data\catalog.json" (echo Execute gerar_dados.bat. & exit /b 1)
call npm --prefix frontend run build
exit /b %errorlevel%
