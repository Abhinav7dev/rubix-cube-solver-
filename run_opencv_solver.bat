@echo off
setlocal
set "PATH=C:\msys64\ucrt64\bin;%PATH%"
"%~dp0build\rubiks_cube_solver.exe" %*
