import React, { useState } from 'react';
import { RotateCcw, Play, RefreshCw, AlertCircle, Dices, Info } from 'lucide-react';
import { PSOParams, SolarSystemParams, SearchBoundaries } from '../types';
import { defaultPSOParams, defaultSolarParams, defaultBoundaries } from '../services/api';

interface ExperimentLabProps {
  psoParams: PSOParams;
  setPsoParams: React.Dispatch<React.SetStateAction<PSOParams>>;
  solarParams: SolarSystemParams;
  setSolarParams: React.Dispatch<React.SetStateAction<SolarSystemParams>>;
  boundaries: SearchBoundaries;
  setBoundaries: React.Dispatch<React.SetStateAction<SearchBoundaries>>;
  onRunOptimization: () => void;
  onEvaluateOrientation: () => void;
  isOptimizing: boolean;
  isEvaluating: boolean;
  onRebuildLandscape?: () => void;
  isDirty?: boolean;
}

export const ExperimentLab: React.FC<ExperimentLabProps> = ({
  psoParams,
  setPsoParams,
  solarParams,
  setSolarParams,
  boundaries,
  setBoundaries,
  onRunOptimization,
  onEvaluateOrientation,
  isOptimizing,
  isEvaluating,
  onRebuildLandscape,
  isDirty = false,
}) => {
  const [activeTab, setActiveTab] = useState<'pso' | 'solar' | 'bounds'>('pso');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleResetDefaults = () => {
    setPsoParams({ ...defaultPSOParams });
    setSolarParams({ ...defaultSolarParams });
    setBoundaries({ ...defaultBoundaries });
    setValidationError(null);
  };

  const handleRandomizeSeed = () => {
    const newSeed = Math.floor(Math.random() * 10000);
    setPsoParams({ ...psoParams, random_seed: newSeed });
  };

  const validateAndRunOptimization = () => {
    if (boundaries.min_tilt >= boundaries.max_tilt) {
      setValidationError('Minimum tilt must be strictly less than maximum tilt.');
      return;
    }
    if (boundaries.min_azimuth >= boundaries.max_azimuth) {
      setValidationError('Minimum azimuth must be strictly less than maximum azimuth.');
      return;
    }
    setValidationError(null);
    onRunOptimization();
  };

  return (
    <div className="w-full flex flex-col gap-5">
      {/* Tab Selectors & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5]">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('pso')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'pso'
                ? 'bg-[#111111] text-white'
                : 'text-[#666666] hover:text-[#111111] hover:bg-neutral-100'
            }`}
          >
            1. PSO Parameters
          </button>
          <button
            onClick={() => setActiveTab('solar')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'solar'
                ? 'bg-[#111111] text-white'
                : 'text-[#666666] hover:text-[#111111] hover:bg-neutral-100'
            }`}
          >
            2. Solar Model Parameters
          </button>
          <button
            onClick={() => setActiveTab('bounds')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'bounds'
                ? 'bg-[#111111] text-white'
                : 'text-[#666666] hover:text-[#111111] hover:bg-neutral-100'
            }`}
          >
            3. Search Boundaries
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E5E5E5] text-xs text-[#555555] hover:bg-neutral-100 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            onClick={onEvaluateOrientation}
            disabled={isEvaluating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E5E5E5] text-xs text-[#111111] hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isEvaluating ? 'animate-spin' : ''}`} />
            <span>Evaluate Position</span>
          </button>
          <button
            onClick={validateAndRunOptimization}
            disabled={isOptimizing}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] disabled:opacity-40 transition-colors"
          >
            {isOptimizing ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Simulating...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Optimization</span>
              </>
            )}
          </button>
        </div>
      </div>

      {isDirty && !isOptimizing && (
        <div className="border border-neutral-300 bg-neutral-50 px-3 py-2 rounded text-xs text-[#111111] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-[#111111]" />
            <span>Input parameters modified. Click <strong>"Run Optimization"</strong> to compute new swarm results.</span>
          </div>
          <button
            onClick={validateAndRunOptimization}
            className="text-xs font-medium underline hover:text-black"
          >
            Execute Now →
          </button>
        </div>
      )}

      {validationError && (
        <div className="border border-neutral-300 bg-neutral-50 rounded p-3 text-xs text-[#111111] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#111111]" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Tab 1: PSO Parameters */}
      {activeTab === 'pso' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Particles */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-[#111111]">Swarm Size (N)</span>
                <input
                  type="number"
                  min="5"
                  max="80"
                  value={psoParams.num_particles}
                  onChange={(e) => setPsoParams({ ...psoParams, num_particles: Math.max(5, Math.min(80, parseInt(e.target.value) || 5)) })}
                  className="w-14 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right font-semibold"
                />
              </div>
              <input
                type="range"
                min="5"
                max="80"
                step="1"
                value={psoParams.num_particles}
                onChange={(e) => setPsoParams({ ...psoParams, num_particles: parseInt(e.target.value) })}
                className="w-full mt-2"
              />
              <span className="text-[11px] text-[#666666] block mt-1">Number of parallel candidate orientations.</span>
            </div>

            {/* Iterations */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-[#111111]">Iterations (Steps)</span>
                <input
                  type="number"
                  min="5"
                  max="150"
                  value={psoParams.num_iterations}
                  onChange={(e) => setPsoParams({ ...psoParams, num_iterations: Math.max(5, Math.min(150, parseInt(e.target.value) || 5)) })}
                  className="w-14 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right font-semibold"
                />
              </div>
              <input
                type="range"
                min="5"
                max="120"
                step="5"
                value={psoParams.num_iterations}
                onChange={(e) => setPsoParams({ ...psoParams, num_iterations: parseInt(e.target.value) })}
                className="w-full mt-2"
              />
              <span className="text-[11px] text-[#666666] block mt-1">Total orientation update iterations.</span>
            </div>

            {/* Inertia Weight */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-[#111111]">Inertia Weight (w)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="1.5"
                  value={psoParams.inertia_weight}
                  onChange={(e) => setPsoParams({ ...psoParams, inertia_weight: parseFloat(e.target.value) || 0.72 })}
                  className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right font-semibold"
                />
              </div>
              <input
                type="range"
                min="0.1"
                max="1.3"
                step="0.02"
                value={psoParams.inertia_weight}
                onChange={(e) => setPsoParams({ ...psoParams, inertia_weight: parseFloat(e.target.value) })}
                className="w-full mt-2"
              />
              <span className="text-[11px] text-[#666666] block mt-1">Momentum of previous velocity step.</span>
            </div>

            {/* Cognitive Acceleration */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-[#111111]">Cognitive Factor (c₁)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.0"
                  max="3.5"
                  value={psoParams.c1}
                  onChange={(e) => setPsoParams({ ...psoParams, c1: parseFloat(e.target.value) || 1.49 })}
                  className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right font-semibold"
                />
              </div>
              <input
                type="range"
                min="0.1"
                max="3.0"
                step="0.05"
                value={psoParams.c1}
                onChange={(e) => setPsoParams({ ...psoParams, c1: parseFloat(e.target.value) })}
                className="w-full mt-2"
              />
              <span className="text-[11px] text-[#666666] block mt-1">Attraction toward individual PBest.</span>
            </div>

            {/* Social Acceleration */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <div className="flex justify-between items-center text-xs mb-1">
                <span className="font-medium text-[#111111]">Social Factor (c₂)</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.0"
                  max="3.5"
                  value={psoParams.c2}
                  onChange={(e) => setPsoParams({ ...psoParams, c2: parseFloat(e.target.value) || 1.49 })}
                  className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right font-semibold"
                />
              </div>
              <input
                type="range"
                min="0.1"
                max="3.0"
                step="0.05"
                value={psoParams.c2}
                onChange={(e) => setPsoParams({ ...psoParams, c2: parseFloat(e.target.value) })}
                className="w-full mt-2"
              />
              <span className="text-[11px] text-[#666666] block mt-1">Attraction toward swarm GBest.</span>
            </div>

            {/* Random Seed & Limit */}
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA] flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="font-medium text-[#111111]">Velocity Limit</span>
                  <span className="font-mono text-xs text-[#111111]">{(psoParams.velocity_limit_factor * 100).toFixed(0)}% span</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.50"
                  step="0.05"
                  value={psoParams.velocity_limit_factor}
                  onChange={(e) =>
                    setPsoParams({ ...psoParams, velocity_limit_factor: parseFloat(e.target.value) })
                  }
                  className="w-full mt-2"
                />
              </div>

              <div className="mt-3 pt-2 border-t border-[#E5E5E5] flex items-center justify-between text-xs">
                <span className="text-[#666666]">Deterministic Seed:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={psoParams.random_seed ?? 42}
                    onChange={(e) =>
                      setPsoParams({ ...psoParams, random_seed: parseInt(e.target.value) || 0 })
                    }
                    className="w-16 bg-white border border-[#E5E5E5] rounded px-1.5 py-0.5 text-xs text-[#111111] font-mono text-right"
                  />
                  <button
                    onClick={handleRandomizeSeed}
                    title="Generate New Random Seed"
                    className="p-1 border border-[#E5E5E5] rounded bg-white hover:bg-neutral-100 text-[#111111]"
                  >
                    <Dices className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Solar Parameters */}
      {activeTab === 'solar' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
          <div className="flex justify-between items-center mb-4 pb-2 border-b border-[#E5E5E5]">
            <span className="text-xs text-[#666666]">Astronomical Location & Photovoltaic Parameters</span>
            {onRebuildLandscape && (
              <button
                onClick={onRebuildLandscape}
                className="text-xs text-[#111111] hover:underline"
              >
                Recompute Heatmap
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Latitude (°N)</label>
              <input
                type="number"
                step="0.1"
                value={solarParams.latitude}
                onChange={(e) => setSolarParams({ ...solarParams, latitude: parseFloat(e.target.value) || 0 })}
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Longitude (°E)</label>
              <input
                type="number"
                step="0.1"
                value={solarParams.longitude}
                onChange={(e) => setSolarParams({ ...solarParams, longitude: parseFloat(e.target.value) || 0 })}
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Altitude (m)</label>
              <input
                type="number"
                value={solarParams.altitude}
                onChange={(e) => setSolarParams({ ...solarParams, altitude: parseFloat(e.target.value) || 0 })}
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Timezone</label>
              <input
                type="text"
                value={solarParams.timezone}
                onChange={(e) => setSolarParams({ ...solarParams, timezone: e.target.value })}
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Panel Area (m²)</label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={solarParams.panel_area_m2}
                onChange={(e) => setSolarParams({ ...solarParams, panel_area_m2: parseFloat(e.target.value) || 1.6 })}
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">PV Efficiency (%)</label>
              <input
                type="number"
                step="1"
                min="5"
                max="40"
                value={Math.round(solarParams.panel_efficiency * 100)}
                onChange={(e) =>
                  setSolarParams({
                    ...solarParams,
                    panel_efficiency: (parseFloat(e.target.value) || 20) / 100,
                  })
                }
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Ground Albedo</label>
              <input
                type="number"
                step="0.05"
                min="0.0"
                max="0.9"
                value={solarParams.ground_albedo}
                onChange={(e) =>
                  setSolarParams({ ...solarParams, ground_albedo: parseFloat(e.target.value) || 0.2 })
                }
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Linke Turbidity</label>
              <input
                type="number"
                step="0.5"
                min="1.0"
                max="8.0"
                value={solarParams.linke_turbidity}
                onChange={(e) =>
                  setSolarParams({ ...solarParams, linke_turbidity: parseFloat(e.target.value) || 3.0 })
                }
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Model Year</label>
              <input
                type="number"
                value={solarParams.model_year}
                onChange={(e) =>
                  setSolarParams({ ...solarParams, model_year: parseInt(e.target.value) || 2025 })
                }
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
              <label className="text-[11px] text-[#666666]">Time Interval (minutes)</label>
              <input
                type="number"
                step="5"
                min="5"
                max="60"
                value={solarParams.timestep_minutes}
                onChange={(e) =>
                  setSolarParams({ ...solarParams, timestep_minutes: parseInt(e.target.value) || 15 })
                }
                className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Boundaries */}
      {activeTab === 'bounds' && (
        <div className="border border-[#E5E5E5] rounded-md p-6 bg-white">
          {/* Quick Presets for Verification & Exploration */}
          <div className="mb-5 pb-4 border-b border-[#E5E5E5]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[#111111]">Quick Search Space Presets</span>
              <span className="text-[11px] text-[#666666]">One-click configurations for algorithm validation</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBoundaries({ min_tilt: 0, max_tilt: 60, min_azimuth: 90, max_azimuth: 270 })}
                className="px-2.5 py-1 text-xs rounded border border-[#E5E5E5] bg-white hover:bg-neutral-100 text-[#111111] transition-colors"
              >
                Standard Domain [0°–60° / 90°–270°]
              </button>
              <button
                type="button"
                onClick={() => setBoundaries({ min_tilt: 30, max_tilt: 40, min_azimuth: 220, max_azimuth: 250 })}
                className="px-2.5 py-1 text-xs rounded border border-[#111111] bg-neutral-50 hover:bg-neutral-100 text-[#111111] font-medium transition-colors"
              >
                Test 1 Restricted Southwest [30°–40° / 220°–250°]
              </button>
              <button
                type="button"
                onClick={() => setBoundaries({ min_tilt: 20, max_tilt: 50, min_azimuth: 150, max_azimuth: 210 })}
                className="px-2.5 py-1 text-xs rounded border border-[#E5E5E5] bg-white hover:bg-neutral-100 text-[#111111] transition-colors"
              >
                Focused South [20°–50° / 150°–210°]
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <span className="text-xs font-semibold text-[#111111] block mb-3">Tilt Range (degrees from horizontal)</span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#666666]">Minimum Tilt</label>
                  <input
                    type="number"
                    min="0"
                    max="80"
                    value={boundaries.min_tilt}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 0 : parseFloat(e.target.value);
                      if (!isNaN(val)) setBoundaries((prev) => ({ ...prev, min_tilt: val }));
                    }}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#666666]">Maximum Tilt</label>
                  <input
                    type="number"
                    min="10"
                    max="90"
                    value={boundaries.max_tilt}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 60 : parseFloat(e.target.value);
                      if (!isNaN(val)) setBoundaries((prev) => ({ ...prev, max_tilt: val }));
                    }}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
                  />
                </div>
              </div>
            </div>

            <div className="border border-[#E5E5E5] p-4 rounded bg-[#FAFAFA]">
              <span className="text-xs font-semibold text-[#111111] block mb-3">Azimuth Range (degrees, 180° = South)</span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#666666]">Minimum Azimuth</label>
                  <input
                    type="number"
                    min="0"
                    max="350"
                    value={boundaries.min_azimuth}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 90 : parseFloat(e.target.value);
                      if (!isNaN(val)) setBoundaries((prev) => ({ ...prev, min_azimuth: val }));
                    }}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#666666]">Maximum Azimuth</label>
                  <input
                    type="number"
                    min="10"
                    max="360"
                    value={boundaries.max_azimuth}
                    onChange={(e) => {
                      const val = e.target.value === '' ? 270 : parseFloat(e.target.value);
                      if (!isNaN(val)) setBoundaries((prev) => ({ ...prev, max_azimuth: val }));
                    }}
                    className="w-full mt-1 bg-white border border-[#E5E5E5] rounded px-2 py-1 text-xs font-mono text-[#111111]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
