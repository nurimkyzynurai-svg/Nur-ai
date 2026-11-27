@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py -3 shorts.py %*) || (python shorts.py %*)
pause
