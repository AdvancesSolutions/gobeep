@echo off
cd /d "%~dp0"
node server.js >> "%~dp0proxy_run.log" 2>&1
