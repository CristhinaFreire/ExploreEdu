@echo off
setlocal
cd /d "%~dp0.."
if not exist "frontend\dist\index.html" (echo Execute build.bat primeiro. & exit /b 1)
echo Abra http://127.0.0.1:4173 no navegador. Pressione Ctrl+C para encerrar.
py -3.12 -m http.server 4173 --bind 127.0.0.1 --directory frontend\dist
