@echo off
echo Starting SolarSwarm Python FastAPI Backend...
cd backend
python -m uvicorn main:app --reload --port 8000
pause
