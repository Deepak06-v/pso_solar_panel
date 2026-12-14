"""
Generates clean, restrained scientific-color figures, flowcharts, architecture diagram,
Viridis solar landscape heatmap, and extracts the original full-color BMSCE emblem
from NIC Report Front Sheet.pdf for NIC_AAT_Evidence/.
"""
import os
import json
import fitz
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches

EVIDENCE_DIR = os.path.dirname(os.path.abspath(__file__))
FIG_DIR = os.path.join(EVIDENCE_DIR, "figures")
os.makedirs(FIG_DIR, exist_ok=True)

# Restrained scientific palette
PSO_COLOR = "#1D4ED8"      # Deep Royal Blue
PSO_LIGHT = "#DBEAFE"      # Soft Blue tint
GA_COLOR = "#047857"       # Deep Forest Emerald
GA_LIGHT = "#D1FAE5"       # Soft Emerald tint
REF_COLOR = "#B45309"      # Warm Amber / Ochre
SLATE_DARK = "#1E293B"     # Slate ink
SLATE_FILL = "#F8FAFC"     # Light slate card
SLATE_HDR = "#E2E8F0"      # Neutral slate accent

plt.rcParams.update({
    "font.family": "serif",
    "font.serif": ["Times New Roman", "DejaVu Serif"],
    "font.size": 10,
    "axes.edgecolor": "#1E293B",
    "axes.linewidth": 0.9,
    "axes.labelcolor": "#111111",
    "xtick.color": "#111111",
    "ytick.color": "#111111",
    "text.color": "#111111",
    "figure.facecolor": "#FFFFFF",
    "axes.facecolor": "#FFFFFF",
    "savefig.facecolor": "#FFFFFF",
    "savefig.dpi": 300,
})


def extract_color_emblem():
    pdf_path = r"C:\Users\ADMIN\OneDrive\Desktop\NIC Report Front Sheet.pdf"
    doc = fitz.open(pdf_path)
    p0 = doc[0]
    imgs = p0.get_images(full=True)
    if not imgs:
        return
    xref = imgs[0][0]
    pix = fitz.Pixmap(doc, xref)
    if pix.n - pix.alpha > 3:
        pix = fitz.Pixmap(fitz.csRGB, pix)
    out_path = os.path.join(FIG_DIR, "bmsce_emblem_color.png")
    pix.save(out_path)
    print("Saved original color emblem:", out_path)


def _draw_box(ax, cx, cy, w, h, text, fill="#FFFFFF", edge="#1E293B", lw=1.15, shape="rect", fontsize=8.4, bold=False):
    weight = "bold" if bold else "normal"
    if shape == "round":
        box = patches.FancyBboxPatch(
            (cx - w / 2, cy - h / 2), w, h,
            boxstyle="round,pad=0.02,rounding_size=0.12",
            facecolor=fill, edgecolor=edge, linewidth=lw,
        )
        ax.add_patch(box)
    elif shape == "diamond":
        pts = [(cx, cy + h / 2), (cx + w / 2, cy), (cx, cy - h / 2), (cx - w / 2, cy)]
        poly = patches.Polygon(pts, closed=True, facecolor=fill, edgecolor=edge, linewidth=lw)
        ax.add_patch(poly)
    else:
        rect = patches.Rectangle((cx - w / 2, cy - h / 2), w, h, facecolor=fill, edgecolor=edge, linewidth=lw)
        ax.add_patch(rect)
    ax.text(cx, cy, text, ha="center", va="center", fontsize=fontsize, fontweight=weight, color="#111111")


def _arrow(ax, x1, y1, x2, y2):
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle="-|>", color=SLATE_DARK, lw=1.05, mutation_scale=11))


def make_pso_flowchart():
    fig, ax = plt.subplots(figsize=(6.2, 7.6))
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 12.2)
    ax.axis("off")

    _draw_box(ax, 5, 11.5, 3.6, 0.65, "START\nSeed RNG (seed=42..71), Load Bounds", fill=SLATE_HDR, edge=SLATE_DARK, shape="round", bold=True)
    _arrow(ax, 5, 11.15, 5, 10.65)

    _draw_box(ax, 5, 10.15, 6.2, 0.85, "Initialize Swarm (N = 20 particles)\nPositions X_i ~ U(lb, ub); Velocities v_i ~ U(-0.5*v_max, 0.5*v_max)", fill="#FFFFFF", edge=PSO_COLOR)
    _arrow(ax, 5, 9.72, 5, 9.25)

    _draw_box(ax, 5, 8.80, 6.0, 0.78, "Evaluate Initial Fitness via pvlib Solar Model\nevals = 20; PBest_i = X_i; GBest = argmax(PBest)", fill=SLATE_FILL, edge="#B45309")
    _arrow(ax, 5, 8.40, 5, 7.85)

    _draw_box(ax, 5, 7.15, 4.4, 1.35, "t < max_iter (50)\nAND evals < 1,020?", fill=PSO_LIGHT, edge=PSO_COLOR, shape="diamond", bold=True)
    _arrow(ax, 5, 6.45, 5, 5.95)
    ax.text(5.25, 6.18, "Yes", fontsize=8.5, fontweight="bold", color=PSO_COLOR)

    _draw_box(ax, 5, 5.45, 6.8, 0.90, "Update Velocities (w=0.72, c1=1.49, c2=1.49)\nv_i = w*v_i + c1*r1*(PBest_i - X_i) + c2*r2*(GBest - X_i)\nClamp v_i to [-v_max, v_max] (20% span)", fill="#EFF6FF", edge=PSO_COLOR)
    _arrow(ax, 5, 4.98, 5, 4.50)

    _draw_box(ax, 5, 4.02, 6.4, 0.85, "Update Positions & Boundary Handling\nX_i = X_i + v_i; Clip X_i to [lb, ub]; Reset v_i=0 on boundary hit", fill="#EFF6FF", edge=PSO_COLOR)
    _arrow(ax, 5, 3.58, 5, 3.08)

    _draw_box(ax, 5, 2.62, 6.0, 0.80, "Evaluate Candidate Batch via pvlib Model\nevals += N (or remaining budget)", fill=SLATE_FILL, edge="#B45309")
    _arrow(ax, 5, 2.20, 5, 1.72)

    _draw_box(ax, 5, 1.25, 6.0, 0.82, "Update PBest_i (if f > f_pbest) & GBest (if f_pbest > f_gbest)\nRecord Iteration History & Convergence Telemetry", fill="#FFFFFF", edge=PSO_COLOR)

    ax.plot([2.0, 0.9, 0.9, 2.8], [1.25, 1.25, 7.15, 7.15], color=SLATE_DARK, lw=1.05)
    _arrow(ax, 2.5, 7.15, 2.82, 7.15)
    ax.text(0.45, 4.2, "Next\nt = t + 1", fontsize=8, ha="center")

    ax.plot([7.2, 8.6, 8.6], [7.15, 7.15, 1.25], color=SLATE_DARK, lw=1.05)
    _arrow(ax, 8.6, 1.25, 8.6, 0.80)
    ax.text(7.75, 7.35, "No (Budget Reached)", fontsize=8, fontweight="bold")
    _draw_box(ax, 8.5, 0.42, 2.4, 0.65, "RETURN GBest\n& History", fill=SLATE_HDR, edge=SLATE_DARK, shape="round", bold=True, fontsize=8)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig4_1_pso_flowchart.png"))
    plt.close()


def make_ga_flowchart():
    fig, ax = plt.subplots(figsize=(6.8, 7.8))
    ax.set_xlim(0, 10.8)
    ax.set_ylim(0, 12.6)
    ax.axis("off")

    _draw_box(ax, 4.7, 11.9, 3.8, 0.65, "START\nSeed RNG, Set Budget = 1,020 Evals", fill=SLATE_HDR, edge=SLATE_DARK, shape="round", bold=True)
    _arrow(ax, 4.7, 11.55, 4.7, 11.05)

    _draw_box(ax, 4.7, 10.58, 6.0, 0.82, "Initialize Population (Pop Size = 20 chromosomes)\nSample X_i = [Tilt_i, Azimuth_i] ~ U(lb, ub)", fill="#FFFFFF", edge=GA_COLOR)
    _arrow(ax, 4.7, 10.15, 4.7, 9.65)

    _draw_box(ax, 4.7, 9.20, 6.0, 0.78, "Evaluate Initial Population via pvlib Solar Model\nevals = 20; Record Best, Mean, Worst (Gen 0)", fill=SLATE_FILL, edge="#B45309")
    _arrow(ax, 4.7, 8.80, 4.7, 8.20)

    _draw_box(ax, 4.7, 7.50, 4.2, 1.32, "evals < max_evals\n(1,020)?", fill=GA_LIGHT, edge=GA_COLOR, shape="diamond", bold=True)
    _arrow(ax, 4.7, 6.82, 4.7, 6.32)
    ax.text(4.92, 6.55, "Yes", fontsize=8.5, fontweight="bold", color=GA_COLOR)

    _draw_box(ax, 4.7, 5.88, 6.2, 0.78, "Elitism Preservation (top 1 individual)\nCopy Best Chromosome + Stored Fitness (0 new evals)", fill="#ECFDF5", edge=GA_COLOR)
    _arrow(ax, 4.7, 5.48, 4.7, 4.98)

    _draw_box(ax, 4.7, 4.52, 6.4, 0.82, "Parent Selection & BLX-alpha Crossover\nTournament Select (k=3); BLX-alpha (p_c=0.8, alpha=0.5)", fill="#ECFDF5", edge=GA_COLOR)
    _arrow(ax, 4.7, 4.10, 4.7, 3.60)

    _draw_box(ax, 4.7, 3.14, 6.4, 0.84, "Gaussian Mutation & Boundary Clipping\nMutate each gene (p_m=0.1, sigma=5% span); Clip to [lb, ub]", fill="#ECFDF5", edge=GA_COLOR)
    _arrow(ax, 4.7, 2.70, 4.7, 2.20)

    _draw_box(ax, 4.7, 1.74, 6.2, 0.80, "Budget-Capped Offspring Evaluation\nEvaluate min(19, 1020 - evals) offspring; evals += count", fill=SLATE_FILL, edge="#B45309")
    _arrow(ax, 4.7, 1.32, 4.7, 0.85)

    _draw_box(ax, 4.7, 0.44, 5.0, 0.68, "Replace Population & Update Global Best", fill="#FFFFFF", edge=GA_COLOR)

    ax.plot([2.2, 0.9, 0.9, 2.6], [0.44, 0.44, 7.50, 7.50], color=SLATE_DARK, lw=1.05)
    _arrow(ax, 2.3, 7.50, 2.62, 7.50)
    ax.text(0.45, 4.0, "Next\nGen + 1", fontsize=8, ha="center")

    ax.plot([6.8, 9.25, 9.25], [7.50, 7.50, 1.15], color=SLATE_DARK, lw=1.05)
    _arrow(ax, 9.25, 1.15, 9.25, 0.78)
    ax.text(8.0, 7.72, "No (Budget = 1,020)", fontsize=8, fontweight="bold", ha="center")
    _draw_box(ax, 9.25, 0.44, 2.3, 0.64, "RETURN Best\n& Gen History", fill=SLATE_HDR, edge=SLATE_DARK, shape="round", bold=True, fontsize=8)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig4_2_ga_flowchart.png"))
    plt.close()


def make_architecture_diagram():
    fig, ax = plt.subplots(figsize=(8.6, 4.8))
    ax.set_xlim(0, 13.6)
    ax.set_ylim(0, 6.8)
    ax.axis("off")

    _draw_box(ax, 6.8, 6.1, 12.8, 0.9,
              "PRESENTATION LAYER (React 19 + TypeScript + Three.js + Recharts)\nOverview Dashboard | Comparative Workspace | Live PSO & GA Canvas | Statistical Charts | CSV/JSON & Report Export",
              fill=SLATE_FILL, edge=SLATE_DARK, fontsize=8.0)
    _arrow(ax, 6.8, 5.62, 6.8, 5.10)

    _draw_box(ax, 6.8, 4.65, 11.8, 0.75,
              "FASTAPI COMPUTATIONAL API (/api/optimize, /api/optimize-ga, /api/compare-single, /api/compare-experiment)",
              fill=SLATE_HDR, edge=SLATE_DARK, bold=True, fontsize=7.8)

    _arrow(ax, 3.6, 4.25, 2.4, 3.65)
    _arrow(ax, 6.8, 4.25, 6.8, 3.65)
    _arrow(ax, 10.0, 4.25, 11.2, 3.65)

    _draw_box(ax, 2.4, 3.10, 3.9, 0.95,
              "Algorithm 1: PSOOptimizer\nSwarm N=20, Iter=50\nw=0.72, c1=c2=1.49\nBudget: 1,020 evals",
              fill="#EFF6FF", edge=PSO_COLOR, fontsize=7.8)

    _draw_box(ax, 6.8, 3.10, 4.0, 0.95,
              "BenchmarkEngine (30 Paired Runs)\nSeed Schedule: 42..71\nMann-Whitney U & Gap Stats\n1° Grid Reference Lookup",
              fill="#FFFBEB", edge=REF_COLOR, fontsize=7.8)

    _draw_box(ax, 11.2, 3.10, 3.9, 0.95,
              "Algorithm 2: GAOptimizer\nPop=20, Elite=1, k=3 Tourn.\nBLX-alpha (0.8) & Gauss Mut (0.1)\nBudget: 1,020 evals",
              fill="#ECFDF5", edge=GA_COLOR, fontsize=7.8)

    _arrow(ax, 2.4, 2.60, 4.8, 1.75)
    _arrow(ax, 6.8, 2.60, 6.8, 1.75)
    _arrow(ax, 11.2, 2.60, 8.8, 1.75)

    _draw_box(ax, 6.8, 1.05, 12.8, 1.25,
              "SHARED OBJECTIVE EVALUATOR: SolarModelEngine (pvlib-python v0.16.1 + NumPy Vectorized Batch)\n"
              "Site: 14.5°N, 75.4°E, 600 m (Asia/Kolkata) | 12 Representative Monthly Days (15th) at 15-min Intervals\n"
              "Ineichen Clear-Sky (Linke Turbidity 3.0) -> Isotropic POA Transposition (albedo 0.20) -> P_t = G_POA * 1.6 m^2 * 0.20 -> F(theta, phi) [kWh/day]",
              fill="#F1F5F9", edge=SLATE_DARK, fontsize=7.6)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig6_1_architecture.png"))
    plt.close()


def make_charts():
    with open(os.path.join(EVIDENCE_DIR, "experiment_complete.json"), "r", encoding="utf-8") as f:
        exp = json.load(f)
    with open(os.path.join(EVIDENCE_DIR, "derived_statistics.json"), "r", encoding="utf-8") as f:
        derived = json.load(f)
    with open(os.path.join(EVIDENCE_DIR, "solar_landscape_61x61.json"), "r", encoding="utf-8") as f:
        land = json.load(f)

    agg = exp["aggregated_convergence"]
    evals = np.array([pt["evaluations"] for pt in agg])
    pso_mean = np.array([pt["pso_mean"] for pt in agg])
    pso_min = np.array([pt["pso_min"] for pt in agg])
    pso_max = np.array([pt["pso_max"] for pt in agg])
    ga_mean = np.array([pt["ga_mean"] for pt in agg])
    ga_min = np.array([pt["ga_min"] for pt in agg])
    ga_max = np.array([pt["ga_max"] for pt in agg])
    ref_e = exp["reference"]["energy_kwh_per_day"]

    # --- Figure 7.1: Combined PSO vs GA Convergence Comparison ---
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.0, 3.8))

    ax1.fill_between(evals, pso_min, pso_max, color=PSO_COLOR, alpha=0.14, label="PSO Min–Max Range (30 runs)")
    ax1.fill_between(evals, ga_min, ga_max, color=GA_COLOR, alpha=0.14, label="GA Min–Max Range (30 runs)")
    ax1.plot(evals, pso_mean, color=PSO_COLOR, linestyle="-", linewidth=2.0, label="PSO Mean Best-So-Far")
    ax1.plot(evals, ga_mean, color=GA_COLOR, linestyle="--", linewidth=2.0, label="GA Mean Best-So-Far")
    ax1.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.4, label=f"1° Grid Reference ({ref_e:.4f})")
    ax1.set_title("A. Full Budget Trajectory (20–1,020 Evaluations)", fontsize=10, fontweight="bold")
    ax1.set_xlabel("Cumulative Fitness Evaluations")
    ax1.set_ylabel("Best-So-Far Energy (kWh/day)")
    ax1.grid(True, linestyle=":", color="#CBD5E1", linewidth=0.7)
    ax1.legend(fontsize=7.5, loc="lower right", frameon=True)

    mask_early = evals <= 300
    ax2.plot(evals[mask_early], pso_mean[mask_early], color=PSO_COLOR, linestyle="-", marker="o", markersize=3.5, linewidth=1.8, label="PSO Mean")
    ax2.plot(evals[mask_early], ga_mean[mask_early], color=GA_COLOR, linestyle="--", marker="s", markersize=3.5, linewidth=1.8, label="GA Mean")
    ax2.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.4, label=f"1° Grid Ref ({ref_e:.4f})")
    ax2.set_title("B. Early Search Phase Zoom (20–300 Evaluations)", fontsize=10, fontweight="bold")
    ax2.set_xlabel("Cumulative Fitness Evaluations")
    ax2.set_ylabel("Best-So-Far Energy (kWh/day)")
    ax2.grid(True, linestyle=":", color="#CBD5E1", linewidth=0.7)
    ax2.legend(fontsize=8, loc="lower right", frameon=True)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_1_convergence_comparison.png"))
    plt.close()

    # --- Figure 7.2: Individual Convergence Profiles ---
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.0, 3.6), sharey=True)

    ax1.fill_between(evals, pso_min, pso_max, color=PSO_COLOR, alpha=0.18, label="Min–Max Envelope")
    ax1.plot(evals, pso_mean, color=PSO_COLOR, linewidth=2.0, label="PSO Mean (N=30)")
    ax1.plot(evals, pso_max, color="#1E3A8A", linestyle="--", linewidth=1.0, label="Best Run")
    ax1.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.2, label="Grid Ref (2.3556)")
    ax1.set_title("Particle Swarm Optimization (PSO) Convergence", fontsize=10, fontweight="bold")
    ax1.set_xlabel("Cumulative Fitness Evaluations")
    ax1.set_ylabel("Modeled Daily Energy (kWh/day)")
    ax1.grid(True, linestyle=":", color="#CBD5E1")
    ax1.legend(fontsize=7.8, loc="lower right")

    ax2.fill_between(evals, ga_min, ga_max, color=GA_COLOR, alpha=0.18, label="Min–Max Envelope")
    ax2.plot(evals, ga_mean, color=GA_COLOR, linewidth=2.0, label="GA Mean (N=30)")
    ax2.plot(evals, ga_max, color="#064E3B", linestyle="--", linewidth=1.0, label="Best Run")
    ax2.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.2, label="Grid Ref (2.3556)")
    ax2.set_title("Genetic Algorithm (GA) Convergence", fontsize=10, fontweight="bold")
    ax2.set_xlabel("Cumulative Fitness Evaluations")
    ax2.grid(True, linestyle=":", color="#CBD5E1")
    ax2.legend(fontsize=7.8, loc="lower right")

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_2_individual_convergence.png"))
    plt.close()

    # --- Figure 7.3: Evaluations-to-Ref Boxplot + Final Fitness Comparison ---
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.0, 3.8))

    pso_evals = derived["pso_evals_to_ref"]["values"]
    ga_evals = derived["ga_evals_to_ref"]["values"]
    bp1 = ax1.boxplot([pso_evals, ga_evals], tick_labels=["PSO", "GA"], widths=0.45, patch_artist=True,
                      medianprops=dict(color="#111111", linewidth=2.0),
                      whiskerprops=dict(color="#1E293B"), capprops=dict(color="#1E293B"),
                      flierprops=dict(marker="o", markerfacecolor="#FFFFFF", markeredgecolor=GA_COLOR, markersize=4.5))
    bp1["boxes"][0].set_facecolor(PSO_LIGHT)
    bp1["boxes"][0].set_edgecolor(PSO_COLOR)
    bp1["boxes"][1].set_facecolor(GA_LIGHT)
    bp1["boxes"][1].set_edgecolor(GA_COLOR)

    rng_jit = np.random.RandomState(42)
    ax1.scatter(1 + rng_jit.uniform(-0.1, 0.1, len(pso_evals)), pso_evals, color=PSO_COLOR, s=15, alpha=0.65, zorder=3)
    ax1.scatter(2 + rng_jit.uniform(-0.1, 0.1, len(ga_evals)), ga_evals, color=GA_COLOR, s=15, alpha=0.65, zorder=3)
    ax1.set_title("A. Evaluations to Reach Grid Reference (2.3556 kWh)", fontsize=9.5, fontweight="bold")
    ax1.set_ylabel("Cumulative Evaluations Required")
    ax1.grid(True, axis="y", linestyle=":", color="#CBD5E1")

    runs_idx = np.arange(1, 31)
    pso_f = exp["pso_stats"]["all_fitness_values"]
    ga_f = exp["ga_stats"]["all_fitness_values"]
    ax2.plot(runs_idx, pso_f, color=PSO_COLOR, marker="o", markersize=4, linewidth=1.3, label="PSO Final (Mean 2.3557)")
    ax2.plot(runs_idx, ga_f, color=GA_COLOR, marker="^", markersize=4, linestyle="--", linewidth=1.1, label="GA Final (Mean 2.3557)")
    ax2.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.3, label=f"1° Grid Ref ({ref_e:.4f})")
    ax2.set_ylim(2.3545, 2.3565)
    ax2.set_title("B. Final Best Fitness Across 30 Paired Runs (1,020 Evals)", fontsize=9.5, fontweight="bold")
    ax2.set_xlabel("Independent Run Index (Seeds 42–71)")
    ax2.set_ylabel("Final Modeled Energy (kWh/day)")
    ax2.grid(True, linestyle=":", color="#CBD5E1")
    ax2.legend(fontsize=7.5, loc="lower right")

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_3_fitness_distribution.png"))
    plt.close()

    # --- Figure 7.4: Runtime Comparison ---
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.0, 3.6), gridspec_kw={"width_ratios": [1.7, 1.0]})

    pso_t = exp["pso_stats"]["all_runtime_values"]
    ga_t = exp["ga_stats"]["all_runtime_values"]
    w_bar = 0.38
    ax1.bar(runs_idx - w_bar / 2, pso_t, width=w_bar, color=PSO_COLOR, alpha=0.88, label="PSO Runtime (s)")
    ax1.bar(runs_idx + w_bar / 2, ga_t, width=w_bar, color=GA_COLOR, alpha=0.82, label="GA Runtime (s)")
    ax1.set_title("A. Execution Runtime Across All 30 Runs", fontsize=9.5, fontweight="bold")
    ax1.set_xlabel("Independent Run Index")
    ax1.set_ylabel("Wall-Clock Runtime (s)")
    ax1.grid(True, axis="y", linestyle=":", color="#CBD5E1")
    ax1.legend(fontsize=8)

    bp2 = ax2.boxplot([pso_t, ga_t], tick_labels=["PSO", "GA"], widths=0.45, patch_artist=True,
                      medianprops=dict(color="#111111", linewidth=2.0),
                      whiskerprops=dict(color="#1E293B"), capprops=dict(color="#1E293B"),
                      flierprops=dict(marker="o", markerfacecolor="#FFFFFF", markeredgecolor="#1E293B", markersize=4))
    bp2["boxes"][0].set_facecolor(PSO_LIGHT)
    bp2["boxes"][0].set_edgecolor(PSO_COLOR)
    bp2["boxes"][1].set_facecolor(GA_LIGHT)
    bp2["boxes"][1].set_edgecolor(GA_COLOR)
    ax2.set_title("B. Runtime Distribution (p = 2.60e-8)", fontsize=9.5, fontweight="bold")
    ax2.set_ylabel("Runtime (seconds)")
    ax2.grid(True, axis="y", linestyle=":", color="#CBD5E1")

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_4_runtime_comparison.png"))
    plt.close()

    # --- Figure 7.5: Viridis Solar Energy Fitness Landscape + PSO & GA Convergence ---
    tilts = np.array(land["tilts"])
    azs = np.array(land["azimuths"])
    emat = np.array(land["energy_matrix"])

    fig, ax = plt.subplots(figsize=(7.6, 4.8))
    im = ax.imshow(
        emat,
        origin="lower",
        aspect="auto",
        extent=[tilts[0], tilts[-1], azs[0], azs[-1]],
        cmap="viridis",
    )
    cs = ax.contour(tilts, azs, emat, levels=12, colors="#FFFFFF", linewidths=0.55, alpha=0.65)
    ax.clabel(cs, inline=True, fontsize=7, fmt="%.2f", colors="#FFFFFF")

    cbar = fig.colorbar(im, ax=ax)
    cbar.set_label("Modeled Daily Solar Energy (kWh/day)", fontsize=9.5)

    rep_pso = exp["representative_pso"]
    iters = rep_pso["iterations"]
    for p_idx in range(min(10, len(iters[0]["particles"]))):
        px = [it["particles"][p_idx]["position"][0] for it in iters]
        py = [it["particles"][p_idx]["position"][1] for it in iters]
        ax.plot(px, py, color="#38BDF8", linewidth=0.85, alpha=0.75)
    final_p = iters[-1]["particles"]
    ax.scatter([p["position"][0] for p in final_p], [p["position"][1] for p in final_p],
               color="#38BDF8", edgecolor="#0F172A", s=30, zorder=4, label="PSO Final Particles")

    rep_ga = exp["representative_ga"]
    final_g = rep_ga["generations"][-1]["chromosomes"]
    ax.scatter([c["position"][0] for c in final_g], [c["position"][1] for c in final_g],
               marker="D", color="#F43F5E", edgecolor="#FFFFFF", s=34, zorder=4, label="GA Final Chromosomes")

    ax.scatter([exp["reference"]["tilt"]], [exp["reference"]["azimuth"]],
               marker="P", color="#FFFFFF", edgecolor="#0F172A", s=105, zorder=6,
               label=f"1° Grid Ref ({exp['reference']['tilt']}°, {exp['reference']['azimuth']}°)")
    ax.scatter([rep_pso["best_tilt"]], [rep_pso["best_azimuth"]],
               marker="*", color="#FBBF24", edgecolor="#0F172A", s=180, zorder=7,
               label=f"PSO Best ({rep_pso['best_tilt']}°, {rep_pso['best_azimuth']}°)")
    ax.scatter([rep_ga["best_tilt"]], [rep_ga["best_azimuth"]],
               marker="^", color="#10B981", edgecolor="#0F172A", s=85, zorder=6,
               label=f"GA Best ({rep_ga['best_tilt']}°, {rep_ga['best_azimuth']}°)")

    ax.set_title("Solar Energy Fitness Landscape (Viridis) with PSO & GA Convergence", fontsize=10.5, fontweight="bold")
    ax.set_xlabel("Panel Tilt Angle θ (degrees)")
    ax.set_ylabel("Panel Azimuth Orientation φ (degrees, 180° = South)")
    ax.legend(fontsize=7.5, loc="upper right", framealpha=0.95)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_5_solar_landscape.png"))
    plt.close()

    # --- Figure 7.6: Evaluation Budget Sensitivity Sweep ---
    sweep = derived["budget_sensitivity_30runs"]
    budgets = [s["budget"] for s in sweep]
    x_pos = np.arange(len(budgets))
    p_means = [s["pso_mean"] for s in sweep]
    p_stds = [s["pso_std"] for s in sweep]
    g_means = [s["ga_mean"] for s in sweep]
    g_stds = [s["ga_std"] for s in sweep]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9.0, 3.6))
    ax1.errorbar(x_pos - 0.08, p_means, yerr=p_stds, fmt="-o", color=PSO_COLOR, capsize=4, linewidth=1.7, label="PSO Mean ± SD")
    ax1.errorbar(x_pos + 0.08, g_means, yerr=g_stds, fmt="--s", color=GA_COLOR, capsize=4, linewidth=1.7, label="GA Mean ± SD")
    ax1.axhline(ref_e, color=REF_COLOR, linestyle=":", linewidth=1.2, label="1° Grid Reference")
    ax1.set_xticks(x_pos)
    ax1.set_xticklabels([str(b) for b in budgets])
    ax1.set_title("A. Mean Energy vs. Evaluation Budget (30 Runs)", fontsize=9.5, fontweight="bold")
    ax1.set_xlabel("Evaluation Budget Cap")
    ax1.set_ylabel("Mean Best Energy (kWh/day)")
    ax1.grid(True, linestyle=":", color="#CBD5E1")
    ax1.legend(fontsize=8)

    w_b = 0.34
    ax2.bar(x_pos - w_b / 2, [s * 1e4 for s in p_stds], width=w_b, color=PSO_COLOR, alpha=0.88, label="PSO SD (×10⁻⁴ kWh)")
    ax2.bar(x_pos + w_b / 2, [s * 1e4 for s in g_stds], width=w_b, color=GA_COLOR, alpha=0.82, label="GA SD (×10⁻⁴ kWh)")
    ax2.set_xticks(x_pos)
    ax2.set_xticklabels([str(b) for b in budgets])
    ax2.set_title("B. Solution Variability (SD) Under Tight Budgets", fontsize=9.5, fontweight="bold")
    ax2.set_xlabel("Evaluation Budget Cap")
    ax2.set_ylabel("Standard Deviation (×10⁻⁴ kWh/day)")
    ax2.grid(True, axis="y", linestyle=":", color="#CBD5E1")
    ax2.legend(fontsize=8)

    plt.tight_layout()
    plt.savefig(os.path.join(FIG_DIR, "fig7_6_budget_sensitivity.png"))
    plt.close()

    print("All restrained-color scientific figures generated in:", FIG_DIR)


if __name__ == "__main__":
    extract_color_emblem()
    make_pso_flowchart()
    make_ga_flowchart()
    make_architecture_diagram()
    make_charts()
