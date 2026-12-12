@echo off
setlocal
cd /d "%~dp0.."
if not exist ".venv\Scripts\python.exe" (echo Execute instalar.bat. & exit /b 1)
".venv\Scripts\python.exe" data_engineering\pipeline.py
exit /b %errorlevel%
