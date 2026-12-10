# SolarSwarm — Comparative Optimization Platform (PSO vs. GA)

> **Comparative Performance Analysis of Particle Swarm Optimization and Genetic Algorithm for Solar Panel Orientation Optimization**  
> An experimental scientific platform comparing two nature-inspired metaheuristics on an identical clear-sky photovoltaic optimization problem.

---

## ☀️ Project Overview

**SolarSwarm** extends the interactive Solar Panel Optimization platform into a fair, reproducible comparative benchmarking laboratory evaluating **Particle Swarm Optimization (PSO)** against a **Real-Valued Genetic Algorithm (GA)** on the exact same solar-energy objective function (`pvlib` Ineichen clear-sky irradiance + isotropic sky-diffuse transposition across 12 representative days at 15-minute intervals).

### Key Comparative Capabilities
- **Identical Solar Objective & Equal Computational Budget**: Both PSO and GA optimize X = [tilt, azimuth] using the exact same `pvlib` objective function, search boundaries, seed schedules, and an explicitly enforced **1,020-evaluation budget** per run (`20 + 20 × 50`).
- **Real-Valued Genetic Algorithm Engine**: Implements tournament selection (`k = 3`), BLX-α blend crossover (`p_c = 0.8`, `α = 0.5`), dimension-independent Gaussian mutation (`p_m = 0.1`, `σ = 5%` of range), and elitism (`k = 1`) reusing cached elite fitness.
- **30-Run Independent Benchmarking & 1° Grid Reference**: Runs 30 paired reproducible seeds (configurable), benchmarks optimization gaps against an independent 1° grid-search reference (11,041 points), and aligns convergence curves on **Cumulative Fitness Evaluations**.
- **Statistical Inference & Box Plots**: Calculates mean, median, SD, Q1, Q3, IQR, optimization gap, success rate (≤ 1% gap), run-time distributions, distribution box plots, and two-sided **Mann–Whitney U** hypothesis testing.
- **Live Search & Overlay Visualizations**: Interactive 3D solar panel scene, Viridis fitness landscape heatmap with separate live PSO Swarm playback, live GA Population evolutionary playback, and Combined Search-Space Trajectory Overlay.
- **Academic Exports & Report Summary**: One-click CSV exports (PSO runs, GA runs, Combined runs, Evaluation-aligned convergence, Statistical summary), complete JSON export, auto-populated Markdown academic report, and `localStorage` experiment archive.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Three.js, React Three Fiber, React Three Drei, Recharts, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, pvlib-python, NumPy, Pandas, SciPy, Pydantic, Uvicorn |
| **Design System** | Minimalist Black & White Editorial Theme (DM Sans, Inter, IBM Plex Mono, #FFFFFF, #111111, #E5E5E5) |

---

## 🚀 Local Development Setup

### 1. Prerequisites
- **Python**: 3.10+ (tested on Python 3.11)
- **Node.js**: v18+ (tested on Node v24)
- **npm**: 9+

---

### 2. Computational Backend Setup (Python FastAPI)

1. Open a terminal in the project root:
   ```bash
   cd backend
   ```
2. (Optional but recommended) Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On Linux / macOS:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the FastAPI server:
   ```bash
   python -m uvicorn main:app --reload --port 8000
   ```
   The API will be available at `http://127.0.0.1:8000`. You can test interactive API documentation at `http://127.0.0.1:8000/docs`.

---

### 3. Frontend Setup (React + Vite)

1. Open a second terminal in the project root:
   ```bash
   cd frontend
   ```
2. Install frontend packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Open your browser at `http://localhost:5173`. Vite automatically proxies `/api` requests to `http://127.0.0.1:8000`.

---

## 🧪 Running the Scientific Test Suites

Verify all mathematical invariants (PSO bounds/monotonicity/PBest, GA budget/elitism/BLX-α/mutation, 30-run comparative protocol, Mann–Whitney U statistics, and shared objective function consistency):

```bash
python backend/test_suite.py
python backend/test_comparative_suite.py
```

### API Endpoints
- `GET /api/health` — Engine status (`PSO`, `GA`, `pvlib-ineichen-isotropic`)
- `POST /api/evaluate` — Evaluate single orientation `[tilt, azimuth]`
- `POST /api/optimize` — Single PSO run with full iteration history
- `POST /api/optimize-ga` — Single Real-Valued GA run with full generation history
- `POST /api/compare-single` — Paired 1v1 PSO vs GA run with 1° grid reference
- `POST /api/compare-experiment` — Multi-run comparative benchmark (default 30 runs, 1,020 evals, Mann–Whitney U)
- `POST /api/landscape` & `POST /api/reference` — Shared objective heatmap & 1° reference scan

---

## 🎥 Explainer Video Setup

To display your generated Manim explainer video:
1. Copy your MP4 file to:
   ```
   frontend/public/PSO_Solar_Panel_Explainer.mp4
   ```
2. Alternatively, specify an external or hosted video URL in `frontend/.env`:
   ```env
   VITE_EXPLAINER_VIDEO_URL=https://your-domain.com/videos/explainer.mp4
   ```
If no file is present, a placeholder with full instructions is displayed.

---

## 🌐 Production Deployment

### Option A: Deploying Frontend to Vercel
1. Set the root directory of the Vercel project to `frontend`.
2. Configure build settings:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add the environment variable in Vercel project settings:
   - `VITE_API_URL`: URL of your deployed Python backend (e.g. `https://solarswarm-api.onrender.com`)

### Option B: Deploying Backend to Render / Railway
1. **Root Directory**: `backend`
2. **Environment**: Python 3
3. **Build Command**: `pip install -r requirements.txt`
4. **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`

---

## 📚 Mathematical Formulations

### 1. Canonical PSO Kinematics
For particle $i$ at iteration $t$:
$$v_i(t+1) = w \cdot v_i(t) + c_1 r_1 \left(P_{\text{best}, i} - x_i(t)\right) + c_2 r_2 \left(G_{\text{best}} - x_i(t)\right)$$
$$x_i(t+1) = x_i(t) + v_i(t+1)$$

- **Decision variables**: $x_i(t) = [\beta_i(t), \gamma_i(t)]$ (Tilt, Azimuth)
- **Velocity clamping**: $v_{i, d} \in [-v_{\max, d}, v_{\max, d}]$ where $v_{\max, d} = 0.20 \times (\text{span}_d)$
- **Boundary collisions**: Positions are clipped to feasible bounds and the affected velocity component is reset to 0.

### 2. Real-Valued Genetic Algorithm (GA)
- **Representation**: Continuous chromosome $X = [\theta, \phi]$.
- **Selection & Recombination**: $k$-way Tournament Selection ($k=3$), BLX-$\alpha$ blend crossover ($p_c = 0.8, \alpha = 0.5$), dimension-independent Gaussian mutation ($p_m = 0.1$, $\sigma = 5\%$ of range), and elitism ($1$ individual reusing stored fitness) strictly bounded to `1,020` objective evaluations.

### 3. Photovoltaic Plane-of-Array (POA) Irradiance
$$G_{\text{POA}, t} = G_{b, \text{POA}, t} + G_{d, \text{POA}, t} + G_{r, \text{POA}, t}$$
$$P_t = G_{\text{POA}, t} \times A \times \eta \quad [\text{Watts}]$$
$$E_{\text{day}} = \frac{1}{12} \sum_{m=1}^{12} \sum_{t=1}^{N_t} \frac{P_{m, t} \times \Delta t}{1000} \quad [\text{kWh/day}]$$

---

## 🔬 Educational Assumptions & Limitations
- **Clear-sky resource**: Modeled using pvlib's Ineichen atmospheric model with Linke turbidity. Does not account for passing cloud cover, rain, snow, or physical dust/soiling.
- **Fixed-angle optimization**: Optimizes a static year-round installation angle, not an active motorized single/dual-axis solar tracker.
- **Stochastic metaheuristic**: PSO finds empirical high-fitness orientations within complex search landscapes; $G_{\text{best}}$ represents the best-known solution from the swarm run.
