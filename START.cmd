@echo off
setlocal
cd /d "%~dp0"
if not exist "dist\server\index.js" (echo Run SETUP.cmd first.& pause& exit /b 1)
if not exist "work" mkdir "work"
for /f %%i in ('powershell -NoProfile -Command "$p=Start-Process -FilePath (Get-Command node).Source -ArgumentList 'dist/server/index.js' -WorkingDirectory (Get-Location).Path -PassThru; $p.Id"') do set MYHUG_PID=%%i
if not defined MYHUG_PID (echo Could not start MyHug.& pause& exit /b 1)
echo %MYHUG_PID%>work\server.pid
echo MyHug Music Connect is starting. Dashboard: http://127.0.0.1:47831/dashboard
echo HTTP/WS on LAN is unencrypted. Use only on a trusted private network.
start "" "http://127.0.0.1:47831/dashboard"
timeout /t 2 >nul
pause
