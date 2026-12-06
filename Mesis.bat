@echo off
cd /d "%~dp0"
if not exist "node_modules\electron" call npm install
if not exist "node_modules\electron\dist\electron.exe" call npx electron --version
start "" "node_modules\electron\dist\electron.exe" .
