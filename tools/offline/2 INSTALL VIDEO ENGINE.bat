@echo off
setlocal
title Dossier video engine
set "PY=%~dp0Engine\python\python.exe"
if not exist "%PY%" (
  echo Right-click the zip, choose "Extract All", and start this from the new folder.
  pause
  exit /b 1
)
"%PY%" "%~dp0Extension\helper\setup.py"
if errorlevel 1 echo It did not finish. Close the browser and run this again.
pause
