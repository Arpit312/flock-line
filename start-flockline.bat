 anima@echo off
title FlockLine Launcher
color 0D

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
cd /d "%ROOT%"

echo.
echo  ============================================
echo    FlockLine - Smart Poultry Platform
echo    Starting Backend + Frontend...
echo  ============================================
echo.

REM 1. Check pnpm is available
where pnpm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] pnpm not found in PATH!
    echo Please install pnpm: npm install -g pnpm
    pause
    exit /b 1
)

REM 2. Ensure .env exists
if not exist "%ROOT%\.env" (
    if exist "%ROOT%\.env.example" (
        echo [1/4] Creating .env from .env.example...
        copy /Y "%ROOT%\.env.example" "%ROOT%\.env" >nul
    )
) else (
    echo [1/4] .env file found.
)

REM 3. Check if MongoDB/Docker should start
where docker >nul 2>&1
if not errorlevel 1 (
    docker info >nul 2>&1
    if not errorlevel 1 (
        echo [2/4] Docker is running - starting MongoDB, Redis, EMQX...
        call pnpm infra:up
    ) else (
        echo [2/4] Docker Desktop is not running - skipping local DB.
        echo       (Start Docker Desktop or set MongoDB Atlas URI in .env)
    )
) else (
    echo [2/4] Docker not installed - skipping local DB.
)

REM 4. Build only if missing
if not exist "%ROOT%\packages\shared\dist\index.js" (
    echo [3/4] Building @poultry/shared...
    call pnpm build:shared
    if errorlevel 1 (
        echo [ERROR] Shared build failed.
        pause
        exit /b 1
    )
)

if not exist "%ROOT%\apps\web\.next\BUILD_ID" (
    echo [3/4] Building @poultry/web for fast production mode...
    call pnpm build:web
    if errorlevel 1 (
        echo [ERROR] Web build failed.
        pause
        exit /b 1
    )
) else (
    echo [3/4] Production web build found.
)

REM 5. Free stale processes on ports 3000 and 4000
echo [4/5] Freeing old processes on ports 3000 ^& 4000...
for %%P in (3000 4000) do (
    for /f "tokens=5" %%A in ('netstat -aon ^| findstr ":%%P " ^| findstr "LISTENING"') do (
        taskkill /F /PID %%A >nul 2>&1
    )
)

REM 6. Launch API and Web (NO nested quotes so spaces in folder name work!)
echo [5/5] Launching API (port 4000) and Web (port 3000)...
start "FlockLine API - Port 4000" /D "%ROOT%" cmd /k pnpm dev:api
start "FlockLine Web - Port 3000" /D "%ROOT%" cmd /k pnpm --filter @poultry/web start

echo.
echo  Waiting 4 seconds before opening browser...
timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"

echo.
echo  ============================================
echo    DONE! FlockLine is now running:
echo    Web: http://localhost:3000
echo    API: http://localhost:4000
echo  ============================================
echo.
pause
