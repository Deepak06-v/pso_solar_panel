import time
import uuid
import datetime
from typing import Dict, Any, List, Optional, Tuple
import numpy as np

from schemas import (
    GAParams,
    SolarSystemParams,
    SearchBoundaries,
    ChromosomeState,
    GenerationRecord,
    GAOptimizationResponse,
)
from solar_model import SolarModelEngine


class GAOptimizer:
    """
    Real-Valued Genetic Algorithm (GA) Engine for Maximizing Solar Panel Energy Generation.
    Uses identical solar-energy objective function and constraints as PSO.

    Workflow:
      1. Uniform population initialization within [tilt_bounds, azimuth_bounds]
      2. Vectorized solar fitness evaluation (explicitly counting every new evaluation)
      3. Elitism preservation (top k individuals retain stored fitness without re-evaluation)
      4. Tournament selection (k-way)
      5. BLX-alpha blend crossover
      6. Dimension-independent Gaussian mutation + boundary clipping
      7. Strict evaluation-budget termination (handling partial final generations cleanly)
    """

    def __init__(self, solar_engine: SolarModelEngine):
        self.solar_engine = solar_engine

    @staticmethod
    def _tournament_select(
        population: np.ndarray,
        fitness: np.ndarray,
        tournament_size: int,
        rng: np.random.RandomState,
    ) -> np.ndarray:
        n = len(population)
        k = min(max(1, tournament_size), n)
        candidates = rng.choice(n, size=k, replace=False)
        winner_idx = candidates[int(np.argmax(fitness[candidates]))]
        return np.copy(population[winner_idx])

    @staticmethod
    def _blx_alpha_crossover(
        parent1: np.ndarray,
        parent2: np.ndarray,
        alpha: float,
        rng: np.random.RandomState,
    ) -> Tuple[np.ndarray, np.ndarray]:
        c_min = np.minimum(parent1, parent2)
        c_max = np.maximum(parent1, parent2)
        diff = c_max - c_min
        low = c_min - alpha * diff
        high = c_max + alpha * diff
        child1 = rng.uniform(low=low, high=high)
        child2 = rng.uniform(low=low, high=high)
        return child1, child2

    @staticmethod
    def _gaussian_mutate(
        chromosome: np.ndarray,
        mutation_prob: float,
        mutation_scale: float,
        span: np.ndarray,
        lb: np.ndarray,
        ub: np.ndarray,
        rng: np.random.RandomState,
    ) -> Tuple[np.ndarray, bool]:
        mutated = np.copy(chromosome)
        did_mutate = False
        for d in range(len(mutated)):
            if rng.uniform(0.0, 1.0) < mutation_prob:
                sigma = mutation_scale * span[d]
                mutated[d] += rng.normal(loc=0.0, scale=sigma)
                did_mutate = True

        # Safe numerical cleanup and boundary clamping
        mutated = np.where(np.isfinite(mutated), mutated, (lb + ub) / 2.0)
        mutated = np.clip(mutated, lb, ub)
        return mutated, did_mutate

    def optimize(
        self,
        ga_params: GAParams,
        solar_params: SolarSystemParams,
        boundaries: SearchBoundaries,
        initial_orientation: Optional[Dict[str, float]] = None,
        run_id: Optional[str] = None,
        max_evaluations: Optional[int] = None,
        verbose: bool = True,
    ) -> GAOptimizationResponse:
        start_time = time.time()
        run_id = run_id or f"ga-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.datetime.now().isoformat()

        rng = np.random.RandomState(ga_params.random_seed)

        pop_size = ga_params.population_size
        budget = max_evaluations if max_evaluations is not None else ga_params.max_evaluations
        if budget < pop_size:
            raise ValueError(f"Evaluation budget ({budget}) must be at least GA population size ({pop_size}).")

        elitism_count = min(ga_params.elitism_count, pop_size - 1)
        tournament_size = ga_params.tournament_size
        crossover_prob = ga_params.crossover_prob
        blx_alpha = ga_params.blx_alpha
        mutation_prob = ga_params.mutation_prob
        mutation_scale = ga_params.mutation_scale

        # Bounds: [tilt, azimuth]
        lb = np.array([boundaries.min_tilt, boundaries.min_azimuth], dtype=float)
        ub = np.array([boundaries.max_tilt, boundaries.max_azimuth], dtype=float)
        span = ub - lb

        # Baseline orientation for fair comparison against initial state (not counted against search budget)
        if initial_orientation is not None:
            init_tilt = float(np.clip(initial_orientation.get("tilt", 30.0), lb[0], ub[0]))
            init_az = float(np.clip(initial_orientation.get("azimuth", 180.0), lb[1], ub[1]))
        else:
            init_tilt = float(np.clip(30.0, lb[0], ub[0]))
            init_az = float(np.clip(180.0, lb[1], ub[1]))

        initial_eval = self.solar_engine.evaluate_orientation(init_tilt, init_az, solar_params)
        initial_energy = float(initial_eval["energy_kwh_per_day"])

        # 1. Initialize population uniformly within [lb, ub]
        population = rng.uniform(low=lb, high=ub, size=(pop_size, 2))
        population = np.clip(population, lb, ub)

        # 2. Evaluate initial population (counts toward budget)
        fitness = self.solar_engine.evaluate_batch(population[:, 0], population[:, 1], solar_params)
        eval_count = int(pop_size)

        best_idx = int(np.argmax(fitness))
        best_position = np.copy(population[best_idx])
        best_fitness = float(fitness[best_idx])

        generations_records: List[GenerationRecord] = []
        convergence_history: List[Dict[str, Any]] = []

        # Record Generation 0
        gen0_chromosomes = [
            ChromosomeState(
                id=i + 1,
                position=[float(round(population[i, 0], 2)), float(round(population[i, 1], 2))],
                fitness=float(round(fitness[i], 4)),
                is_elite=(i == best_idx and elitism_count > 0),
                origin="init",
            )
            for i in range(pop_size)
        ]

        generations_records.append(
            GenerationRecord(
                generation=0,
                evaluations=eval_count,
                chromosomes=gen0_chromosomes,
                best_position=[float(round(best_position[0], 2)), float(round(best_position[1], 2))],
                best_fitness=float(round(best_fitness, 4)),
                best_improved=True,
                mean_fitness=float(round(float(np.mean(fitness)), 4)),
                worst_fitness=float(round(float(np.min(fitness)), 4)),
            )
        )

        convergence_history.append({
            "generation": 0,
            "evaluations": eval_count,
            "best_energy": float(round(best_fitness, 4)),
            "mean_energy": float(round(float(np.mean(fitness)), 4)),
            "worst_energy": float(round(float(np.min(fitness)), 4)),
            "best_tilt": float(round(best_position[0], 2)),
            "best_azimuth": float(round(best_position[1], 2)),
        })

        if verbose:
            print(f"\n==================== [GA RUN {run_id}] ====================")
            print(f"Seed: {ga_params.random_seed}, Pop: {pop_size}, Budget: {budget} evals")
            print(f"Gen 0 Best: {best_fitness:.4f} kWh/day at [{best_position[0]:.2f}°, {best_position[1]:.2f}°]")

        # --- Main Evolutionary Loop (Strictly bounded by evaluation budget) ---
        gen = 0
        while eval_count < budget:
            gen += 1
            remaining_evals = budget - eval_count
            offspring_needed = min(pop_size - elitism_count, remaining_evals)
            if offspring_needed <= 0:
                break

            # Sort current population descending by fitness for elitism
            sorted_indices = np.argsort(-fitness)

            next_pop_list: List[np.ndarray] = []
            next_fit_list: List[float] = []
            next_origins: List[str] = []
            next_elite_flags: List[bool] = []

            # 3. Elitism: preserve top individuals WITHOUT re-evaluating fitness
            for e_idx in range(elitism_count):
                idx = sorted_indices[e_idx]
                next_pop_list.append(np.copy(population[idx]))
                next_fit_list.append(float(fitness[idx]))
                next_origins.append("elite")
                next_elite_flags.append(True)

            # 4 & 5 & 6. Selection, BLX-alpha Crossover, Gaussian Mutation for offspring
            offspring_candidates: List[np.ndarray] = []
            offspring_origins: List[str] = []

            while len(offspring_candidates) < offspring_needed:
                p1 = self._tournament_select(population, fitness, tournament_size, rng)
                p2 = self._tournament_select(population, fitness, tournament_size, rng)

                if rng.uniform(0.0, 1.0) < crossover_prob:
                    c1, c2 = self._blx_alpha_crossover(p1, p2, blx_alpha, rng)
                    origin_c1 = "crossover"
                    origin_c2 = "crossover"
                else:
                    c1, c2 = np.copy(p1), np.copy(p2)
                    origin_c1 = "init"
                    origin_c2 = "init"

                c1, m1 = self._gaussian_mutate(c1, mutation_prob, mutation_scale, span, lb, ub, rng)
                c2, m2 = self._gaussian_mutate(c2, mutation_prob, mutation_scale, span, lb, ub, rng)

                if m1:
                    origin_c1 = "mutation"
                if m2:
                    origin_c2 = "mutation"

                offspring_candidates.append(c1)
                offspring_origins.append(origin_c1)

                if len(offspring_candidates) < offspring_needed:
                    offspring_candidates.append(c2)
                    offspring_origins.append(origin_c2)

            offspring_arr = np.array(offspring_candidates, dtype=float)
            offspring_arr = np.clip(offspring_arr, lb, ub)

            # Evaluate ONLY the newly created offspring against the shared solar model
            offspring_fitness = self.solar_engine.evaluate_batch(
                offspring_arr[:, 0], offspring_arr[:, 1], solar_params
            )
            eval_count += len(offspring_arr)

            # Combine elites (with cached fitness) + evaluated offspring
            for j in range(len(offspring_arr)):
                next_pop_list.append(offspring_arr[j])
                next_fit_list.append(float(offspring_fitness[j]))
                next_origins.append(offspring_origins[j])
                next_elite_flags.append(False)

            population = np.array(next_pop_list, dtype=float)
            fitness = np.array(next_fit_list, dtype=float)

            # Track global best strictly monotonically
            gen_best_idx = int(np.argmax(fitness))
            gen_best_fit = float(fitness[gen_best_idx])
            best_improved_this_gen = False
            if gen_best_fit > best_fitness:
                best_fitness = gen_best_fit
                best_position = np.copy(population[gen_best_idx])
                best_improved_this_gen = True

            gen_chromosomes = [
                ChromosomeState(
                    id=i + 1,
                    position=[float(round(population[i, 0], 2)), float(round(population[i, 1], 2))],
                    fitness=float(round(fitness[i], 4)),
                    is_elite=next_elite_flags[i],
                    origin=next_origins[i],
                )
                for i in range(len(population))
            ]

            generations_records.append(
                GenerationRecord(
                    generation=gen,
                    evaluations=eval_count,
                    chromosomes=gen_chromosomes,
                    best_position=[float(round(best_position[0], 2)), float(round(best_position[1], 2))],
                    best_fitness=float(round(best_fitness, 4)),
                    best_improved=best_improved_this_gen,
                    mean_fitness=float(round(float(np.mean(fitness)), 4)),
                    worst_fitness=float(round(float(np.min(fitness)), 4)),
                )
            )

            convergence_history.append({
                "generation": gen,
                "evaluations": eval_count,
                "best_energy": float(round(best_fitness, 4)),
                "mean_energy": float(round(float(np.mean(fitness)), 4)),
                "worst_energy": float(round(float(np.min(fitness)), 4)),
                "best_tilt": float(round(best_position[0], 2)),
                "best_azimuth": float(round(best_position[1], 2)),
            })

        runtime = time.time() - start_time
        abs_diff = float(round(best_fitness - initial_energy, 4))
        pct_imp = float(round((abs_diff / initial_energy * 100.0) if initial_energy > 1e-6 else 0.0, 2))

        if verbose:
            print(f"Final GA Best (Gen {gen}, {eval_count} evals): {best_fitness:.4f} kWh/day at [{best_position[0]:.2f}°, {best_position[1]:.2f}°]")
            print(f"Duration: {runtime:.3f}s")
            print(f"===========================================================\n")

        return GAOptimizationResponse(
            run_id=run_id,
            timestamp=timestamp,
            algorithm="GA",
            best_tilt=float(round(best_position[0], 2)),
            best_azimuth=float(round(best_position[1], 2)),
            best_energy_kwh_per_day=float(round(best_fitness, 4)),
            initial_tilt=float(round(init_tilt, 2)),
            initial_azimuth=float(round(init_az, 2)),
            initial_energy_kwh_per_day=float(round(initial_energy, 4)),
            absolute_improvement_kwh=abs_diff,
            percentage_improvement=pct_imp,
            generations_completed=gen,
            population_size=pop_size,
            total_evaluations=eval_count,
            convergence_history=convergence_history,
            generations=generations_records,
            ga_params=ga_params,
            solar_params=solar_params,
            boundaries=boundaries,
            runtime_seconds=float(round(runtime, 4)),
        )
