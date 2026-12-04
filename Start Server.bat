@echo off
title Neon Rush server
cd /d "%~dp0"
echo Starting the room server... (close this window to stop it)
start "" http://localhost:8080
node server\server.js
pause
