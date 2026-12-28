@echo off
title Dossier helper
where py >nul 2>nul && (py -3 "%~dp0setup.py") || (python "%~dp0setup.py")
if errorlevel 1 echo If Python is missing, get it from https://www.python.org/downloads/ and run this again.
pause
