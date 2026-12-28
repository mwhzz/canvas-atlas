@echo off
setlocal
title Dossier
set "PAGE=%~dp0Dossier\index.html"
if not exist "%PAGE%" goto inside
for %%K in (chrome.exe msedge.exe) do for %%H in (HKCU HKLM) do for /f "tokens=2,*" %%A in ('reg query "%%H\Software\Microsoft\Windows\CurrentVersion\App Paths\%%K" /ve 2^>nul ^| find "REG_SZ"') do if exist "%%~B" (
  start "" "%%~B" "%PAGE%"
  exit /b 0
)
for %%P in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do if exist %%P (
  start "" %%P "%PAGE%"
  exit /b 0
)
echo Google Chrome or Microsoft Edge was not found on this computer.
echo Dossier needs one of them.
pause
exit /b 1
:inside
echo The folder "Dossier" is not beside this file.
echo Right-click the zip, choose "Extract All", and start this from the new folder.
pause
exit /b 1
