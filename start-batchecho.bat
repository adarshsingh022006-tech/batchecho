@echo off
cd /d "%~dp0"
echo Starting BatchEcho Server (5001) and Client (5173)...
echo Open on this PC: http://localhost:5173
echo Open on same Wi-Fi: http://192.168.88.175:5173
npm run dev
pause
