"""
Reproducibility & Evidence Generation Script for NIC AAT Comparative Report.
Executes the canonical 30-run paired PSO vs GA experiment under identical pvlib solar parameters,
an equal 1,020-evaluation budget, a 1-degree grid-search reference, and optional evaluation-budget
sensitivity sweep (200, 400, 600, 1020 evaluations).
Outputs verified CSV, JSON, and system metadata into NIC_AAT_Evidence/.
"""
import os
import sys
import json
import csv
import platform
import datetime
import numpy as np
from scipy.stats import mannwhitneyu

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BACKEND_DIR = os.path.join(ROOT, "backend")
EVIDENCE_DIR = os.path.dirname(__file__)
sys.path.insert(0, BACKEND_DIR)

from schemas import SolarSystemParams, PSOParams, GAParams, SearchBoundaries
from solar_model import solar_engine
from pso_engine import PSOOptimizer
from ga_engine import GAOptimizer
from benchmark_engine import BenchmarkEngine


def main():
    os.makedirs(EVIDENCE_DIR, exist_ok=True)

    pso_opt = PSOOptimizer(solar_engine)
    ga_opt = GAOptimizer(solar_engine)
    bench = BenchmarkEngine(solar_engine, pso_opt, ga_opt)

    solar_params = SolarSystemParams()
    boundaries = SearchBoundaries()
    pso_params = PSOParams()
    ga_params = GAParams()

    # Capture environment metadata
    import fastapi, pvlib, pandas, scipy, pydantic
    env_info = {
        "generated_at": datetime.datetime.now().isoformat(),
        "os": platform.platform(),
        "processor": platform.processor(),
        "machine": platform.machine(),
        "python_version": platform.python_version(),
        "packages": {
            "numpy": np.__version__,
            "pandas": pandas.__version__,
            "pvlib": pvlib.__version__,
            "scipy": scipy.__version__,
            "fastapi": fastapi.__version__,
            "pydantic": pydantic.__version__,
        },
    }
    with open(os.path.join(EVIDENCE_DIR, "environment_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(env_info, f, indent=2)

    # Run canonical 30-run comparative experiment (budget = 1020 evals, seeds 42..71)
    exp = bench.compare_experiment(
        pso_params=pso_params,
        ga_params=ga_params,
        solar_params=solar_params,
        boundaries=boundaries,
        num_runs=30,
        evaluation_budget=1020,
        base_seed=42,
        success_threshold_pct=1.0,
        significance_level=0.05,
    )

    # Save complete experiment JSON
    exp_dict = exp.model_dump()
    with open(os.path.join(EVIDENCE_DIR, "experiment_complete.json"), "w", encoding="utf-8") as f:
        json.dump(exp_dict, f, indent=2)

    # Save reference grid-search summary
    with open(os.path.join(EVIDENCE_DIR, "reference_grid_search.json"), "w", encoding="utf-8") as f:
        json.dump(exp_dict["reference"], f, indent=2)

    # Save landscape matrix for 2D heatmap figure
    landscape = pso_opt.generate_landscape(solar_params, boundaries, grid_resolution=61)
    with open(os.path.join(EVIDENCE_DIR, "solar_landscape_61x61.json"), "w", encoding="utf-8") as f:
        json.dump(landscape, f)

    # Save 1. PSO run-level CSV
    with open(os.path.join(EVIDENCE_DIR, "pso_individual_runs.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Run", "Seed", "Best_Tilt_deg", "Best_Azimuth_deg", "Best_Energy_kWh_day", "Gap_Pct", "Success", "Evaluations", "Runtime_s"])
        for r in exp.pso_runs:
            w.writerow([r.run_index, r.seed, r.best_tilt, r.best_azimuth, r.best_energy, r.optimization_gap_pct, r.success, r.total_evaluations, r.runtime_seconds])

    # Save 2. GA run-level CSV
    with open(os.path.join(EVIDENCE_DIR, "ga_individual_runs.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Run", "Seed", "Best_Tilt_deg", "Best_Azimuth_deg", "Best_Energy_kWh_day", "Gap_Pct", "Success", "Evaluations", "Runtime_s"])
        for r in exp.ga_runs:
            w.writerow([r.run_index, r.seed, r.best_tilt, r.best_azimuth, r.best_energy, r.optimization_gap_pct, r.success, r.total_evaluations, r.runtime_seconds])

    # Save 3. Combined comparison CSV
    with open(os.path.join(EVIDENCE_DIR, "combined_comparison_30runs.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow([
            "Run", "Seed", "PSO_Tilt", "PSO_Azimuth", "PSO_Energy", "PSO_Gap_Pct", "PSO_Runtime_s",
            "GA_Tilt", "GA_Azimuth", "GA_Energy", "GA_Gap_Pct", "GA_Runtime_s", "Grid_Ref_Energy"
        ])
        for pr, gr in zip(exp.pso_runs, exp.ga_runs):
            w.writerow([
                pr.run_index, pr.seed, pr.best_tilt, pr.best_azimuth, pr.best_energy, pr.optimization_gap_pct, pr.runtime_seconds,
                gr.best_tilt, gr.best_azimuth, gr.best_energy, gr.optimization_gap_pct, gr.runtime_seconds, exp.reference.energy_kwh_per_day
            ])

    # Save 4. Convergence history CSV (evaluation-aligned)
    with open(os.path.join(EVIDENCE_DIR, "convergence_history.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Evaluations", "PSO_Mean", "PSO_Std", "PSO_Min", "PSO_Max", "GA_Mean", "GA_Std", "GA_Min", "GA_Max", "Grid_Ref"])
        for pt in exp.aggregated_convergence:
            w.writerow([
                pt["evaluations"], pt["pso_mean"], pt["pso_std"], pt["pso_min"], pt["pso_max"],
                pt["ga_mean"], pt["ga_std"], pt["ga_min"], pt["ga_max"], exp.reference.energy_kwh_per_day
            ])

    # Save 5. Statistical Summary CSV & Compute evaluations-to-threshold metrics
    p = exp.pso_stats
    g = exp.ga_stats
    mw = exp.mann_whitney

    # Calculate evaluations to reach 99.9% of reference (<=0.1% gap) & exact reference (2.3556) for each run
    target_val = exp.reference.energy_kwh_per_day  # 2.3556
    target_999 = round(target_val * 0.999, 4)

    def evals_to_target(runs, thresh):
        vals = []
        for r in runs:
            hit = None
            for pt in r.convergence:
                if pt["best_energy"] >= thresh:
                    hit = pt["evaluations"]
                    break
            vals.append(hit if hit is not None else r.total_evaluations)
        return np.array(vals, dtype=float)

    pso_evals_ref = evals_to_target(exp.pso_runs, target_val)
    ga_evals_ref = evals_to_target(exp.ga_runs, target_val)
    mw_conv = mannwhitneyu(pso_evals_ref, ga_evals_ref, alternative="two-sided")

    # Effect size rank-biserial correlation for runtime & convergence speed
    n1, n2 = len(pso_evals_ref), len(ga_evals_ref)
    r_rb_conv = 1.0 - (2.0 * float(mw_conv.statistic)) / (n1 * n2)
    mw_time = mannwhitneyu(p.all_runtime_values, g.all_runtime_values, alternative="two-sided")
    r_rb_time = 1.0 - (2.0 * float(mw_time.statistic)) / (n1 * n2)

    # Baseline [30, 180] and Solar component breakdown at optimal angles
    baseline_eval = solar_engine.evaluate_orientation(30.0, 180.0, solar_params)
    opt_eval = solar_engine.evaluate_orientation(p.best_tilt, p.best_azimuth, solar_params)

    # Budget sensitivity sweep (actual execution at tighter budgets: 100, 200, 400, 1020)
    budget_sweep = []
    for b in [100, 200, 400, 1020]:
        sub_exp = bench.compare_experiment(
            pso_params=pso_params,
            ga_params=ga_params,
            solar_params=solar_params,
            boundaries=boundaries,
            num_runs=30,
            evaluation_budget=b,
            base_seed=42,
            success_threshold_pct=1.0,
            significance_level=0.05,
        )
        budget_sweep.append({
            "budget": b,
            "pso_mean": sub_exp.pso_stats.mean_best_fitness,
            "pso_std": sub_exp.pso_stats.std_dev,
            "pso_worst": sub_exp.pso_stats.worst_best_fitness,
            "ga_mean": sub_exp.ga_stats.mean_best_fitness,
            "ga_std": sub_exp.ga_stats.std_dev,
            "ga_worst": sub_exp.ga_stats.worst_best_fitness,
            "mw_u": sub_exp.mann_whitney.u_statistic,
            "mw_p": sub_exp.mann_whitney.p_value,
        })

    derived_stats = {
        "pso_evals_to_ref": {
            "mean": float(round(float(np.mean(pso_evals_ref)), 2)),
            "median": float(round(float(np.median(pso_evals_ref)), 2)),
            "std": float(round(float(np.std(pso_evals_ref, ddof=1)), 2)),
            "iqr": float(round(float(np.percentile(pso_evals_ref, 75) - np.percentile(pso_evals_ref, 25)), 2)),
            "min": int(np.min(pso_evals_ref)),
            "max": int(np.max(pso_evals_ref)),
            "values": [int(v) for v in pso_evals_ref],
        },
        "ga_evals_to_ref": {
            "mean": float(round(float(np.mean(ga_evals_ref)), 2)),
            "median": float(round(float(np.median(ga_evals_ref)), 2)),
            "std": float(round(float(np.std(ga_evals_ref, ddof=1)), 2)),
            "iqr": float(round(float(np.percentile(ga_evals_ref, 75) - np.percentile(ga_evals_ref, 25)), 2)),
            "min": int(np.min(ga_evals_ref)),
            "max": int(np.max(ga_evals_ref)),
            "values": [int(v) for v in ga_evals_ref],
        },
        "mann_whitney_convergence_evals": {
            "u_statistic": float(round(float(mw_conv.statistic), 4)),
            "p_value": float(mw_conv.pvalue),
            "rank_biserial_r": float(round(r_rb_conv, 4)),
        },
        "mann_whitney_runtime": {
            "u_statistic": float(round(float(mw_time.statistic), 4)),
            "p_value": float(mw_time.pvalue),
            "rank_biserial_r": float(round(r_rb_time, 4)),
        },
        "baseline_30_180": baseline_eval,
        "optimal_components": opt_eval,
        "budget_sensitivity_30runs": budget_sweep,
    }
    with open(os.path.join(EVIDENCE_DIR, "derived_statistics.json"), "w", encoding="utf-8") as f:
        json.dump(derived_stats, f, indent=2)

    with open(os.path.join(EVIDENCE_DIR, "statistical_summary.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Metric", "PSO", "GA"])
        w.writerow(["Best_Fitness_kWh", p.best_fitness, g.best_fitness])
        w.writerow(["Mean_Fitness_kWh", p.mean_best_fitness, g.mean_best_fitness])
        w.writerow(["Median_Fitness_kWh", p.median_best_fitness, g.median_best_fitness])
        w.writerow(["Worst_Fitness_kWh", p.worst_best_fitness, g.worst_best_fitness])
        w.writerow(["Std_Dev_kWh", p.std_dev, g.std_dev])
        w.writerow(["Q1_kWh", p.q1, g.q1])
        w.writerow(["Q3_kWh", p.q3, g.q3])
        w.writerow(["IQR_kWh", p.iqr, g.iqr])
        w.writerow(["Mean_Runtime_s", p.mean_execution_time, g.mean_execution_time])
        w.writerow(["Median_Runtime_s", p.median_execution_time, g.median_execution_time])
        w.writerow(["Mean_Evals_To_Ref", derived_stats["pso_evals_to_ref"]["mean"], derived_stats["ga_evals_to_ref"]["mean"]])
        w.writerow(["Median_Evals_To_Ref", derived_stats["pso_evals_to_ref"]["median"], derived_stats["ga_evals_to_ref"]["median"]])
        w.writerow(["Best_Tilt_deg", p.best_tilt, g.best_tilt])
        w.writerow(["Best_Azimuth_deg", p.best_azimuth, g.best_azimuth])
        w.writerow(["Mean_Gap_Pct", p.mean_optimization_gap_pct, g.mean_optimization_gap_pct])
        w.writerow(["Success_Rate_Pct", p.success_rate_pct, g.success_rate_pct])
        w.writerow(["MW_Fitness_U", mw.u_statistic, ""])
        w.writerow(["MW_Fitness_p", mw.p_value, ""])
        w.writerow(["MW_EvalsToRef_U", derived_stats["mann_whitney_convergence_evals"]["u_statistic"], ""])
        w.writerow(["MW_EvalsToRef_p", derived_stats["mann_whitney_convergence_evals"]["p_value"], ""])
        w.writerow(["MW_Runtime_U", derived_stats["mann_whitney_runtime"]["u_statistic"], ""])
        w.writerow(["MW_Runtime_p", derived_stats["mann_whitney_runtime"]["p_value"], ""])

    print("EVIDENCE GENERATION COMPLETE")
    print(f"Ref: {exp.reference.energy_kwh_per_day} @ [{exp.reference.tilt}, {exp.reference.azimuth}]")
    print(f"PSO: mean={p.mean_best_fitness}, time={p.mean_execution_time}s, evals_to_ref={derived_stats['pso_evals_to_ref']['mean']} (med {derived_stats['pso_evals_to_ref']['median']})")
    print(f"GA:  mean={g.mean_best_fitness}, time={g.mean_execution_time}s, evals_to_ref={derived_stats['ga_evals_to_ref']['mean']} (med {derived_stats['ga_evals_to_ref']['median']})")
    print("Budget sweep:", budget_sweep)


if __name__ == "__main__":
    main()
