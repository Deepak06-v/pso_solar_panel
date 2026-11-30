import React, { useState } from 'react';

export const PSOEquationExplainer: React.FC = () => {
  const [demoW, setDemoW] = useState<number>(0.72);
  const [demoC1, setDemoC1] = useState<number>(1.49);
  const [demoC2, setDemoC2] = useState<number>(1.49);

  // Vector calculation coordinates
  const px = 90;
  const py = 190;
  const vPrevX = 55;
  const vPrevY = -25;
  const pbestX = 220;
  const pbestY = 70;
  const gbestX = 320;
  const gbestY = 180;

  const inertiaX = demoW * vPrevX;
  const inertiaY = demoW * vPrevY;
  const r1 = 0.65;
  const cognitiveX = demoC1 * r1 * (pbestX - px) * 0.28;
  const cognitiveY = demoC1 * r1 * (pbestY - py) * 0.28;
  const r2 = 0.65;
  const socialX = demoC2 * r2 * (gbestX - px) * 0.28;
  const socialY = demoC2 * r2 * (gbestY - py) * 0.28;

  const totalVx = inertiaX + cognitiveX + socialX;
  const totalVy = inertiaY + cognitiveY + socialY;
  const newPx = px + totalVx;
  const newPy = py + totalVy;

  return (
    <div className="w-full flex flex-col gap-10">
      {/* 4 Core Concepts in Clean Table/Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">01 / CANDIDATE</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Particle Position (xᵢ)</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            Represents a specific solar panel orientation defined by tilt and azimuth: <span className="font-mono text-[#111111]">[β, γ]</span>.
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">02 / STEP VECTOR</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Particle Velocity (vᵢ)</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            The rate and direction of orientation change evaluated across iterations in degrees per step.
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">03 / MEMORY</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Personal Best (PBestᵢ)</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            The highest daily energy orientation that this individual particle has encountered so far.
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">04 / SWARM CONSENSUS</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Global Best (GBest)</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            The highest daily energy orientation discovered across the entire swarm population.
          </p>
        </div>
      </div>

      {/* Equations Card */}
      <div className="border border-[#E5E5E5] p-6 sm:p-8 rounded-md bg-[#FAFAFA]">
        <div className="text-xs font-mono text-[#888888] uppercase tracking-wider mb-2">
          Mathematical Formulation
        </div>
        <h3 className="text-base font-semibold text-[#111111] mb-4">
          Velocity and Position Update Equations
        </h3>

        <div className="flex flex-col gap-4 bg-white p-5 rounded border border-[#E5E5E5]">
          {/* Velocity Equation */}
          <div className="font-mono text-xs sm:text-sm text-[#111111] overflow-x-auto py-1">
            <span className="font-semibold">vᵢ(t+1)</span> ={' '}
            <span className="text-[#333333]">w · vᵢ(t)</span> +{' '}
            <span className="text-[#333333]">c₁ · r₁ · (PBestᵢ - xᵢ(t))</span> +{' '}
            <span className="text-[#333333]">c₂ · r₂ · (GBest - xᵢ(t))</span>
          </div>

          {/* Position Equation */}
          <div className="font-mono text-xs sm:text-sm text-[#111111] overflow-x-auto pt-3 border-t border-[#E5E5E5]">
            <span className="font-semibold">xᵢ(t+1)</span> = xᵢ(t) + vᵢ(t+1)
          </div>
        </div>

        {/* Vector Component Breakdown & Diagram */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Controls */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="text-xs font-semibold text-[#111111]">
              Kinematic Parameter Weights
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#555555]">Inertia Weight (w):</span>
                <span className="font-mono font-medium text-[#111111]">{demoW.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1.2"
                step="0.05"
                value={demoW}
                onChange={(e) => setDemoW(parseFloat(e.target.value))}
                className="w-full"
              />
              <span className="text-[11px] text-[#888888] block">Preserves previous velocity trajectory.</span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#555555]">Cognitive Weight (c₁):</span>
                <span className="font-mono font-medium text-[#111111]">{demoC1.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.05"
                value={demoC1}
                onChange={(e) => setDemoC1(parseFloat(e.target.value))}
                className="w-full"
              />
              <span className="text-[11px] text-[#888888] block">Attraction toward individual memory (PBest).</span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#555555]">Social Weight (c₂):</span>
                <span className="font-mono font-medium text-[#111111]">{demoC2.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="3.0"
                step="0.05"
                value={demoC2}
                onChange={(e) => setDemoC2(parseFloat(e.target.value))}
                className="w-full"
              />
              <span className="text-[11px] text-[#888888] block">Attraction toward swarm leader (GBest).</span>
            </div>
          </div>

          {/* Clean 2D Vector Sum Diagram */}
          <div className="lg:col-span-7 bg-white p-4 rounded border border-[#E5E5E5] flex flex-col items-center">
            <svg viewBox="0 0 420 250" className="w-full max-w-[420px] h-auto select-none">
              <defs>
                <marker id="arrow-black" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="#111111" />
                </marker>
                <marker id="arrow-gray" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto">
                  <polygon points="0 0, 7 3.5, 0 7" fill="#666666" />
                </marker>
              </defs>

              {/* Light grid lines */}
              <pattern id="grid-pattern" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#F0F0F0" strokeWidth="1" />
              </pattern>
              <rect width="420" height="250" fill="url(#grid-pattern)" />

              {/* PBest marker: Outlined circle */}
              <circle cx={pbestX} cy={pbestY} r="6" fill="none" stroke="#111111" strokeWidth="1.5" />
              <text x={pbestX + 10} y={pbestY + 4} fill="#555555" fontSize="10" fontFamily="IBM Plex Mono">
                PBestᵢ
              </text>

              {/* GBest marker: Solid black diamond */}
              <polygon
                points={`${gbestX},${gbestY - 7} ${gbestX + 7},${gbestY} ${gbestX},${gbestY + 7} ${gbestX - 7},${gbestY}`}
                fill="#111111"
              />
              <text x={gbestX + 12} y={gbestY + 4} fill="#111111" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono">
                ★ GBest
              </text>

              {/* Inertia component line */}
              <line
                x1={px}
                y1={py}
                x2={px + inertiaX}
                y2={py + inertiaY}
                stroke="#888888"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                markerEnd="url(#arrow-gray)"
              />

              {/* Cognitive component line */}
              <line
                x1={px}
                y1={py}
                x2={px + cognitiveX}
                y2={py + cognitiveY}
                stroke="#666666"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                markerEnd="url(#arrow-gray)"
              />

              {/* Social component line */}
              <line
                x1={px}
                y1={py}
                x2={px + socialX}
                y2={py + socialY}
                stroke="#666666"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                markerEnd="url(#arrow-gray)"
              />

              {/* Resultant Combined Velocity Vector */}
              <line
                x1={px}
                y1={py}
                x2={newPx}
                y2={newPy}
                stroke="#111111"
                strokeWidth="2.5"
                markerEnd="url(#arrow-black)"
              />

              {/* Current Particle Position x_i(t) */}
              <circle cx={px} cy={py} r="5" fill="#111111" />
              <text x={px - 25} y={py + 16} fill="#111111" fontSize="10" fontWeight="500" fontFamily="IBM Plex Mono">
                xᵢ(t)
              </text>

              {/* Next step position */}
              <circle cx={newPx} cy={newPy} r="4" fill="none" stroke="#111111" strokeWidth="1.5" strokeDasharray="2 2" />
              <text x={newPx + 8} y={newPy - 4} fill="#111111" fontSize="10" fontWeight="500" fontFamily="IBM Plex Mono">
                xᵢ(t+1)
              </text>
            </svg>

            <span className="text-[11px] text-[#888888] mt-2">
              The solid vector directs the particle's next orientation trial in the search space.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
