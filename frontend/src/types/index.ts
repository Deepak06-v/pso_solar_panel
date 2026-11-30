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
  particles: ParticleState[];
  gbest_position: [number, number];
  gbest_fitness: number;
  gbest_improved: boolean;
  mean_fitness: number;
}

export interface ConvergencePoint {
  iteration: number;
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
