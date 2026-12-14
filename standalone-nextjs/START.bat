@echo off
chcp 65001 >nul
title Story Site
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [!] Node.js is not installed.
  echo      Download it from https://nodejs.org  (LTS version^) then run this file again.
  echo.
  start https://nodejs.org
  pause
  exit /b
)

if not exist ".env.local" (
  copy ".env.example" ".env.local" >nul
  echo.
  echo  [!] Created .env.local - open it in Notepad, fill in your keys, save, then run START.bat again.
  echo.
  notepad ".env.local"
  pause
  exit /b
)

if not exist "node_modules" (
  echo  Installing packages, first time only - please wait...
  call npm install
  if errorlevel 1 (
    echo  [!] Install failed. Check your internet connection and try again.
    pause
    exit /b
  )
)

echo.
echo  Starting the site... it will open at http://localhost:3000
echo  Keep this window open. Close it to stop the site.
echo.
start "" http://localhost:3000
call npm run dev
pause
