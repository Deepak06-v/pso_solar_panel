import sys
import unittest
import numpy as np

from schemas import SolarSystemParams, PSOParams, SearchBoundaries
from solar_model import SolarModelEngine
from pso_engine import PSOOptimizer


class TestSolarSwarmScientificEngine(unittest.TestCase):
    def setUp(self):
        self.solar_engine = SolarModelEngine()
        self.optimizer = PSOOptimizer(self.solar_engine)
        self.default_solar = SolarSystemParams()
        self.default_bounds = SearchBoundaries(min_tilt=0, max_tilt=60, min_azimuth=90, max_azimuth=270)

    def test_solar_evaluation_sensitivity(self):
        """Verify that different orientations yield different modeled energy generation."""
        south_eval = self.solar_engine.evaluate_orientation(15.0, 180.0, self.default_solar)
        east_eval = self.solar_engine.evaluate_orientation(15.0, 90.0, self.default_solar)
        flat_eval = self.solar_engine.evaluate_orientation(0.0, 180.0, self.default_solar)

        self.assertGreater(south_eval["energy_kwh_per_day"], 0.5)
        self.assertGreater(south_eval["energy_kwh_per_day"], east_eval["energy_kwh_per_day"])
        self.assertNotEqual(south_eval["energy_kwh_per_day"], flat_eval["energy_kwh_per_day"])

        # Check irradiance components sum
        beam = south_eval["beam_component_kwh"]
        diff = south_eval["diffuse_component_kwh"]
        ground = south_eval["ground_component_kwh"]
        total = south_eval["energy_kwh_per_day"]
        self.assertAlmostEqual(beam + diff + ground, total, delta=0.01)
        print("✓ Test 1: Solar orientation sensitivity and component conservation verified.")

    def test_pso_gbest_monotonicity(self):
        """Invariant: In a maximization PSO run, GBest fitness must be monotonically non-decreasing."""
        pso_params = PSOParams(num_particles=15, num_iterations=25, random_seed=42)
        res = self.optimizer.optimize(pso_params, self.default_solar, self.default_bounds)

        gbest_prev = -1.0
        for it_rec in res.iterations:
            self.assertGreaterEqual(
                it_rec.gbest_fitness,
                gbest_prev - 1e-9,
                f"GBest decreased at iteration {it_rec.iteration}: {it_rec.gbest_fitness} < {gbest_prev}"
            )
            gbest_prev = it_rec.gbest_fitness

        self.assertEqual(res.best_energy_kwh_per_day, res.iterations[-1].gbest_fitness)
        print("✓ Test 2: GBest strict monotonicity and history match verified.")

    def test_pso_pbest_non_regression(self):
        """Invariant: A particle's personal best (PBest) fitness must never decrease over iterations."""
        pso_params = PSOParams(num_particles=12, num_iterations=20, random_seed=123)
        res = self.optimizer.optimize(pso_params, self.default_solar, self.default_bounds)

        num_particles = len(res.iterations[0].particles)
        pbest_hist = {p.id: -1.0 for p in res.iterations[0].particles}

        for it_rec in res.iterations:
            for p in it_rec.particles:
                self.assertGreaterEqual(
                    p.pbest_fitness,
                    pbest_hist[p.id] - 1e-9,
                    f"Particle {p.id} PBest regressed at iter {it_rec.iteration}"
                )
                pbest_hist[p.id] = p.pbest_fitness
        print("✓ Test 3: Particle PBest non-regression invariant verified across all iterations.")

    def test_boundary_enforcement(self):
        """Invariant: All particle positions must strictly remain within the configured boundaries."""
        bounds = SearchBoundaries(min_tilt=10.0, max_tilt=45.0, min_azimuth=120.0, max_azimuth=240.0)
        pso_params = PSOParams(num_particles=15, num_iterations=25, velocity_limit_factor=0.35, random_seed=99)
        res = self.optimizer.optimize(pso_params, self.default_solar, bounds)

        for it_rec in res.iterations:
            for p in it_rec.particles:
                tilt, az = p.position
                self.assertTrue(bounds.min_tilt <= tilt <= bounds.max_tilt, f"Tilt out of bounds: {tilt}")
                self.assertTrue(bounds.min_azimuth <= az <= bounds.max_azimuth, f"Azimuth out of bounds: {az}")
        print("✓ Test 4: Strict boundary clipping and velocity constraint verified.")

    def test_test_1_search_boundaries(self):
        """Test 1: Search boundaries (Run A: 0°-60° tilt, 90°-270° az vs Run B: 30°-40° tilt, 220°-250° az).
        Run B MUST return tilt in [30, 40] and azimuth in [220, 250]."""
        bounds_a = SearchBoundaries(min_tilt=0.0, max_tilt=60.0, min_azimuth=90.0, max_azimuth=270.0)
        bounds_b = SearchBoundaries(min_tilt=30.0, max_tilt=40.0, min_azimuth=220.0, max_azimuth=250.0)
        pso = PSOParams(num_particles=20, num_iterations=40, random_seed=42)

        res_a = self.optimizer.optimize(pso, self.default_solar, bounds_a)
        res_b = self.optimizer.optimize(pso, self.default_solar, bounds_b)

        # Run A should find standard unconstrained optimum near ~13.7°, ~180.3°
        self.assertTrue(0.0 <= res_a.best_tilt <= 60.0)
        self.assertTrue(90.0 <= res_a.best_azimuth <= 270.0)

        # Run B MUST strictly be within [30, 40] and [220, 250]
        self.assertTrue(
            30.0 <= res_b.best_tilt <= 40.0,
            f"Run B optimal tilt {res_b.best_tilt} is outside restricted bounds [30.0, 40.0]"
        )
        self.assertTrue(
            220.0 <= res_b.best_azimuth <= 250.0,
            f"Run B optimal azimuth {res_b.best_azimuth} is outside restricted bounds [220.0, 250.0]"
        )

        # Also verify every single particle at every iteration remained within bounds B
        for it in res_b.iterations:
            for p in it.particles:
                self.assertTrue(30.0 <= p.position[0] <= 40.0, f"Particle tilt out of bounds: {p.position[0]}")
                self.assertTrue(220.0 <= p.position[1] <= 250.0, f"Particle azimuth out of bounds: {p.position[1]}")

        print(f"✓ Test 1 Passed: Run A -> [{res_a.best_tilt}°, {res_a.best_azimuth}°], Run B -> [{res_b.best_tilt}°, {res_b.best_azimuth}°] strictly inside [30-40°, 220-250°].")

    def test_test_2_particle_count(self):
        """Test 2: Number of particles (Run A: 10 particles vs Run B: 30 particles)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=10, num_iterations=20, random_seed=42), self.default_solar, self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=30, num_iterations=20, random_seed=42), self.default_solar, self.default_bounds)
        self.assertEqual(len(r1.iterations[0].particles), 10)
        self.assertEqual(len(r2.iterations[0].particles), 30)
        self.assertEqual(r1.num_particles, 10)
        self.assertEqual(r2.num_particles, 30)
        print("✓ Test 2 Passed: Particle count matches exact request (10 vs 30 particles).")

    def test_test_3_iterations(self):
        """Test 3: Number of iterations (Run A: 10 iterations vs Run B: 50 iterations)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=10, random_seed=42), self.default_solar, self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=50, random_seed=42), self.default_solar, self.default_bounds)
        self.assertEqual(len(r1.iterations), 11)  # iteration 0 + 10 updates
        self.assertEqual(len(r2.iterations), 51)  # iteration 0 + 50 updates
        self.assertEqual(r1.iterations_completed, 10)
        self.assertEqual(r2.iterations_completed, 50)
        print("✓ Test 3 Passed: Iteration history length scaled accurately (11 vs 51 total snapshots).")

    def test_test_4_random_seed(self):
        """Test 4: Random seed (Run A: Seed 42 vs Run B: Seed 123)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=20, num_iterations=20, random_seed=42), self.default_solar, self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=20, num_iterations=20, random_seed=123), self.default_solar, self.default_bounds)
        r3 = self.optimizer.optimize(PSOParams(num_particles=20, num_iterations=20, random_seed=42), self.default_solar, self.default_bounds)

        # Different seeds produce different stochastic trajectories
        self.assertNotEqual(r1.iterations[0].particles[0].position, r2.iterations[0].particles[0].position)
        # Same seed produces completely identical deterministic trajectory
        self.assertEqual(r1.iterations[0].particles[0].position, r3.iterations[0].particles[0].position)
        self.assertEqual(r1.best_energy_kwh_per_day, r3.best_energy_kwh_per_day)
        print("✓ Test 4 Passed: Seed change alters trajectory, identical seed yields deterministic reproducibility.")

    def test_test_5_panel_area(self):
        """Test 5: Panel area (Run A: 1 m² vs Run B: 2 m² -> Energy approximately doubles)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, random_seed=42), SolarSystemParams(panel_area_m2=1.0), self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, random_seed=42), SolarSystemParams(panel_area_m2=2.0), self.default_bounds)
        ratio = r2.best_energy_kwh_per_day / r1.best_energy_kwh_per_day
        self.assertAlmostEqual(ratio, 2.0, places=2)
        print(f"✓ Test 5 Passed: Panel area linear scaling verified (Run A: {r1.best_energy_kwh_per_day:.4f} kWh, Run B: {r2.best_energy_kwh_per_day:.4f} kWh, Ratio: {ratio:.4f}).")

    def test_test_6_pso_parameters(self):
        """Test 6: PSO parameters (Run A: w=0.4, c1=1.49, c2=1.49 vs Run B: w=0.9, c1=1.49, c2=1.49)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, inertia_weight=0.4, c1=1.49, c2=1.49, random_seed=42), self.default_solar, self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, inertia_weight=0.9, c1=1.49, c2=1.49, random_seed=42), self.default_solar, self.default_bounds)

        # Velocities and exploration trajectories must differ
        v1 = r1.iterations[5].particles[0].velocity
        v2 = r2.iterations[5].particles[0].velocity
        self.assertNotEqual(v1, v2)
        print(f"✓ Test 6 Passed: Changed inertia weight w entered calculation (Iter 5 v1: {v1} vs v2: {v2}).")

    def test_test_7_efficiency(self):
        """Test 7: Efficiency (Run A: 10% vs Run B: 20% -> Energy approximately doubles)."""
        r1 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, random_seed=42), SolarSystemParams(panel_efficiency=0.10), self.default_bounds)
        r2 = self.optimizer.optimize(PSOParams(num_particles=15, num_iterations=20, random_seed=42), SolarSystemParams(panel_efficiency=0.20), self.default_bounds)
        ratio = r2.best_energy_kwh_per_day / r1.best_energy_kwh_per_day
        self.assertAlmostEqual(ratio, 2.0, places=2)
        print(f"✓ Test 7 Passed: Efficiency linear scaling verified (Run A: {r1.best_energy_kwh_per_day:.4f} kWh, Run B: {r2.best_energy_kwh_per_day:.4f} kWh, Ratio: {ratio:.4f}).")


if __name__ == "__main__":
    unittest.main()
