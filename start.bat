@echo off
title GreenPro Landscaping Server
color 0A
echo.
echo  ==========================================
echo   GreenPro Landscaping - Starting Server
echo  ==========================================
echo.

cd /d "%~dp0backend"

echo  Checking Node.js...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo  ERROR: Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

echo  Starting server...
echo.
echo  Customer page   -^>  http://localhost:3000/index.html
echo  Admin dashboard -^>  http://localhost:3000/dashboard.html
echo.
echo  Press Ctrl+C to stop the server.
echo  ==========================================
echo.

start "" http://localhost:3000/index.html

node server.js

pause
