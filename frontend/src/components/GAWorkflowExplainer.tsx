import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';

export const GAWorkflowExplainer: React.FC = () => {
  const [blxAlpha, setBlxAlpha] = useState<number>(0.5);
  const [mutScale, setMutScale] = useState<number>(0.05);

  // Example parent chromosomes: [Tilt, Azimuth]
  const p1Tilt = 10.0;
  const p2Tilt = 26.0;
  const diffTilt = p2Tilt - p1Tilt;
  const minBound = Math.max(0, p1Tilt - blxAlpha * diffTilt);
  const maxBound = Math.min(60, p2Tilt + blxAlpha * diffTilt);

  const scaleX = (val: number) => 30 + (val / 60) * 360;

  return (
    <div className="w-full flex flex-col gap-10">
      {/* 4 Core Concepts in Clean Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">01 / CHROMOSOME</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Real-Valued Encoding</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            Each candidate individual encodes continuous orientation genes directly: <span className="font-mono text-[#111111]">X = [θ, φ]</span> (tilt, azimuth).
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">02 / SELECTION</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Tournament Selection (k=3)</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            Randomly samples <span className="font-mono text-[#111111]">k = 3</span> individuals from the population and selects the highest solar energy winner as parent.
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">03 / CROSSOVER</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">BLX-α Blend Crossover</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            Recombines parent genes by sampling uniformly within an interval extended by <span className="font-mono text-[#111111]">α · |p₁ − p₂|</span>.
          </p>
        </div>

        <div className="border border-[#E5E5E5] p-5 rounded-md bg-white">
          <div className="text-xs font-mono text-[#888888] mb-1">04 / MUTATION &amp; ELITISM</div>
          <h4 className="text-sm font-semibold text-[#111111] mb-2">Gaussian Perturbation</h4>
          <p className="text-xs text-[#666666] leading-relaxed">
            Adds zero-mean normal noise (<span className="font-mono text-[#111111]">σ = 5% span</span>) independently to each gene while preserving the top elite without re-evaluation.
          </p>
        </div>
      </div>

      {/* Equations & BLX-alpha / Mutation Interactive Visualizer */}
      <div className="border border-[#E5E5E5] p-6 sm:p-8 rounded-md bg-[#FAFAFA]">
        <div className="text-xs font-mono text-[#888888] uppercase tracking-wider mb-2">
          Genetic Operators &amp; Fair Budget Formulation
        </div>
        <h3 className="text-base font-semibold text-[#111111] mb-4">
          Evolutionary Recombination &amp; Evaluation Budget Flow
        </h3>

        {/* Evolutionary Flow */}
        <div className="flex flex-wrap items-center justify-center gap-2 bg-white p-4 rounded border border-[#E5E5E5] text-xs font-mono mb-5">
          <span className="px-2.5 py-1 border border-[#E5E5E5] rounded bg-[#FAFAFA]">Init Pop (20)</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#888888]" />
          <span className="px-2.5 py-1 border border-[#E5E5E5] rounded bg-[#FAFAFA]">Elitism (1 Cached)</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#888888]" />
          <span className="px-2.5 py-1 border border-[#E5E5E5] rounded bg-[#FAFAFA]">Tournament (k=3)</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#888888]" />
          <span className="px-2.5 py-1 border border-[#E5E5E5] rounded bg-[#FAFAFA]">BLX-α (p=0.8)</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#888888]" />
          <span className="px-2.5 py-1 border border-[#E5E5E5] rounded bg-[#FAFAFA]">Gaussian Mut (p=0.1)</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#888888]" />
          <span className="px-2.5 py-1 bg-[#111111] text-white rounded">Budget Stop (1,020 Evals)</span>
        </div>

        <div className="flex flex-col gap-3 bg-white p-5 rounded border border-[#E5E5E5] font-mono text-xs sm:text-sm text-[#111111]">
          <div className="overflow-x-auto">
            <span className="font-semibold">BLX-α Child Gene:</span>{' '}
            x_child ~ U( min(p₁, p₂) − α·|p₁ − p₂|, &nbsp;max(p₁, p₂) + α·|p₁ − p₂| )
          </div>
          <div className="overflow-x-auto pt-3 border-t border-[#E5E5E5]">
            <span className="font-semibold">Gaussian Mutation:</span>{' '}
            x&apos; = clip( x + N(0, (σ · span)²), &nbsp;[bound_min, bound_max] )
          </div>
        </div>

        {/* Interactive BLX-alpha Interval Explorer */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="text-xs font-semibold text-[#111111]">
              Interactive Operator Parameter Preview
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#555555]">BLX-α Expansion Factor (α):</span>
                <span className="font-mono font-medium text-[#111111]">{blxAlpha.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={blxAlpha}
                onChange={(e) => setBlxAlpha(parseFloat(e.target.value))}
                className="w-full"
              />
              <span className="text-[11px] text-[#888888] block">
                Sampling window: [{minBound.toFixed(1)}°, {maxBound.toFixed(1)}°] around parents 10.0° and 26.0°.
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#555555]">Gaussian Mutation Scale (σ):</span>
                <span className="font-mono font-medium text-[#111111]">{(mutScale * 100).toFixed(1)}% span</span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.20"
                step="0.01"
                value={mutScale}
                onChange={(e) => setMutScale(parseFloat(e.target.value))}
                className="w-full"
              />
              <span className="text-[11px] text-[#888888] block">
                Tilt σ = ±{(mutScale * 60).toFixed(2)}° | Azimuth σ = ±{(mutScale * 180).toFixed(2)}°.
              </span>
            </div>
          </div>

          {/* 1D Interval Diagram */}
          <div className="lg:col-span-7 bg-white p-4 rounded border border-[#E5E5E5] flex flex-col items-center">
            <svg viewBox="0 0 420 140" className="w-full max-w-[420px] h-auto select-none">
              {/* Domain Track 0° to 60° */}
              <line x1="30" y1="70" x2="390" y2="70" stroke="#D4D4D4" strokeWidth="2" />
              <text x="30" y="95" fill="#888888" fontSize="10" fontFamily="IBM Plex Mono" textAnchor="middle">0°</text>
              <text x="210" y="95" fill="#888888" fontSize="10" fontFamily="IBM Plex Mono" textAnchor="middle">30°</text>
              <text x="390" y="95" fill="#888888" fontSize="10" fontFamily="IBM Plex Mono" textAnchor="middle">60°</text>

              {/* Parent span */}
              <rect
                x={scaleX(p1Tilt)}
                y="62"
                width={scaleX(p2Tilt) - scaleX(p1Tilt)}
                height="16"
                fill="#E5E5E5"
              />

              {/* BLX-alpha Extended Offspring Sampling Range */}
              <rect
                x={scaleX(minBound)}
                y="55"
                width={Math.max(4, scaleX(maxBound) - scaleX(minBound))}
                height="30"
                fill="none"
                stroke="#111111"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />

              {/* Parent markers */}
              <circle cx={scaleX(p1Tilt)} cy="70" r="6" fill="#111111" />
              <text x={scaleX(p1Tilt)} y="42" fill="#111111" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono" textAnchor="middle">
                P1 (10°)
              </text>

              <circle cx={scaleX(p2Tilt)} cy="70" r="6" fill="#111111" />
              <text x={scaleX(p2Tilt)} y="42" fill="#111111" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono" textAnchor="middle">
                P2 (26°)
              </text>

              {/* Mutation Gaussian halo preview around midpoint */}
              <ellipse
                cx={scaleX((p1Tilt + p2Tilt) / 2)}
                cy="70"
                rx={Math.max(8, (mutScale * 360) * 1.5)}
                ry="11"
                fill="rgba(17,17,17,0.08)"
                stroke="#666666"
                strokeWidth="1"
              />
              <text x="210" y="124" fill="#666666" fontSize="10" fontFamily="IBM Plex Mono" textAnchor="middle">
                Dashed Box: BLX-α Blend Range | Shaded Halo: ±Gaussian Mutation Scale
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
