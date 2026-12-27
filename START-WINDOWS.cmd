@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not available on your Windows PATH.
  echo Open START-HERE.html in a browser now, or install Node.js LTS from https://nodejs.org/
  echo After installation, close and reopen VS Code.
  pause
  exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0])<20)process.exit(1)"
if errorlevel 1 (
  echo Please install Node.js 20 or newer. The current version is:
  node --version
  pause
  exit /b 1
)
echo Running the project tests...
node --test
if errorlevel 1 (
  echo Tests failed. Copy the error and ask for help.
  pause
  exit /b 1
)
echo Starting ThresholdFit at http://localhost:3000
echo Keep this window open and visit http://localhost:3000 in your browser.
echo Press Ctrl+C to stop the server.
node src/server.js
echo Server stopped.
pause
