@echo off
echo ========================================================
echo Starting SolarSwarm Interactive PSO Laboratory
echo ========================================================
echo.
echo Launching Backend (FastAPI + pvlib) in new window...
start "SolarSwarm Backend [FastAPI]" cmd /k "cd backend && python -m uvicorn main:app --reload --port 8000"

echo Launching Frontend (React + Vite) in new window...
start "SolarSwarm Frontend [Vite]" cmd /k "cd frontend && npm run dev"

echo.
echo Both services are starting!
echo Backend:  http://127.0.0.1:8000
echo Frontend: http://localhost:5173
echo.
pause
