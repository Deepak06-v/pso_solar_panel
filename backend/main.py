import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from schemas import (
    EvaluateOrientationRequest,
    EvaluationResponse,
    OptimizationRequest,
    OptimizationResponse,
    LandscapeRequest,
    LandscapeResponse,
    SolarPathRequest,
    SolarSystemParams,
    SearchBoundaries,
    PSOParams,
)
from solar_model import solar_engine
from pso_engine import PSOOptimizer

app = FastAPI(
    title="SolarSwarm - PSO Solar Orientation API",
    description="Computational backend for Particle Swarm Optimization and pvlib-based solar energy modeling.",
    version="1.0.0",
)

# Allowed CORS Origins
origins = [
    "https://frontend-7xi.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "http://localhost:3000",
]

# Allow additional custom origins via environment variable
cors_env = os.environ.get("ALLOWED_ORIGINS")
if cors_env:
    for o in cors_env.split(","):
        cleaned = o.strip()
        if cleaned and cleaned not in origins:
            origins.append(cleaned)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

pso_optimizer = PSOOptimizer(solar_engine)


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "SolarSwarm PSO Computational API",
        "version": "1.0.0",
        "solar_engine": "pvlib-ineichen-isotropic",
    }


@app.post("/api/evaluate", response_model=EvaluationResponse)
def evaluate_orientation(req: EvaluateOrientationRequest):
    """
    Evaluate modeled average daily solar energy generation (kWh/day)
    for a given tilt and azimuth angle.
    """
    try:
        solar_params = req.solar_params or SolarSystemParams()
        res = solar_engine.evaluate_orientation(req.tilt, req.azimuth, solar_params)
        return EvaluationResponse(
            tilt=req.tilt,
            azimuth=req.azimuth,
            energy_kwh_per_day=res["energy_kwh_per_day"],
            beam_component_kwh=res["beam_component_kwh"],
            diffuse_component_kwh=res["diffuse_component_kwh"],
            ground_component_kwh=res["ground_component_kwh"],
            poa_global_mean_irradiance=res["poa_global_mean_irradiance"],
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Evaluation failed: {str(e)}")


@app.post("/api/optimize", response_model=OptimizationResponse)
def run_optimization(req: OptimizationRequest):
    """
    Execute actual Particle Swarm Optimization to find optimal solar panel tilt and azimuth.
    Returns full iteration history for playback animation and convergence statistics.
    """
    try:
        pso_params = req.pso_params or PSOParams()
        solar_params = req.solar_params or SolarSystemParams()
        boundaries = req.boundaries or SearchBoundaries()

        # Validate boundaries
        if boundaries.min_tilt >= boundaries.max_tilt:
            raise ValueError("Minimum tilt must be strictly less than maximum tilt.")
        if boundaries.min_azimuth >= boundaries.max_azimuth:
            raise ValueError("Minimum azimuth must be strictly less than maximum azimuth.")

        result = pso_optimizer.optimize(
            pso_params=pso_params,
            solar_params=solar_params,
            boundaries=boundaries,
            initial_orientation=req.initial_orientation,
            run_id=req.run_id,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Optimization failed: {str(e)}")


@app.post("/api/landscape", response_model=LandscapeResponse)
def get_energy_landscape(req: LandscapeRequest):
    """
    Compute fitness landscape across a 2D grid of (tilt, azimuth)
    using the exact solar energy objective function.
    """
    try:
        solar_params = req.solar_params or SolarSystemParams()
        boundaries = req.boundaries or SearchBoundaries()

        if boundaries.min_tilt >= boundaries.max_tilt:
            raise ValueError("Minimum tilt must be strictly less than maximum tilt.")
        if boundaries.min_azimuth >= boundaries.max_azimuth:
            raise ValueError("Minimum azimuth must be strictly less than maximum azimuth.")

        grid_res = max(15, min(req.grid_resolution, 60))
        landscape = pso_optimizer.generate_landscape(
            solar_params=solar_params,
            boundaries=boundaries,
            grid_resolution=grid_res,
        )
        return LandscapeResponse(**landscape)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Landscape generation failed: {str(e)}")


@app.post("/api/solar-path")
def get_solar_paths(req: SolarPathRequest):
    """
    Compute solar paths (elevation and azimuth hourly) for representative seasonal months.
    """
    try:
        solar_params = req.solar_params or SolarSystemParams()
        months = req.months or [3, 6, 9, 12]
        paths = solar_engine.get_solar_paths(solar_params, months)
        return {"paths": paths}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Solar path calculation failed: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
