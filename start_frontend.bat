@echo off
setlocal
echo Starting Rubik's Cube Solver Web UI on http://127.0.0.1:3000 ...
start "" http://127.0.0.1:3000
node "%~dp0server.js"
