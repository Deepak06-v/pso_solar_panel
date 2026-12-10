import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Compass, RefreshCw, AlertCircle } from 'lucide-react';

import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { SolarPanel3D } from './components/SolarPanel3D';
import { PSOEquationExplainer } from './components/PSOEquationExplainer';
import { GAWorkflowExplainer } from './components/GAWorkflowExplainer';
import { FitnessFunctionExplainer } from './components/FitnessFunctionExplainer';
import { ComparativeWorkspace } from './components/ComparativeWorkspace';
import { PSOSimulationView } from './components/PSOSimulationView';
import { GASimulationView } from './components/GASimulationView';
import { SearchSpaceComparisonView } from './components/SearchSpaceComparisonView';
import { ComparativeAnalysis } from './components/ComparativeAnalysis';
import { ResultsDashboard } from './components/ResultsDashboard';
import { ReportExportSection } from './components/ReportExportSection';

import {
  SolarSystemParams,
  SearchBoundaries,
  PSOParams,
  GAParams,
  BenchmarkConfig,
  EvaluationResponse,
  OptimizationResponse,
  GAOptimizationResponse,
  CompareSingleResponse,
  CompareExperimentResponse,
  ReferenceSolution,
  LandscapeResponse,
  ExperimentRun,
} from './types';

import {
  defaultSolarParams,
  defaultBoundaries,
  defaultPSOParams,
  defaultGAParams,
  defaultBenchmarkConfig,
  checkBackendHealth,
  evaluateOrientation,
  runOptimization,
  runGAOptimization,
  runCompareSingle,
  runCompareExperiment,
  fetchLandscape,
  fetchReferenceSolution,
} from './services/api';

const STORAGE_KEY = 'solarswarm_comparative_experiments_v1';

export function App() {
  const [backendHealthy, setBackendHealthy] = useState<boolean>(false);

  // 3D Panel Interactive Orientation State
  const [panelTilt, setPanelTilt] = useState<number>(30.0);
  const [panelAzimuth, setPanelAzimuth] = useState<number>(180.0);

  // Shared Problem & Algorithm Parameters State
  const [solarParams, setSolarParams] = useState<SolarSystemParams>({ ...defaultSolarParams });
  const [boundaries, setBoundaries] = useState<SearchBoundaries>({ ...defaultBoundaries });
  const [psoParams, setPsoParams] = useState<PSOParams>({ ...defaultPSOParams });
  const [gaParams, setGaParams] = useState<GAParams>({ ...defaultGAParams });
  const [benchmarkConfig, setBenchmarkConfig] = useState<BenchmarkConfig>({ ...defaultBenchmarkConfig });

  // Evaluation, Optimization & Comparative Results State
  const [evaluation, setEvaluation] = useState<EvaluationResponse | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);

  const [optimizationResult, setOptimizationResult] = useState<OptimizationResponse | null>(null);
  const [gaResult, setGaResult] = useState<GAOptimizationResponse | null>(null);
  const [singleComparison, setSingleComparison] = useState<CompareSingleResponse | null>(null);
  const [experimentResult, setExperimentResult] = useState<CompareExperimentResponse | null>(null);
  const [referenceSolution, setReferenceSolution] = useState<ReferenceSolution | null>(null);
  const [landscape, setLandscape] = useState<LandscapeResponse | null>(null);

  const [activeTask, setActiveTask] = useState<'none' | 'pso' | 'ga' | 'both' | 'experiment'>('none');
  const [apiError, setApiError] = useState<string | null>(null);

  // Section UI Tab States
  const [algoTab, setAlgoTab] = useState<'pso' | 'ga'>('pso');
  const [simViewTab, setSimViewTab] = useState<'pso' | 'ga' | 'compare'>('pso');

  // Legacy single-PSO benchmark log & Saved Comparative Experiments (localStorage)
  const [experiments, setExperiments] = useState<ExperimentRun[]>([]);
  const [savedExperiments, setSavedExperiments] = useState<CompareExperimentResponse[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CompareExperimentResponse[]) : [];
    } catch {
      return [];
    }
  });

  // Race-condition & cancellation guards
  const requestSeqRef = useRef<number>(0);
  const abortCtrlRef = useRef<AbortController | null>(null);

  // Persist comparative experiments cleanly
  useEffect(() => {
    try {
      // Store compact metadata + stats + convergence without oversized full iteration traces if storage quota is tight
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedExperiments.slice(0, 10)));
    } catch (e) {
      console.warn('Could not persist comparative experiments to localStorage:', e);
    }
  }, [savedExperiments]);

  // Dirty check: compare active configuration against last executed comparative experiment or PSO run
  const isDirty = useMemo(() => {
    const ref = experimentResult || optimizationResult;
    if (!ref) return false;
    const p1 = psoParams;
    const p2 = ref.pso_params;
    const s1 = solarParams;
    const s2 = ref.solar_params;
    const b1 = boundaries;
    const b2 = ref.boundaries;

    const psoOrSolarChanged =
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
      b1.max_azimuth !== b2.max_azimuth;

    if (psoOrSolarChanged) return true;

    if (experimentResult) {
      const g1 = gaParams;
      const g2 = experimentResult.ga_params;
      if (
        g1.population_size !== g2.population_size ||
        g1.tournament_size !== g2.tournament_size ||
        g1.crossover_prob !== g2.crossover_prob ||
        g1.blx_alpha !== g2.blx_alpha ||
        g1.mutation_prob !== g2.mutation_prob ||
        g1.mutation_scale !== g2.mutation_scale ||
        g1.elitism_count !== g2.elitism_count ||
        benchmarkConfig.num_runs !== experimentResult.num_runs ||
        benchmarkConfig.evaluation_budget !== experimentResult.evaluation_budget ||
        benchmarkConfig.base_seed !== experimentResult.base_seed
      ) {
        return true;
      }
    }
    return false;
  }, [psoParams, gaParams, solarParams, boundaries, benchmarkConfig, optimizationResult, experimentResult]);

  // Initial load: health check, initial orientation evaluation, heatmap landscape, and initial single paired comparison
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
        setActiveTask('both');
        const cmpRes = await runCompareSingle(
          defaultPSOParams,
          defaultGAParams,
          defaultSolarParams,
          defaultBoundaries,
          defaultBenchmarkConfig.evaluation_budget,
          { tilt: panelTilt, azimuth: panelAzimuth }
        );
        if (mounted) {
          setSingleComparison(cmpRes);
          setOptimizationResult(cmpRes.pso_result);
          setGaResult(cmpRes.ga_result);
          setReferenceSolution(cmpRes.reference);
        }
      } catch (err) {
        console.warn('Initial paired comparison error:', err);
      } finally {
        if (mounted) setActiveTask('none');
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

  // Re-evaluate 3D orientation when sliders move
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

  const refreshSolarVisuals = async () => {
    try {
      const [landRes, refRes] = await Promise.all([
        fetchLandscape(solarParams, boundaries, 30),
        fetchReferenceSolution(solarParams, boundaries),
      ]);
      setLandscape(landRes);
      setReferenceSolution(refRes);
    } catch (err) {
      console.warn('Refresh solar visuals warning:', err);
    }
    handleEvaluate(panelTilt, panelAzimuth, solarParams);
  };

  // Run PSO independently
  const handleRunPSO = async () => {
    if (activeTask !== 'none') return;
    const seq = ++requestSeqRef.current;
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    try {
      setActiveTask('pso');
      setApiError(null);
      const res = await runOptimization(psoParams, solarParams, boundaries, {
        tilt: panelTilt,
        azimuth: panelAzimuth,
      });
      if (seq !== requestSeqRef.current) return;
      setOptimizationResult(res);
      setSimViewTab('pso');
      await refreshSolarVisuals();
    } catch (err: any) {
      if (err.name !== 'AbortError' && seq === requestSeqRef.current) {
        setApiError(err.message || 'PSO optimization failed.');
      }
    } finally {
      if (seq === requestSeqRef.current) setActiveTask('none');
    }
  };

  // Run GA independently
  const handleRunGA = async () => {
    if (activeTask !== 'none') return;
    const seq = ++requestSeqRef.current;
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    try {
      setActiveTask('ga');
      setApiError(null);
      const res = await runGAOptimization(
        { ...gaParams, max_evaluations: benchmarkConfig.evaluation_budget },
        solarParams,
        boundaries,
        { tilt: panelTilt, azimuth: panelAzimuth },
        ctrl.signal
      );
      if (seq !== requestSeqRef.current) return;
      setGaResult(res);
      setSimViewTab('ga');
      await refreshSolarVisuals();
    } catch (err: any) {
      if (err.name !== 'AbortError' && seq === requestSeqRef.current) {
        setApiError(err.message || 'GA optimization failed.');
      }
    } finally {
      if (seq === requestSeqRef.current) setActiveTask('none');
    }
  };

  // Run Both (Single 1v1 Paired Comparison)
  const handleRunBothSingle = async () => {
    if (activeTask !== 'none') return;
    const seq = ++requestSeqRef.current;
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    try {
      setActiveTask('both');
      setApiError(null);
      const cmp = await runCompareSingle(
        psoParams,
        { ...gaParams, max_evaluations: benchmarkConfig.evaluation_budget },
        solarParams,
        boundaries,
        benchmarkConfig.evaluation_budget,
        { tilt: panelTilt, azimuth: panelAzimuth },
        ctrl.signal
      );
      if (seq !== requestSeqRef.current) return;
      setSingleComparison(cmp);
      setOptimizationResult(cmp.pso_result);
      setGaResult(cmp.ga_result);
      setReferenceSolution(cmp.reference);
      setSimViewTab('compare');

      try {
        const landRes = await fetchLandscape(solarParams, boundaries, 30);
        if (seq === requestSeqRef.current) setLandscape(landRes);
      } catch (e) {
        console.warn('Landscape refresh warning:', e);
      }
      handleEvaluate(panelTilt, panelAzimuth, solarParams);
    } catch (err: any) {
      if (err.name !== 'AbortError' && seq === requestSeqRef.current) {
        setApiError(err.message || 'Paired comparison failed.');
      }
    } finally {
      if (seq === requestSeqRef.current) setActiveTask('none');
    }
  };

  // Run Full 30-Run Comparative Experiment
  const handleRunComparativeExperiment = async () => {
    if (activeTask !== 'none') return;
    const seq = ++requestSeqRef.current;
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    try {
      setActiveTask('experiment');
      setApiError(null);
      const exp = await runCompareExperiment(
        psoParams,
        { ...gaParams, max_evaluations: benchmarkConfig.evaluation_budget },
        solarParams,
        boundaries,
        benchmarkConfig,
        ctrl.signal
      );
      if (seq !== requestSeqRef.current) return;
      setExperimentResult(exp);
      setOptimizationResult(exp.representative_pso);
      setGaResult(exp.representative_ga);
      setReferenceSolution(exp.reference);
      setSavedExperiments((prev) => [exp, ...prev]);

      try {
        const landRes = await fetchLandscape(solarParams, boundaries, 30);
        if (seq === requestSeqRef.current) setLandscape(landRes);
      } catch (e) {
        console.warn('Landscape refresh warning:', e);
      }
      handleEvaluate(panelTilt, panelAzimuth, solarParams);
    } catch (err: any) {
      if (err.name !== 'AbortError' && seq === requestSeqRef.current) {
        setApiError(err.message || 'Comparative experiment failed.');
      }
    } finally {
      if (seq === requestSeqRef.current) setActiveTask('none');
    }
  };

  const handleCancelActiveTask = () => {
    if (abortCtrlRef.current) {
      abortCtrlRef.current.abort();
      abortCtrlRef.current = null;
    }
    requestSeqRef.current++;
    setActiveTask('none');
  };

  const handleResetExperiment = () => {
    handleCancelActiveTask();
    setExperimentResult(null);
    setSingleComparison(null);
    setOptimizationResult(null);
    setGaResult(null);
    setApiError(null);
  };

  const handleRebuildLandscape = async () => {
    try {
      const [landRes, refRes] = await Promise.all([
        fetchLandscape(solarParams, boundaries, 30),
        fetchReferenceSolution(solarParams, boundaries),
      ]);
      setLandscape(landRes);
      setReferenceSolution(refRes);
    } catch (err: any) {
      setApiError(`Landscape generation failed: ${err.message}`);
    }
  };

  const handleApplyOrientation = (targetTilt: number, targetAzimuth: number) => {
    setPanelTilt(targetTilt);
    setPanelAzimuth(targetAzimuth);
    handleEvaluate(targetTilt, targetAzimuth, solarParams);
    const elem = document.getElementById('solar-problem');
    if (elem) elem.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSaveLegacyRun = () => {
    if (!optimizationResult) return;
    const newExp: ExperimentRun = {
      id: `exp-${Date.now()}`,
      name: `PSO #${experiments.length + 1} (w=${psoParams.inertia_weight.toFixed(2)}, N=${psoParams.num_particles})`,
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

  // Derive Overview Best Currently Available Solution strictly from real completed outputs
  const bestAvailableSolution = useMemo(() => {
    if (experimentResult) {
      const pBest = experimentResult.pso_stats.best_fitness;
      const gBest = experimentResult.ga_stats.best_fitness;
      if (pBest >= gBest) {
        return {
          source: 'PSO Best (30-Run)',
          energy: pBest,
          tilt: experimentResult.pso_stats.best_tilt,
          azimuth: experimentResult.pso_stats.best_azimuth,
        };
      }
      return {
        source: 'GA Best (30-Run)',
        energy: gBest,
        tilt: experimentResult.ga_stats.best_tilt,
        azimuth: experimentResult.ga_stats.best_azimuth,
      };
    }
    if (optimizationResult && gaResult) {
      return optimizationResult.best_energy_kwh_per_day >= gaResult.best_energy_kwh_per_day
        ? {
            source: 'PSO (Single Run)',
            energy: optimizationResult.best_energy_kwh_per_day,
            tilt: optimizationResult.best_tilt,
            azimuth: optimizationResult.best_azimuth,
          }
        : {
            source: 'GA (Single Run)',
            energy: gaResult.best_energy_kwh_per_day,
            tilt: gaResult.best_tilt,
            azimuth: gaResult.best_azimuth,
          };
    }
    if (optimizationResult) {
      return {
        source: 'PSO',
        energy: optimizationResult.best_energy_kwh_per_day,
        tilt: optimizationResult.best_tilt,
        azimuth: optimizationResult.best_azimuth,
      };
    }
    if (gaResult) {
      return {
        source: 'GA',
        energy: gaResult.best_energy_kwh_per_day,
        tilt: gaResult.best_tilt,
        azimuth: gaResult.best_azimuth,
      };
    }
    return null;
  }, [experimentResult, optimizationResult, gaResult]);

  const comparisonStatus: 'Pending' | 'Running' | 'Synchronized' | 'Outdated' =
    activeTask !== 'none'
      ? 'Running'
      : isDirty
      ? 'Outdated'
      : experimentResult || singleComparison
      ? 'Synchronized'
      : 'Pending';

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <Navbar backendHealthy={backendHealthy} />

      <div className="pt-16 max-w-5xl mx-auto px-4 sm:px-6 flex flex-col gap-20 pb-24">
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

        {/* SECTION A: Overview Dashboard & Hero */}
        <section id="hero">
          <HeroSection
            onExploreClick={() => {
              document.getElementById('solar-problem')?.scrollIntoView({ behavior: 'smooth' });
            }}
            onCompareClick={() => {
              document.getElementById('comparative-workspace')?.scrollIntoView({ behavior: 'smooth' });
            }}
            benchmarkConfig={benchmarkConfig}
            boundaries={boundaries}
            bestAvailableSolution={bestAvailableSolution}
            comparisonStatus={comparisonStatus}
          />
        </section>

        {/* SECTION B (Geometry): 3D Solar Panel Visualization */}
        <section id="solar-problem" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 02 / Common Solar Optimization Problem
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Interactive 3D Solar Panel Orientation
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Both PSO and GA optimize the same decision vector X = [θ, φ] (panel tilt and azimuth) to maximize modeled clear-sky average daily energy E_day.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 w-full">
              <SolarPanel3D tilt={panelTilt} azimuth={panelAzimuth} />
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5 border border-[#E5E5E5] p-5 rounded-md bg-white">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5E5E5]">
                <h3 className="text-sm font-semibold text-[#111111] flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#111111]" />
                  Orientation Controls
                </h3>
                <span className="text-[11px] text-[#888888]">Fixed Installation</span>
              </div>

              <div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Tilt Angle (θ / β)</span>
                  <span className="font-mono text-sm font-semibold text-[#111111]">
                    {panelTilt.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={boundaries.min_tilt}
                  max={boundaries.max_tilt}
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
                  <span>{boundaries.min_tilt}°</span>
                  <span>{((boundaries.min_tilt + boundaries.max_tilt) / 2).toFixed(0)}°</span>
                  <span>{boundaries.max_tilt}°</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Azimuth Angle (φ / γ)</span>
                  <span className="font-mono text-sm font-semibold text-[#111111]">
                    {panelAzimuth.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={boundaries.min_azimuth}
                  max={boundaries.max_azimuth}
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
                  <span>{boundaries.min_azimuth}°</span>
                  <span className="font-medium text-[#111111]">180° (South)</span>
                  <span>{boundaries.max_azimuth}°</span>
                </div>
              </div>

              <div className="bg-[#FAFAFA] rounded border border-[#E5E5E5] p-4 flex flex-col gap-2">
                <div className="flex justify-between items-center text-xs text-[#666666]">
                  <span>Modeled Daily Energy Generation:</span>
                  {isEvaluating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#111111]" />}
                </div>
                <div className="font-mono text-3xl font-semibold text-[#111111]">
                  {evaluation ? evaluation.energy_kwh_per_day.toFixed(4) : '—'}
                  <span className="text-xs text-[#666666] font-normal ml-1">kWh/day</span>
                </div>
                <div className="text-[11px] text-[#888888] flex justify-between pt-1 border-t border-[#E5E5E5]">
                  <span>Mean Daylight Irradiance:</span>
                  <span className="font-mono text-[#111111]">
                    {evaluation ? `${evaluation.poa_global_mean_irradiance} W/m²` : '—'}
                  </span>
                </div>
              </div>

              {bestAvailableSolution && (
                <button
                  onClick={() =>
                    handleApplyOrientation(bestAvailableSolution.tilt, bestAvailableSolution.azimuth)
                  }
                  className="w-full py-2 bg-[#111111] text-white text-xs font-medium rounded hover:bg-[#333333] transition-colors"
                >
                  Animate to {bestAvailableSolution.source} ({bestAvailableSolution.tilt.toFixed(1)}°,{' '}
                  {bestAvailableSolution.azimuth.toFixed(1)}°)
                </button>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 3: Understanding Both Algorithms (PSO & GA) */}
        <section id="understanding-algorithms" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
                Section 03 / Nature-Inspired Methodologies
              </div>
              <h2 className="text-2xl font-semibold text-[#111111]">
                Understanding PSO and Genetic Algorithm
              </h2>
              <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
                Compare swarm-based velocity updates (PSO) with evolutionary selection, blend crossover, and Gaussian mutation (GA).
              </p>
            </div>

            <div className="flex items-center border border-[#E5E5E5] rounded p-0.5 text-xs">
              <button
                onClick={() => setAlgoTab('pso')}
                className={`px-3 py-1.5 rounded font-medium transition-colors ${
                  algoTab === 'pso' ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                Algorithm 1: PSO
              </button>
              <button
                onClick={() => setAlgoTab('ga')}
                className={`px-3 py-1.5 rounded font-medium transition-colors ${
                  algoTab === 'ga' ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                Algorithm 2: GA
              </button>
            </div>
          </div>

          {algoTab === 'pso' ? <PSOEquationExplainer /> : <GAWorkflowExplainer />}
        </section>

        {/* SECTION 4: Shared Fitness Function Explanation */}
        <section id="fitness-function" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 04 / Identical Objective Function
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Understanding the Fitness Function
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              How does PSO and GA evaluate whether a solar panel orientation is good or bad?
            </p>
          </div>

          <FitnessFunctionExplainer
            solarParams={solarParams}
            optimizationResult={optimizationResult}
            onApplyOrientation={handleApplyOrientation}
          />
        </section>

        {/* SECTION B & C: Comparative Algorithm Workspace & Configuration */}
        <section id="comparative-workspace" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 05 / Comparative Experiment Laboratory
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Comparative Algorithm Workspace (PSO vs. GA)
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-3xl leading-relaxed">
              Execute PSO and GA independently, run a paired 1v1 simulation, or conduct the full {benchmarkConfig.num_runs}-run comparative experiment under identical solar parameters and an equal {benchmarkConfig.evaluation_budget}-evaluation budget.
            </p>
          </div>

          <ComparativeWorkspace
            psoParams={psoParams}
            setPsoParams={setPsoParams}
            gaParams={gaParams}
            setGaParams={setGaParams}
            solarParams={solarParams}
            setSolarParams={setSolarParams}
            boundaries={boundaries}
            setBoundaries={setBoundaries}
            benchmarkConfig={benchmarkConfig}
            setBenchmarkConfig={setBenchmarkConfig}
            psoResult={optimizationResult}
            gaResult={gaResult}
            experimentResult={experimentResult}
            referenceSolution={referenceSolution}
            activeTask={activeTask}
            isEvaluating={isEvaluating}
            isDirty={isDirty}
            onRunPSO={handleRunPSO}
            onRunGA={handleRunGA}
            onRunBothSingle={handleRunBothSingle}
            onRunComparativeExperiment={handleRunComparativeExperiment}
            onResetExperiment={handleResetExperiment}
            onCancelActiveTask={handleCancelActiveTask}
            onEvaluateOrientation={() => handleEvaluate(panelTilt, panelAzimuth, solarParams)}
            onRebuildLandscape={handleRebuildLandscape}
          />
        </section>

        {/* SECTION D & H: Live Optimization Visualization & Search-Space Comparison */}
        <section id="pso-simulation" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
                Section 06 / Live Search-Space Playback
              </div>
              <h2 className="text-2xl font-semibold text-[#111111]">
                Live Optimization &amp; Search-Space Comparison
              </h2>
              <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
                Observe authentic recorded PSO particle kinematics, GA evolutionary generations, and combined exploration trajectories over the Viridis clear-sky energy landscape.
              </p>
            </div>

            <div className="flex items-center border border-[#E5E5E5] rounded p-0.5 text-xs">
              <button
                onClick={() => setSimViewTab('pso')}
                className={`px-3 py-1.5 rounded font-medium transition-colors ${
                  simViewTab === 'pso' ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                PSO Swarm
              </button>
              <button
                onClick={() => setSimViewTab('ga')}
                className={`px-3 py-1.5 rounded font-medium transition-colors ${
                  simViewTab === 'ga' ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                GA Population
              </button>
              <button
                onClick={() => setSimViewTab('compare')}
                className={`px-3 py-1.5 rounded font-medium transition-colors ${
                  simViewTab === 'compare' ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
                }`}
              >
                PSO vs. GA Overlay
              </button>
            </div>
          </div>

          {simViewTab === 'pso' && (
            optimizationResult ? (
              <PSOSimulationView
                iterations={optimizationResult.iterations}
                landscape={landscape}
                boundaries={optimizationResult.boundaries || boundaries}
                onApplyOrientation={handleApplyOrientation}
                isOptimizing={activeTask === 'pso' || activeTask === 'both' || activeTask === 'experiment'}
              />
            ) : (
              <div className="border border-[#E5E5E5] rounded p-12 text-center text-xs text-[#666666]">
                Run PSO above to inspect particle trajectories.
              </div>
            )
          )}

          {simViewTab === 'ga' && (
            gaResult ? (
              <GASimulationView
                generations={gaResult.generations}
                landscape={landscape}
                boundaries={gaResult.boundaries || boundaries}
                reference={referenceSolution}
                onApplyOrientation={handleApplyOrientation}
                isOptimizing={activeTask === 'ga' || activeTask === 'both' || activeTask === 'experiment'}
              />
            ) : (
              <div className="border border-[#E5E5E5] rounded p-12 text-center text-xs text-[#666666]">
                Run GA above to inspect evolutionary chromosome playback.
              </div>
            )
          )}

          {simViewTab === 'compare' && (
            <SearchSpaceComparisonView
              psoResult={optimizationResult}
              gaResult={gaResult}
              landscape={landscape}
              boundaries={optimizationResult?.boundaries || boundaries}
              reference={referenceSolution}
            />
          )}
        </section>

        {/* SECTION E, F, G, I: Comparative Analysis, Stats & Winner Justification */}
        <section id="comparative-analysis" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 07 / Scientific Evaluation &amp; Inference
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Comparative Convergence, Statistics &amp; Winner Analysis
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-3xl leading-relaxed">
              Fair evaluation-aligned convergence profiles, 10-metric comparison table, non-parametric Mann–Whitney U hypothesis testing, distribution box plots, and objective trade-off conclusions.
            </p>
          </div>

          <ComparativeAnalysis
            experimentResult={experimentResult}
            singleComparison={singleComparison}
            isExecutingExperiment={activeTask === 'experiment'}
            onRunExperimentClick={handleRunComparativeExperiment}
          />
        </section>

        {/* Preserved Detailed Single-Run PSO Telemetry (Collapsible / Accessible) */}
        <section id="results" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 08 / Detailed Single-Run PSO Telemetry
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              PSO Individual Run Inspection
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Full parameter verification, baseline orientation gain, and saved individual PSO parameter benchmarks.
            </p>
          </div>

          <ResultsDashboard
            optimizationResult={optimizationResult}
            onApplyOrientation={handleApplyOrientation}
            experiments={experiments}
            onSaveExperiment={handleSaveLegacyRun}
            onClearExperiments={() => setExperiments([])}
            isDirty={isDirty}
            isOptimizing={activeTask === 'pso' || activeTask === 'both'}
          />
        </section>

        {/* SECTION 9 & 10: Academic Export, Report Summary & Experiment Archive */}
        <section id="export-report" className="flex flex-col gap-6 scroll-mt-24 pt-4 border-t border-[#E5E5E5]">
          <div>
            <div className="text-xs uppercase tracking-widest font-mono text-[#888888] mb-1">
              Section 09 / Reporting &amp; Reproducibility
            </div>
            <h2 className="text-2xl font-semibold text-[#111111]">
              Experiment Archive, Exports &amp; Report Summary
            </h2>
            <p className="text-sm text-[#666666] mt-1 max-w-2xl leading-relaxed">
              Export raw comparative CSV/JSON datasets, copy an auto-populated Markdown report for your academic submission, and revisit archived experiments.
            </p>
          </div>

          <ReportExportSection
            currentExperiment={experimentResult}
            savedExperiments={savedExperiments}
            onSelectSavedExperiment={(exp) => {
              setExperimentResult(exp);
              setOptimizationResult(exp.representative_pso);
              setGaResult(exp.representative_ga);
              setReferenceSolution(exp.reference);
              setSolarParams({ ...exp.solar_params });
              setBoundaries({ ...exp.boundaries });
              setPsoParams({ ...exp.pso_params });
              setGaParams({ ...exp.ga_params });
            }}
            onClearSavedExperiments={() => setSavedExperiments([])}
          />
        </section>

        <footer className="pt-8 border-t border-[#E5E5E5] text-xs text-[#888888] flex flex-wrap items-center justify-between gap-4">
          <div>
            SolarSwarm Comparative Laboratory • Nature-Inspired Computing (PSO vs. GA)
          </div>
          <div className="font-mono text-[11px]">
            Engine: Python FastAPI + pvlib-python (Ineichen Clear-Sky) + SciPy Mann–Whitney U
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
