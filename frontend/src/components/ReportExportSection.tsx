import React, { useState } from 'react';
import { Download, Copy, Check, FileText, Trash2, FolderOpen } from 'lucide-react';
import { CompareExperimentResponse } from '../types';

interface ReportExportSectionProps {
  currentExperiment: CompareExperimentResponse | null;
  savedExperiments: CompareExperimentResponse[];
  onSelectSavedExperiment: (exp: CompareExperimentResponse) => void;
  onClearSavedExperiments: () => void;
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ReportExportSection: React.FC<ReportExportSectionProps> = ({
  currentExperiment,
  savedExperiments,
  onSelectSavedExperiment,
  onClearSavedExperiments,
}) => {
  const [copied, setCopied] = useState<boolean>(false);

  const generateReportMarkdown = (exp: CompareExperimentResponse): string => {
    const p = exp.pso_stats;
    const g = exp.ga_stats;
    const s = exp.solar_params;
    const b = exp.boundaries;
    const mw = exp.mann_whitney;

    return `# Comparative Performance Analysis of PSO and GA for Solar Panel Orientation Optimization

**Experiment ID:** ${exp.experiment_id}  
**Timestamp:** ${new Date(exp.timestamp).toLocaleString()}

---

## 1. Problem Statement
Maximizing annual clear-sky solar electrical energy generation of a fixed photovoltaic module requires determining the optimal tilt angle ($\\theta$) and azimuth orientation ($\\phi$) under site-specific astronomical geometry and irradiance conditions.

## 2. Mathematical Objective
Maximize average daily modeled electrical energy:
- Decision Variables: $X = [\\theta, \\phi]$ where $\\theta \\in [${b.min_tilt}^\\circ, ${b.max_tilt}^\\circ]$ and $\\phi \\in [${b.min_azimuth}^\\circ, ${b.max_azimuth}^\\circ]$
- Objective Function: $E_{\\text{day}}(\\theta, \\phi) = \\frac{1}{12} \\sum_{d=1}^{12} \\sum_t \\frac{G_{\\text{POA}, t}(\\theta, \\phi) \\cdot A \\cdot \\eta \\cdot \\Delta t}{1000}$ (kWh/day)

## 3. Solar Simulation Methodology
Both algorithms evaluate candidate orientations using the exact same \`pvlib-python\` physics engine:
- **Location:** ${s.latitude}°N, ${s.longitude}°E, Altitude ${s.altitude} m (${s.timezone})
- **Module Specs:** Area $A = ${s.panel_area_m2}\\,\\text{m}^2$, Efficiency $\\eta = ${(s.panel_efficiency * 100).toFixed(1)}\\%$, Ground Albedo $\\rho = ${s.ground_albedo}$
- **Atmosphere & Sampling:** Ineichen clear-sky irradiance (Linke turbidity ${s.linke_turbidity}), isotropic sky-diffuse transposition, 12 representative monthly days (15th of each month, ${s.model_year}), ${s.timestep_minutes}-minute intervals.
- **Assumption Disclosure:** Results reflect modeled clear-sky radiation potential without real-world weather, cloud transients, shading, inverter clipping, or thermal derating.

## 4. Particle Swarm Optimization (PSO) Methodology
- Swarm Size: ${exp.pso_params.num_particles} | Inertia $w = ${exp.pso_params.inertia_weight}$ | Cognitive $c_1 = ${exp.pso_params.c1}$ | Social $c_2 = ${exp.pso_params.c2}$ | Velocity Clamp: ${(exp.pso_params.velocity_limit_factor * 100).toFixed(0)}\\%$

## 5. Genetic Algorithm (GA) Methodology
- Population Size: ${exp.ga_params.population_size} | Selection: Tournament ($k = ${exp.ga_params.tournament_size}$) | Crossover: BLX-$\\alpha$ ($p_c = ${exp.ga_params.crossover_prob}$, $\\alpha = ${exp.ga_params.blx_alpha}$) | Mutation: Gaussian ($p_m = ${exp.ga_params.mutation_prob}$/gene, $\\sigma = ${(exp.ga_params.mutation_scale * 100).toFixed(1)}\\%$) | Elitism: ${exp.ga_params.elitism_count} (stored fitness reused)

## 6. Experimental Configuration
- **Paired Independent Runs:** ${exp.num_runs} runs per algorithm
- **Equal Evaluation Budget:** ${exp.evaluation_budget} objective evaluations per run
- **Seed Schedule:** ${exp.base_seed} to ${exp.base_seed + exp.num_runs - 1}
- **Independent Reference (${exp.reference.label}):** ${exp.reference.energy_kwh_per_day.toFixed(4)} kWh/day at [${exp.reference.tilt}°, ${exp.reference.azimuth}°] (${exp.reference.grid_points_evaluated.toLocaleString()} grid evaluations)

## 7 & 8. Comparative Performance Results
| Metric | PSO | GA |
|---|---|---|
| Best Fitness (Max) | ${p.best_fitness.toFixed(4)} kWh/day | ${g.best_fitness.toFixed(4)} kWh/day |
| Mean Best Fitness | ${p.mean_best_fitness.toFixed(4)} kWh/day | ${g.mean_best_fitness.toFixed(4)} kWh/day |
| Median Best Fitness | ${p.median_best_fitness.toFixed(4)} kWh/day | ${g.median_best_fitness.toFixed(4)} kWh/day |
| Worst Best Fitness | ${p.worst_best_fitness.toFixed(4)} kWh/day | ${g.worst_best_fitness.toFixed(4)} kWh/day |
| Standard Deviation | ${p.std_dev.toFixed(6)} kWh/day | ${g.std_dev.toFixed(6)} kWh/day |
| IQR | ${p.iqr.toFixed(6)} kWh/day | ${g.iqr.toFixed(6)} kWh/day |
| Best Tilt / Azimuth | ${p.best_tilt.toFixed(2)}° / ${p.best_azimuth.toFixed(2)}° | ${g.best_tilt.toFixed(2)}° / ${g.best_azimuth.toFixed(2)}° |
| Mean Optimization Gap | ${p.mean_optimization_gap_pct.toFixed(4)}% | ${g.mean_optimization_gap_pct.toFixed(4)}% |
| Success Rate (≤ ${exp.success_threshold_pct}% gap) | ${p.success_rate_pct.toFixed(1)}% | ${g.success_rate_pct.toFixed(1)}% |
| Mean Execution Time | ${p.mean_execution_time.toFixed(4)} s | ${g.mean_execution_time.toFixed(4)} s |

## 9. Statistical Analysis (Mann–Whitney U Test)
- **Test Statistic ($U$):** ${mw.u_statistic.toFixed(4)}
- **Two-Sided $p$-Value:** ${mw.p_value.toFixed(6)} ($\\alpha = ${mw.significance_level}$)
- **Statistically Significant:** ${mw.is_significant ? 'Yes' : 'No'}
- **Interpretation:** ${mw.interpretation}

## 10. Conclusion
**Verdict:** ${exp.winner_analysis.overall_recommendation}

${exp.winner_analysis.narrative.map((n) => `- ${n}`).join('\n')}
`;
  };

  const exportPSOCSV = () => {
    if (!currentExperiment) return;
    const header = 'Algorithm,Run,Seed,Best_Tilt_deg,Best_Azimuth_deg,Best_Energy_kWh_day,Gap_Pct,Success,Evaluations,Runtime_s,Area_m2,Efficiency,Latitude,Longitude\n';
    const rows = currentExperiment.pso_runs
      .map(
        (r) =>
          `PSO,${r.run_index},${r.seed},${r.best_tilt},${r.best_azimuth},${r.best_energy},${r.optimization_gap_pct},${r.success},${r.total_evaluations},${r.runtime_seconds},${currentExperiment.solar_params.panel_area_m2},${currentExperiment.solar_params.panel_efficiency},${currentExperiment.solar_params.latitude},${currentExperiment.solar_params.longitude}`
      )
      .join('\n');
    downloadBlob(header + rows, `PSO_Individual_Runs_${currentExperiment.experiment_id}.csv`, 'text/csv;charset=utf-8;');
  };

  const exportGACSV = () => {
    if (!currentExperiment) return;
    const header = 'Algorithm,Run,Seed,Best_Tilt_deg,Best_Azimuth_deg,Best_Energy_kWh_day,Gap_Pct,Success,Evaluations,Runtime_s,Area_m2,Efficiency,Latitude,Longitude\n';
    const rows = currentExperiment.ga_runs
      .map(
        (r) =>
          `GA,${r.run_index},${r.seed},${r.best_tilt},${r.best_azimuth},${r.best_energy},${r.optimization_gap_pct},${r.success},${r.total_evaluations},${r.runtime_seconds},${currentExperiment.solar_params.panel_area_m2},${currentExperiment.solar_params.panel_efficiency},${currentExperiment.solar_params.latitude},${currentExperiment.solar_params.longitude}`
      )
      .join('\n');
    downloadBlob(header + rows, `GA_Individual_Runs_${currentExperiment.experiment_id}.csv`, 'text/csv;charset=utf-8;');
  };

  const exportCombinedCSV = () => {
    if (!currentExperiment) return;
    const header =
      'Run,Seed,PSO_Tilt_deg,PSO_Azimuth_deg,PSO_Energy_kWh,PSO_Gap_Pct,PSO_Runtime_s,GA_Tilt_deg,GA_Azimuth_deg,GA_Energy_kWh,GA_Gap_Pct,GA_Runtime_s,Reference_Energy_kWh\n';
    const rows = currentExperiment.pso_runs
      .map((pr, idx) => {
        const gr = currentExperiment.ga_runs[idx];
        return `${pr.run_index},${pr.seed},${pr.best_tilt},${pr.best_azimuth},${pr.best_energy},${pr.optimization_gap_pct},${pr.runtime_seconds},${gr.best_tilt},${gr.best_azimuth},${gr.best_energy},${gr.optimization_gap_pct},${gr.runtime_seconds},${currentExperiment.reference.energy_kwh_per_day}`;
      })
      .join('\n');
    downloadBlob(header + rows, `Combined_PSO_vs_GA_${currentExperiment.experiment_id}.csv`, 'text/csv;charset=utf-8;');
  };

  const exportConvergenceCSV = () => {
    if (!currentExperiment) return;
    const header =
      'Evaluations,PSO_Mean_kWh,PSO_Std,PSO_Min_kWh,PSO_Max_kWh,PSO_Best_Run_kWh,GA_Mean_kWh,GA_Std,GA_Min_kWh,GA_Max_kWh,GA_Best_Run_kWh,Grid_Reference_kWh\n';
    const rows = currentExperiment.aggregated_convergence
      .map(
        (pt) =>
          `${pt.evaluations},${pt.pso_mean},${pt.pso_std},${pt.pso_min},${pt.pso_max},${pt.pso_best_run},${pt.ga_mean},${pt.ga_std},${pt.ga_min},${pt.ga_max},${pt.ga_best_run},${currentExperiment.reference.energy_kwh_per_day}`
      )
      .join('\n');
    downloadBlob(header + rows, `Convergence_History_${currentExperiment.experiment_id}.csv`, 'text/csv;charset=utf-8;');
  };

  const exportStatsCSV = () => {
    if (!currentExperiment) return;
    const p = currentExperiment.pso_stats;
    const g = currentExperiment.ga_stats;
    const mw = currentExperiment.mann_whitney;
    let csv = 'Metric,PSO,GA\n';
    csv += `Best_Fitness_kWh,${p.best_fitness},${g.best_fitness}\n`;
    csv += `Mean_Fitness_kWh,${p.mean_best_fitness},${g.mean_best_fitness}\n`;
    csv += `Median_Fitness_kWh,${p.median_best_fitness},${g.median_best_fitness}\n`;
    csv += `Worst_Fitness_kWh,${p.worst_best_fitness},${g.worst_best_fitness}\n`;
    csv += `Std_Dev_kWh,${p.std_dev},${g.std_dev}\n`;
    csv += `Q1_kWh,${p.q1},${g.q1}\n`;
    csv += `Q3_kWh,${p.q3},${g.q3}\n`;
    csv += `IQR_kWh,${p.iqr},${g.iqr}\n`;
    csv += `Mean_Runtime_s,${p.mean_execution_time},${g.mean_execution_time}\n`;
    csv += `Best_Tilt_deg,${p.best_tilt},${g.best_tilt}\n`;
    csv += `Best_Azimuth_deg,${p.best_azimuth},${g.best_azimuth}\n`;
    csv += `Mean_Gap_Pct,${p.mean_optimization_gap_pct},${g.mean_optimization_gap_pct}\n`;
    csv += `Success_Rate_Pct,${p.success_rate_pct},${g.success_rate_pct}\n`;
    csv += `MannWhitney_U,${mw.u_statistic},\n`;
    csv += `MannWhitney_p_value,${mw.p_value},\n`;
    csv += `Statistically_Significant,${mw.is_significant},\n`;
    downloadBlob(csv, `Statistical_Summary_${currentExperiment.experiment_id}.csv`, 'text/csv;charset=utf-8;');
  };

  const exportJSON = () => {
    if (!currentExperiment) return;
    downloadBlob(
      JSON.stringify(currentExperiment, null, 2),
      `Complete_Comparative_Experiment_${currentExperiment.experiment_id}.json`,
      'application/json;charset=utf-8;'
    );
  };

  const handleCopyReport = () => {
    if (!currentExperiment) return;
    navigator.clipboard.writeText(generateReportMarkdown(currentExperiment));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full flex flex-col gap-8">
      {/* Export Downloads Panel */}
      <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">
          <div>
            <h3 className="text-base font-semibold text-[#111111]">
              Academic Data Exports (CSV &amp; JSON)
            </h3>
            <p className="text-xs text-[#666666]">
              Download verified individual runs, evaluation-aligned convergence histories, Mann–Whitney U statistics, or full JSON archive.
            </p>
          </div>
          {currentExperiment && (
            <span className="font-mono text-xs bg-[#FAFAFA] border border-[#E5E5E5] px-2.5 py-1 rounded">
              Active: {currentExperiment.experiment_id}
            </span>
          )}
        </div>

        {!currentExperiment ? (
          <div className="text-xs text-[#666666] py-4">
            Run a comparative experiment to unlock CSV/JSON data exports and the populated academic report.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button onClick={exportPSOCSV} className="flex items-center justify-between px-3.5 py-2.5 border border-[#E5E5E5] rounded bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-medium text-[#111111]">
              <span>1. PSO Individual Runs (.csv)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={exportGACSV} className="flex items-center justify-between px-3.5 py-2.5 border border-[#E5E5E5] rounded bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-medium text-[#111111]">
              <span>2. GA Individual Runs (.csv)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={exportCombinedCSV} className="flex items-center justify-between px-3.5 py-2.5 border border-[#E5E5E5] rounded bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-medium text-[#111111]">
              <span>3. Combined PSO vs GA (.csv)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={exportConvergenceCSV} className="flex items-center justify-between px-3.5 py-2.5 border border-[#E5E5E5] rounded bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-medium text-[#111111]">
              <span>4. Convergence History (.csv)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={exportStatsCSV} className="flex items-center justify-between px-3.5 py-2.5 border border-[#E5E5E5] rounded bg-[#FAFAFA] hover:bg-neutral-100 text-xs font-medium text-[#111111]">
              <span>5. Statistical Summary (.csv)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
            <button onClick={exportJSON} className="flex items-center justify-between px-3.5 py-2.5 border border-[#111111] rounded bg-[#111111] hover:bg-[#333333] text-xs font-medium text-white">
              <span>Complete Experiment (.json)</span>
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Report-Ready Auto-Populated Academic Summary */}
      {currentExperiment && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E5E5]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#111111]" />
              <div>
                <h3 className="text-base font-semibold text-[#111111]">
                  Report-Ready Academic Summary
                </h3>
                <p className="text-xs text-[#666666]">
                  Dynamically populated with measured results from experiment {currentExperiment.experiment_id}.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyReport}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E5E5E5] text-xs font-medium text-[#111111] hover:bg-neutral-100"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied Markdown' : 'Copy Report'}</span>
              </button>
              <button
                onClick={() =>
                  downloadBlob(
                    generateReportMarkdown(currentExperiment),
                    `Comparative_Report_${currentExperiment.experiment_id}.md`,
                    'text/markdown;charset=utf-8;'
                  )
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .md</span>
              </button>
            </div>
          </div>

          <pre className="bg-[#FAFAFA] border border-[#E5E5E5] rounded p-4 text-[11px] font-mono text-[#333333] whitespace-pre-wrap max-h-[380px] overflow-y-auto leading-relaxed">
            {generateReportMarkdown(currentExperiment)}
          </pre>
        </div>
      )}

      {/* Experiment Management History (Persisted in localStorage) */}
      <div className="border border-[#E5E5E5] rounded-md p-6 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
          <div>
            <h4 className="text-sm font-semibold text-[#111111]">
              Saved Comparative Experiment Archive ({savedExperiments.length})
            </h4>
            <p className="text-xs text-[#666666]">
              Experiments are stored with full solar and algorithmic configurations so mismatched runs are never mixed.
            </p>
          </div>
          {savedExperiments.length > 0 && (
            <button
              onClick={onClearSavedExperiments}
              className="flex items-center gap-1 text-xs text-[#888888] hover:text-rose-700"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Archive</span>
            </button>
          )}
        </div>

        {savedExperiments.length === 0 ? (
          <div className="text-xs text-[#666666] py-3">
            No archived comparative experiments yet. Completed 30-run experiments are saved automatically here for review.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAFAFA] border-b border-[#E5E5E5] text-[#666666]">
                <tr>
                  <th className="py-2 px-3">ID &amp; Time</th>
                  <th className="py-2 px-3">Solar Site &amp; Panel</th>
                  <th className="py-2 px-3">Runs / Budget</th>
                  <th className="py-2 px-3">PSO Mean (kWh)</th>
                  <th className="py-2 px-3">GA Mean (kWh)</th>
                  <th className="py-2 px-3">p-Value</th>
                  <th className="py-2 px-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5] font-mono">
                {savedExperiments.map((exp) => {
                  const isCurrent = currentExperiment?.experiment_id === exp.experiment_id;
                  return (
                    <tr key={exp.experiment_id} className={isCurrent ? 'bg-neutral-50' : 'hover:bg-[#FAFAFA]'}>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#111111]">{exp.experiment_id}</div>
                        <div className="text-[10px] text-[#888888] font-sans">
                          {new Date(exp.timestamp).toLocaleString()}
                        </div>
                      </td>
                      <td className="py-2 px-3 font-sans text-[#444444]">
                        {exp.solar_params.latitude}°N, {exp.solar_params.longitude}°E • {exp.solar_params.panel_area_m2}m²,{' '}
                        {(exp.solar_params.panel_efficiency * 100).toFixed(0)}% • Tilt [{exp.boundaries.min_tilt}–{exp.boundaries.max_tilt}°]
                      </td>
                      <td className="py-2 px-3">
                        {exp.num_runs} × {exp.evaluation_budget}
                      </td>
                      <td className="py-2 px-3 text-[#2563EB] font-semibold">
                        {exp.pso_stats.mean_best_fitness.toFixed(4)}
                      </td>
                      <td className="py-2 px-3 text-[#059669] font-semibold">
                        {exp.ga_stats.mean_best_fitness.toFixed(4)}
                      </td>
                      <td className="py-2 px-3">{exp.mann_whitney.p_value.toFixed(4)}</td>
                      <td className="py-2 px-3 text-right font-sans">
                        <button
                          onClick={() => onSelectSavedExperiment(exp)}
                          disabled={isCurrent}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E5E5E5] bg-white hover:bg-neutral-100 disabled:opacity-40 text-[11px] font-medium"
                        >
                          <FolderOpen className="w-3 h-3" />
                          <span>{isCurrent ? 'Loaded' : 'Load'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
