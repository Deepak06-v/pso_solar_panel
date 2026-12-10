export interface SolarSystemParams {
  latitude: number;
  longitude: number;
  timezone: string;
  altitude: number;
  panel_area_m2: number;
  panel_efficiency: number;
  ground_albedo: number;
  linke_turbidity: number;
  model_year: number;
  timestep_minutes: number;
}

export interface SearchBoundaries {
  min_tilt: number;
  max_tilt: number;
  min_azimuth: number;
  max_azimuth: number;
}

export interface PSOParams {
  num_particles: number;
  num_iterations: number;
  inertia_weight: number;
  c1: number;
  c2: number;
  random_seed?: number;
  velocity_limit_factor: number;
}

export interface ParticleState {
  id: number;
  position: [number, number]; // [tilt, azimuth]
  velocity: [number, number]; // [v_tilt, v_azimuth]
  fitness: number; // kWh/day
  pbest_position: [number, number];
  pbest_fitness: number;
}

export interface IterationRecord {
  iteration: number;
  evaluations?: number;
  particles: ParticleState[];
  gbest_position: [number, number];
  gbest_fitness: number;
  gbest_improved: boolean;
  mean_fitness: number;
}

export interface ConvergencePoint {
  iteration: number;
  evaluations?: number;
  gbest_energy: number;
  mean_energy: number;
  gbest_tilt: number;
  gbest_azimuth: number;
}

export interface OptimizationResponse {
  run_id: string;
  timestamp: string;
  best_tilt: number;
  best_azimuth: number;
  best_energy_kwh_per_day: number;
  initial_tilt: number;
  initial_azimuth: number;
  initial_energy_kwh_per_day: number;
  absolute_improvement_kwh: number;
  percentage_improvement: number;
  iterations_completed: number;
  num_particles: number;
  total_evaluations?: number;
  convergence_history: ConvergencePoint[];
  iterations: IterationRecord[];
  pso_params: PSOParams;
  solar_params: SolarSystemParams;
  boundaries: SearchBoundaries;
  runtime_seconds: number;
}

export interface EvaluationResponse {
  tilt: number;
  azimuth: number;
  energy_kwh_per_day: number;
  beam_component_kwh: number;
  diffuse_component_kwh: number;
  ground_component_kwh: number;
  poa_global_mean_irradiance: number;
}

export interface LandscapeResponse {
  tilts: number[];
  azimuths: number[];
  energy_matrix: number[][];
  min_energy: number;
  max_energy: number;
  optimal_tilt: number;
  optimal_azimuth: number;
  optimal_energy: number;
}

export interface SolarPathPoint {
  time: string;
  elevation: number;
  azimuth: number;
}

export interface SolarPathSeason {
  month: number;
  name: string;
  points: SolarPathPoint[];
}

export interface ExperimentRun {
  id: string;
  name: string;
  timestamp: string;
  pso_params: PSOParams;
  solar_params: SolarSystemParams;
  boundaries: SearchBoundaries;
  best_tilt: number;
  best_azimuth: number;
  best_energy: number;
  runtime_seconds: number;
  iterations: number;
  convergence: { iteration: number; energy: number }[];
}

// --- Genetic Algorithm & Comparative Experiment Types ---

export interface GAParams {
  population_size: number;
  max_evaluations: number;
  tournament_size: number;
  crossover_prob: number;
  blx_alpha: number;
  mutation_prob: number;
  mutation_scale: number;
  elitism_count: number;
  random_seed?: number;
}

export interface ChromosomeState {
  id: number;
  position: [number, number]; // [tilt, azimuth]
  fitness: number;
  is_elite: boolean;
  origin: 'init' | 'elite' | 'crossover' | 'mutation' | string;
}

export interface GenerationRecord {
  generation: number;
  evaluations: number;
  chromosomes: ChromosomeState[];
  best_position: [number, number];
  best_fitness: number;
  best_improved: boolean;
  mean_fitness: number;
  worst_fitness: number;
}

export interface GAConvergencePoint {
  generation: number;
  evaluations: number;
  best_energy: number;
  mean_energy: number;
  worst_energy: number;
  best_tilt: number;
  best_azimuth: number;
}

export interface GAOptimizationResponse {
  run_id: string;
  timestamp: string;
  algorithm: string;
  best_tilt: number;
  best_azimuth: number;
  best_energy_kwh_per_day: number;
  initial_tilt: number;
  initial_azimuth: number;
  initial_energy_kwh_per_day: number;
  absolute_improvement_kwh: number;
  percentage_improvement: number;
  generations_completed: number;
  population_size: number;
  total_evaluations: number;
  convergence_history: GAConvergencePoint[];
  generations: GenerationRecord[];
  ga_params: GAParams;
  solar_params: SolarSystemParams;
  boundaries: SearchBoundaries;
  runtime_seconds: number;
}

export interface ReferenceSolution {
  tilt: number;
  azimuth: number;
  energy_kwh_per_day: number;
  grid_points_evaluated: number;
  tilt_step_deg: number;
  azimuth_step_deg: number;
  label: string;
}

export interface CompareSingleResponse {
  comparison_id: string;
  timestamp: string;
  evaluation_budget: number;
  pso_result: OptimizationResponse;
  ga_result: GAOptimizationResponse;
  reference: ReferenceSolution;
  pso_gap_pct: number;
  ga_gap_pct: number;
}

export interface AlgorithmRunSummary {
  run_index: number;
  seed: number;
  best_tilt: number;
  best_azimuth: number;
  best_energy: number;
  runtime_seconds: number;
  total_evaluations: number;
  optimization_gap_pct: number;
  success: boolean;
  convergence: {
    evaluations: number;
    best_energy: number;
    mean_energy: number;
  }[];
}

export interface AlgorithmStatsSummary {
  algorithm: string;
  best_fitness: number;
  mean_best_fitness: number;
  median_best_fitness: number;
  worst_best_fitness: number;
  std_dev: number;
  q1: number;
  q3: number;
  iqr: number;
  mean_execution_time: number;
  median_execution_time: number;
  std_execution_time: number;
  min_execution_time: number;
  max_execution_time: number;
  best_tilt: number;
  best_azimuth: number;
  mean_optimization_gap_pct: number;
  success_rate_pct: number;
  all_fitness_values: number[];
  all_runtime_values: number[];
}

export interface AggregatedConvergencePoint {
  evaluations: number;
  pso_mean: number;
  pso_std: number;
  pso_min: number;
  pso_max: number;
  pso_best_run: number;
  ga_mean: number;
  ga_std: number;
  ga_min: number;
  ga_max: number;
  ga_best_run: number;
}

export interface MannWhitneyResult {
  u_statistic: number;
  p_value: number;
  significance_level: number;
  is_significant: boolean;
  better_median_algorithm: string;
  interpretation: string;
}

export interface WinnerAnalysis {
  accuracy_leader: string;
  consistency_leader: string;
  speed_leader: string;
  convergence_leader: string;
  overall_recommendation: string;
  has_tradeoffs: boolean;
  narrative: string[];
}

export interface BenchmarkConfig {
  num_runs: number;
  evaluation_budget: number;
  base_seed: number;
  success_threshold_pct: number;
  significance_level: number;
}

export interface CompareExperimentResponse {
  experiment_id: string;
  timestamp: string;
  num_runs: number;
  evaluation_budget: number;
  base_seed: number;
  seed_schedule: number[];
  success_threshold_pct: number;
  pso_params: PSOParams;
  ga_params: GAParams;
  solar_params: SolarSystemParams;
  boundaries: SearchBoundaries;
  reference: ReferenceSolution;
  pso_runs: AlgorithmRunSummary[];
  ga_runs: AlgorithmRunSummary[];
  pso_stats: AlgorithmStatsSummary;
  ga_stats: AlgorithmStatsSummary;
  aggregated_convergence: AggregatedConvergencePoint[];
  mann_whitney: MannWhitneyResult;
  winner_analysis: WinnerAnalysis;
  representative_pso: OptimizationResponse;
  representative_ga: GAOptimizationResponse;
  total_runtime_seconds: number;
}
