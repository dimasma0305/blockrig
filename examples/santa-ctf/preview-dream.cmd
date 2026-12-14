@echo off
cd /d "%~dp0"
call npm run dream:preview
if errorlevel 1 pause
