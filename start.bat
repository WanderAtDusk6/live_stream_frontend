@echo off
chcp 65001 >nul
cd /d "d:\projects\tsubasa_studio\virtual_character\live_stream_frontend"

set PORT=3003

echo Checking port %PORT%...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :%PORT% ^| findstr LISTENING') do (
    echo Port %PORT% is occupied by PID %%a, trying to stop...
    taskkill /F /PID %%a >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        echo Port %PORT% freed.
    ) else (
        echo Failed to free port %PORT%. Please stop the process manually.
        pause
        exit /b 1
    )
)

echo Building...
pnpm run build
if %ERRORLEVEL% NEQ 0 (
    echo Build failed!
    pause
    exit /b 1
)

echo Starting server on port %PORT%...
start "" http://localhost:%PORT%/live_stream_ui
timeout /t 2 /nobreak >nul
npx next start -p %PORT%
