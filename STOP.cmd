@echo off
setlocal
cd /d "%~dp0"
if not exist "work\server.pid" (echo No MyHug PID file found.& exit /b 0)
set /p MYHUG_PID=<work\server.pid
powershell -NoProfile -Command "$target=[int]$env:MYHUG_PID; try{Invoke-RestMethod -Uri 'http://127.0.0.1:47831/api/shutdown' -Method Post -TimeoutSec 2 | Out-Null; 'MyHug stopped.'}catch{$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+$target) -ErrorAction SilentlyContinue; if($p -and $p.Name -eq 'node.exe' -and $p.CommandLine -like '*dist/server/index.js*'){Stop-Process -Id $target -Force; 'MyHug server stopped.'} else {'MyHug was not running.'}}; Remove-Item -LiteralPath 'work/server.pid' -ErrorAction SilentlyContinue"
