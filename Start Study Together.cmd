@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto incomplete
title Study Together
echo Starting Study Together...
if exist "app\.runtime\node.exe" goto portable
if not exist "scripts\setup-windows.mjs" goto incomplete

rem Source checkout. The portable package skips this entire section.
where node.exe >nul 2>&1
if errorlevel 1 goto neednode
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 goto neednode
node.exe scripts\setup-windows.mjs
if errorlevel 1 goto failed
node.exe --disable-warning=ExperimentalWarning launcher.mjs
if errorlevel 1 goto failed
exit /b 0

:portable
if not exist "app\launcher.mjs" goto incomplete
if not exist "app\.runtime\cloudflared.exe" goto incomplete
"app\.runtime\node.exe" --disable-warning=ExperimentalWarning "app\launcher.mjs"
if errorlevel 1 goto failed
exit /b 0

:incomplete
echo Please right-click Study-Together-Windows.zip and choose Extract All.
echo Open the extracted folder and double-click Start Study Together again.
pause
exit /b 1

:neednode
echo This is the source version. Install Node.js 22.13 or newer from https://nodejs.org/
echo or use Study-Together-Windows.zip, which includes everything.
pause
exit /b 1

:failed
echo Study Together could not start. Please check the message above.
pause
exit /b 1
