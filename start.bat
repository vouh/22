@echo off
cd /d "%~dp0"
start "" http://localhost:2222
node serve.js
