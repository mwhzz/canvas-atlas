@echo off
setlocal
title Dossier video engine
"%~dp0Engine\python\python.exe" "%~dp0Extension\helper\setup.py" update
if errorlevel 1 echo It could not be updated. The old one still works as before.
pause
