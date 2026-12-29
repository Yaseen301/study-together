@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto incomplete
title Study Together - Set up our link
echo Opening the private room setup on this computer...
echo No sign-in or publishing happens until you choose it in the browser.
if exist "app\.runtime\node.exe" goto portable
if not exist "online\setup.mjs" goto incomplete
where node.exe >nul 2>&1
if errorlevel 1 goto neednode
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=19)?0:1)"
if errorlevel 1 goto neednode
if not exist "online\node_modules\wrangler\bin\wrangler.js" (
  call npm.cmd ci --prefix online --ignore-scripts --no-fund --no-audit
  if errorlevel 1 goto failed
)
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
call npm.cmd run build:online
if errorlevel 1 goto failed
node.exe "online\setup.mjs"
if errorlevel 1 goto failed
exit /b 0

:portable
if not exist "app\online\setup.mjs" goto incomplete
"app\.runtime\node.exe" "app\online\setup.mjs"
if errorlevel 1 goto failed
exit /b 0

:incomplete
echo Please right-click Study-Together-Online-Setup.zip and choose Extract All.
echo Double-click Set up our link from the extracted folder.
pause
exit /b 1

:neednode
echo This is the source version. Use the online setup ZIP, which includes everything,
echo or install Node.js 22.19 or newer from https://nodejs.org/
pause
exit /b 1

:failed
echo Setup could not open. Check the message above and try again.
pause
exit /b 1
