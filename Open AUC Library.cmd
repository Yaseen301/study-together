@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 1
set "STUDY_LANDING=auc"
call "Start Study Together.cmd"
exit /b %ERRORLEVEL%
