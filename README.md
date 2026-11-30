# SolarSwarm — Interactive PSO Laboratory

> **Particle Swarm Optimization: Finding the Best Solar Panel Orientation**  
> An interactive educational and scientific platform for Nature-Inspired Computing and Computational Solar Geometry.

---

## ☀️ Project Overview

**SolarSwarm** is a responsive, single-page scientific simulation and educational laboratory designed to teach and demonstrate **Particle Swarm Optimization (PSO)** through the physical problem of finding the optimal tilt ($\beta$) and azimuth ($\gamma$) orientation of a fixed solar panel to maximize modeled average daily solar electrical energy (kWh/day).

### Key Highlights
- **Real Computational Backend**: Built with **FastAPI**, **pvlib**, and **NumPy**. Solves real Ineichen clear-sky irradiance and isotropic transposition models across 12 representative seasonal days (15th of each month, 15-minute timesteps).
- **Interactive 3D Solar Panel**: Built with **Three.js** and **React Three Fiber**. Features realistic individual monocrystalline solar cells, aluminum mounting structure, rotating azimuth and tilt axes, 3D compass ring, and dynamic sunlight rays.
- **Live 2D Search Space & Heatmap**: High-performance canvas visualizer plotting particle positions, translucent historical trails, velocity vectors, personal best ($P_{\text{best}}$) rings, and global best ($G_{\text{best}}$) markers over the actual solar energy fitness landscape.
- **Dynamic Playback Controls**: Play, pause, scrub through saved iterations with slider, step forwards/backwards, toggle trails and velocity vectors, and adjust animation speed (0.5× to 4×).
- **Mathematical Explainer**: Interactive equation breakdown of the canonical velocity update formula, illustrating inertia ($w$), cognitive ($c_1$), and social ($c_2$) acceleration vectors in real time.
- **Experiment Laboratory**: Full control over PSO hyperparameters, solar site geography (latitude, longitude, altitude, turbidity), module properties (area, efficiency, albedo), and search boundaries.
- **Analytics & Convergence**: Non-decreasing $G_{\text{best}}$ convergence graphs via Recharts, before-and-after orientation comparisons, multi-run benchmarking lab, and CSV/JSON export.
- **Cinematic Explainer Video Player**: Embedded 16:9 player with seeking, volume, and fullscreen support configured for `/PSO_Solar_Panel_Explainer.mp4` or `VITE_EXPLAINER_VIDEO_URL`.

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

## 🧪 Running the Scientific Test Suite

Verify all mathematical invariants (boundary enforcement, GBest monotonicity, PBest non-regression, parameter sensitivity, and objective function consistency):

```bash
python backend/test_suite.py
```

Expected output:
```
✓ Test 1: Solar orientation sensitivity and component conservation verified.
✓ Test 2: GBest strict monotonicity and history match verified.
✓ Test 3: Particle PBest non-regression invariant verified across all iterations.
✓ Test 4: Strict boundary clipping and velocity constraint verified.
✓ Test 5: Swarm dimension and iteration scaling verified.
✓ Test 6: Landscape heatmap mathematical consistency verified.
Ran 6 tests in 1.7s - OK
```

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

### 2. Photovoltaic Plane-of-Array (POA) Irradiance
$$G_{\text{POA}, t} = G_{b, \text{POA}, t} + G_{d, \text{POA}, t} + G_{r, \text{POA}, t}$$
$$P_t = G_{\text{POA}, t} \times A \times \eta \quad [\text{Watts}]$$
$$E_{\text{day}} = \frac{1}{12} \sum_{m=1}^{12} \sum_{t=1}^{N_t} \frac{P_{m, t} \times \Delta t}{1000} \quad [\text{kWh/day}]$$

---

## 🔬 Educational Assumptions & Limitations
- **Clear-sky resource**: Modeled using pvlib's Ineichen atmospheric model with Linke turbidity. Does not account for passing cloud cover, rain, snow, or physical dust/soiling.
- **Fixed-angle optimization**: Optimizes a static year-round installation angle, not an active motorized single/dual-axis solar tracker.
- **Stochastic metaheuristic**: PSO finds empirical high-fitness orientations within complex search landscapes; $G_{\text{best}}$ represents the best-known solution from the swarm run.
