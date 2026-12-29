@echo off
setlocal
cd /d "%~dp0"
if not exist "work\server.pid" (echo No MyHug PID file found.& exit /b 0)
set /p MYHUG_PID=<work\server.pid
powershell -NoProfile -Command "$target=[int]$env:MYHUG_PID; $p=Get-CimInstance Win32_Process -Filter ('ProcessId='+$target) -ErrorAction SilentlyContinue; if($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -like '*dist/server/index.js*'){Stop-Process -Id $target -Force; 'MyHug stopped.'} else {'PID did not match MyHug server. No process was stopped.'}; Remove-Item -LiteralPath 'work/server.pid' -ErrorAction SilentlyContinue"
