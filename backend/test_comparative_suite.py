import unittest
import numpy as np

from schemas import SolarSystemParams, PSOParams, GAParams, SearchBoundaries
from solar_model import SolarModelEngine
from pso_engine import PSOOptimizer
from ga_engine import GAOptimizer
from benchmark_engine import BenchmarkEngine


class TestComparativePSOvsGA(unittest.TestCase):
    def setUp(self):
        self.solar_engine = SolarModelEngine()
        self.pso = PSOOptimizer(self.solar_engine)
        self.ga = GAOptimizer(self.solar_engine)
        self.benchmark = BenchmarkEngine(self.solar_engine, self.pso, self.ga)
        self.solar = SolarSystemParams()
        self.bounds = SearchBoundaries(min_tilt=0.0, max_tilt=60.0, min_azimuth=90.0, max_azimuth=270.0)

    def test_ga_budget_boundaries_monotonicity_and_elitism(self):
        """Verify GA stays within bounds, respects exact evaluation budget, reuses elite fitness, and is non-decreasing."""
        bounds = SearchBoundaries(min_tilt=20.0, max_tilt=45.0, min_azimuth=140.0, max_azimuth=220.0)
        ga_params = GAParams(
            population_size=20,
            max_evaluations=1020,
            tournament_size=3,
            crossover_prob=0.8,
            blx_alpha=0.5,
            mutation_prob=0.1,
            mutation_scale=0.05,
            elitism_count=1,
            random_seed=42,
        )
        res = self.ga.optimize(ga_params, self.solar, bounds, verbose=False)

        self.assertEqual(res.total_evaluations, 1020)
        self.assertEqual(res.generations[-1].evaluations, 1020)
        self.assertTrue(20.0 <= res.best_tilt <= 45.0)
        self.assertTrue(140.0 <= res.best_azimuth <= 220.0)

        prev_best = -1.0
        for g_rec in res.generations:
            self.assertGreaterEqual(g_rec.best_fitness, prev_best - 1e-9)
            prev_best = g_rec.best_fitness
            for c in g_rec.chromosomes:
                t, az = c.position
                self.assertTrue(20.0 <= t <= 45.0, f"GA tilt out of bounds: {t}")
                self.assertTrue(140.0 <= az <= 220.0, f"GA azimuth out of bounds: {az}")
            if g_rec.generation > 0:
                elites = [c for c in g_rec.chromosomes if c.is_elite]
                self.assertEqual(len(elites), 1)

        # Final best fitness matches exact solar evaluation of best orientation
        direct_eval = self.solar_engine.evaluate_orientation(res.best_tilt, res.best_azimuth, self.solar)
        self.assertAlmostEqual(res.best_energy_kwh_per_day, direct_eval["energy_kwh_per_day"], delta=0.002)
        print(f"✓ GA Test Passed: {res.generations_completed} gens, {res.total_evaluations} evals -> {res.best_energy_kwh_per_day:.4f} kWh/day at [{res.best_tilt}°, {res.best_azimuth}°]")

    def test_ga_deterministic_seed_and_mutation_variation(self):
        """Verify GA is deterministic for fixed seed and differs across seeds."""
        g1 = self.ga.optimize(GAParams(random_seed=42), self.solar, self.bounds, verbose=False)
        g2 = self.ga.optimize(GAParams(random_seed=42), self.solar, self.bounds, verbose=False)
        g3 = self.ga.optimize(GAParams(random_seed=123), self.solar, self.bounds, verbose=False)

        self.assertEqual(g1.generations[0].chromosomes[0].position, g2.generations[0].chromosomes[0].position)
        self.assertEqual(g1.best_energy_kwh_per_day, g2.best_energy_kwh_per_day)
        self.assertNotEqual(g1.generations[0].chromosomes[0].position, g3.generations[0].chromosomes[0].position)
        print("✓ GA Reproducibility & Seed Sensitivity Passed.")

    def test_equal_budget_partial_generation_handling(self):
        """Verify budget enforcement even when budget does not divide cleanly by (pop_size - elitism)."""
        res_ga = self.ga.optimize(GAParams(population_size=20, elitism_count=1, max_evaluations=100, random_seed=7), self.solar, self.bounds, verbose=False)
        res_pso = self.pso.optimize(PSOParams(num_particles=20, num_iterations=50, random_seed=7), self.solar, self.bounds, max_evaluations=100, verbose=False)
        self.assertEqual(res_ga.total_evaluations, 100)
        self.assertEqual(res_pso.total_evaluations, 100)
        print("✓ Equal Budget & Partial Generation Cap Passed (both exact 100 evals).")

    def test_full_30_run_comparative_experiment(self):
        """Verify full 30-run comparative experiment, grid reference, stats, and Mann-Whitney U."""
        exp = self.benchmark.compare_experiment(
            pso_params=PSOParams(),
            ga_params=GAParams(),
            solar_params=self.solar,
            boundaries=self.bounds,
            num_runs=30,
            evaluation_budget=1020,
            base_seed=42,
            success_threshold_pct=1.0,
            significance_level=0.05,
        )

        self.assertEqual(exp.num_runs, 30)
        self.assertEqual(len(exp.pso_runs), 30)
        self.assertEqual(len(exp.ga_runs), 30)
        self.assertEqual(len(exp.seed_schedule), 30)
        self.assertEqual(len(set(exp.seed_schedule)), 30)
        self.assertTrue(all(r.total_evaluations == 1020 for r in exp.pso_runs))
        self.assertTrue(all(r.total_evaluations == 1020 for r in exp.ga_runs))
        self.assertGreater(exp.reference.grid_points_evaluated, 1000)
        self.assertTrue(0.0 <= exp.mann_whitney.p_value <= 1.0)
        self.assertGreater(len(exp.winner_analysis.narrative), 3)
        print(
            f"✓ 30-Run Comparative Experiment Passed in {exp.total_runtime_seconds:.2f}s | "
            f"Ref={exp.reference.energy_kwh_per_day:.4f}, PSO mean={exp.pso_stats.mean_best_fitness:.4f} (SD={exp.pso_stats.std_dev:.5f}), "
            f"GA mean={exp.ga_stats.mean_best_fitness:.4f} (SD={exp.ga_stats.std_dev:.5f}), "
            f"MW p={exp.mann_whitney.p_value:.4f}"
        )


if __name__ == "__main__":
    unittest.main()
