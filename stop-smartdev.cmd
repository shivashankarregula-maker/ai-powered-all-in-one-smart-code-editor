@echo off
setlocal

for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":4173" ^| findstr "LISTENING"') do (
  taskkill /PID %%p /F >nul 2>&1
)

echo Stopped SmartDev on port 4173 if it was running.
exit /b 0
