import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Compass, RefreshCw, AlertCircle } from 'lucide-react';

import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { SolarPanel3D } from './components/SolarPanel3D';
import { PSOEquationExplainer } from './components/PSOEquationExplainer';
import { FitnessFunctionExplainer } from './components/FitnessFunctionExplainer';
import { PSOSimulationView } from './components/PSOSimulationView';
import { ExperimentLab } from './components/ExperimentLab';
import { ResultsDashboard } from './components/ResultsDashboard';

import {
  SolarSystemParams,
  SearchBoundaries,
  PSOParams,
  EvaluationResponse,
  OptimizationResponse,
  LandscapeResponse,
  ExperimentRun,
} from './types';

import {
  defaultSolarParams,
  defaultBoundaries,
  defaultPSOParams,
  checkBackendHealth,
  evaluateOrientation,
  runOptimization,
  fetchLandscape,
} from './services/api';

export function App() {
  const [backendHealthy, setBackendHealthy] = useState<boolean>(false);

  // 3D Panel Interactive Orientation State
  const [panelTilt, setPanelTilt] = useState<number>(30.0);
  const [panelAzimuth, setPanelAzimuth] = useState<number>(180.0);

  // Active Parameters State
  const [solarParams, setSolarParams] = useState<SolarSystemParams>({ ...defaultSolarParams });
  const [boundaries, setBoundaries] = useState<SearchBoundaries>({ ...defaultBoundaries });
  const [psoParams, setPsoParams] = useState<PSOParams>({ ...defaultPSOParams });

  // Evaluation & Optimization State
  const [evaluation, setEvaluation] = useState<EvaluationResponse | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);

  const [optimizationResult, setOptimizationResult] = useState<OptimizationResponse | null>(null);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [landscape, setLandscape] = useState<LandscapeResponse | null>(null);

  // Saved Comparison Runs
  const [experiments, setExperiments] = useState<ExperimentRun[]>([]);

  // Monotonic request sequence ref to prevent asynchronous race conditions
  const requestSeqRef = useRef<number>(0);

  // Check if current laboratory inputs differ from the last executed run
  const isDirty = useMemo(() => {
    if (!optimizationResult) return false;
    const p1 = psoParams;
    const p2 = optimizationResult.pso_params;
    const s1 = solarParams;
    const s2 = optimizationResult.solar_params;
    const b1 = boundaries;
    const b2 = optimizationResult.boundaries;

    if (!p2 || !s2 || !b2) return false;

    return (
      p1.num_particles !== p2.num_particles ||
      p1.num_iterations !== p2.num_iterations ||
      p1.inertia_weight !== p2.inertia_weight ||
      p1.c1 !== p2.c1 ||
      p1.c2 !== p2.c2 ||
      p1.random_seed !== p2.random_seed ||
      p1.velocity_limit_factor !== p2.velocity_limit_factor ||
      s1.latitude !== s2.latitude ||
      s1.longitude !== s2.longitude ||
      s1.altitude !== s2.altitude ||
      s1.panel_area_m2 !== s2.panel_area_m2 ||
      s1.panel_efficiency !== s2.panel_efficiency ||
      s1.ground_albedo !== s2.ground_albedo ||
      s1.linke_turbidity !== s2.linke_turbidity ||
      s1.model_year !== s2.model_year ||
      s1.timestep_minutes !== s2.timestep_minutes ||
      b1.min_tilt !== b2.min_tilt ||
      b1.max_tilt !== b2.max_tilt ||
      b1.min_azimuth !== b2.min_azimuth ||
      b1.max_azimuth !== b2.max_azimuth
    );
  }, [psoParams, solarParams, boundaries, optimizationResult]);

  // Initial load
  useEffect(() => {
    let mounted = true;

    async function init() {
      const health = await checkBackendHealth();
      if (mounted) setBackendHealthy(health.healthy);

      try {
        setIsEvaluating(true);
        const evalRes = await evaluateOrientation(panelTilt, panelAzimuth, solarParams);
        if (mounted) setEvaluation(evalRes);
      } catch (err) {
        console.warn('Initial evaluation error:', err);
      } finally {
        if (mounted) setIsEvaluating(false);
      }

      try {
        const landRes = await fetchLandscape(solarParams, boundaries, 30);
        if (mounted) setLandscape(landRes);
      } catch (err) {
        console.warn('Landscape fetch error:', err);
      }

      try {
        setIsOptimizing(true);
        const optRes = await runOptimization(
          defaultPSOParams,
          defaultSolarParams,
          defaultBoundaries,
          { tilt: panelTilt, azimuth: panelAzimuth }
        );
        if (mounted) setOptimizationResult(optRes);
      } catch (err) {
        console.warn('Initial PSO run error:', err);
      } finally {
        if (mounted) setIsOptimizing(false);
      }
    }

    init();
    return () => {
      mounted = false;
    };
  }, []);

  // Periodic health check
  useEffect(() => {
    const timer = setInterval(async () => {
      const h = await checkBackendHealth();
      setBackendHealthy(h.healthy);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Re-evaluate orientation when sliders move
  const handleEvaluate = useCallback(
    async (tilt: number = panelTilt, az: number = panelAzimuth, currentParams: SolarSystemParams = solarParams) => {
      try {
        setIsEvaluating(true);
        const res = await evaluateOrientation(tilt, az, currentParams);
        setEvaluation(res);
      } catch (err) {
        console.error('Failed to evaluate orientation:', err);
      } finally {
        setIsEvaluating(false);
      }
    },
    [panelTilt, panelAzimuth, solarParams]
  );

  // Run PSO optimization
  const handleRunOptimization = async () => {
    if (isOptimizing) return;
    const currentSeq = ++requestSeqRef.current;
    try {
      setIsOptimizing(true);
      setApiError(null);

      // 1. Run actual PSO optimization with current parameters
      const res = await runOptimization(psoParams, solarParams, boundaries, {
        tilt: panelTilt,
        azimuth: panelAzimuth,
      });

      // Avoid race conditions: only update if this is still the latest requested run
      if (currentSeq !== requestSeqRef.current) return;

      setOptimizationResult(res);

      // 2. Refresh 2D landscape heatmap for the current solar model and search boundaries
      try {
        const landRes = await fetchLandscape(solarParams, boundaries, 30);
        if (currentSeq === requestSeqRef.current) {
          setLandscape(landRes);
        }
      } catch (landErr) {
        console.warn('Landscape refresh error:', landErr);
      }

      // 3. Re-evaluate 3D panel with current solar parameters
      handleEvaluate(panelTilt, panelAzimuth, solarParams);
    } catch (err: any) {
      if (currentSeq === requestSeqRef.current) {
        console.error('Optimization error:', err);
        setApiError(err.message || 'Optimization request failed. Ensure backend server is running.');
      }
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setIsOptimizing(false);
      }
    }
  };

  // Rebuild 2D heatmap landscape
  const handleRebuildLandscape = async () => {
    try {
      const landRes = await fetchLandscape(solarParams, boundaries, 30);
      setLandscape(landRes);
    } catch (err: any) {
      setApiError(`Landscape generation failed: ${err.message}`);
    }
  };

  // Apply angles from result or GBest to 3D view
  const handleApplyOrientation = (targetTilt: number, targetAzimuth: number) => {
    setPanelTilt(targetTilt);
    setPanelAzimuth(targetAzimuth);
    handleEvaluate(targetTilt, targetAzimuth, solarParams);

    const elem = document.getElementById('solar-problem');
    if (elem) elem.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveExperiment = () => {
    if (!optimizationResult) return;
    const newExp: ExperimentRun = {
      id: `exp-${Date.now()}`,
      name: `Run #${experiments.length + 1} (w=${psoParams.inertia_weight.toFixed(2)}, N=${psoParams.num_particles})`,
      timestamp: new Date().toLocaleTimeString(),
      pso_params: { ...psoParams },
      solar_params: { ...solarParams },
      boundaries: { ...boundaries },
      best_tilt: optimizationResult.best_tilt,
      best_azimuth: optimizationResult.best_azimuth,
      best_energy: optimizationResult.best_energy_kwh_per_day,
      runtime_seconds: optimizationResult.runtime_seconds,
      iterations: optimizationResult.iterations_completed,
      convergence: optimizationResult.convergence_history.map((c) => ({
        iteration: c.iteration,
        energy: c.gbest_energy,
      })),
    };
    setExperiments([...experiments, newExp]);
  };

  const handleClearExperiments = () => {
    setExperiments([]);
  };

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* Sticky Navigation */}
      <Navbar backendHealthy={backendHealthy} />

      {/* Main Container with generous whitespace */}
      <div className="pt-16 max-w-5xl mx-auto px-4 sm:px-6 flex flex-col gap-20 pb-24">
        {/* Global Error Banner */}
        {apiError && (
          <div className="mt-4 border border-rose-300 bg-rose-50 p-4 rounded-md text-xs text-rose-900 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-700" />
              <span>{apiError}</span>
            </div>
            <button onClick={() => setApiError(null)} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        {/* 1. Hero Section */}
        <section id="hero">
          <HeroSection
            onExploreClick={() => {
              const el = document.getElementById('solar-problem');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
          />
        </section>

        {/* 2. Solar Panel Visualization */}
        <section id="solar-problem" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 02 / Solar Geometry
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Solar Panel Visualization
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Examine how panel tilt ($\beta$) and azimuth ($\gamma$) define the angle of incidence against astronomical clear-sky irradiance.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* 3D Visualization */}
            <div className="lg:col-span-7 w-full">
              <SolarPanel3D
                tilt={panelTilt}
                azimuth={panelAzimuth}
              />
            </div>

            {/* Controls */}
            <div className="lg:col-span-5 flex flex-col gap-5 border border-[#E5E5E5] p-5 rounded-md bg-white">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-sm font-semibold text-[#111111] flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#111111]" />
                  Orientation Controls
                </h3>
                <span className="text-[11px] text-[#888888]">Fixed Installation</span>
              </div>

              {/* Tilt Control */}
              <div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Tilt Angle (β)</span>
                  <span className="font-mono text-sm font-semibold text-[#111111]">
                    {panelTilt.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  step="0.5"
                  value={panelTilt}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setPanelTilt(val);
                    handleEvaluate(val, panelAzimuth, solarParams);
                  }}
                  className="w-full cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#888888] mt-1">
                  <span>0° (Flat Horizontal)</span>
                  <span>30°</span>
                  <span>60° (Steep)</span>
                </div>
              </div>

              {/* Azimuth Control */}
              <div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Azimuth Angle (γ)</span>
                  <span className="font-mono text-sm font-semibold text-[#111111]">
                    {panelAzimuth.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min="90"
                  max="270"
                  step="1"
                  value={panelAzimuth}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setPanelAzimuth(val);
                    handleEvaluate(panelTilt, val, solarParams);
                  }}
                  className="w-full cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#888888] mt-1">
                  <span>90° (East)</span>
                  <span className="font-medium text-[#111111]">180° (South)</span>
                  <span>270° (West)</span>
                </div>
              </div>

              {/* Modeled Energy Yield Readout */}
              <div className="bg-[#FAFAFA] rounded border border-[#E5E5E5] p-4 flex flex-col gap-2">
                <div className="flex justify-between items-center text-xs text-[#666666]">
                  <span>Modeled Daily Energy Generation:</span>
                  {isEvaluating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#111111]" />}
                </div>
                <div className="font-mono text-3xl font-semibold text-[#111111]">
                  {evaluation ? evaluation.energy_kwh_per_day.toFixed(4) : '2.3551'}
                  <span className="text-xs text-[#666666] font-normal ml-1">kWh/day</span>
                </div>
                <div className="text-[11px] text-[#888888] flex justify-between pt-1 border-t border-[#E5E5E5]">
                  <span>Mean Daylight Irradiance:</span>
                  <span className="font-mono text-[#111111]">
                    {evaluation ? `${evaluation.poa_global_mean_irradiance} W/m²` : '610.12 W/m²'}
                  </span>
                </div>
              </div>

              {/* Animate to Optimized Orientation Button */}
              {optimizationResult && (
                <button
                  onClick={() =>
                    handleApplyOrientation(
                      optimizationResult.best_tilt,
                      optimizationResult.best_azimuth
                    )
                  }
                  className="w-full py-2 bg-[#111111] text-white text-xs font-medium rounded hover:bg-[#333333] transition-colors"
                >
                  Animate to Optimized ({optimizationResult.best_tilt.toFixed(1)}° Tilt,{' '}
                  {optimizationResult.best_azimuth.toFixed(1)}° Az)
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 3. Understanding PSO */}
        <section id="understanding-pso" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 03 / Optimization Theory
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Understanding Particle Swarm Optimization
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Particle Swarm Optimization (PSO) iteratively updates particle velocity vectors toward individual memories (PBest) and swarm consensus (GBest).
            </p>
          </div>

          <PSOEquationExplainer />
        </section>

        {/* 4. Understanding the Fitness Function */}
        <section id="fitness-function" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 04 / Objective Evaluation
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Understanding the Fitness Function
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              How does PSO decide whether a solar panel orientation is good or bad?
            </p>
          </div>

          <FitnessFunctionExplainer
            solarParams={solarParams}
            optimizationResult={optimizationResult}
            onApplyOrientation={handleApplyOrientation}
          />
        </section>

        {/* 5. Live Simulation */}
        <section id="pso-simulation" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 05 / Swarm Kinematics
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Live Simulation Search Space
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Real-time playback of particles traversing the clear-sky energy fitness landscape. High-contrast scientific Viridis colormap represents modeled daily energy (Deep purple: lower generation → Bright yellow: peak clear-sky generation).
            </p>
          </div>

          {optimizationResult ? (
            <PSOSimulationView
              iterations={optimizationResult.iterations}
              landscape={landscape}
              boundaries={optimizationResult.boundaries || boundaries}
              onApplyOrientation={handleApplyOrientation}
              isOptimizing={isOptimizing}
            />
          ) : (
            <div className="border border-[#E5E5E5] rounded p-12 text-center text-xs text-[#666666]">
              Loading initial simulation...
            </div>
          )}
        </section>

        {/* 6. Experiment Controls */}
        <section id="experiment-lab" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 06 / Experimentation
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Experiment Controls
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Modify PSO algorithm hyperparameters, geographic site properties, and search boundaries. Click "Run Optimization" to execute the real Python optimizer.
            </p>
          </div>

          <ExperimentLab
            psoParams={psoParams}
            setPsoParams={setPsoParams}
            solarParams={solarParams}
            setSolarParams={setSolarParams}
            boundaries={boundaries}
            setBoundaries={setBoundaries}
            onRunOptimization={handleRunOptimization}
            onEvaluateOrientation={() => handleEvaluate(panelTilt, panelAzimuth, solarParams)}
            isOptimizing={isOptimizing}
            isEvaluating={isEvaluating}
            onRebuildLandscape={handleRebuildLandscape}
            isDirty={isDirty}
          />
        </section>

        {/* 7. Results */}
        <section id="results" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 07 / Results & Analytics
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Optimization Results & Convergence
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Calculated global best orientation, non-decreasing convergence history, and orientation comparison.
            </p>
          </div>

          <ResultsDashboard
            optimizationResult={optimizationResult}
            onApplyOrientation={handleApplyOrientation}
            experiments={experiments}
            onSaveExperiment={handleSaveExperiment}
            onClearExperiments={handleClearExperiments}
            isDirty={isDirty}
            isOptimizing={isOptimizing}
          />
        </section>

        {/* Minimal Academic Footer */}
        <footer className="pt-8 border-t border-[#E5E5E5] text-xs text-[#888888] flex flex-wrap items-center justify-between gap-4">
          <div>
            SolarSwarm Laboratory • Nature-Inspired Computing Assignment
          </div>
          <div className="font-mono text-[11px]">
            Engine: Python FastAPI + pvlib-python (Ineichen Clear-Sky Model)
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
