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
    evaluations: int = 0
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
    total_evaluations: int = 0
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


# --- Genetic Algorithm & Comparative Analysis Schemas ---

class GAParams(BaseModel):
    population_size: int = Field(default=20, ge=4, le=100, description="Number of chromosomes per generation")
    max_evaluations: int = Field(default=1020, ge=20, le=10000, description="Maximum fitness evaluation budget")
    tournament_size: int = Field(default=3, ge=2, le=10, description="Tournament selection size k")
    crossover_prob: float = Field(default=0.8, ge=0.0, le=1.0, description="BLX-alpha crossover probability")
    blx_alpha: float = Field(default=0.5, ge=0.0, le=1.0, description="BLX-alpha blend expansion factor")
    mutation_prob: float = Field(default=0.1, ge=0.0, le=1.0, description="Gaussian mutation probability per gene")
    mutation_scale: float = Field(default=0.05, ge=0.001, le=0.5, description="Gaussian mutation std as fraction of range")
    elitism_count: int = Field(default=1, ge=0, le=5, description="Number of top elite individuals preserved without re-evaluation")
    random_seed: Optional[int] = Field(default=42, description="Random seed for reproducibility")


class ChromosomeState(BaseModel):
    id: int
    position: List[float]  # [tilt, azimuth]
    fitness: float
    is_elite: bool = False
    origin: str = "init"  # "init" | "elite" | "crossover" | "mutation"


class GenerationRecord(BaseModel):
    generation: int
    evaluations: int
    chromosomes: List[ChromosomeState]
    best_position: List[float]
    best_fitness: float
    best_improved: bool
    mean_fitness: float
    worst_fitness: float


class GAOptimizationRequest(BaseModel):
    run_id: Optional[str] = None
    ga_params: Optional[GAParams] = None
    solar_params: Optional[SolarSystemParams] = None
    boundaries: Optional[SearchBoundaries] = None
    initial_orientation: Optional[Dict[str, float]] = None


class GAOptimizationResponse(BaseModel):
    run_id: str
    timestamp: str
    algorithm: str = "GA"
    best_tilt: float
    best_azimuth: float
    best_energy_kwh_per_day: float
    initial_tilt: float
    initial_azimuth: float
    initial_energy_kwh_per_day: float
    absolute_improvement_kwh: float
    percentage_improvement: float
    generations_completed: int
    population_size: int
    total_evaluations: int
    convergence_history: List[Dict[str, Any]]
    generations: List[GenerationRecord]
    ga_params: GAParams
    solar_params: SolarSystemParams
    boundaries: SearchBoundaries
    runtime_seconds: float


class ReferenceSolution(BaseModel):
    tilt: float
    azimuth: float
    energy_kwh_per_day: float
    grid_points_evaluated: int
    tilt_step_deg: float
    azimuth_step_deg: float
    label: str = "Grid-search approximation (1° resolution)"


class CompareSingleRequest(BaseModel):
    pso_params: Optional[PSOParams] = None
    ga_params: Optional[GAParams] = None
    solar_params: Optional[SolarSystemParams] = None
    boundaries: Optional[SearchBoundaries] = None
    evaluation_budget: Optional[int] = Field(default=None, ge=20, le=10000)
    initial_orientation: Optional[Dict[str, float]] = None


class CompareSingleResponse(BaseModel):
    comparison_id: str
    timestamp: str
    evaluation_budget: int
    pso_result: OptimizationResponse
    ga_result: GAOptimizationResponse
    reference: ReferenceSolution
    pso_gap_pct: float
    ga_gap_pct: float


class CompareExperimentRequest(BaseModel):
    pso_params: Optional[PSOParams] = None
    ga_params: Optional[GAParams] = None
    solar_params: Optional[SolarSystemParams] = None
    boundaries: Optional[SearchBoundaries] = None
    num_runs: int = Field(default=30, ge=2, le=50, description="Number of independent paired runs")
    evaluation_budget: int = Field(default=1020, ge=20, le=5000, description="Equal fitness evaluation budget per run")
    base_seed: int = Field(default=42, description="Starting seed for deterministic run schedule")
    success_threshold_pct: float = Field(default=1.0, gt=0.0, le=20.0, description="Max optimization gap (%) for success")
    significance_level: float = Field(default=0.05, gt=0.0, lt=0.5, description="Alpha threshold for Mann-Whitney U test")


class AlgorithmRunSummary(BaseModel):
    run_index: int
    seed: int
    best_tilt: float
    best_azimuth: float
    best_energy: float
    runtime_seconds: float
    total_evaluations: int
    optimization_gap_pct: float
    success: bool
    convergence: List[Dict[str, Any]]


class AlgorithmStatsSummary(BaseModel):
    algorithm: str
    best_fitness: float
    mean_best_fitness: float
    median_best_fitness: float
    worst_best_fitness: float
    std_dev: float
    q1: float
    q3: float
    iqr: float
    mean_execution_time: float
    median_execution_time: float
    std_execution_time: float
    min_execution_time: float
    max_execution_time: float
    best_tilt: float
    best_azimuth: float
    mean_optimization_gap_pct: float
    success_rate_pct: float
    all_fitness_values: List[float]
    all_runtime_values: List[float]


class MannWhitneyResult(BaseModel):
    u_statistic: float
    p_value: float
    significance_level: float
    is_significant: bool
    better_median_algorithm: str
    interpretation: str


class WinnerAnalysis(BaseModel):
    accuracy_leader: str
    consistency_leader: str
    speed_leader: str
    convergence_leader: str
    overall_recommendation: str
    has_tradeoffs: bool
    narrative: List[str]


class CompareExperimentResponse(BaseModel):
    experiment_id: str
    timestamp: str
    num_runs: int
    evaluation_budget: int
    base_seed: int
    seed_schedule: List[int]
    success_threshold_pct: float
    pso_params: PSOParams
    ga_params: GAParams
    solar_params: SolarSystemParams
    boundaries: SearchBoundaries
    reference: ReferenceSolution
    pso_runs: List[AlgorithmRunSummary]
    ga_runs: List[AlgorithmRunSummary]
    pso_stats: AlgorithmStatsSummary
    ga_stats: AlgorithmStatsSummary
    aggregated_convergence: List[Dict[str, Any]]
    mann_whitney: MannWhitneyResult
    winner_analysis: WinnerAnalysis
    representative_pso: OptimizationResponse
    representative_ga: GAOptimizationResponse
    total_runtime_seconds: float
