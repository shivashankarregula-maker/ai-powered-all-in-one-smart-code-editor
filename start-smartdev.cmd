@echo off
setlocal

set "PROJECT_DIR=%~dp0"
set "NODE_DIR=%PROJECT_DIR%..\node-portable\node-v22.14.0-win-x64"
set "NODE_EXE=%NODE_DIR%\node.exe"
set "NPM_CMD=%NODE_DIR%\npm.cmd"
set "VITE_JS=%PROJECT_DIR%node_modules\vite\bin\vite.js"
set "APP_URL=http://127.0.0.1:4173"
set "HOST_BIND=0.0.0.0"
set "PORT=4173"

if not exist "%NODE_EXE%" (
  echo Portable Node.js was not found.
  echo Expected: "%NODE_EXE%"
  pause
  exit /b 1
)

if not exist "%NPM_CMD%" (
  echo npm.cmd was not found.
  echo Expected: "%NPM_CMD%"
  pause
  exit /b 1
)

set "PATH=%NODE_DIR%;%PATH%"

pushd "%PROJECT_DIR%"

if not exist "%PROJECT_DIR%node_modules" (
  echo Installing project dependencies...
  call "%NPM_CMD%" install
  if errorlevel 1 (
    echo Dependency installation failed.
    popd
    pause
    exit /b 1
  )
)

echo Starting SmartDev...
start "SmartDev Server" cmd /k ""%NODE_EXE%" "%VITE_JS%" --host %HOST_BIND% --port %PORT%"
timeout /t 5 /nobreak >nul
start "" "%APP_URL%"

echo SmartDev should open at %APP_URL%
for /f "tokens=14" %%i in ('ipconfig ^| findstr /C:"IPv4 Address"') do (
  echo Mobile URL: http://%%i:%PORT%
)
popd
exit /b 0
