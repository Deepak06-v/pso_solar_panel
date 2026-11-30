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

        # 3. Evaluate initial fitness for all particles
        fitness = np.zeros(num_particles, dtype=float)
        for i in range(num_particles):
            res = self.solar_engine.evaluate_orientation(positions[i, 0], positions[i, 1], solar_params)
            fitness[i] = res["energy_kwh_per_day"]

        # 4. Initialize Personal Best (PBest)
        pbest_positions = np.copy(positions)
        pbest_fitness = np.copy(fitness)

        # 5. Initialize Global Best (GBest)
        best_idx = int(np.argmax(pbest_fitness))
        gbest_position = np.copy(pbest_positions[best_idx])
        gbest_fitness = float(pbest_fitness[best_idx])

        # Logging initial swarm state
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
                particles=iter0_particles,
                gbest_position=[float(round(gbest_position[0], 2)), float(round(gbest_position[1], 2))],
                gbest_fitness=float(round(gbest_fitness, 4)),
                gbest_improved=True,
                mean_fitness=float(round(float(np.mean(fitness)), 4)),
            )
        )

        convergence_history.append({
            "iteration": 0,
            "gbest_energy": float(round(gbest_fitness, 4)),
            "mean_energy": float(round(float(np.mean(fitness)), 4)),
            "gbest_tilt": float(round(gbest_position[0], 2)),
            "gbest_azimuth": float(round(gbest_position[1], 2)),
        })

        # --- Main PSO Loop ---
        for it in range(1, num_iterations + 1):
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

            # 10. Re-evaluate fitness
            for i in range(num_particles):
                res = self.solar_engine.evaluate_orientation(positions[i, 0], positions[i, 1], solar_params)
                fitness[i] = res["energy_kwh_per_day"]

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
                    particles=iter_particles,
                    gbest_position=[float(round(gbest_position[0], 2)), float(round(gbest_position[1], 2))],
                    gbest_fitness=float(round(gbest_fitness, 4)),
                    gbest_improved=gbest_improved_this_iter,
                    mean_fitness=float(round(float(np.mean(fitness)), 4)),
                )
            )

            convergence_history.append({
                "iteration": it,
                "gbest_energy": float(round(gbest_fitness, 4)),
                "mean_energy": float(round(float(np.mean(fitness)), 4)),
                "gbest_tilt": float(round(gbest_position[0], 2)),
                "gbest_azimuth": float(round(gbest_position[1], 2)),
            })

        # Final result compilation
        runtime = time.time() - start_time
        abs_diff = float(round(gbest_fitness - initial_energy, 4))
        pct_imp = float(round((abs_diff / initial_energy * 100.0) if initial_energy > 1e-6 else 0.0, 2))

        final_pos_sample = [f"P{i+1}: [{positions[i, 0]:.1f}°, {positions[i, 1]:.1f}°]" for i in range(min(4, num_particles))]
        print(f"Final sample positions: {', '.join(final_pos_sample)}")
        print(f"Final GBest (Iter {num_iterations}): {gbest_fitness:.4f} kWh/day at [{gbest_position[0]:.2f}°, {gbest_position[1]:.2f}°]")
        print(f"Improvement: +{abs_diff:.4f} kWh/day (+{pct_imp:.2f}%)")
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
            iterations_completed=num_iterations,
            num_particles=num_particles,
            convergence_history=convergence_history,
            iterations=iterations_records,
            pso_params=pso_params,
            solar_params=solar_params,
            boundaries=boundaries,
            runtime_seconds=float(round(runtime, 3)),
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

        # Precompute solar geometry once for high speed
        self.solar_engine.get_precomputed_data(solar_params)

        energy_matrix = np.zeros((len(azimuths), len(tilts)), dtype=float)

        for i, az in enumerate(azimuths):
            for j, t in enumerate(tilts):
                res = self.solar_engine.evaluate_orientation(t, az, solar_params)
                energy_matrix[i, j] = res["energy_kwh_per_day"]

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
