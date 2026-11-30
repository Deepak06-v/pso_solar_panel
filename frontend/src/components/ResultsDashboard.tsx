import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Download, RotateCw, ChevronDown, ChevronUp, Info, CheckCircle2 } from 'lucide-react';
import { OptimizationResponse, ExperimentRun } from '../types';

interface ResultsDashboardProps {
  optimizationResult: OptimizationResponse | null;
  onApplyOrientation: (tilt: number, azimuth: number) => void;
  experiments: ExperimentRun[];
  onSaveExperiment: () => void;
  onClearExperiments: () => void;
  isDirty?: boolean;
  isOptimizing?: boolean;
}

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({
  optimizationResult,
  onApplyOrientation,
  experiments,
  onSaveExperiment,
  onClearExperiments,
  isDirty = false,
  isOptimizing = false,
}) => {
  const [configOpen, setConfigOpen] = useState<boolean>(true);

  if (!optimizationResult && isOptimizing) {
    return (
      <div className="border border-[#E5E5E5] rounded-md p-12 text-center text-[#666666] bg-white flex flex-col items-center justify-center gap-3">
        <div className="w-7 h-7 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
        <h4 className="text-sm font-semibold text-[#111111]">Executing Initial Optimization Run...</h4>
        <p className="text-xs text-[#666666]">
          Simulating swarm particles across clear-sky transposition objective function.
        </p>
      </div>
    );
  }

  if (!optimizationResult) {
    return (
      <div className="border border-[#E5E5E5] rounded-md p-10 text-center text-[#666666] bg-white">
        <h4 className="text-sm font-semibold text-[#111111] mb-1">No Optimization Run Completed</h4>
        <p className="text-xs">
          Configure parameters above and click "Run Optimization" to execute the PSO search and view convergence telemetry.
        </p>
      </div>
    );
  }

  const {
    run_id,
    timestamp,
    best_tilt,
    best_azimuth,
    best_energy_kwh_per_day,
    initial_tilt,
    initial_azimuth,
    initial_energy_kwh_per_day,
    absolute_improvement_kwh,
    percentage_improvement,
    iterations_completed,
    num_particles,
    convergence_history,
    pso_params,
    solar_params,
    boundaries,
    runtime_seconds,
  } = optimizationResult;

  const getCompassName = (az: number): string => {
    if (Math.abs(az - 180) < 2) return 'South';
    if (az < 180) return `${(180 - az).toFixed(1)}° E of S`;
    return `${(az - 180).toFixed(1)}° W of S`;
  };

  const exportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(optimizationResult, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `PSO_Result_${run_id || Date.now()}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
  };

  const exportCSV = () => {
    let csv = 'Iteration,GBest_Energy_kWh_day,Mean_Energy_kWh_day,GBest_Tilt_deg,GBest_Azimuth_deg\n';
    convergence_history.forEach((row) => {
      csv += `${row.iteration},${row.gbest_energy},${row.mean_energy},${row.gbest_tilt},${row.gbest_azimuth}\n`;
    });
    const dataStr = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `PSO_Convergence_${run_id || Date.now()}.csv`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
  };

  return (
    <div className="w-full flex flex-col gap-8">
      {/* Active Optimization Progress Banner */}
      {isOptimizing && (
        <div className="border border-neutral-300 bg-neutral-50 p-4 rounded-md flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-4 h-4 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
            <div>
              <span className="font-semibold text-[#111111]">Executing Swarm Optimization...</span>
              <span className="text-[#666666] ml-2">Calculating fresh iteration history and evaluating candidate orientations</span>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[#888888]">Live Computation</span>
        </div>
      )}

      {/* Run Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[#111111] bg-neutral-100 border border-[#E5E5E5] px-2 py-0.5 rounded font-semibold">
            {run_id || 'Active Run'}
          </span>
          <span className="text-[#666666]">
            Executed {timestamp ? new Date(timestamp).toLocaleTimeString() : 'recently'} in {runtime_seconds.toFixed(2)}s
          </span>
        </div>

        {isDirty ? (
          <span className="text-[11px] text-neutral-600 bg-neutral-100 border border-[#E5E5E5] px-2 py-0.5 rounded font-mono">
            Notice: Experiment inputs have changed since this run was calculated
          </span>
        ) : (
          <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1 font-mono">
            <CheckCircle2 className="w-3 h-3 text-emerald-700" /> Current Run Synchronized
          </span>
        )}
      </div>

      {/* 4 Summary Metric Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs text-[#666666] mb-1">Optimized Daily Energy</div>
          <div className="font-mono text-2xl font-semibold text-[#111111]">
            {best_energy_kwh_per_day.toFixed(4)}
            <span className="text-xs text-[#666666] font-normal ml-1">kWh/day</span>
          </div>
          <div className="text-[11px] text-[#444444] mt-1 font-mono">
            +{percentage_improvement.toFixed(2)}% vs baseline
          </div>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs text-[#666666] mb-1">Optimal Orientation</div>
          <div className="font-mono text-xl font-semibold text-[#111111]">
            {best_tilt.toFixed(1)}° / {best_azimuth.toFixed(1)}°
          </div>
          <div className="text-[11px] text-[#666666] mt-1">
            Heading: {getCompassName(best_azimuth)}
          </div>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs text-[#666666] mb-1">Absolute Energy Difference</div>
          <div className="font-mono text-2xl font-semibold text-[#111111]">
            +{absolute_improvement_kwh.toFixed(4)}
            <span className="text-xs text-[#666666] font-normal ml-1">kWh/day</span>
          </div>
          <div className="text-[11px] text-[#666666] mt-1">
            Baseline: {initial_energy_kwh_per_day.toFixed(4)} kWh/day
          </div>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs text-[#666666] mb-1">Computational Cost</div>
          <div className="font-mono text-xl font-semibold text-[#111111]">
            {runtime_seconds.toFixed(2)}s runtime
          </div>
          <div className="text-[11px] text-[#666666] mt-1">
            {num_particles} particles × {iterations_completed} iterations
          </div>
        </div>
      </div>

      {/* Expandable Optimization Run Details (Requirement 6) */}
      <div className="border border-[#E5E5E5] rounded-md bg-[#FAFAFA] overflow-hidden">
        <button
          onClick={() => setConfigOpen(!configOpen)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-neutral-100 transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#111111]">Optimization Run Details</span>
            <span className="text-[11px] font-mono text-[#888888]">({run_id})</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-[#666666]">
            <span>{configOpen ? 'Collapse' : 'Inspect Details'}</span>
            {configOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {configOpen && (
          <div className="p-5 border-t border-[#E5E5E5] bg-white space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* PSO Settings */}
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888] mb-2 font-semibold">
                  Algorithm Hyperparameters
                </div>
                <ul className="space-y-1 font-mono text-[#444444]">
                  <li>• Run ID: <span className="text-[#111111] font-semibold">{run_id}</span></li>
                  <li>• Random Seed: <span className="text-[#111111] font-semibold">{pso_params?.random_seed ?? 42}</span></li>
                  <li>• Number of Particles: <span className="text-[#111111] font-semibold">{num_particles}</span></li>
                  <li>• Number of Iterations: <span className="text-[#111111] font-semibold">{iterations_completed}</span></li>
                  <li>• Inertia Weight (w): <span className="text-[#111111] font-semibold">{pso_params?.inertia_weight ?? 0.72}</span></li>
                  <li>• Cognitive Coefficient (c₁): <span className="text-[#111111] font-semibold">{pso_params?.c1 ?? 1.49}</span></li>
                  <li>• Social Coefficient (c₂): <span className="text-[#111111] font-semibold">{pso_params?.c2 ?? 1.49}</span></li>
                </ul>
              </div>

              {/* Solar Settings */}
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888] mb-2 font-semibold">
                  Physical Solar Parameters
                </div>
                <ul className="space-y-1 font-mono text-[#444444]">
                  <li>• Solar Location: <span className="text-[#111111] font-semibold">{solar_params?.latitude}°N, {solar_params?.longitude}°E ({solar_params?.altitude}m)</span></li>
                  <li>• Panel Area: <span className="text-[#111111] font-semibold">{solar_params?.panel_area_m2} m²</span></li>
                  <li>• Panel Efficiency: <span className="text-[#111111] font-semibold">{((solar_params?.panel_efficiency ?? 0.2) * 100).toFixed(1)}%</span></li>
                  <li>• Ground Albedo: <span className="text-[#111111] font-semibold">{solar_params?.ground_albedo ?? 0.20}</span></li>
                  <li>• Linke Turbidity: <span className="text-[#111111] font-semibold">{solar_params?.linke_turbidity ?? 3.0}</span></li>
                  <li>• Time Interval: <span className="text-[#111111] font-semibold">{solar_params?.timestep_minutes ?? 15} min</span></li>
                </ul>
              </div>

              {/* Boundaries & Results */}
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888] mb-2 font-semibold">
                  Boundaries & Energy Metrics
                </div>
                <ul className="space-y-1 font-mono text-[#444444]">
                  <li>• Tilt Boundaries: <span className="text-[#111111] font-semibold">[{boundaries?.min_tilt}°, {boundaries?.max_tilt}°]</span></li>
                  <li>• Azimuth Boundaries: <span className="text-[#111111] font-semibold">[{boundaries?.min_azimuth}°, {boundaries?.max_azimuth}°]</span></li>
                  <li>• Initial GBest: <span className="text-[#111111] font-semibold">{convergence_history[0]?.gbest_energy.toFixed(4)} kWh/day</span></li>
                  <li>• Final GBest: <span className="text-[#111111] font-semibold">{best_energy_kwh_per_day.toFixed(4)} kWh/day</span></li>
                  <li>• Best Modeled Energy: <span className="text-[#111111] font-semibold">{best_energy_kwh_per_day.toFixed(4)} kWh/day</span></li>
                  <li>• Actual Execution Duration: <span className="text-[#111111] font-semibold">{runtime_seconds.toFixed(3)}s</span></li>
                </ul>
              </div>
            </div>

            <div className="border-t border-[#E5E5E5] pt-3 text-[11px] text-[#666666] leading-relaxed">
              <span className="font-semibold text-[#111111]">Scientific Interpretation:</span> At any fixed latitude, astronomical solar geometry dictates an optimal clear-sky annual orientation (e.g. ~13.7° tilt and ~180.3° azimuth at 14.5°N). Swarm hyperparameters (w, c₁, c₂, particles) govern exploration trajectories and convergence rates, while area and efficiency scale output linearly. To observe different optimal angles, modify either the <strong>Geographic Latitude</strong> in Tab 2 or the <strong>Search Boundaries</strong> in Tab 3.
            </div>
          </div>
        )}
      </div>

      {/* Initial vs Optimized Comparison */}
      <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5] mb-5">
          <div>
            <h3 className="text-base font-semibold text-[#111111]">Orientation Comparison</h3>
            <p className="text-xs text-[#666666]">
              Baseline starting alignment contrasted with swarm global best solution.
            </p>
          </div>
          <button
            onClick={() => onApplyOrientation(best_tilt, best_azimuth)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Apply Optimized Angles to 3D View</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
            <div className="text-xs font-semibold text-[#666666] uppercase tracking-wider mb-2">Initial Baseline Orientation</div>
            <div className="font-mono text-xl font-semibold text-[#111111] mb-2">
              {initial_energy_kwh_per_day.toFixed(4)} <span className="text-xs text-[#666666]">kWh/day</span>
            </div>
            <div className="text-xs text-[#444444] space-y-1">
              <div>Tilt Angle: <span className="font-mono font-medium text-[#111111]">{initial_tilt.toFixed(1)}°</span></div>
              <div>Azimuth Angle: <span className="font-mono font-medium text-[#111111]">{initial_azimuth.toFixed(1)}°</span> ({getCompassName(initial_azimuth)})</div>
            </div>
          </div>

          <div className="border border-[#111111] p-4 rounded bg-white">
            <div className="text-xs font-semibold text-[#111111] uppercase tracking-wider mb-2">Swarm Optimized Solution</div>
            <div className="font-mono text-xl font-semibold text-[#111111] mb-2">
              {best_energy_kwh_per_day.toFixed(4)} <span className="text-xs text-[#666666]">kWh/day</span>
            </div>
            <div className="text-xs text-[#444444] space-y-1">
              <div>Optimal Tilt: <span className="font-mono font-medium text-[#111111]">{best_tilt.toFixed(1)}°</span></div>
              <div>Optimal Azimuth: <span className="font-mono font-medium text-[#111111]">{best_azimuth.toFixed(1)}°</span> ({getCompassName(best_azimuth)})</div>
            </div>
          </div>
        </div>
      </div>

      {/* Convergence Line Graph */}
      <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5] mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#111111]">Convergence History</h3>
            <p className="text-xs text-[#666666]">
              Tracking Global Best (monotonically non-decreasing) and Swarm Mean energy across iterations.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E5E5E5] text-xs text-[#555555] hover:bg-neutral-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              onClick={exportJSON}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E5E5E5] text-xs text-[#555555] hover:bg-neutral-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              onClick={onSaveExperiment}
              className="px-2.5 py-1 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] transition-colors"
            >
              + Save Run
            </button>
          </div>
        </div>

        <div className="w-full h-64 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={convergence_history}
              margin={{ top: 10, right: 20, left: 10, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E5E5" />
              <XAxis
                dataKey="iteration"
                stroke="#666666"
                fontSize={11}
                label={{ value: 'Iteration', position: 'insideBottom', offset: -10, fill: '#666666', fontSize: 11 }}
              />
              <YAxis
                stroke="#666666"
                fontSize={11}
                domain={['auto', 'auto']}
                label={{ value: 'Energy (kWh/day)', angle: -90, position: 'insideLeft', offset: 5, fill: '#666666', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E5E5E5',
                  borderRadius: '4px',
                  fontSize: '12px',
                  color: '#111111',
                }}
              />
              <Legend verticalAlign="top" height={32} wrapperStyle={{ fontSize: '11px' }} />
              <Line
                type="monotone"
                dataKey="gbest_energy"
                name="Global Best (GBest)"
                stroke="#111111"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#111111' }}
              />
              <Line
                type="monotone"
                dataKey="mean_energy"
                name="Swarm Mean Energy"
                stroke="#888888"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Multi-Run Benchmarking Table */}
      {experiments.length > 0 && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
          <div className="flex justify-between items-center pb-3 border-b border-[#E5E5E5] mb-3">
            <h4 className="text-sm font-semibold text-[#111111]">Saved Experiment Benchmarks</h4>
            <button onClick={onClearExperiments} className="text-xs text-[#888888] hover:text-[#111111]">
              Clear
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAFAFA] text-[#666666] font-medium border-b border-[#E5E5E5]">
                <tr>
                  <th className="py-2 px-3">Run</th>
                  <th className="py-2 px-3">Inertia (w)</th>
                  <th className="py-2 px-3">c₁ / c₂</th>
                  <th className="py-2 px-3">Swarm</th>
                  <th className="py-2 px-3">Optimal Tilt</th>
                  <th className="py-2 px-3">Optimal Azimuth</th>
                  <th className="py-2 px-3">Energy</th>
                  <th className="py-2 px-3">Runtime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {experiments.map((exp, idx) => (
                  <tr key={exp.id} className="hover:bg-[#FAFAFA]">
                    <td className="py-2 px-3 font-medium text-[#111111]">{exp.name || `#${idx + 1}`}</td>
                    <td className="py-2 px-3 font-mono">{exp.pso_params.inertia_weight.toFixed(2)}</td>
                    <td className="py-2 px-3 font-mono">{exp.pso_params.c1.toFixed(2)} / {exp.pso_params.c2.toFixed(2)}</td>
                    <td className="py-2 px-3 font-mono">{exp.pso_params.num_particles}</td>
                    <td className="py-2 px-3 font-mono">{exp.best_tilt.toFixed(1)}°</td>
                    <td className="py-2 px-3 font-mono">{exp.best_azimuth.toFixed(1)}°</td>
                    <td className="py-2 px-3 font-mono font-medium text-[#111111]">{exp.best_energy.toFixed(4)} kWh</td>
                    <td className="py-2 px-3 font-mono text-[#666666]">{exp.runtime_seconds.toFixed(2)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
