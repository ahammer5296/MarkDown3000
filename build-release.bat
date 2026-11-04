@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-release.ps1" %*
set "code=%ERRORLEVEL%"
echo.
if not "%code%"=="0" echo Build failed: %code%
pause
exit /b %code%
