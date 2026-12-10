import React, { useRef, useEffect, useState } from 'react';
import {
  OptimizationResponse,
  GAOptimizationResponse,
  LandscapeResponse,
  SearchBoundaries,
  ReferenceSolution,
} from '../types';
import { drawHeatmapAndAxes, drawStar, mapToCanvas } from '../utils/canvasLandscape';

interface SearchSpaceComparisonViewProps {
  psoResult: OptimizationResponse | null;
  gaResult: GAOptimizationResponse | null;
  landscape: LandscapeResponse | null;
  boundaries: SearchBoundaries;
  reference: ReferenceSolution | null;
}

export const SearchSpaceComparisonView: React.FC<SearchSpaceComparisonViewProps> = ({
  psoResult,
  gaResult,
  landscape,
  boundaries,
  reference,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layerMode, setLayerMode] = useState<'combined' | 'pso' | 'ga'>('combined');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    drawHeatmapAndAxes(ctx, landscape, boundaries, width, height);

    // 1. Draw PSO particle trails + final swarm positions
    if ((layerMode === 'combined' || layerMode === 'pso') && psoResult && psoResult.iterations.length > 0) {
      const iters = psoResult.iterations;
      const numP = iters[0].particles.length;

      for (let pIdx = 0; pIdx < numP; pIdx++) {
        ctx.beginPath();
        let started = false;
        for (let s = 0; s < iters.length; s++) {
          const pt = iters[s].particles[pIdx];
          if (!pt) continue;
          const [px, py] = mapToCanvas(pt.position[0], pt.position[1], boundaries, width, height);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Final particle cluster
      const finalParticles = iters[iters.length - 1].particles;
      finalParticles.forEach((p) => {
        const [px, py] = mapToCanvas(p.position[0], p.position[1], boundaries, width, height);
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, 2 * Math.PI);
        ctx.fillStyle = '#00E5FF';
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }

    // 2. Draw GA generational trajectories & final population
    if ((layerMode === 'combined' || layerMode === 'ga') && gaResult && gaResult.generations.length > 0) {
      const gens = gaResult.generations;
      // Draw historical explored chromosomes as translucent emerald dots
      gens.forEach((g, idx) => {
        const isLast = idx === gens.length - 1;
        g.chromosomes.forEach((c) => {
          const [cx, cy] = mapToCanvas(c.position[0], c.position[1], boundaries, width, height);
          if (!isLast) {
            ctx.beginPath();
            ctx.arc(cx, cy, 2.0, 0, 2 * Math.PI);
            ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
            ctx.fill();
          } else {
            // Final GA generation diamonds
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = '#10B981';
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 1;
            ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
            ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
            ctx.restore();
          }
        });
      });

      // Connect best-so-far progression of GA across generations
      ctx.beginPath();
      gens.forEach((g, idx) => {
        const [bx, by] = mapToCanvas(g.best_position[0], g.best_position[1], boundaries, width, height);
        if (idx === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      });
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. Plot Reference 1° Grid-Search Maximum (White Crosshair + Label)
    if (reference) {
      const [rx, ry] = mapToCanvas(reference.tilt, reference.azimuth, boundaries, width, height);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rx - 7, ry);
      ctx.lineTo(rx + 7, ry);
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx, ry + 7);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx - 6, ry);
      ctx.lineTo(rx + 6, ry);
      ctx.moveTo(rx, ry - 6);
      ctx.lineTo(rx, ry + 6);
      ctx.stroke();
    }

    // 4. Plot PSO Best Star
    if ((layerMode === 'combined' || layerMode === 'pso') && psoResult) {
      const [px, py] = mapToCanvas(psoResult.best_tilt, psoResult.best_azimuth, boundaries, width, height);
      ctx.fillStyle = '#0F172A';
      drawStar(ctx, px, py, 5, 8.5, 4);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      drawStar(ctx, px, py, 5, 7, 3.2);
      ctx.fill();
    }

    // 5. Plot GA Best Star
    if ((layerMode === 'combined' || layerMode === 'ga') && gaResult) {
      const [gx, gy] = mapToCanvas(gaResult.best_tilt, gaResult.best_azimuth, boundaries, width, height);
      ctx.fillStyle = '#0F172A';
      drawStar(ctx, gx, gy, 5, 8.5, 4);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      drawStar(ctx, gx, gy, 5, 7, 3.2);
      ctx.fill();
    }
  }, [psoResult, gaResult, landscape, boundaries, reference, layerMode]);

  return (
    <div className="border border-[#E5E5E5] rounded-md p-5 bg-white flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
        <div>
          <h4 className="text-sm font-semibold text-[#111111]">
            Search-Space Trajectory Comparison (PSO vs. GA)
          </h4>
          <p className="text-xs text-[#666666]">
            Compare how continuous PSO velocity trails vs. discrete GA crossover/mutation explore the same tilt–azimuth landscape.
          </p>
        </div>

        <div className="flex items-center gap-1 border border-[#E5E5E5] p-0.5 rounded text-xs">
          {[
            { id: 'combined', label: 'Combined Overlay' },
            { id: 'pso', label: 'PSO Only' },
            { id: 'ga', label: 'GA Only' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setLayerMode(m.id as any)}
              className={`px-2.5 py-1 rounded font-medium transition-colors ${
                layerMode === m.id ? 'bg-[#111111] text-white' : 'text-[#666666] hover:text-[#111111]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative w-full h-[380px] sm:h-[440px]">
        <canvas ref={canvasRef} className="w-full h-full rounded block" />

        <div className="absolute top-3 left-16 bg-white/95 border border-[#E5E5E5] px-3 py-2 rounded text-[11px] flex flex-col gap-1 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#00E5FF]" />
            <span className="text-[#111111]">PSO Particle Trails &amp; Final Swarm</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#10B981] rotate-45 inline-block border border-[#0F172A]" />
            <span className="text-[#111111]">GA Final Chromosomes &amp; Spread</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-[#F43F5E]" />
            <span className="text-[#444444]">GA Best Lineage</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sky-500 font-bold text-xs leading-none">★</span>
            <span className="text-[#444444]">PSO Best / <span className="text-amber-500 font-bold">★</span> GA Best</span>
          </div>
          {reference && (
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-[#111111]">✚</span>
              <span className="text-[#444444]">1° Grid Ref ({reference.tilt}°, {reference.azimuth}°)</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#E5E5E5]">
        <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
          <div className="text-[11px] font-mono text-[#888888]">PSO BEST CANDIDATE</div>
          <div className="font-mono font-semibold text-[#111111] mt-1">
            {psoResult
              ? `${psoResult.best_energy_kwh_per_day.toFixed(4)} kWh/day @ [${psoResult.best_tilt.toFixed(2)}°, ${psoResult.best_azimuth.toFixed(2)}°]`
              : 'Not executed yet'}
          </div>
        </div>
        <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
          <div className="text-[11px] font-mono text-[#888888]">GA BEST CANDIDATE</div>
          <div className="font-mono font-semibold text-[#111111] mt-1">
            {gaResult
              ? `${gaResult.best_energy_kwh_per_day.toFixed(4)} kWh/day @ [${gaResult.best_tilt.toFixed(2)}°, ${gaResult.best_azimuth.toFixed(2)}°]`
              : 'Not executed yet'}
          </div>
        </div>
        <div className="border border-[#E5E5E5] p-3 rounded bg-[#FAFAFA]">
          <div className="text-[11px] font-mono text-[#888888]">1° GRID REFERENCE</div>
          <div className="font-mono font-semibold text-[#111111] mt-1">
            {reference
              ? `${reference.energy_kwh_per_day.toFixed(4)} kWh/day @ [${reference.tilt.toFixed(1)}°, ${reference.azimuth.toFixed(1)}°]`
              : 'Pending reference scan'}
          </div>
        </div>
      </div>
    </div>
  );
};
