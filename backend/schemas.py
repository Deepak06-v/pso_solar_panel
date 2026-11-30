from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class SolarSystemParams(BaseModel):
    latitude: float = Field(default=14.5, description="Latitude in degrees (-90 to 90)")
    longitude: float = Field(default=75.4, description="Longitude in degrees (-180 to 180)")
    timezone: str = Field(default="Asia/Kolkata", description="Timezone name")
    altitude: float = Field(default=600.0, ge=0, description="Altitude in meters above sea level")
    panel_area_m2: float = Field(default=1.6, gt=0, description="Solar panel area in square meters")
    panel_efficiency: float = Field(default=0.20, gt=0, le=1.0, description="Module efficiency fraction")
    ground_albedo: float = Field(default=0.20, ge=0, le=1.0, description="Ground reflection albedo")
    linke_turbidity: float = Field(default=3.0, gt=0, description="Linke turbidity factor")
    model_year: int = Field(default=2025, description="Representative year")
    timestep_minutes: int = Field(default=15, ge=5, le=60, description="Simulation timestep in minutes")


class SearchBoundaries(BaseModel):
    min_tilt: float = Field(default=0.0, ge=0.0, le=90.0, description="Minimum tilt in degrees")
    max_tilt: float = Field(default=60.0, ge=0.0, le=90.0, description="Maximum tilt in degrees")
    min_azimuth: float = Field(default=90.0, ge=0.0, le=360.0, description="Minimum azimuth in degrees (90=East)")
    max_azimuth: float = Field(default=270.0, ge=0.0, le=360.0, description="Maximum azimuth in degrees (270=West)")


class PSOParams(BaseModel):
    num_particles: int = Field(default=20, ge=5, le=100, description="Swarm size")
    num_iterations: int = Field(default=50, ge=5, le=200, description="Total iterations")
    inertia_weight: float = Field(default=0.72, ge=0.0, le=1.5, description="Inertia weight w")
    c1: float = Field(default=1.49, ge=0.0, le=4.0, description="Cognitive acceleration coefficient")
    c2: float = Field(default=1.49, ge=0.0, le=4.0, description="Social acceleration coefficient")
    random_seed: Optional[int] = Field(default=42, description="Random seed for reproducibility")
    velocity_limit_factor: float = Field(default=0.20, ge=0.01, le=1.0, description="Max velocity fraction of span")


class EvaluateOrientationRequest(BaseModel):
    tilt: float = Field(ge=0.0, le=90.0, description="Panel tilt in degrees from horizontal")
    azimuth: float = Field(ge=0.0, le=360.0, description="Panel azimuth in degrees (180=South, 90=East, 270=West)")
    solar_params: Optional[SolarSystemParams] = None


class BatchEvaluateRequest(BaseModel):
    orientations: List[Dict[str, float]]  # [{"tilt": 30.0, "azimuth": 180.0}, ...]
    solar_params: Optional[SolarSystemParams] = None


class OptimizationRequest(BaseModel):
    run_id: Optional[str] = None
    pso_params: Optional[PSOParams] = None
    solar_params: Optional[SolarSystemParams] = None
    boundaries: Optional[SearchBoundaries] = None
    initial_orientation: Optional[Dict[str, float]] = None  # {"tilt": float, "azimuth": float}


class LandscapeRequest(BaseModel):
    solar_params: Optional[SolarSystemParams] = None
    boundaries: Optional[SearchBoundaries] = None
    grid_resolution: int = Field(default=35, ge=15, le=60, description="Number of points along each axis")


class SolarPathRequest(BaseModel):
    solar_params: Optional[SolarSystemParams] = None
    months: Optional[List[int]] = Field(default=[3, 6, 9, 12], description="Months to sample sun paths (1-12)")


class ParticleState(BaseModel):
    id: int
    position: List[float]  # [tilt, azimuth]
    velocity: List[float]  # [v_tilt, v_azimuth]
    fitness: float  # kWh/day
    pbest_position: List[float]
    pbest_fitness: float


class IterationRecord(BaseModel):
    iteration: int
    particles: List[ParticleState]
    gbest_position: List[float]
    gbest_fitness: float
    gbest_improved: bool
    mean_fitness: float


class OptimizationResponse(BaseModel):
    run_id: str = Field(default="", description="Unique run identifier")
    timestamp: str = Field(default="", description="ISO timestamp of run execution")
    best_tilt: float
    best_azimuth: float
    best_energy_kwh_per_day: float
    initial_tilt: float
    initial_azimuth: float
    initial_energy_kwh_per_day: float
    absolute_improvement_kwh: float
    percentage_improvement: float
    iterations_completed: int
    num_particles: int
    convergence_history: List[Dict[str, Any]]
    iterations: List[IterationRecord]
    pso_params: PSOParams
    solar_params: SolarSystemParams
    boundaries: SearchBoundaries
    runtime_seconds: float


class EvaluationResponse(BaseModel):
    tilt: float
    azimuth: float
    energy_kwh_per_day: float
    beam_component_kwh: float
    diffuse_component_kwh: float
    ground_component_kwh: float
    poa_global_mean_irradiance: float


class LandscapeResponse(BaseModel):
    tilts: List[float]
    azimuths: List[float]
    energy_matrix: List[List[float]]  # 2D grid [len(azimuths)][len(tilts)]
    min_energy: float
    max_energy: float
    optimal_tilt: float
    optimal_azimuth: float
    optimal_energy: float
