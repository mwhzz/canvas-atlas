@echo off
setlocal
title Dossier helper
set "PY=%~dp0..\..\Engine\python\python.exe"
if exist "%PY%" (
  "%PY%" "%~dp0setup.py"
  goto end
)
where py >nul 2>nul && (py -3 "%~dp0setup.py") || (python "%~dp0setup.py")
if errorlevel 1 echo If Python is missing, get it from https://www.python.org/downloads/ and run this again. The offline zip of Dossier has it inside.
:end
pause
