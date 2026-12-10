import time
import uuid
import datetime
from typing import Dict, Any, List, Optional
import numpy as np
from scipy.stats import mannwhitneyu

from schemas import (
    PSOParams,
    GAParams,
    SolarSystemParams,
    SearchBoundaries,
    OptimizationResponse,
    GAOptimizationResponse,
    ReferenceSolution,
    CompareSingleResponse,
    AlgorithmRunSummary,
    AlgorithmStatsSummary,
    MannWhitneyResult,
    WinnerAnalysis,
    CompareExperimentResponse,
)
from solar_model import SolarModelEngine
from pso_engine import PSOOptimizer
from ga_engine import GAOptimizer


class BenchmarkEngine:
    """
    Comparative Experiment Runner & Statistical Analysis Engine for PSO vs GA.
    Enforces identical solar models, search boundaries, seed schedules, and equal evaluation budgets.
    """

    def __init__(
        self,
        solar_engine: SolarModelEngine,
        pso_optimizer: PSOOptimizer,
        ga_optimizer: GAOptimizer,
    ):
        self.solar_engine = solar_engine
        self.pso_optimizer = pso_optimizer
        self.ga_optimizer = ga_optimizer

    @staticmethod
    def _compute_gap_pct(alg_energy: float, ref_energy: float) -> float:
        if ref_energy <= 1e-9 or not np.isfinite(ref_energy):
            return 0.0
        gap = ((ref_energy - alg_energy) / ref_energy) * 100.0
        return float(round(gap, 4))

    @staticmethod
    def _best_so_far_at_checkpoints(
        eval_points: List[int],
        best_energies: List[float],
        checkpoints: np.ndarray,
    ) -> np.ndarray:
        """
        Monotonic step-function lookup of best-so-far fitness at common cumulative evaluation counts.
        Ensures fair horizontal axis comparison between algorithms with different step sizes.
        """
        ev = np.asarray(eval_points, dtype=float)
        en = np.asarray(best_energies, dtype=float)
        out = np.zeros(len(checkpoints), dtype=float)
        for idx, cp in enumerate(checkpoints):
            pos = int(np.searchsorted(ev, cp, side="right")) - 1
            if pos < 0:
                pos = 0
            out[idx] = en[pos]
        return out

    @staticmethod
    def _compute_stats_summary(
        algorithm: str,
        runs: List[AlgorithmRunSummary],
        success_threshold_pct: float,
    ) -> AlgorithmStatsSummary:
        energies = np.array([r.best_energy for r in runs], dtype=float)
        times = np.array([r.runtime_seconds for r in runs], dtype=float)
        gaps = np.array([r.optimization_gap_pct for r in runs], dtype=float)

        best_idx = int(np.argmax(energies))
        q1 = float(np.percentile(energies, 25))
        q3 = float(np.percentile(energies, 75))
        iqr = q3 - q1

        std_e = float(np.std(energies, ddof=1)) if len(energies) > 1 else 0.0
        std_t = float(np.std(times, ddof=1)) if len(times) > 1 else 0.0

        success_count = sum(1 for r in runs if r.optimization_gap_pct <= success_threshold_pct)
        success_rate = (success_count / len(runs)) * 100.0 if len(runs) > 0 else 0.0

        return AlgorithmStatsSummary(
            algorithm=algorithm,
            best_fitness=float(round(float(np.max(energies)), 4)),
            mean_best_fitness=float(round(float(np.mean(energies)), 4)),
            median_best_fitness=float(round(float(np.median(energies)), 4)),
            worst_best_fitness=float(round(float(np.min(energies)), 4)),
            std_dev=float(round(std_e, 6)),
            q1=float(round(q1, 4)),
            q3=float(round(q3, 4)),
            iqr=float(round(iqr, 6)),
            mean_execution_time=float(round(float(np.mean(times)), 4)),
            median_execution_time=float(round(float(np.median(times)), 4)),
            std_execution_time=float(round(std_t, 4)),
            min_execution_time=float(round(float(np.min(times)), 4)),
            max_execution_time=float(round(float(np.max(times)), 4)),
            best_tilt=float(round(runs[best_idx].best_tilt, 2)),
            best_azimuth=float(round(runs[best_idx].best_azimuth, 2)),
            mean_optimization_gap_pct=float(round(float(np.mean(gaps)), 4)),
            success_rate_pct=float(round(success_rate, 2)),
            all_fitness_values=[float(round(v, 4)) for v in energies],
            all_runtime_values=[float(round(v, 4)) for v in times],
        )

    @staticmethod
    def _run_mann_whitney(
        pso_energies: List[float],
        ga_energies: List[float],
        alpha: float,
    ) -> MannWhitneyResult:
        a = np.asarray(pso_energies, dtype=float)
        b = np.asarray(ga_energies, dtype=float)

        med_pso = float(np.median(a))
        med_ga = float(np.median(b))
        mean_pso = float(np.mean(a))
        mean_ga = float(np.mean(b))

        if abs(med_pso - med_ga) > 1e-9:
            leader = "PSO" if med_pso > med_ga else "GA"
        elif abs(mean_pso - mean_ga) > 1e-9:
            leader = "PSO" if mean_pso > mean_ga else "GA"
        else:
            leader = "Tie"

        # Handle completely identical distributions safely
        if np.all(a == b) and np.ptp(a) == 0.0 and np.ptp(b) == 0.0:
            n = len(a)
            u_stat = float((n * n) / 2.0)
            p_val = 1.0
            interp = (
                f"Both PSO and GA achieved identical final fitness across all {n} runs "
                f"(U = {u_stat:.1f}, p = {p_val:.4f} >= α = {alpha}). "
                f"There is no statistically significant difference in final objective quality."
            )
            return MannWhitneyResult(
                u_statistic=u_stat,
                p_value=p_val,
                significance_level=alpha,
                is_significant=False,
                better_median_algorithm="Tie",
                interpretation=interp,
            )

        res = mannwhitneyu(a, b, alternative="two-sided")
        u_stat = float(res.statistic)
        p_val = float(res.pvalue)
        is_sig = bool(p_val < alpha)

        if is_sig:
            interp = (
                f"With U = {u_stat:.2f} and p = {p_val:.6f} (< α = {alpha}), we reject the null hypothesis of equal distributions. "
                f"There is statistically significant evidence of a performance difference between PSO (median {med_pso:.4f} kWh/day) "
                f"and GA (median {med_ga:.4f} kWh/day), with {leader} achieving the higher distribution."
            )
        else:
            interp = (
                f"With U = {u_stat:.2f} and p = {p_val:.6f} (>= α = {alpha}), we fail to reject the null hypothesis. "
                f"There is no statistically significant difference between PSO (median {med_pso:.4f}, mean {mean_pso:.4f} kWh/day) "
                f"and GA (median {med_ga:.4f}, mean {mean_ga:.4f} kWh/day) under the {alpha} significance level."
            )

        return MannWhitneyResult(
            u_statistic=float(round(u_stat, 4)),
            p_value=float(round(p_val, 6)),
            significance_level=alpha,
            is_significant=is_sig,
            better_median_algorithm=leader,
            interpretation=interp,
        )

    @staticmethod
    def _build_winner_analysis(
        pso_stats: AlgorithmStatsSummary,
        ga_stats: AlgorithmStatsSummary,
        mw: MannWhitneyResult,
        agg_convergence: List[Dict[str, Any]],
        reference: ReferenceSolution,
        num_runs: int,
        budget: int,
    ) -> WinnerAnalysis:
        # 1. Accuracy leader (mean best fitness, tiebreak best fitness)
        if abs(pso_stats.mean_best_fitness - ga_stats.mean_best_fitness) > 1e-6:
            acc_leader = "PSO" if pso_stats.mean_best_fitness > ga_stats.mean_best_fitness else "GA"
        elif abs(pso_stats.best_fitness - ga_stats.best_fitness) > 1e-6:
            acc_leader = "PSO" if pso_stats.best_fitness > ga_stats.best_fitness else "GA"
        else:
            acc_leader = "Tie"

        # 2. Consistency / Stability leader (lower std dev & higher success rate)
        if abs(pso_stats.std_dev - ga_stats.std_dev) > 1e-6:
            cons_leader = "PSO" if pso_stats.std_dev < ga_stats.std_dev else "GA"
        elif abs(pso_stats.success_rate_pct - ga_stats.success_rate_pct) > 1e-4:
            cons_leader = "PSO" if pso_stats.success_rate_pct > ga_stats.success_rate_pct else "GA"
        else:
            cons_leader = "Tie"

        # 3. Runtime speed leader
        if abs(pso_stats.mean_execution_time - ga_stats.mean_execution_time) > 1e-4:
            speed_leader = "PSO" if pso_stats.mean_execution_time < ga_stats.mean_execution_time else "GA"
        else:
            speed_leader = "Tie"

        # 4. Early convergence speed leader (mean energy AUC across evaluation checkpoints)
        pso_auc = float(np.mean([pt["pso_mean"] for pt in agg_convergence])) if agg_convergence else 0.0
        ga_auc = float(np.mean([pt["ga_mean"] for pt in agg_convergence])) if agg_convergence else 0.0
        if abs(pso_auc - ga_auc) > 1e-5:
            conv_leader = "PSO" if pso_auc > ga_auc else "GA"
        else:
            conv_leader = "Tie"

        leaders = {acc_leader, cons_leader, speed_leader, conv_leader} - {"Tie"}
        has_tradeoffs = len(leaders) > 1 or (not mw.is_significant and len(leaders) >= 1)

        narrative: List[str] = []

        # Accuracy point
        if acc_leader == "Tie":
            narrative.append(
                f"Solution Quality: Both PSO and GA achieved matching mean modeled daily energy of "
                f"{pso_stats.mean_best_fitness:.4f} kWh/day across {num_runs} independent runs "
                f"(mean gap {pso_stats.mean_optimization_gap_pct:.4f}% vs 1° grid-search reference {reference.energy_kwh_per_day:.4f} kWh/day)."
            )
        else:
            diff = abs(pso_stats.mean_best_fitness - ga_stats.mean_best_fitness)
            narrative.append(
                f"Solution Quality: {acc_leader} attained a higher mean modeled energy across {num_runs} runs "
                f"(PSO: {pso_stats.mean_best_fitness:.4f} kWh/day [gap {pso_stats.mean_optimization_gap_pct:.3f}%] vs "
                f"GA: {ga_stats.mean_best_fitness:.4f} kWh/day [gap {ga_stats.mean_optimization_gap_pct:.3f}%], difference Δ = {diff:.4f} kWh/day)."
            )

        # Consistency point
        if cons_leader == "Tie":
            narrative.append(
                f"Consistency & Reliability: Both algorithms exhibited identical variability (SD = {pso_stats.std_dev:.6f} kWh/day) "
                f"and achieved {pso_stats.success_rate_pct:.1f}% vs {ga_stats.success_rate_pct:.1f}% success rates."
            )
        else:
            narrative.append(
                f"Consistency & Reliability: {cons_leader} demonstrated tighter run-to-run repeatability "
                f"(PSO SD = {pso_stats.std_dev:.5f}, worst = {pso_stats.worst_best_fitness:.4f} vs "
                f"GA SD = {ga_stats.std_dev:.5f}, worst = {ga_stats.worst_best_fitness:.4f} kWh/day)."
            )

        # Convergence point
        if conv_leader == "Tie":
            narrative.append(
                f"Convergence Trajectory: Within the shared {budget}-evaluation budget, PSO and GA displayed comparable average anytime energy profiles "
                f"(area-under-curve: {pso_auc:.4f} vs {ga_auc:.4f})."
            )
        else:
            narrative.append(
                f"Convergence Trajectory: {conv_leader} reached higher intermediate energy values earlier in the {budget}-evaluation budget "
                f"(mean convergence AUC: PSO {pso_auc:.4f} vs GA {ga_auc:.4f} kWh/day)."
            )

        # Runtime & Overhead point
        narrative.append(
            f"Computational Overhead: PSO averaged {pso_stats.mean_execution_time:.4f}s per run while GA averaged "
            f"{ga_stats.mean_execution_time:.4f}s per run under identical solar physics evaluation."
        )

        # Statistical significance point
        narrative.append(f"Statistical Inference: {mw.interpretation}")

        # Overall balanced recommendation strictly supported by numbers
        if acc_leader == "Tie" and cons_leader == "Tie" and not mw.is_significant:
            if speed_leader != "Tie":
                rec = f"Equivalent Final Accuracy — {speed_leader} Slightly Faster in Runtime"
            else:
                rec = "Comparable Overall Performance (No Significant Difference)"
        elif mw.is_significant:
            if len(leaders) == 1:
                only = next(iter(leaders))
                rec = f"{only} Outperforms Across Measured Criteria (Statistically Significant, p = {mw.p_value:.4g})"
            else:
                rec = f"{mw.better_median_algorithm} Leads on Final Fitness (p = {mw.p_value:.4g}) With Multi-Metric Trade-Offs"
        else:
            if len(leaders) == 1:
                only = next(iter(leaders))
                rec = f"{only} Shows Practical Advantage on Observed Metrics (Not Statistically Significant at α = {mw.significance_level})"
            else:
                rec = "Trade-Off Between Algorithms (No Statistically Significant Difference in Final Fitness)"

        return WinnerAnalysis(
            accuracy_leader=acc_leader,
            consistency_leader=cons_leader,
            speed_leader=speed_leader,
            convergence_leader=conv_leader,
            overall_recommendation=rec,
            has_tradeoffs=has_tradeoffs,
            narrative=narrative,
        )

    def compare_single(
        self,
        pso_params: PSOParams,
        ga_params: GAParams,
        solar_params: SolarSystemParams,
        boundaries: SearchBoundaries,
        evaluation_budget: Optional[int] = None,
        initial_orientation: Optional[Dict[str, float]] = None,
    ) -> CompareSingleResponse:
        comp_id = f"cmp1-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.datetime.now().isoformat()

        budget = evaluation_budget or (pso_params.num_particles * (pso_params.num_iterations + 1))

        ref_dict = self.solar_engine.reference_grid_search(solar_params, boundaries, step_deg=1.0)
        ref = ReferenceSolution(**ref_dict)

        pso_res = self.pso_optimizer.optimize(
            pso_params=pso_params,
            solar_params=solar_params,
            boundaries=boundaries,
            initial_orientation=initial_orientation,
            run_id=f"{comp_id}-pso",
            max_evaluations=budget,
            verbose=True,
        )

        ga_res = self.ga_optimizer.optimize(
            ga_params=ga_params,
            solar_params=solar_params,
            boundaries=boundaries,
            initial_orientation=initial_orientation,
            run_id=f"{comp_id}-ga",
            max_evaluations=budget,
            verbose=True,
        )

        pso_gap = self._compute_gap_pct(pso_res.best_energy_kwh_per_day, ref.energy_kwh_per_day)
        ga_gap = self._compute_gap_pct(ga_res.best_energy_kwh_per_day, ref.energy_kwh_per_day)

        return CompareSingleResponse(
            comparison_id=comp_id,
            timestamp=timestamp,
            evaluation_budget=budget,
            pso_result=pso_res,
            ga_result=ga_res,
            reference=ref,
            pso_gap_pct=pso_gap,
            ga_gap_pct=ga_gap,
        )

    def compare_experiment(
        self,
        pso_params: PSOParams,
        ga_params: GAParams,
        solar_params: SolarSystemParams,
        boundaries: SearchBoundaries,
        num_runs: int = 30,
        evaluation_budget: int = 1020,
        base_seed: int = 42,
        success_threshold_pct: float = 1.0,
        significance_level: float = 0.05,
    ) -> CompareExperimentResponse:
        t0 = time.time()
        exp_id = f"exp-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.datetime.now().isoformat()

        if evaluation_budget < max(pso_params.num_particles, ga_params.population_size):
            raise ValueError(
                f"Evaluation budget ({evaluation_budget}) must be at least max population size "
                f"({max(pso_params.num_particles, ga_params.population_size)})."
            )

        # 1. Independent Grid-Search Reference (1° resolution)
        ref_dict = self.solar_engine.reference_grid_search(solar_params, boundaries, step_deg=1.0)
        ref = ReferenceSolution(**ref_dict)

        # 2. Deterministic distinct seed schedule
        seed_schedule = [base_seed + i for i in range(num_runs)]

        pso_runs: List[AlgorithmRunSummary] = []
        ga_runs: List[AlgorithmRunSummary] = []

        best_pso_full: Optional[OptimizationResponse] = None
        best_ga_full: Optional[GAOptimizationResponse] = None

        # Common evaluation axis checkpoints
        num_checkpoints = min(60, max(10, evaluation_budget // 20))
        checkpoints = np.unique(
            np.round(np.linspace(min(pso_params.num_particles, ga_params.population_size), evaluation_budget, num_checkpoints)).astype(int)
        )

        pso_interp_matrix = np.zeros((num_runs, len(checkpoints)), dtype=float)
        ga_interp_matrix = np.zeros((num_runs, len(checkpoints)), dtype=float)

        # 3. Execute N independent paired runs under identical conditions & budget
        for i, seed in enumerate(seed_schedule):
            # PSO Run
            run_pso_cfg = pso_params.model_copy(update={"random_seed": seed})
            pso_res = self.pso_optimizer.optimize(
                pso_params=run_pso_cfg,
                solar_params=solar_params,
                boundaries=boundaries,
                run_id=f"{exp_id}-pso-{i+1}",
                max_evaluations=evaluation_budget,
                verbose=False,
            )
            pso_gap = self._compute_gap_pct(pso_res.best_energy_kwh_per_day, ref.energy_kwh_per_day)
            pso_eval_pts = [pt["evaluations"] for pt in pso_res.convergence_history]
            pso_best_pts = [pt["gbest_energy"] for pt in pso_res.convergence_history]
            pso_interp_matrix[i, :] = self._best_so_far_at_checkpoints(pso_eval_pts, pso_best_pts, checkpoints)

            pso_runs.append(
                AlgorithmRunSummary(
                    run_index=i + 1,
                    seed=seed,
                    best_tilt=pso_res.best_tilt,
                    best_azimuth=pso_res.best_azimuth,
                    best_energy=pso_res.best_energy_kwh_per_day,
                    runtime_seconds=pso_res.runtime_seconds,
                    total_evaluations=pso_res.total_evaluations,
                    optimization_gap_pct=pso_gap,
                    success=bool(pso_gap <= success_threshold_pct),
                    convergence=[
                        {
                            "evaluations": pt["evaluations"],
                            "best_energy": pt["gbest_energy"],
                            "mean_energy": pt["mean_energy"],
                        }
                        for pt in pso_res.convergence_history
                    ],
                )
            )
            if best_pso_full is None or pso_res.best_energy_kwh_per_day > best_pso_full.best_energy_kwh_per_day:
                best_pso_full = pso_res

            # GA Run
            run_ga_cfg = ga_params.model_copy(update={"random_seed": seed, "max_evaluations": evaluation_budget})
            ga_res = self.ga_optimizer.optimize(
                ga_params=run_ga_cfg,
                solar_params=solar_params,
                boundaries=boundaries,
                run_id=f"{exp_id}-ga-{i+1}",
                max_evaluations=evaluation_budget,
                verbose=False,
            )
            ga_gap = self._compute_gap_pct(ga_res.best_energy_kwh_per_day, ref.energy_kwh_per_day)
            ga_eval_pts = [pt["evaluations"] for pt in ga_res.convergence_history]
            ga_best_pts = [pt["best_energy"] for pt in ga_res.convergence_history]
            ga_interp_matrix[i, :] = self._best_so_far_at_checkpoints(ga_eval_pts, ga_best_pts, checkpoints)

            ga_runs.append(
                AlgorithmRunSummary(
                    run_index=i + 1,
                    seed=seed,
                    best_tilt=ga_res.best_tilt,
                    best_azimuth=ga_res.best_azimuth,
                    best_energy=ga_res.best_energy_kwh_per_day,
                    runtime_seconds=ga_res.runtime_seconds,
                    total_evaluations=ga_res.total_evaluations,
                    optimization_gap_pct=ga_gap,
                    success=bool(ga_gap <= success_threshold_pct),
                    convergence=[
                        {
                            "evaluations": pt["evaluations"],
                            "best_energy": pt["best_energy"],
                            "mean_energy": pt["mean_energy"],
                        }
                        for pt in ga_res.convergence_history
                    ],
                )
            )
            if best_ga_full is None or ga_res.best_energy_kwh_per_day > best_ga_full.best_energy_kwh_per_day:
                best_ga_full = ga_res

        # 4. Aggregate convergence curves aligned by evaluation budget
        aggregated_convergence: List[Dict[str, Any]] = []
        for idx, cp in enumerate(checkpoints):
            p_col = pso_interp_matrix[:, idx]
            g_col = ga_interp_matrix[:, idx]
            aggregated_convergence.append({
                "evaluations": int(cp),
                "pso_mean": float(round(float(np.mean(p_col)), 4)),
                "pso_std": float(round(float(np.std(p_col, ddof=1)) if num_runs > 1 else 0.0, 5)),
                "pso_min": float(round(float(np.min(p_col)), 4)),
                "pso_max": float(round(float(np.max(p_col)), 4)),
                "pso_best_run": float(round(float(np.max(p_col)), 4)),
                "ga_mean": float(round(float(np.mean(g_col)), 4)),
                "ga_std": float(round(float(np.std(g_col, ddof=1)) if num_runs > 1 else 0.0, 5)),
                "ga_min": float(round(float(np.min(g_col)), 4)),
                "ga_max": float(round(float(np.max(g_col)), 4)),
                "ga_best_run": float(round(float(np.max(g_col)), 4)),
            })

        # 5. Summary metrics & Mann-Whitney U test
        pso_stats = self._compute_stats_summary("PSO", pso_runs, success_threshold_pct)
        ga_stats = self._compute_stats_summary("GA", ga_runs, success_threshold_pct)
        mann_whitney = self._run_mann_whitney(
            pso_stats.all_fitness_values,
            ga_stats.all_fitness_values,
            significance_level,
        )

        # 6. Dynamic Winner & Trade-Off Analysis
        winner_analysis = self._build_winner_analysis(
            pso_stats=pso_stats,
            ga_stats=ga_stats,
            mw=mann_whitney,
            agg_convergence=aggregated_convergence,
            reference=ref,
            num_runs=num_runs,
            budget=evaluation_budget,
        )

        total_runtime = float(round(time.time() - t0, 3))
        print(
            f"\n=== [COMPARATIVE EXPERIMENT {exp_id}] N={num_runs}, Budget={evaluation_budget} | "
            f"PSO mean={pso_stats.mean_best_fitness:.4f}, GA mean={ga_stats.mean_best_fitness:.4f}, "
            f"MW p={mann_whitney.p_value:.4f} ({total_runtime:.2f}s) ==="
        )

        return CompareExperimentResponse(
            experiment_id=exp_id,
            timestamp=timestamp,
            num_runs=num_runs,
            evaluation_budget=evaluation_budget,
            base_seed=base_seed,
            seed_schedule=seed_schedule,
            success_threshold_pct=success_threshold_pct,
            pso_params=pso_params,
            ga_params=ga_params,
            solar_params=solar_params,
            boundaries=boundaries,
            reference=ref,
            pso_runs=pso_runs,
            ga_runs=ga_runs,
            pso_stats=pso_stats,
            ga_stats=ga_stats,
            aggregated_convergence=aggregated_convergence,
            mann_whitney=mann_whitney,
            winner_analysis=winner_analysis,
            representative_pso=best_pso_full,
            representative_ga=best_ga_full,
            total_runtime_seconds=total_runtime,
        )
