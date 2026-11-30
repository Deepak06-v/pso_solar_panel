import {
  SolarSystemParams,
  SearchBoundaries,
  PSOParams,
  EvaluationResponse,
  OptimizationResponse,
  LandscapeResponse,
  SolarPathSeason,
} from '../types';

const rawBaseUrl = import.meta.env.VITE_API_URL ?? 'https://pso-solar-panel.onrender.com';
const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export const defaultSolarParams: SolarSystemParams = {
  latitude: 14.5,
  longitude: 75.4,
  timezone: 'Asia/Kolkata',
  altitude: 600,
  panel_area_m2: 1.6,
  panel_efficiency: 0.20,
  ground_albedo: 0.20,
  linke_turbidity: 3.0,
  model_year: 2025,
  timestep_minutes: 15,
};

export const defaultBoundaries: SearchBoundaries = {
  min_tilt: 0.0,
  max_tilt: 60.0,
  min_azimuth: 90.0,
  max_azimuth: 270.0,
};

export const defaultPSOParams: PSOParams = {
  num_particles: 20,
  num_iterations: 50,
  inertia_weight: 0.72,
  c1: 1.49,
  c2: 1.49,
  random_seed: 42,
  velocity_limit_factor: 0.20,
};

export async function checkBackendHealth(): Promise<{ healthy: boolean; details?: any }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`);
    if (!res.ok) return { healthy: false };
    const data = await res.json();
    return { healthy: true, details: data };
  } catch (err) {
    return { healthy: false, details: err };
  }
}

export async function evaluateOrientation(
  tilt: number,
  azimuth: number,
  solarParams: SolarSystemParams = defaultSolarParams
): Promise<EvaluationResponse> {
  const res = await fetch(`${API_BASE_URL}/api/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tilt,
      azimuth,
      solar_params: solarParams,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Evaluation request failed' }));
    throw new Error(err.detail || 'Evaluation request failed');
  }
  return res.json();
}

export async function runOptimization(
  psoParams: PSOParams = defaultPSOParams,
  solarParams: SolarSystemParams = defaultSolarParams,
  boundaries: SearchBoundaries = defaultBoundaries,
  initialOrientation?: { tilt: number; azimuth: number }
): Promise<OptimizationResponse> {
  const runId = `run-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
  console.log(`[SolarSwarm API] Dispatching /api/optimize (${runId}):`, {
    psoParams,
    solarParams,
    boundaries,
    initialOrientation,
  });

  const res = await fetch(`${API_BASE_URL}/api/optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      run_id: runId,
      pso_params: psoParams,
      solar_params: solarParams,
      boundaries,
      initial_orientation: initialOrientation,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Optimization request failed' }));
    throw new Error(err.detail || 'Optimization request failed');
  }
  const data = await res.json();
  console.log(`[SolarSwarm API] Received /api/optimize response (${runId}):`, {
    best_tilt: data.best_tilt,
    best_azimuth: data.best_azimuth,
    best_energy: data.best_energy_kwh_per_day,
    num_particles: data.num_particles,
    iterations_completed: data.iterations_completed,
  });
  return data;
}

export async function fetchLandscape(
  solarParams: SolarSystemParams = defaultSolarParams,
  boundaries: SearchBoundaries = defaultBoundaries,
  gridResolution: number = 35
): Promise<LandscapeResponse> {
  const res = await fetch(`${API_BASE_URL}/api/landscape`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      solar_params: solarParams,
      boundaries,
      grid_resolution: gridResolution,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Landscape request failed' }));
    throw new Error(err.detail || 'Landscape request failed');
  }
  return res.json();
}

export async function fetchSolarPaths(
  solarParams: SolarSystemParams = defaultSolarParams,
  months: number[] = [3, 6, 9, 12]
): Promise<{ paths: SolarPathSeason[] }> {
  const res = await fetch(`${API_BASE_URL}/api/solar-path`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      solar_params: solarParams,
      months,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Solar path request failed' }));
    throw new Error(err.detail || 'Solar path request failed');
  }
  return res.json();
}
