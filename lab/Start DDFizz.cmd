@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 goto missing
node.exe -e "process.exit(process.versions.node.split('.')[0] === '24' ? 0 : 1)"
if errorlevel 1 goto missing
node.exe server.mjs --open
if errorlevel 1 pause
exit /b
:missing
echo DDFizz needs Node.js 24. Tested on 24.24.0.
echo Install Node.js 24 from https://nodejs.org and reopen this launcher.
pause
exit /b 1
