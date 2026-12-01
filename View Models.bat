@echo off
cd /d "%~dp0"
start "" http://127.0.0.1:8777/models/viewer.html
.venv\Scripts\python -m http.server 8777 --bind 127.0.0.1
