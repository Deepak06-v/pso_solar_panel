import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
  BarChart,
  Bar,
} from 'recharts';
import { Award, Scale, Clock, TrendingUp, AlertCircle } from 'lucide-react';
import {
  CompareExperimentResponse,
  CompareSingleResponse,
} from '../types';

interface ComparativeAnalysisProps {
  experimentResult: CompareExperimentResponse | null;
  singleComparison: CompareSingleResponse | null;
  isExecutingExperiment: boolean;
  onRunExperimentClick: () => void;
}

interface BoxPlotProps {
  title: string;
  unit: string;
  psoValues: number[];
  gaValues: number[];
  decimals?: number;
}

const BoxPlotComparison: React.FC<BoxPlotProps> = ({
  title,
  unit,
  psoValues,
  gaValues,
  decimals = 4,
}) => {
  const stats = useMemo(() => {
    const compute = (vals: number[]) => {
      const sorted = [...vals].sort((a, b) => a - b);
      const n = sorted.length;
      if (n === 0) return { min: 0, q1: 0, median: 0, q3: 0, max: 0, mean: 0 };
      const q = (p: number) => {
        const pos = (n - 1) * p;
        const base = Math.floor(pos);
        const rest = pos - base;
        return sorted[base + 1] !== undefined
          ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
          : sorted[base];
      };
      const mean = vals.reduce((s, v) => s + v, 0) / n;
      return {
        min: sorted[0],
        q1: q(0.25),
        median: q(0.5),
        q3: q(0.75),
        max: sorted[n - 1],
        mean,
      };
    };
    const p = compute(psoValues);
    const g = compute(gaValues);
    const allMin = Math.min(p.min, g.min);
    const allMax = Math.max(p.max, g.max);
    const pad = Math.max(1e-5, (allMax - allMin) * 0.15);
    return { p, g, lo: allMin - pad, hi: allMax + pad };
  }, [psoValues, gaValues]);

  const scaleX = (v: number) => {
    const span = Math.max(1e-9, stats.hi - stats.lo);
    return 70 + ((v - stats.lo) / span) * 320;
  };

  const renderBox = (
    label: string,
    yCenter: number,
    s: { min: number; q1: number; median: number; q3: number; max: number; mean: number },
    color: string,
    fillTint: string,
    vals: number[]
  ) => {
    const xMin = scaleX(s.min);
    const xQ1 = scaleX(s.q1);
    const xMed = scaleX(s.median);
    const xQ3 = scaleX(s.q3);
    const xMax = scaleX(s.max);
    const xMean = scaleX(s.mean);

    return (
      <g>
        <text x="12" y={yCenter + 4} fill="#111111" fontSize="11" fontWeight="600" fontFamily="DM Sans">
          {label}
        </text>
        {/* Whiskers */}
        <line x1={xMin} y1={yCenter} x2={xQ1} y2={yCenter} stroke={color} strokeWidth="1.5" />
        <line x1={xQ3} y1={yCenter} x2={xMax} y2={yCenter} stroke={color} strokeWidth="1.5" />
        <line x1={xMin} y1={yCenter - 8} x2={xMin} y2={yCenter + 8} stroke={color} strokeWidth="1.5" />
        <line x1={xMax} y1={yCenter - 8} x2={xMax} y2={yCenter + 8} stroke={color} strokeWidth="1.5" />

        {/* IQR Box */}
        <rect
          x={xQ1}
          y={yCenter - 12}
          width={Math.max(2, xQ3 - xQ1)}
          height={24}
          fill={fillTint}
          stroke={color}
          strokeWidth="1.8"
          rx="2"
        />

        {/* Median line */}
        <line x1={xMed} y1={yCenter - 12} x2={xMed} y2={yCenter + 12} stroke="#111111" strokeWidth="2.5" />

        {/* Mean diamond */}
        <polygon
          points={`${xMean},${yCenter - 4} ${xMean + 4},${yCenter} ${xMean},${yCenter + 4} ${xMean - 4},${yCenter}`}
          fill="#111111"
        />

        {/* Jittered data points */}
        {vals.map((v, idx) => {
          const jitterY = yCenter + ((idx % 5) - 2) * 3.5;
          return <circle key={idx} cx={scaleX(v)} cy={jitterY} r="2" fill={color} opacity="0.5" />;
        })}
      </g>
    );
  };

  return (
    <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
      <div className="flex justify-between items-center mb-2">
        <h5 className="text-xs font-semibold text-[#111111]">{title}</h5>
        <span className="text-[11px] font-mono text-[#666666]">{unit}</span>
      </div>

      <svg viewBox="0 0 420 140" className="w-full h-auto">
        <line x1="70" y1="110" x2="390" y2="110" stroke="#E5E5E5" strokeWidth="1" />
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const val = stats.lo + frac * (stats.hi - stats.lo);
          const x = 70 + frac * 320;
          return (
            <g key={frac}>
              <line x1={x} y1="18" x2={x} y2="110" stroke="#F5F5F5" strokeWidth="1" />
              <text x={x} y="124" textAnchor="middle" fill="#888888" fontSize="9" fontFamily="IBM Plex Mono">
                {val.toFixed(decimals)}
              </text>
            </g>
          );
        })}
        {renderBox('PSO', 42, stats.p, '#2563EB', 'rgba(37,99,235,0.16)', psoValues)}
        {renderBox('GA', 82, stats.g, '#059669', 'rgba(5,150,105,0.16)', gaValues)}
      </svg>

      <div className="flex justify-between text-[10px] font-mono text-[#666666] pt-2 border-t border-[#E5E5E5]">
        <span>PSO Med: {stats.p.median.toFixed(decimals)} | IQR: {(stats.p.q3 - stats.p.q1).toFixed(decimals)}</span>
        <span>GA Med: {stats.g.median.toFixed(decimals)} | IQR: {(stats.g.q3 - stats.g.q1).toFixed(decimals)}</span>
      </div>
    </div>
  );
};

export const ComparativeAnalysis: React.FC<ComparativeAnalysisProps> = ({
  experimentResult,
  singleComparison,
  isExecutingExperiment,
  onRunExperimentClick,
}) => {
  const [chartMode, setChartMode] = useState<'mean' | 'best' | 'single'>('mean');
  const [showBands, setShowBands] = useState<boolean>(true);
  const [activeSubTab, setActiveSubTab] = useState<'convergence' | 'metrics' | 'stats' | 'conclusion'>('convergence');

  // Build aligned single-run convergence series if only singleComparison exists or user toggles 'single'
  const singleConvergenceData = useMemo(() => {
    if (!singleComparison) return [];
    const pHist = singleComparison.pso_result.convergence_history;
    const gHist = singleComparison.ga_result.convergence_history;

    const evalSet = new Set<number>();
    pHist.forEach((p) => evalSet.add(p.evaluations ?? p.iteration * singleComparison.pso_result.num_particles));
    gHist.forEach((g) => evalSet.add(g.evaluations ?? 0));
    const sortedEvals = Array.from(evalSet).sort((a, b) => a - b);

    const lookup = (pts: { ev: number; val: number }[], target: number) => {
      let best = pts[0]?.val ?? 0;
      for (const pt of pts) {
        if (pt.ev <= target) best = pt.val;
        else break;
      }
      return best;
    };

    const pPts = pHist.map((p) => ({
      ev: p.evaluations ?? (p.iteration + 1) * singleComparison.pso_result.num_particles,
      val: p.gbest_energy,
    }));
    const gPts = gHist.map((g) => ({
      ev: g.evaluations ?? 0,
      val: g.best_energy,
    }));

    return sortedEvals.map((ev) => ({
      evaluations: ev,
      pso_energy: lookup(pPts, ev),
      ga_energy: lookup(gPts, ev),
    }));
  }, [singleComparison]);

  if (!experimentResult && !singleComparison) {
    return (
      <div className="border border-[#E5E5E5] rounded-md p-10 text-center bg-white flex flex-col items-center gap-3">
        {isExecutingExperiment ? (
          <>
            <div className="w-7 h-7 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
            <h4 className="text-sm font-semibold text-[#111111]">
              Running Multi-Run Comparative Experiment...
            </h4>
            <p className="text-xs text-[#666666] max-w-md">
              Executing independent PSO and GA runs under equal evaluation budgets and calculating Mann–Whitney U statistics.
            </p>
          </>
        ) : (
          <>
            <AlertCircle className="w-6 h-6 text-[#666666]" />
            <h4 className="text-sm font-semibold text-[#111111]">
              No Comparative Benchmark Executed Yet
            </h4>
            <p className="text-xs text-[#666666] max-w-lg">
              Click <strong>&quot;Run 30-Run Comparative Experiment&quot;</strong> in the workspace above to execute PSO and GA under identical conditions and generate real convergence curves, metrics tables, Mann–Whitney U statistics, and winner analysis.
            </p>
            <button
              onClick={onRunExperimentClick}
              className="mt-2 px-4 py-2 bg-[#111111] text-white text-xs font-medium rounded hover:bg-[#333333]"
            >
              Run Comparative Experiment Now
            </button>
          </>
        )}
      </div>
    );
  }

  const refEnergy = experimentResult?.reference.energy_kwh_per_day ?? singleComparison?.reference.energy_kwh_per_day;
  const pStats = experimentResult?.pso_stats;
  const gStats = experimentResult?.ga_stats;

  // Per-run table/chart dataset
  const perRunData = experimentResult
    ? experimentResult.pso_runs.map((pr, idx) => ({
        run: pr.run_index,
        seed: pr.seed,
        pso_energy: pr.best_energy,
        ga_energy: experimentResult.ga_runs[idx]?.best_energy ?? 0,
        pso_time: pr.runtime_seconds,
        ga_time: experimentResult.ga_runs[idx]?.runtime_seconds ?? 0,
      }))
    : [];

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E5E5E5] pb-3">
        {[
          { id: 'convergence', label: '1. Convergence Comparison' },
          { id: 'metrics', label: '2. Performance Metrics Table' },
          { id: 'stats', label: '3. Statistical Analysis & Box Plots' },
          { id: 'conclusion', label: '4. Winner & Trade-Off Analysis' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveSubTab(t.id as any)}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeSubTab === t.id
                ? 'bg-[#111111] text-white'
                : 'text-[#666666] hover:text-[#111111] hover:bg-neutral-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION E: CONVERGENCE COMPARISON */}
      {activeSubTab === 'convergence' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5]">
            <div>
              <h3 className="text-base font-semibold text-[#111111]">
                PSO vs GA – Convergence Analysis
              </h3>
              <p className="text-xs text-[#666666]">
                Best-so-far modeled energy (kWh/day) plotted against equal cumulative fitness evaluations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {experimentResult && (
                <>
                  <button
                    onClick={() => setChartMode('mean')}
                    className={`px-2.5 py-1 text-xs rounded border ${
                      chartMode === 'mean' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#555555] border-[#E5E5E5]'
                    }`}
                  >
                    {experimentResult.num_runs}-Run Mean
                  </button>
                  <button
                    onClick={() => setChartMode('best')}
                    className={`px-2.5 py-1 text-xs rounded border ${
                      chartMode === 'best' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#555555] border-[#E5E5E5]'
                    }`}
                  >
                    Best Run
                  </button>
                </>
              )}
              {singleComparison && (
                <button
                  onClick={() => setChartMode('single')}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    chartMode === 'single' ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#555555] border-[#E5E5E5]'
                  }`}
                >
                  Single 1v1 Run
                </button>
              )}
              {chartMode === 'mean' && experimentResult && (
                <button
                  onClick={() => setShowBands(!showBands)}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    showBands ? 'bg-neutral-100 text-[#111111] border-[#111111]' : 'bg-white text-[#666666] border-[#E5E5E5]'
                  }`}
                >
                  Min–Max Range
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'single' || !experimentResult ? (
                <ComposedChart data={singleConvergenceData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis
                    dataKey="evaluations"
                    stroke="#666666"
                    fontSize={11}
                    label={{ value: 'Cumulative Fitness Evaluations', position: 'insideBottom', offset: -10, fill: '#666666', fontSize: 11 }}
                  />
                  <YAxis
                    stroke="#666666"
                    fontSize={11}
                    domain={['auto', 'auto']}
                    label={{ value: 'Best Modeled Energy (kWh/day)', angle: -90, position: 'insideLeft', offset: 5, fill: '#666666', fontSize: 11 }}
                  />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E5E5', fontSize: '12px' }} />
                  <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  {refEnergy && (
                    <ReferenceLine
                      y={refEnergy}
                      stroke="#D97706"
                      strokeDasharray="4 4"
                      label={{ value: `1° Ref (${refEnergy.toFixed(4)})`, position: 'right', fill: '#D97706', fontSize: 10 }}
                    />
                  )}
                  <Line type="stepAfter" dataKey="pso_energy" name="PSO Best-So-Far" stroke="#2563EB" strokeWidth={2.2} dot={false} />
                  <Line type="stepAfter" dataKey="ga_energy" name="GA Best-So-Far" stroke="#059669" strokeWidth={2.2} dot={false} />
                </ComposedChart>
              ) : (
                <ComposedChart
                  data={experimentResult.aggregated_convergence.map((pt) => ({
                    ...pt,
                    pso_band: [pt.pso_min, pt.pso_max],
                    ga_band: [pt.ga_min, pt.ga_max],
                  }))}
                  margin={{ top: 10, right: 20, left: 10, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                  <XAxis
                    dataKey="evaluations"
                    stroke="#666666"
                    fontSize={11}
                    label={{ value: 'Cumulative Fitness Evaluations', position: 'insideBottom', offset: -10, fill: '#666666', fontSize: 11 }}
                  />
                  <YAxis
                    stroke="#666666"
                    fontSize={11}
                    domain={['auto', 'auto']}
                    label={{ value: 'Best-So-Far Energy (kWh/day)', angle: -90, position: 'insideLeft', offset: 5, fill: '#666666', fontSize: 11 }}
                  />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E5E5', fontSize: '12px' }} />
                  <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px' }} />
                  {refEnergy && (
                    <ReferenceLine
                      y={refEnergy}
                      stroke="#D97706"
                      strokeDasharray="4 4"
                      label={{ value: `1° Grid Ref (${refEnergy.toFixed(4)})`, position: 'insideTopRight', fill: '#B45309', fontSize: 10 }}
                    />
                  )}
                  {chartMode === 'mean' && showBands && (
                    <>
                      <Area type="monotone" dataKey="pso_band" name="PSO Min–Max Range" stroke="none" fill="rgba(37, 99, 235, 0.12)" />
                      <Area type="monotone" dataKey="ga_band" name="GA Min–Max Range" stroke="none" fill="rgba(5, 150, 105, 0.12)" />
                    </>
                  )}
                  <Line
                    type="monotone"
                    dataKey={chartMode === 'mean' ? 'pso_mean' : 'pso_best_run'}
                    name={chartMode === 'mean' ? `PSO Mean (${experimentResult.num_runs} Runs)` : 'PSO Best Run'}
                    stroke="#2563EB"
                    strokeWidth={2.4}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey={chartMode === 'mean' ? 'ga_mean' : 'ga_best_run'}
                    name={chartMode === 'mean' ? `GA Mean (${experimentResult.num_runs} Runs)` : 'GA Best Run'}
                    stroke="#059669"
                    strokeWidth={2.4}
                    dot={false}
                  />
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* SECTION F: PERFORMANCE METRICS COMPARISON TABLE */}
      {activeSubTab === 'metrics' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-5">
          {!experimentResult ? (
            <div className="text-xs text-[#666666] py-6 text-center">
              Execute the {30}-Run Comparative Experiment to populate the full multi-run comparative metrics table.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div>
                  <h3 className="text-base font-semibold text-[#111111]">
                    Comparative Performance Metrics ({experimentResult.num_runs} Independent Runs)
                  </h3>
                  <p className="text-xs text-[#666666]">
                    Reference Baseline: {experimentResult.reference.label} ={' '}
                    <span className="font-mono font-semibold text-[#111111]">
                      {experimentResult.reference.energy_kwh_per_day.toFixed(4)} kWh/day
                    </span>{' '}
                    at [{experimentResult.reference.tilt}°, {experimentResult.reference.azimuth}°] ({experimentResult.reference.grid_points_evaluated.toLocaleString()} points).
                  </p>
                </div>
                <span className="font-mono text-xs text-[#666666]">
                  Budget: {experimentResult.evaluation_budget} evals/run
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAFAFA] border-y border-[#E5E5E5] text-[#666666]">
                      <th className="py-2.5 px-4 font-semibold">Evaluation Metric</th>
                      <th className="py-2.5 px-4 font-semibold text-[#2563EB]">Particle Swarm Optimization (PSO)</th>
                      <th className="py-2.5 px-4 font-semibold text-[#059669]">Genetic Algorithm (GA)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5] font-mono">
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Best Fitness (Max Energy)</td>
                      <td className="py-2.5 px-4">{pStats!.best_fitness.toFixed(4)} kWh/day</td>
                      <td className="py-2.5 px-4">{gStats!.best_fitness.toFixed(4)} kWh/day</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Mean Best Fitness</td>
                      <td className="py-2.5 px-4">{pStats!.mean_best_fitness.toFixed(4)} kWh/day</td>
                      <td className="py-2.5 px-4">{gStats!.mean_best_fitness.toFixed(4)} kWh/day</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Median Best Fitness</td>
                      <td className="py-2.5 px-4">{pStats!.median_best_fitness.toFixed(4)} kWh/day</td>
                      <td className="py-2.5 px-4">{gStats!.median_best_fitness.toFixed(4)} kWh/day</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Worst Best Fitness (Min)</td>
                      <td className="py-2.5 px-4">{pStats!.worst_best_fitness.toFixed(4)} kWh/day</td>
                      <td className="py-2.5 px-4">{gStats!.worst_best_fitness.toFixed(4)} kWh/day</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Standard Deviation (Fitness)</td>
                      <td className="py-2.5 px-4">{pStats!.std_dev.toFixed(6)} kWh/day</td>
                      <td className="py-2.5 px-4">{gStats!.std_dev.toFixed(6)} kWh/day</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Mean Execution Time</td>
                      <td className="py-2.5 px-4">{pStats!.mean_execution_time.toFixed(4)} s</td>
                      <td className="py-2.5 px-4">{gStats!.mean_execution_time.toFixed(4)} s</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Best Tilt Angle (θ*)</td>
                      <td className="py-2.5 px-4">{pStats!.best_tilt.toFixed(2)}°</td>
                      <td className="py-2.5 px-4">{gStats!.best_tilt.toFixed(2)}°</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Best Azimuth Angle (φ*)</td>
                      <td className="py-2.5 px-4">{pStats!.best_azimuth.toFixed(2)}°</td>
                      <td className="py-2.5 px-4">{gStats!.best_azimuth.toFixed(2)}°</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">Mean Optimization Gap</td>
                      <td className="py-2.5 px-4">{pStats!.mean_optimization_gap_pct.toFixed(4)}%</td>
                      <td className="py-2.5 px-4">{gStats!.mean_optimization_gap_pct.toFixed(4)}%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-4 font-sans font-medium text-[#111111]">
                        Success Rate (Gap ≤ {experimentResult.success_threshold_pct}%)
                      </td>
                      <td className="py-2.5 px-4 font-semibold">{pStats!.success_rate_pct.toFixed(1)}%</td>
                      <td className="py-2.5 px-4 font-semibold">{gStats!.success_rate_pct.toFixed(1)}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* SECTION G: STATISTICAL ANALYSIS */}
      {activeSubTab === 'stats' && (
        <div className="flex flex-col gap-6">
          {!experimentResult ? (
            <div className="border border-[#E5E5E5] rounded-md p-8 bg-white text-center text-xs text-[#666666]">
              Run the 30-Run Comparative Experiment to compute box plots, IQR distributions, and the Mann–Whitney U hypothesis test.
            </div>
          ) : (
            <>
              {/* Box Plots */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <BoxPlotComparison
                  title="Distribution of Final Best Fitness Across Independent Runs"
                  unit="kWh/day"
                  psoValues={pStats!.all_fitness_values}
                  gaValues={gStats!.all_fitness_values}
                  decimals={4}
                />
                <BoxPlotComparison
                  title="Distribution of Execution Runtimes Across Independent Runs"
                  unit="seconds"
                  psoValues={pStats!.all_runtime_values}
                  gaValues={gStats!.all_runtime_values}
                  decimals={3}
                />
              </div>

              {/* Quartiles & Mann-Whitney U Test */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Descriptive Stats Summary */}
                <div className="lg:col-span-6 border border-[#E5E5E5] rounded-md p-5 bg-white">
                  <h4 className="text-sm font-semibold text-[#111111] mb-3">
                    Descriptive Distribution Metrics
                  </h4>
                  <table className="w-full text-xs text-left font-mono">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] text-[#666666] font-sans">
                        <th className="py-1.5">Statistic</th>
                        <th className="py-1.5 text-[#2563EB]">PSO</th>
                        <th className="py-1.5 text-[#059669]">GA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E5]">
                      <tr><td className="py-1.5 font-sans text-[#444444]">Mean</td><td>{pStats!.mean_best_fitness.toFixed(4)}</td><td>{gStats!.mean_best_fitness.toFixed(4)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Median</td><td>{pStats!.median_best_fitness.toFixed(4)}</td><td>{gStats!.median_best_fitness.toFixed(4)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Std Dev</td><td>{pStats!.std_dev.toFixed(6)}</td><td>{gStats!.std_dev.toFixed(6)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Q1 (25th %ile)</td><td>{pStats!.q1.toFixed(4)}</td><td>{gStats!.q1.toFixed(4)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Q3 (75th %ile)</td><td>{pStats!.q3.toFixed(4)}</td><td>{gStats!.q3.toFixed(4)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Interquartile Range (IQR)</td><td>{pStats!.iqr.toFixed(6)}</td><td>{gStats!.iqr.toFixed(6)}</td></tr>
                      <tr><td className="py-1.5 font-sans text-[#444444]">Min – Max</td><td>{pStats!.worst_best_fitness.toFixed(4)} – {pStats!.best_fitness.toFixed(4)}</td><td>{gStats!.worst_best_fitness.toFixed(4)} – {gStats!.best_fitness.toFixed(4)}</td></tr>
                    </tbody>
                  </table>
                </div>

                {/* Mann-Whitney U Test Card */}
                <div className="lg:col-span-6 border border-[#E5E5E5] rounded-md p-5 bg-[#FAFAFA] flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h4 className="text-sm font-semibold text-[#111111]">
                        Two-Sample Mann–Whitney U Test
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                          experimentResult.mann_whitney.is_significant
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-white text-[#555555] border-[#E5E5E5]'
                        }`}
                      >
                        {experimentResult.mann_whitney.is_significant
                          ? 'Statistically Significant'
                          : 'No Significant Difference'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 my-3">
                      <div className="bg-white border border-[#E5E5E5] p-3 rounded">
                        <div className="text-[10px] text-[#888888] font-mono">U Statistic</div>
                        <div className="font-mono text-sm font-semibold text-[#111111]">
                          {experimentResult.mann_whitney.u_statistic.toFixed(2)}
                        </div>
                      </div>
                      <div className="bg-white border border-[#E5E5E5] p-3 rounded">
                        <div className="text-[10px] text-[#888888] font-mono">P-Value (2-sided)</div>
                        <div className="font-mono text-sm font-semibold text-[#111111]">
                          {experimentResult.mann_whitney.p_value.toFixed(6)}
                        </div>
                      </div>
                      <div className="bg-white border border-[#E5E5E5] p-3 rounded">
                        <div className="text-[10px] text-[#888888] font-mono">Alpha (α)</div>
                        <div className="font-mono text-sm font-semibold text-[#111111]">
                          {experimentResult.mann_whitney.significance_level}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#444444] leading-relaxed">
                      {experimentResult.mann_whitney.interpretation}
                    </p>
                  </div>

                  <div className="text-[11px] text-[#666666] border-t border-[#E5E5E5] pt-2">
                    Note: Non-parametric Mann–Whitney U evaluates stochastic dominance across the {experimentResult.num_runs} independent runs without assuming normality. Practical differences (speed, early convergence) are evaluated separately from final-fitness p-values.
                  </div>
                </div>
              </div>

              {/* Execution Time Per Run Bar Chart */}
              <div className="border border-[#E5E5E5] rounded-md p-5 bg-white">
                <h4 className="text-sm font-semibold text-[#111111] mb-1">
                  Execution Time Across All {experimentResult.num_runs} Paired Runs
                </h4>
                <p className="text-xs text-[#666666] mb-4">
                  Wall-clock runtime per run (seconds) under identical computational budget ({experimentResult.evaluation_budget} evaluations).
                </p>
                <div className="w-full h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={perRunData} margin={{ top: 5, right: 15, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
                      <XAxis dataKey="run" fontSize={10} stroke="#666666" />
                      <YAxis fontSize={10} stroke="#666666" unit="s" />
                      <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E5E5E5', fontSize: '12px' }} />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="pso_time" name="PSO Runtime (s)" fill="#2563EB" />
                      <Bar dataKey="ga_time" name="GA Runtime (s)" fill="#059669" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SECTION I: FINAL RESULTS AND WINNER ANALYSIS */}
      {activeSubTab === 'conclusion' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-6">
          {!experimentResult ? (
            <div className="text-xs text-[#666666] py-8 text-center">
              Execute the multi-run comparative experiment to generate data-driven winner &amp; trade-off conclusions.
            </div>
          ) : (
            <>
              {/* Overall Recommendation Banner */}
              <div className="border border-[#111111] bg-[#FAFAFA] p-5 rounded-md">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#666666] mb-1">
                  Evidence-Based Experimental Verdict
                </div>
                <div className="text-lg font-semibold text-[#111111]">
                  {experimentResult.winner_analysis.overall_recommendation}
                </div>
                <p className="text-xs text-[#666666] mt-1">
                  Automatically derived from {experimentResult.num_runs} paired runs × {experimentResult.evaluation_budget} evaluations with 1° Grid-Search Reference ({experimentResult.reference.energy_kwh_per_day.toFixed(4)} kWh/day).
                </p>
              </div>

              {/* 4 Dimension Leaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="border border-[#E5E5E5] p-4 rounded bg-white">
                  <div className="flex items-center gap-2 text-xs text-[#666666] mb-1">
                    <Award className="w-4 h-4 text-[#111111]" />
                    <span>Final Accuracy</span>
                  </div>
                  <div className="font-mono text-base font-semibold text-[#111111]">
                    {experimentResult.winner_analysis.accuracy_leader}
                  </div>
                  <div className="text-[11px] text-[#666666] mt-1 font-mono">
                    PSO {pStats!.mean_best_fitness.toFixed(4)} vs GA {gStats!.mean_best_fitness.toFixed(4)}
                  </div>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-white">
                  <div className="flex items-center gap-2 text-xs text-[#666666] mb-1">
                    <Scale className="w-4 h-4 text-[#111111]" />
                    <span>Run Consistency</span>
                  </div>
                  <div className="font-mono text-base font-semibold text-[#111111]">
                    {experimentResult.winner_analysis.consistency_leader}
                  </div>
                  <div className="text-[11px] text-[#666666] mt-1 font-mono">
                    SD: {pStats!.std_dev.toFixed(5)} vs {gStats!.std_dev.toFixed(5)}
                  </div>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-white">
                  <div className="flex items-center gap-2 text-xs text-[#666666] mb-1">
                    <TrendingUp className="w-4 h-4 text-[#111111]" />
                    <span>Convergence Rate</span>
                  </div>
                  <div className="font-mono text-base font-semibold text-[#111111]">
                    {experimentResult.winner_analysis.convergence_leader}
                  </div>
                  <div className="text-[11px] text-[#666666] mt-1">
                    Higher intermediate energy AUC
                  </div>
                </div>

                <div className="border border-[#E5E5E5] p-4 rounded bg-white">
                  <div className="flex items-center gap-2 text-xs text-[#666666] mb-1">
                    <Clock className="w-4 h-4 text-[#111111]" />
                    <span>Runtime Speed</span>
                  </div>
                  <div className="font-mono text-base font-semibold text-[#111111]">
                    {experimentResult.winner_analysis.speed_leader}
                  </div>
                  <div className="text-[11px] text-[#666666] mt-1 font-mono">
                    {pStats!.mean_execution_time.toFixed(3)}s vs {gStats!.mean_execution_time.toFixed(3)}s
                  </div>
                </div>
              </div>

              {/* Automatically Generated Scientific Narrative */}
              <div className="border border-[#E5E5E5] rounded-md p-5 bg-[#FAFAFA] space-y-3">
                <h4 className="text-sm font-semibold text-[#111111]">
                  Comparative Interpretation &amp; Problem Suitability Justification
                </h4>
                <ul className="space-y-2 text-xs text-[#444444] leading-relaxed">
                  {experimentResult.winner_analysis.narrative.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-[#111111] font-semibold">•</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
