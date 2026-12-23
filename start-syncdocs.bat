@echo off
rem Starts SyncDocs (server and client) and opens it in the browser.
cd /d "%~dp0"
curl.exe -s -f -o nul -m 3 http://localhost:5173/api/health && goto open

start "SyncDocs server" /min /d "%~dp0server" cmd /k npm.cmd run dev
start "SyncDocs client" /min /d "%~dp0client" cmd /k npm.cmd run dev -- --port 5173 --strictPort

echo Starting SyncDocs...
set tries=0
:wait
curl.exe -s -f -o nul -m 3 http://localhost:5173/api/health && goto open
set /a tries+=1
if %tries% geq 40 goto failed
ping -n 2 127.0.0.1 >nul
goto wait

:open
start "" http://localhost:5173
exit /b 0

:failed
echo SyncDocs did not start. Check the "SyncDocs server" and "SyncDocs client" windows for an error.
pause
exit /b 1
