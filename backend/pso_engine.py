import time
import uuid
import datetime
from typing import Dict, Any, List, Optional
import numpy as np

from schemas import (
    PSOParams,
    SolarSystemParams,
    SearchBoundaries,
    ParticleState,
    IterationRecord,
    OptimizationResponse,
)
from solar_model import SolarModelEngine


class PSOOptimizer:
    """
    Particle Swarm Optimization (PSO) Engine for Maximizing Solar Panel Energy Generation.
    Strictly follows the canonical PSO formulations:
      v_i(t+1) = w * v_i(t) + c1 * r1 * (PBest_i - x_i(t)) + c2 * r2 * (GBest - x_i(t))
      x_i(t+1) = x_i(t) + v_i(t+1)
    With boundary clipping and zeroing velocity on collision, deterministic seeds,
    and complete recorded iteration history.
    """

    def __init__(self, solar_engine: SolarModelEngine):
        self.solar_engine = solar_engine

    def optimize(
        self,
        pso_params: PSOParams,
        solar_params: SolarSystemParams,
        boundaries: SearchBoundaries,
        initial_orientation: Optional[Dict[str, float]] = None,
        run_id: Optional[str] = None,
        max_evaluations: Optional[int] = None,
        verbose: bool = True,
    ) -> OptimizationResponse:
        start_time = time.time()
        run_id = run_id or f"run-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.datetime.now().isoformat()

        # Seed random generator for determinism & reproducibility
        rng = np.random.RandomState(pso_params.random_seed)

        num_particles = pso_params.num_particles
        num_iterations = pso_params.num_iterations
        w = pso_params.inertia_weight
        c1 = pso_params.c1
        c2 = pso_params.c2

        # Bounds: [tilt, azimuth]
        lb = np.array([boundaries.min_tilt, boundaries.min_azimuth], dtype=float)
        ub = np.array([boundaries.max_tilt, boundaries.max_azimuth], dtype=float)
        span = ub - lb

        # Maximum velocity limits
        v_max = span * pso_params.velocity_limit_factor
        v_min = -v_max

        # 1. Initialize ALL particle positions uniformly within bounds (genuine swarm initialization)
        positions = rng.uniform(low=lb, high=ub, size=(num_particles, 2))

        # Baseline orientation for comparative reference
        if initial_orientation is not None:
            init_tilt = float(np.clip(initial_orientation.get("tilt", 30.0), lb[0], ub[0]))
            init_az = float(np.clip(initial_orientation.get("azimuth", 180.0), lb[1], ub[1]))
        else:
            # Default reference orientation: standard 30° tilt facing South (180°)
            init_tilt = float(np.clip(30.0, lb[0], ub[0]))
            init_az = float(np.clip(180.0, lb[1], ub[1]))

        # Evaluate initial orientation for baseline comparison
        initial_eval = self.solar_engine.evaluate_orientation(init_tilt, init_az, solar_params)
        initial_energy = initial_eval["energy_kwh_per_day"]

        # 2. Initialize velocities (random between -0.5*v_max and 0.5*v_max)
        velocities = rng.uniform(low=-0.5 * v_max, high=0.5 * v_max, size=(num_particles, 2))

        # 3. Evaluate initial fitness for all particles (respecting max_evaluations if provided)
        if max_evaluations is not None and max_evaluations < num_particles:
            raise ValueError(f"Evaluation budget ({max_evaluations}) must be at least swarm size ({num_particles}).")

        fitness = self.solar_engine.evaluate_batch(positions[:, 0], positions[:, 1], solar_params)
        eval_count = int(num_particles)

        # 4. Initialize Personal Best (PBest)
        pbest_positions = np.copy(positions)
        pbest_fitness = np.copy(fitness)

        # 5. Initialize Global Best (GBest)
        best_idx = int(np.argmax(pbest_fitness))
        gbest_position = np.copy(pbest_positions[best_idx])
        gbest_fitness = float(pbest_fitness[best_idx])

        # Logging initial swarm state
        if verbose:
            initial_pos_sample = [f"P{i+1}: [{positions[i, 0]:.1f}°, {positions[i, 1]:.1f}°]" for i in range(min(4, num_particles))]
            print(f"\n==================== [PSO RUN {run_id}] ====================")
            print(f"Timestamp: {timestamp}")
            print(f"Random seed: {pso_params.random_seed}")
            print(f"Swarm: {num_particles} particles, {num_iterations} iterations")
            print(f"Coefficients: w={w:.3f}, c1={c1:.3f}, c2={c2:.3f}, v_limit={pso_params.velocity_limit_factor:.2f}")
            print(f"Solar site: lat={solar_params.latitude}°, lon={solar_params.longitude}°, alt={solar_params.altitude}m")
            print(f"Solar panel: area={solar_params.panel_area_m2}m², eff={solar_params.panel_efficiency*100:.1f}%, albedo={solar_params.ground_albedo}")
            print(f"Boundaries: tilt=[{boundaries.min_tilt}°, {boundaries.max_tilt}°], azimuth=[{boundaries.min_azimuth}°, {boundaries.max_azimuth}°]")
            print(f"Initial sample positions: {', '.join(initial_pos_sample)}")
            print(f"Initial GBest (Iter 0): {gbest_fitness:.4f} kWh/day at [{gbest_position[0]:.2f}°, {gbest_position[1]:.2f}°]")
            print(f"Baseline comparison: {initial_energy:.4f} kWh/day at [{init_tilt:.1f}°, {init_az:.1f}°]")

        # Records of each iteration for frontend playback & scrub controls
        iterations_records: List[IterationRecord] = []
        convergence_history: List[Dict[str, Any]] = []

        # Record iteration 0 (initial state)
        iter0_particles: List[ParticleState] = []
        for i in range(num_particles):
            iter0_particles.append(
                ParticleState(
                    id=i + 1,
                    position=[float(round(positions[i, 0], 2)), float(round(positions[i, 1], 2))],
                    velocity=[float(round(velocities[i, 0], 3)), float(round(velocities[i, 1], 3))],
                    fitness=float(round(fitness[i], 4)),
                    pbest_position=[float(round(pbest_positions[i, 0], 2)), float(round(pbest_positions[i, 1], 2))],
                    pbest_fitness=float(round(pbest_fitness[i], 4)),
                )
            )

        iterations_records.append(
            IterationRecord(
                iteration=0,
                evaluations=eval_count,
                particles=iter0_particles,
                gbest_position=[float(round(gbest_position[0], 2)), float(round(gbest_position[1], 2))],
                gbest_fitness=float(round(gbest_fitness, 4)),
                gbest_improved=True,
                mean_fitness=float(round(float(np.mean(fitness)), 4)),
            )
        )

        convergence_history.append({
            "iteration": 0,
            "evaluations": eval_count,
            "gbest_energy": float(round(gbest_fitness, 4)),
            "mean_energy": float(round(float(np.mean(fitness)), 4)),
            "gbest_tilt": float(round(gbest_position[0], 2)),
            "gbest_azimuth": float(round(gbest_position[1], 2)),
        })

        # --- Main PSO Loop ---
        executed_iterations = 0
        max_iter_loop = num_iterations
        if max_evaluations is not None:
            remaining_budget = max_evaluations - eval_count
            max_allowed_iters = (remaining_budget + num_particles - 1) // num_particles
            max_iter_loop = max(0, max_allowed_iters)

        for it in range(1, max_iter_loop + 1):
            if max_evaluations is not None and eval_count >= max_evaluations:
                break

            gbest_improved_this_iter = False

            # Draw independent random vectors r1 and r2 for cognitive and social components
            r1 = rng.uniform(0.0, 1.0, size=(num_particles, 2))
            r2 = rng.uniform(0.0, 1.0, size=(num_particles, 2))

            # 6. Update velocities
            cognitive = c1 * r1 * (pbest_positions - positions)
            social = c2 * r2 * (gbest_position - positions)
            velocities = w * velocities + cognitive + social

            # 7. Apply velocity clamping [-v_max, v_max]
            velocities = np.clip(velocities, v_min, v_max)

            # 8. Update positions
            new_positions = positions + velocities

            # 9. Handle boundary collisions: clip positions and set velocity to 0 on hit boundary
            for dim in range(2):
                lower_hit = new_positions[:, dim] < lb[dim]
                upper_hit = new_positions[:, dim] > ub[dim]

                new_positions[lower_hit, dim] = lb[dim]
                velocities[lower_hit, dim] = 0.0

                new_positions[upper_hit, dim] = ub[dim]
                velocities[upper_hit, dim] = 0.0

            positions = new_positions

            # 10. Re-evaluate fitness (handling partial final iteration cleanly if budget is hit)
            eval_limit_this_iter = num_particles
            if max_evaluations is not None:
                eval_limit_this_iter = min(num_particles, max_evaluations - eval_count)

            new_fitness = self.solar_engine.evaluate_batch(
                positions[:eval_limit_this_iter, 0],
                positions[:eval_limit_this_iter, 1],
                solar_params,
            )
            fitness[:eval_limit_this_iter] = new_fitness
            eval_count += int(eval_limit_this_iter)

            for i in range(eval_limit_this_iter):
                # 11. Update PBest only when fitness strictly improves
                if fitness[i] > pbest_fitness[i]:
                    pbest_fitness[i] = fitness[i]
                    pbest_positions[i] = np.copy(positions[i])

            # 12. Update GBest only when swarm discovers a strictly better solution
            current_best_idx = int(np.argmax(pbest_fitness))
            if pbest_fitness[current_best_idx] > gbest_fitness:
                gbest_fitness = float(pbest_fitness[current_best_idx])
                gbest_position = np.copy(pbest_positions[current_best_idx])
                gbest_improved_this_iter = True

            executed_iterations = it

            # 13. Save full iteration history
            iter_particles: List[ParticleState] = []
            for i in range(num_particles):
                iter_particles.append(
                    ParticleState(
                        id=i + 1,
                        position=[float(round(positions[i, 0], 2)), float(round(positions[i, 1], 2))],
                        velocity=[float(round(velocities[i, 0], 3)), float(round(velocities[i, 1], 3))],
                        fitness=float(round(fitness[i], 4)),
                        pbest_position=[float(round(pbest_positions[i, 0], 2)), float(round(pbest_positions[i, 1], 2))],
                        pbest_fitness=float(round(pbest_fitness[i], 4)),
                    )
                )

            iterations_records.append(
                IterationRecord(
                    iteration=it,
                    evaluations=eval_count,
                    particles=iter_particles,
                    gbest_position=[float(round(gbest_position[0], 2)), float(round(gbest_position[1], 2))],
                    gbest_fitness=float(round(gbest_fitness, 4)),
                    gbest_improved=gbest_improved_this_iter,
                    mean_fitness=float(round(float(np.mean(fitness)), 4)),
                )
            )

            convergence_history.append({
                "iteration": it,
                "evaluations": eval_count,
                "gbest_energy": float(round(gbest_fitness, 4)),
                "mean_energy": float(round(float(np.mean(fitness)), 4)),
                "gbest_tilt": float(round(gbest_position[0], 2)),
                "gbest_azimuth": float(round(gbest_position[1], 2)),
            })

        # Final result compilation
        runtime = time.time() - start_time
        abs_diff = float(round(gbest_fitness - initial_energy, 4))
        pct_imp = float(round((abs_diff / initial_energy * 100.0) if initial_energy > 1e-6 else 0.0, 2))

        if verbose:
            final_pos_sample = [f"P{i+1}: [{positions[i, 0]:.1f}°, {positions[i, 1]:.1f}°]" for i in range(min(4, num_particles))]
            print(f"Final sample positions: {', '.join(final_pos_sample)}")
            print(f"Final GBest (Iter {executed_iterations}): {gbest_fitness:.4f} kWh/day at [{gbest_position[0]:.2f}°, {gbest_position[1]:.2f}°]")
            print(f"Total evaluations: {eval_count}, Improvement: +{abs_diff:.4f} kWh/day (+{pct_imp:.2f}%)")
            print(f"Executed iterations: {len(iterations_records)-1}, Duration: {runtime:.3f}s")
            print(f"===========================================================\n")

        return OptimizationResponse(
            run_id=run_id,
            timestamp=timestamp,
            best_tilt=float(round(gbest_position[0], 2)),
            best_azimuth=float(round(gbest_position[1], 2)),
            best_energy_kwh_per_day=float(round(gbest_fitness, 4)),
            initial_tilt=float(round(init_tilt, 2)),
            initial_azimuth=float(round(init_az, 2)),
            initial_energy_kwh_per_day=float(round(initial_energy, 4)),
            absolute_improvement_kwh=abs_diff,
            percentage_improvement=pct_imp,
            iterations_completed=executed_iterations,
            num_particles=num_particles,
            total_evaluations=eval_count,
            convergence_history=convergence_history,
            iterations=iterations_records,
            pso_params=pso_params,
            solar_params=solar_params,
            boundaries=boundaries,
            runtime_seconds=float(round(runtime, 4)),
        )

    def generate_landscape(
        self,
        solar_params: SolarSystemParams,
        boundaries: SearchBoundaries,
        grid_resolution: int = 35,
    ) -> Dict[str, Any]:
        """
        Evaluate solar energy objective function across a 2D grid of (tilt, azimuth).
        Used by the interactive search-space heatmap.
        """
        tilts = np.linspace(boundaries.min_tilt, boundaries.max_tilt, grid_resolution)
        azimuths = np.linspace(boundaries.min_azimuth, boundaries.max_azimuth, grid_resolution)

        tt, aa = np.meshgrid(tilts, azimuths)
        flat_energies = self.solar_engine.evaluate_batch(tt.ravel(), aa.ravel(), solar_params)
        energy_matrix = flat_energies.reshape(len(azimuths), len(tilts))

        min_val = float(np.min(energy_matrix))
        max_val = float(np.max(energy_matrix))

        max_idx = np.unravel_index(np.argmax(energy_matrix), energy_matrix.shape)
        opt_az = float(azimuths[max_idx[0]])
        opt_tilt = float(tilts[max_idx[1]])

        return {
            "tilts": [float(round(t, 2)) for t in tilts],
            "azimuths": [float(round(a, 2)) for a in azimuths],
            "energy_matrix": [[float(round(v, 4)) for v in row] for row in energy_matrix],
            "min_energy": float(round(min_val, 4)),
            "max_energy": float(round(max_val, 4)),
            "optimal_tilt": float(round(opt_tilt, 2)),
            "optimal_azimuth": float(round(opt_az, 2)),
            "optimal_energy": float(round(max_val, 4)),
        }
