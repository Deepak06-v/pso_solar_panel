import React, { useState } from 'react';
import {
  Play,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  Dices,
  Info,
  Layers,
  GitCompare,
  BarChart3,
  Square,
} from 'lucide-react';
import {
  PSOParams,
  GAParams,
  SolarSystemParams,
  SearchBoundaries,
  BenchmarkConfig,
  OptimizationResponse,
  GAOptimizationResponse,
  CompareExperimentResponse,
  ReferenceSolution,
} from '../types';
import {
  defaultPSOParams,
  defaultGAParams,
  defaultSolarParams,
  defaultBoundaries,
  defaultBenchmarkConfig,
} from '../services/api';

interface ComparativeWorkspaceProps {
  psoParams: PSOParams;
  setPsoParams: React.Dispatch<React.SetStateAction<PSOParams>>;
  gaParams: GAParams;
  setGaParams: React.Dispatch<React.SetStateAction<GAParams>>;
  solarParams: SolarSystemParams;
  setSolarParams: React.Dispatch<React.SetStateAction<SolarSystemParams>>;
  boundaries: SearchBoundaries;
  setBoundaries: React.Dispatch<React.SetStateAction<SearchBoundaries>>;
  benchmarkConfig: BenchmarkConfig;
  setBenchmarkConfig: React.Dispatch<React.SetStateAction<BenchmarkConfig>>;
  psoResult: OptimizationResponse | null;
  gaResult: GAOptimizationResponse | null;
  experimentResult: CompareExperimentResponse | null;
  referenceSolution: ReferenceSolution | null;
  activeTask: 'none' | 'pso' | 'ga' | 'both' | 'experiment';
  isEvaluating: boolean;
  isDirty: boolean;
  onRunPSO: () => void;
  onRunGA: () => void;
  onRunBothSingle: () => void;
  onRunComparativeExperiment: () => void;
  onResetExperiment: () => void;
  onCancelActiveTask: () => void;
  onEvaluateOrientation: () => void;
  onRebuildLandscape: () => void;
}

export const ComparativeWorkspace: React.FC<ComparativeWorkspaceProps> = ({
  psoParams,
  setPsoParams,
  gaParams,
  setGaParams,
  solarParams,
  setSolarParams,
  boundaries,
  setBoundaries,
  benchmarkConfig,
  setBenchmarkConfig,
  psoResult,
  gaResult,
  experimentResult,
  referenceSolution,
  activeTask,
  isEvaluating,
  isDirty,
  onRunPSO,
  onRunGA,
  onRunBothSingle,
  onRunComparativeExperiment,
  onResetExperiment,
  onCancelActiveTask,
  onEvaluateOrientation,
  onRebuildLandscape,
}) => {
  const [activeTab, setActiveTab] = useState<'pso' | 'ga' | 'benchmark' | 'solar' | 'bounds'>('pso');
  const [validationError, setValidationError] = useState<string | null>(null);

  const isBusy = activeTask !== 'none';

  const validateBounds = (): boolean => {
    if (boundaries.min_tilt >= boundaries.max_tilt) {
      setValidationError('Minimum tilt must be strictly less than maximum tilt.');
      return false;
    }
    if (boundaries.min_azimuth >= boundaries.max_azimuth) {
      setValidationError('Minimum azimuth must be strictly less than maximum azimuth.');
      return false;
    }
    if (benchmarkConfig.evaluation_budget < Math.max(psoParams.num_particles, gaParams.population_size)) {
      setValidationError('Evaluation budget must be at least max(PSO swarm size, GA population size).');
      return false;
    }
    setValidationError(null);
    return true;
  };

  const handleResetAll = () => {
    setPsoParams({ ...defaultPSOParams });
    setGaParams({ ...defaultGAParams });
    setSolarParams({ ...defaultSolarParams });
    setBoundaries({ ...defaultBoundaries });
    setBenchmarkConfig({ ...defaultBenchmarkConfig });
    setValidationError(null);
    onResetExperiment();
  };

  const psoBestProgress =
    psoResult && referenceSolution && referenceSolution.energy_kwh_per_day > 0
      ? Math.min(100, (psoResult.best_energy_kwh_per_day / referenceSolution.energy_kwh_per_day) * 100)
      : psoResult
      ? 100
      : 0;

  const gaBestProgress =
    gaResult && referenceSolution && referenceSolution.energy_kwh_per_day > 0
      ? Math.min(100, (gaResult.best_energy_kwh_per_day / referenceSolution.energy_kwh_per_day) * 100)
      : gaResult
      ? 100
      : 0;

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Action Toolbar */}
      <div className="border border-[#E5E5E5] rounded-md p-4 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => validateBounds() && onRunPSO()}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#111111] bg-white text-[#111111] text-xs font-medium hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            {activeTask === 'pso' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>Run PSO</span>
          </button>

          <button
            onClick={() => validateBounds() && onRunGA()}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#111111] bg-white text-[#111111] text-xs font-medium hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            {activeTask === 'ga' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>Run GA</span>
          </button>

          <button
            onClick={() => validateBounds() && onRunBothSingle()}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#E5E5E5] bg-white text-[#111111] text-xs font-medium hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            {activeTask === 'both' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <GitCompare className="w-3.5 h-3.5" />}
            <span>Run Both (1v1 Paired)</span>
          </button>

          <button
            onClick={() => validateBounds() && onRunComparativeExperiment()}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] disabled:opacity-40 transition-colors"
          >
            {activeTask === 'experiment' ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Running {benchmarkConfig.num_runs} Paired Runs...</span>
              </>
            ) : (
              <>
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Run {benchmarkConfig.num_runs}-Run Comparative Experiment</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isBusy && (
            <button
              onClick={onCancelActiveTask}
              className="flex items-center gap-1.5 px-3 py-2 rounded border border-rose-300 bg-rose-50 text-rose-800 text-xs font-medium hover:bg-rose-100 transition-colors"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Cancel</span>
            </button>
          )}
          <button
            onClick={handleResetAll}
            disabled={isBusy}
            className="flex items-center gap-1.5 px-3 py-2 rounded border border-[#E5E5E5] bg-white text-[#555555] text-xs hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Experiment</span>
          </button>
        </div>
      </div>

      {/* Modified Inputs Warning Banner */}
      {isDirty && !isBusy && (
        <div className="border border-neutral-300 bg-neutral-50 px-4 py-2.5 rounded text-xs text-[#111111] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#111111] shrink-0" />
            <span>
              Parameters or solar inputs changed since the last execution. Re-run an algorithm or the comparative experiment so outputs reflect current values.
            </span>
          </div>
          <button
            onClick={() => validateBounds() && onRunComparativeExperiment()}
            className="text-xs font-semibold underline hover:text-black"
          >
            Run {benchmarkConfig.num_runs}-Run Experiment Now →
          </button>
        </div>
      )}

      {validationError && (
        <div className="border border-rose-300 bg-rose-50 rounded p-3 text-xs text-rose-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Side-by-Side Algorithm Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT PANEL: PARTICLE SWARM OPTIMIZATION */}
        <div className="border border-[#E5E5E5] rounded-md p-5 bg-white flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
                  Algorithm 01 • Swarm Intelligence
                </div>
                <h3 className="text-base font-semibold text-[#111111]">
                  Particle Swarm Optimization (PSO)
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                  activeTask === 'pso' || activeTask === 'both' || activeTask === 'experiment'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : psoResult
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-neutral-100 text-[#666666] border-[#E5E5E5]'
                }`}
              >
                {activeTask === 'pso' || activeTask === 'both' || activeTask === 'experiment'
                  ? 'Executing...'
                  : psoResult
                  ? 'Completed'
                  : 'Ready'}
              </span>
            </div>

            <p className="text-xs text-[#666666] mt-3 leading-relaxed">
              Particles fly continuously through tilt–azimuth space guided by inertia (w={psoParams.inertia_weight}), personal best memory (c₁={psoParams.c1}), and swarm global best (c₂={psoParams.c2}).
            </p>

            {/* Current Config Tags */}
            <div className="flex flex-wrap gap-1.5 mt-3 font-mono text-[11px] text-[#444444]">
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">N={psoParams.num_particles}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">Iter={psoParams.num_iterations}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">w={psoParams.inertia_weight}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">c₁={psoParams.c1}, c₂={psoParams.c2}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">Seed={psoParams.random_seed ?? 42}</span>
            </div>
          </div>

          {/* Live Readout Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E5E5E5]">
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Energy</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {psoResult ? `${psoResult.best_energy_kwh_per_day.toFixed(4)}` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">kWh/day</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Tilt</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {psoResult ? `${psoResult.best_tilt.toFixed(2)}°` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">degrees</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Azimuth</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {psoResult ? `${psoResult.best_azimuth.toFixed(2)}°` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">degrees</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Evaluations</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {psoResult ? psoResult.total_evaluations ?? psoResult.num_particles * (psoResult.iterations_completed + 1) : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">
                {psoResult ? `${psoResult.iterations_completed} iters (${psoResult.runtime_seconds.toFixed(3)}s)` : `Budget ${benchmarkConfig.evaluation_budget}`}
              </div>
            </div>
          </div>

          {/* Convergence Progress */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-[#666666]">
              <span>Attainment vs. 1° Grid Reference</span>
              <span>{psoResult ? `${psoBestProgress.toFixed(2)}%` : '0%'}</span>
            </div>
            <div className="w-full h-1.5 bg-neutral-100 rounded overflow-hidden border border-[#E5E5E5]">
              <div
                className="h-full bg-[#2563EB] transition-all duration-300"
                style={{ width: `${psoBestProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: GENETIC ALGORITHM */}
        <div className="border border-[#E5E5E5] rounded-md p-5 bg-white flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
                  Algorithm 02 • Evolutionary Computation
                </div>
                <h3 className="text-base font-semibold text-[#111111]">
                  Genetic Algorithm (GA)
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                  activeTask === 'ga' || activeTask === 'both' || activeTask === 'experiment'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : gaResult
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-neutral-100 text-[#666666] border-[#E5E5E5]'
                }`}
              >
                {activeTask === 'ga' || activeTask === 'both' || activeTask === 'experiment'
                  ? 'Executing...'
                  : gaResult
                  ? 'Completed'
                  : 'Ready'}
              </span>
            </div>

            <p className="text-xs text-[#666666] mt-3 leading-relaxed">
              Real-valued chromosomes [θ, φ] evolve across generations via k={gaParams.tournament_size} tournament selection, BLX-α crossover (p={gaParams.crossover_prob}), Gaussian mutation (p={gaParams.mutation_prob}), and elitism.
            </p>

            {/* Current Config Tags */}
            <div className="flex flex-wrap gap-1.5 mt-3 font-mono text-[11px] text-[#444444]">
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">Pop={gaParams.population_size}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">k={gaParams.tournament_size}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">BLX-α={gaParams.blx_alpha}</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">Mut={gaParams.mutation_prob}/gene</span>
              <span className="px-2 py-0.5 bg-[#FAFAFA] border border-[#E5E5E5] rounded">Elite={gaParams.elitism_count}</span>
            </div>
          </div>

          {/* Live Readout Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E5E5E5]">
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Energy</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {gaResult ? `${gaResult.best_energy_kwh_per_day.toFixed(4)}` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">kWh/day</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Tilt</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {gaResult ? `${gaResult.best_tilt.toFixed(2)}°` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">degrees</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Best Azimuth</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {gaResult ? `${gaResult.best_azimuth.toFixed(2)}°` : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">degrees</div>
            </div>
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] p-2.5 rounded">
              <div className="text-[10px] text-[#888888] font-mono">Evaluations</div>
              <div className="font-mono text-sm font-semibold text-[#111111]">
                {gaResult ? gaResult.total_evaluations : '—'}
              </div>
              <div className="text-[10px] text-[#666666]">
                {gaResult ? `${gaResult.generations_completed} gens (${gaResult.runtime_seconds.toFixed(3)}s)` : `Budget ${benchmarkConfig.evaluation_budget}`}
              </div>
            </div>
          </div>

          {/* Convergence Progress */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-[#666666]">
              <span>Attainment vs. 1° Grid Reference</span>
              <span>{gaResult ? `${gaBestProgress.toFixed(2)}%` : '0%'}</span>
            </div>
            <div className="w-full h-1.5 bg-neutral-100 rounded overflow-hidden border border-[#E5E5E5]">
              <div
                className="h-full bg-[#059669] transition-all duration-300"
                style={{ width: `${gaBestProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Multi-Run Benchmark Quick Status Strip */}
      {experimentResult && (
        <div className="border border-[#111111] bg-[#FAFAFA] px-4 py-3 rounded-md flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#111111]" />
            <span className="font-semibold text-[#111111]">
              Latest Comparative Benchmark ({experimentResult.experiment_id}):
            </span>
            <span className="font-mono text-[#444444]">
              {experimentResult.num_runs} paired runs × {experimentResult.evaluation_budget} evals
            </span>
          </div>
          <div className="font-mono text-[#111111]">
            PSO Mean: <strong>{experimentResult.pso_stats.mean_best_fitness.toFixed(4)}</strong> vs GA Mean:{' '}
            <strong>{experimentResult.ga_stats.mean_best_fitness.toFixed(4)}</strong> kWh/day (p={experimentResult.mann_whitney.p_value.toFixed(4)})
          </div>
        </div>
      )}

      {/* Configuration Tabs */}
      <div className="border border-[#E5E5E5] rounded-md bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#FAFAFA] border-b border-[#E5E5E5]">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: 'pso', label: '1. PSO Hyperparameters' },
              { id: 'ga', label: '2. GA Hyperparameters' },
              { id: 'benchmark', label: '3. Experiment Budget & Runs' },
              { id: 'solar', label: '4. Solar Site & Panel' },
              { id: 'bounds', label: '5. Search Boundaries' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#111111] text-white'
                    : 'text-[#666666] hover:text-[#111111] hover:bg-neutral-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={onEvaluateOrientation}
            disabled={isEvaluating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E5E5E5] bg-white text-xs text-[#111111] hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isEvaluating ? 'animate-spin' : ''}`} />
            <span>Evaluate 3D Orientation</span>
          </button>
        </div>

        <div className="p-6">
          {/* TAB 1: PSO PARAMS */}
          {activeTab === 'pso' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Swarm Size (Particles)</span>
                  <input
                    type="number"
                    min="5"
                    max="80"
                    value={psoParams.num_particles}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(80, parseInt(e.target.value) || 5));
                      setPsoParams({ ...psoParams, num_particles: val });
                    }}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="5"
                  max="80"
                  step="1"
                  value={psoParams.num_particles}
                  onChange={(e) => setPsoParams({ ...psoParams, num_particles: parseInt(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Default: 20 particles.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Iterations (Single Run)</span>
                  <input
                    type="number"
                    min="5"
                    max="150"
                    value={psoParams.num_iterations}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(150, parseInt(e.target.value) || 5));
                      setPsoParams({ ...psoParams, num_iterations: val });
                    }}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="5"
                  max="120"
                  step="5"
                  value={psoParams.num_iterations}
                  onChange={(e) => setPsoParams({ ...psoParams, num_iterations: parseInt(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">
                  20 + (20 × 50) = 1,020 total evaluations.
                </span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Inertia Weight (w)</span>
                  <input
                    type="number"
                    step="0.02"
                    min="0.1"
                    max="1.5"
                    value={psoParams.inertia_weight}
                    onChange={(e) => setPsoParams({ ...psoParams, inertia_weight: parseFloat(e.target.value) || 0.72 })}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.3"
                  step="0.02"
                  value={psoParams.inertia_weight}
                  onChange={(e) => setPsoParams({ ...psoParams, inertia_weight: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Default: 0.72 velocity momentum.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Cognitive Coefficient (c₁)</span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.0"
                    max="3.5"
                    value={psoParams.c1}
                    onChange={(e) => setPsoParams({ ...psoParams, c1: parseFloat(e.target.value) || 1.49 })}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="3.0"
                  step="0.05"
                  value={psoParams.c1}
                  onChange={(e) => setPsoParams({ ...psoParams, c1: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Attraction to personal best (PBest).</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Social Coefficient (c₂)</span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.0"
                    max="3.5"
                    value={psoParams.c2}
                    onChange={(e) => setPsoParams({ ...psoParams, c2: parseFloat(e.target.value) || 1.49 })}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="3.0"
                  step="0.05"
                  value={psoParams.c2}
                  onChange={(e) => setPsoParams({ ...psoParams, c2: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Attraction to global best (GBest).</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA] flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-medium text-[#111111]">Velocity Clamp</span>
                    <span className="font-mono text-xs">{(psoParams.velocity_limit_factor * 100).toFixed(0)}% span</span>
                  </div>
                  <input
                    type="range"
                    min="0.05"
                    max="0.50"
                    step="0.05"
                    value={psoParams.velocity_limit_factor}
                    onChange={(e) => setPsoParams({ ...psoParams, velocity_limit_factor: parseFloat(e.target.value) })}
                    className="w-full mt-2"
                  />
                </div>
                <div className="mt-3 pt-2 border-t border-[#E5E5E5] flex items-center justify-between text-xs">
                  <span className="text-[#666666]">Single-Run Seed:</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={psoParams.random_seed ?? 42}
                      onChange={(e) => setPsoParams({ ...psoParams, random_seed: parseInt(e.target.value) || 0 })}
                      className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setPsoParams({ ...psoParams, random_seed: Math.floor(Math.random() * 10000) })}
                      className="p-1 border border-[#E5E5E5] rounded bg-white hover:bg-neutral-100"
                      title="Randomize Seed"
                    >
                      <Dices className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GA PARAMS */}
          {activeTab === 'ga' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Population Size</span>
                  <input
                    type="number"
                    min="6"
                    max="80"
                    value={gaParams.population_size}
                    onChange={(e) => setGaParams({ ...gaParams, population_size: Math.max(6, Math.min(80, parseInt(e.target.value) || 20)) })}
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right font-semibold"
                  />
                </div>
                <input
                  type="range"
                  min="6"
                  max="80"
                  step="2"
                  value={gaParams.population_size}
                  onChange={(e) => setGaParams({ ...gaParams, population_size: parseInt(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Default: 20 chromosomes per generation.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Tournament Size (k)</span>
                  <span className="font-mono text-xs font-semibold">k = {gaParams.tournament_size}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="8"
                  step="1"
                  value={gaParams.tournament_size}
                  onChange={(e) => setGaParams({ ...gaParams, tournament_size: parseInt(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Controls parent selection pressure (default k=3).</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Crossover Prob (BLX-α)</span>
                  <span className="font-mono text-xs font-semibold">{gaParams.crossover_prob.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={gaParams.crossover_prob}
                  onChange={(e) => setGaParams({ ...gaParams, crossover_prob: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Blend factor α = {gaParams.blx_alpha.toFixed(2)}.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Mutation Prob (per gene)</span>
                  <span className="font-mono text-xs font-semibold">{gaParams.mutation_prob.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.5"
                  step="0.02"
                  value={gaParams.mutation_prob}
                  onChange={(e) => setGaParams({ ...gaParams, mutation_prob: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Probability of Gaussian perturbation per angle.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Mutation Scale (σ)</span>
                  <span className="font-mono text-xs font-semibold">{(gaParams.mutation_scale * 100).toFixed(1)}% span</span>
                </div>
                <input
                  type="range"
                  min="0.01"
                  max="0.25"
                  step="0.01"
                  value={gaParams.mutation_scale}
                  onChange={(e) => setGaParams({ ...gaParams, mutation_scale: parseFloat(e.target.value) })}
                  className="w-full mt-2"
                />
                <span className="text-[11px] text-[#666666] block mt-1">Default: 5% of each dimension&apos;s span.</span>
              </div>

              <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA] flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-medium text-[#111111]">Elitism Count</span>
                    <span className="font-mono text-xs font-semibold">{gaParams.elitism_count} indiv.</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="4"
                    step="1"
                    value={gaParams.elitism_count}
                    onChange={(e) => setGaParams({ ...gaParams, elitism_count: parseInt(e.target.value) })}
                    className="w-full mt-2"
                  />
                </div>
                <div className="mt-3 pt-2 border-t border-[#E5E5E5] flex items-center justify-between text-xs">
                  <span className="text-[#666666]">Single-Run Seed:</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={gaParams.random_seed ?? 42}
                      onChange={(e) => setGaParams({ ...gaParams, random_seed: parseInt(e.target.value) || 0 })}
                      className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs font-mono text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setGaParams({ ...gaParams, random_seed: Math.floor(Math.random() * 10000) })}
                      className="p-1 border border-[#E5E5E5] rounded bg-white hover:bg-neutral-100"
                      title="Randomize GA Seed"
                    >
                      <Dices className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: BENCHMARK PROTOCOL */}
          {activeTab === 'benchmark' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] font-medium text-[#111111] block">Independent Runs (N)</label>
                  <input
                    type="number"
                    min="2"
                    max="50"
                    value={benchmarkConfig.num_runs}
                    onChange={(e) =>
                      setBenchmarkConfig({
                        ...benchmarkConfig,
                        num_runs: Math.max(2, Math.min(50, parseInt(e.target.value) || 30)),
                      })
                    }
                    className="w-full mt-1.5 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                  <span className="text-[10px] text-[#666666] block mt-1">Default: 30 paired runs per algorithm.</span>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] font-medium text-[#111111] block">Equal Evaluation Budget</label>
                  <input
                    type="number"
                    min="40"
                    max="5000"
                    step="20"
                    value={benchmarkConfig.evaluation_budget}
                    onChange={(e) => {
                      const val = Math.max(40, Math.min(5000, parseInt(e.target.value) || 1020));
                      setBenchmarkConfig({ ...benchmarkConfig, evaluation_budget: val });
                      setGaParams({ ...gaParams, max_evaluations: val });
                    }}
                    className="w-full mt-1.5 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                  <span className="text-[10px] text-[#666666] block mt-1">Default: 1,020 (20 + 20×50 PSO evals).</span>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] font-medium text-[#111111] block">Base Seed (Schedule Start)</label>
                  <input
                    type="number"
                    value={benchmarkConfig.base_seed}
                    onChange={(e) =>
                      setBenchmarkConfig({ ...benchmarkConfig, base_seed: parseInt(e.target.value) || 42 })
                    }
                    className="w-full mt-1.5 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                  <span className="text-[10px] text-[#666666] block mt-1">
                    Seeds: {benchmarkConfig.base_seed} .. {benchmarkConfig.base_seed + benchmarkConfig.num_runs - 1}
                  </span>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] font-medium text-[#111111] block">Success Gap Threshold (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.05"
                    max="10"
                    value={benchmarkConfig.success_threshold_pct}
                    onChange={(e) =>
                      setBenchmarkConfig({
                        ...benchmarkConfig,
                        success_threshold_pct: Math.max(0.05, parseFloat(e.target.value) || 1.0),
                      })
                    }
                    className="w-full mt-1.5 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                  <span className="text-[10px] text-[#666666] block mt-1">Success if Gap ≤ threshold vs. 1° ref.</span>
                </div>
              </div>

              <div className="text-xs text-[#666666] bg-[#FAFAFA] border border-[#E5E5E5] rounded p-3">
                <strong>Fairness Guarantee:</strong> Both PSO and GA execute on identical solar geometry, identical tilt/azimuth constraints, the same seed schedule, and an explicit evaluation counter capped strictly at <strong>{benchmarkConfig.evaluation_budget} evaluations</strong> per run.
              </div>
            </div>
          )}

          {/* TAB 4: SOLAR MODEL PARAMS */}
          {activeTab === 'solar' && (
            <div>
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-[#E5E5E5]">
                <span className="text-xs text-[#666666]">Shared Photovoltaic Site &amp; Astronomical Clear-Sky Parameters</span>
                <button
                  type="button"
                  onClick={onRebuildLandscape}
                  className="text-xs text-[#111111] hover:underline font-medium"
                >
                  Recompute Fitness Heatmap
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Latitude (°N)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={solarParams.latitude}
                    onChange={(e) => setSolarParams({ ...solarParams, latitude: parseFloat(e.target.value) || 0 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Longitude (°E)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={solarParams.longitude}
                    onChange={(e) => setSolarParams({ ...solarParams, longitude: parseFloat(e.target.value) || 0 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Altitude (m)</label>
                  <input
                    type="number"
                    value={solarParams.altitude}
                    onChange={(e) => setSolarParams({ ...solarParams, altitude: parseFloat(e.target.value) || 0 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Timezone</label>
                  <input
                    type="text"
                    value={solarParams.timezone}
                    onChange={(e) => setSolarParams({ ...solarParams, timezone: e.target.value })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Panel Area (m²)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    value={solarParams.panel_area_m2}
                    onChange={(e) => setSolarParams({ ...solarParams, panel_area_m2: parseFloat(e.target.value) || 1.6 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">PV Efficiency (%)</label>
                  <input
                    type="number"
                    step="1"
                    min="5"
                    max="40"
                    value={Math.round(solarParams.panel_efficiency * 100)}
                    onChange={(e) => setSolarParams({ ...solarParams, panel_efficiency: (parseFloat(e.target.value) || 20) / 100 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Ground Albedo</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.0"
                    max="0.9"
                    value={solarParams.ground_albedo}
                    onChange={(e) => setSolarParams({ ...solarParams, ground_albedo: parseFloat(e.target.value) || 0.2 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Linke Turbidity</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1.0"
                    max="8.0"
                    value={solarParams.linke_turbidity}
                    onChange={(e) => setSolarParams({ ...solarParams, linke_turbidity: parseFloat(e.target.value) || 3.0 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Model Year</label>
                  <input
                    type="number"
                    value={solarParams.model_year}
                    onChange={(e) => setSolarParams({ ...solarParams, model_year: parseInt(e.target.value) || 2025 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
                <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
                  <label className="text-[11px] text-[#666666]">Interval (min)</label>
                  <input
                    type="number"
                    step="5"
                    min="5"
                    max="60"
                    value={solarParams.timestep_minutes}
                    onChange={(e) => setSolarParams({ ...solarParams, timestep_minutes: parseInt(e.target.value) || 15 })}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: BOUNDARIES */}
          {activeTab === 'bounds' && (
            <div>
              <div className="mb-4 pb-3 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#111111]">Shared Domain Presets</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setBoundaries({ min_tilt: 0, max_tilt: 60, min_azimuth: 90, max_azimuth: 270 })}
                    className="px-2.5 py-1 text-xs rounded border border-[#E5E5E5] hover:bg-neutral-100"
                  >
                    Standard [0°–60° / 90°–270°]
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoundaries({ min_tilt: 30, max_tilt: 40, min_azimuth: 220, max_azimuth: 250 })}
                    className="px-2.5 py-1 text-xs rounded border border-[#111111] bg-neutral-50 hover:bg-neutral-100 font-medium"
                  >
                    Restricted Southwest [30°–40° / 220°–250°]
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoundaries({ min_tilt: 20, max_tilt: 50, min_azimuth: 150, max_azimuth: 210 })}
                    className="px-2.5 py-1 text-xs rounded border border-[#E5E5E5] hover:bg-neutral-100"
                  >
                    Focused South [20°–50° / 150°–210°]
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <span className="text-xs font-semibold text-[#111111] block mb-3">Tilt Search Range (degrees)</span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#666666]">Min Tilt</label>
                      <input
                        type="number"
                        min="0"
                        max="80"
                        value={boundaries.min_tilt}
                        onChange={(e) => {
                          const v = e.target.value === '' ? 0 : parseFloat(e.target.value);
                          if (!isNaN(v)) setBoundaries((prev) => ({ ...prev, min_tilt: v }));
                        }}
                        className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#666666]">Max Tilt</label>
                      <input
                        type="number"
                        min="10"
                        max="90"
                        value={boundaries.max_tilt}
                        onChange={(e) => {
                          const v = e.target.value === '' ? 60 : parseFloat(e.target.value);
                          if (!isNaN(v)) setBoundaries((prev) => ({ ...prev, max_tilt: v }));
                        }}
                        className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
                  <span className="text-xs font-semibold text-[#111111] block mb-3">Azimuth Search Range (degrees, 180° = S)</span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[#666666]">Min Azimuth</label>
                      <input
                        type="number"
                        min="0"
                        max="350"
                        value={boundaries.min_azimuth}
                        onChange={(e) => {
                          const v = e.target.value === '' ? 90 : parseFloat(e.target.value);
                          if (!isNaN(v)) setBoundaries((prev) => ({ ...prev, min_azimuth: v }));
                        }}
                        className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-[#666666]">Max Azimuth</label>
                      <input
                        type="number"
                        min="10"
                        max="360"
                        value={boundaries.max_azimuth}
                        onChange={(e) => {
                          const v = e.target.value === '' ? 270 : parseFloat(e.target.value);
                          if (!isNaN(v)) setBoundaries((prev) => ({ ...prev, max_azimuth: v }));
                        }}
                        className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
