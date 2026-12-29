@echo off
setlocal
cd /d "%~dp0"
echo [MyHug] Checking Node.js and building...
where node >nul 2>nul || (echo Node.js was not found. Install Node.js LTS from nodejs.org, then retry.& exit /b 1)
node -e "const v=+process.versions.node.split('.')[0];if(v<20)process.exit(1)" || (echo Node.js 20 or newer is required.& exit /b 1)
npm install || exit /b 1
npm run build || exit /b 1
echo Build complete. Extension folder: extension\
echo Open Chrome or Edge extensions, enable Developer mode, then Load unpacked and select the extension folder.
pause
