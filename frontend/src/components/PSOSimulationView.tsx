import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { IterationRecord, LandscapeResponse, SearchBoundaries } from '../types';

interface PSOSimulationViewProps {
  iterations: IterationRecord[];
  landscape: LandscapeResponse | null;
  boundaries: SearchBoundaries;
  onApplyOrientation?: (tilt: number, azimuth: number) => void;
  isOptimizing?: boolean;
}

// Perceptually uniform Viridis colormap (t: 0 to 1)
function getViridisColor(t: number): string {
  const norm = Math.min(1, Math.max(0, t));
  const stops = [
    { t: 0.0, r: 68, g: 1, b: 84 },     // #440154 Deep purple
    { t: 0.25, r: 59, g: 82, b: 139 },  // #3B528B Navy blue
    { t: 0.5, r: 33, g: 145, b: 140 },  // #21918C Teal
    { t: 0.75, r: 94, g: 201, b: 98 },  // #5EC962 Green
    { t: 1.0, r: 253, g: 231, b: 37 },  // #FDE725 Bright yellow
  ];
  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (norm >= stops[i].t && norm <= stops[i + 1].t) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }
  const frac = upper.t === lower.t ? 0 : (norm - lower.t) / (upper.t - lower.t);
  const r = Math.round(lower.r + frac * (upper.r - lower.r));
  const g = Math.round(lower.g + frac * (upper.g - lower.g));
  const b = Math.round(lower.b + frac * (upper.b - lower.b));
  return `rgb(${r}, ${g}, ${b})`;
}

// Draw a 5-pointed star helper
function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
  let rot = (Math.PI / 2) * 3;
  let x = cx;
  let y = cy;
  const step = Math.PI / spikes;

  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;

    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

export const PSOSimulationView: React.FC<PSOSimulationViewProps> = ({
  iterations,
  landscape,
  boundaries,
  onApplyOrientation,
  isOptimizing = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentIterIndex, setCurrentIterIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [selectedParticleId, setSelectedParticleId] = useState<number | null>(null);
  const [showTrails, setShowTrails] = useState<boolean>(true);
  const [showVelocities, setShowVelocities] = useState<boolean>(true);
  const [showPBest, setShowPBest] = useState<boolean>(true);

  const maxIter = Math.max(0, iterations.length - 1);
  const currentRecord = iterations[currentIterIndex] || iterations[0];

  useEffect(() => {
    setCurrentIterIndex(0);
    setIsPlaying(false);
  }, [iterations]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.max(60, Math.floor(280 / playbackSpeed));
    const timer = setInterval(() => {
      setCurrentIterIndex((prev) => {
        if (prev >= maxIter) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, maxIter, playbackSpeed]);

  const padLeft = 55;
  const padRight = 75; // Extra room for Viridis color scale
  const padTop = 25;
  const padBottom = 45;

  const toCanvasCoords = useCallback(
    (tilt: number, azimuth: number, width: number, height: number): [number, number] => {
      const graphW = width - padLeft - padRight;
      const graphH = height - padTop - padBottom;
      const normTilt = (tilt - boundaries.min_tilt) / Math.max(1e-4, boundaries.max_tilt - boundaries.min_tilt);
      const normAz = (azimuth - boundaries.min_azimuth) / Math.max(1e-4, boundaries.max_azimuth - boundaries.min_azimuth);
      const x = padLeft + normTilt * graphW;
      const y = padTop + (1 - normAz) * graphH;
      return [x, y];
    },
    [boundaries]
  );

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
    const graphW = width - padLeft - padRight;
    const graphH = height - padTop - padBottom;

    // Clean background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);

    // 1. Draw High-Contrast Viridis Heatmap Landscape
    if (landscape && landscape.energy_matrix.length > 0) {
      const minE = landscape.min_energy;
      const maxE = landscape.max_energy;
      const eSpan = Math.max(1e-4, maxE - minE);
      const numAzRows = landscape.energy_matrix.length;
      const numTiltCols = landscape.tilts.length;
      const cellW = graphW / (numTiltCols - 1);
      const cellH = graphH / (numAzRows - 1);

      for (let r = 0; r < numAzRows - 1; r++) {
        for (let c = 0; c < numTiltCols - 1; c++) {
          const val = landscape.energy_matrix[r][c];
          const normVal = (val - minE) / eSpan;
          const az = landscape.azimuths[r];
          const tilt = landscape.tilts[c];
          const [cx, cy] = toCanvasCoords(tilt, az, width, height);

          ctx.fillStyle = getViridisColor(normVal);
          ctx.fillRect(cx, cy - cellH, cellW + 0.6, cellH + 0.6);
        }
      }

      // Subtle white/translucent grid lines over the colored landscape
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 6; i++) {
        const x = padLeft + (graphW / 6) * i;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + graphH);
        ctx.stroke();

        const y = padTop + (graphH / 6) * i;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + graphW, y);
        ctx.stroke();
      }

      // 1B. Draw Viridis Color Bar on Right
      const barX = padLeft + graphW + 16;
      const barW = 12;
      const barY = padTop;
      const barH = graphH;

      for (let py = 0; py < barH; py++) {
        const norm = 1 - py / barH;
        ctx.fillStyle = getViridisColor(norm);
        ctx.fillRect(barX, barY + py, barW, 1);
      }

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1;
      ctx.strokeRect(barX, barY, barW, barH);

      // Colorbar Ticks and Labels
      ctx.font = '9px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${maxE.toFixed(2)}`, barX + barW + 4, barY + 4);
      ctx.fillText(`${((maxE + minE) / 2).toFixed(2)}`, barX + barW + 4, barY + barH / 2);
      ctx.fillText(`${minE.toFixed(2)}`, barX + barW + 4, barY + barH - 4);

      ctx.save();
      ctx.translate(barX + barW + 36, barY + barH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.font = '600 10px "DM Sans", sans-serif';
      ctx.fillStyle = '#444444';
      ctx.textAlign = 'center';
      ctx.fillText('kWh/day', 0, 0);
      ctx.restore();
    } else {
      ctx.strokeStyle = '#E5E5E5';
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, graphW, graphH);
    }

    // Outer Graph Border
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padLeft, padTop, graphW, graphH);

    // Axis Labels & Ticks
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#666666';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // X-axis (Tilt)
    const tiltStep = (boundaries.max_tilt - boundaries.min_tilt) / 6;
    for (let i = 0; i <= 6; i++) {
      const t = boundaries.min_tilt + i * tiltStep;
      const [x] = toCanvasCoords(t, boundaries.min_azimuth, width, height);
      ctx.fillText(`${t.toFixed(0)}°`, x, padTop + graphH + 6);
    }

    ctx.font = '500 12px "DM Sans", sans-serif';
    ctx.fillStyle = '#111111';
    ctx.fillText('Panel Tilt Angle (degrees)', padLeft + graphW / 2, padTop + graphH + 26);

    // Y-axis (Azimuth)
    ctx.font = '11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#666666';
    const azStep = (boundaries.max_azimuth - boundaries.min_azimuth) / 6;
    for (let i = 0; i <= 6; i++) {
      const az = boundaries.min_azimuth + i * azStep;
      const [, y] = toCanvasCoords(boundaries.min_tilt, az, width, height);
      ctx.fillText(`${az.toFixed(0)}°`, padLeft - 8, y);
    }

    ctx.save();
    ctx.translate(14, padTop + graphH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '500 12px "DM Sans", sans-serif';
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'center';
    ctx.fillText('Panel Azimuth Orientation (degrees)', 0, 0);
    ctx.restore();

    if (!currentRecord) return;

    // 2. Draw Trails (Translucent Cyan Lines)
    if (showTrails && currentIterIndex > 0) {
      const trailHistory = iterations.slice(0, currentIterIndex + 1);
      const numP = currentRecord.particles.length;

      for (let pIdx = 0; pIdx < numP; pIdx++) {
        ctx.beginPath();
        let started = false;

        for (let s = 0; s < trailHistory.length; s++) {
          const pt = trailHistory[s].particles[pIdx];
          if (!pt) continue;
          const [px, py] = toCanvasCoords(pt.position[0], pt.position[1], width, height);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }

        const isSel = selectedParticleId === pIdx + 1;
        ctx.strokeStyle = isSel ? '#00E5FF' : 'rgba(6, 182, 212, 0.45)';
        ctx.lineWidth = isSel ? 2.2 : 1.2;
        ctx.stroke();
      }
    }

    // 3. Draw Personal Bests (PBest: Emerald Green Outlined Circles)
    if (showPBest) {
      currentRecord.particles.forEach((p) => {
        const [pbx, pby] = toCanvasCoords(p.pbest_position[0], p.pbest_position[1], width, height);
        ctx.beginPath();
        ctx.arc(pbx, pby, 4.5, 0, 2 * Math.PI);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.fill();
      });
    }

    // 4. Draw Velocity Vectors (Crisp White Arrows with dark outline)
    if (showVelocities) {
      currentRecord.particles.forEach((p) => {
        const [px, py] = toCanvasCoords(p.position[0], p.position[1], width, height);
        const vx = p.velocity[0] * (graphW / Math.max(1e-4, boundaries.max_tilt - boundaries.min_tilt)) * 0.4;
        const vy = -p.velocity[1] * (graphH / Math.max(1e-4, boundaries.max_azimuth - boundaries.min_azimuth)) * 0.4;
        const arrowLen = Math.hypot(vx, vy);

        if (arrowLen > 1.2) {
          // Dark drop shadow/halo for visibility on light yellow
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + vx, py + vy);
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.4;
          ctx.stroke();

          // White vector core
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + vx, py + vy);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          const angle = Math.atan2(vy, vx);
          const headLen = 4;
          ctx.beginPath();
          ctx.moveTo(px + vx, py + vy);
          ctx.lineTo(
            px + vx - headLen * Math.cos(angle - Math.PI / 6),
            py + vy - headLen * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(
            px + vx - headLen * Math.cos(angle + Math.PI / 6),
            py + vy - headLen * Math.sin(angle + Math.PI / 6)
          );
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      });
    }

    // 5. Draw Active Particles (Vibrant Cyan with Dark Ring + White Center)
    currentRecord.particles.forEach((p) => {
      const [px, py] = toCanvasCoords(p.position[0], p.position[1], width, height);
      const isSelected = selectedParticleId === p.id;

      // Dark outer ring for high contrast against yellow
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 5.5 : 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      // Bright Cyan body
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 4.5 : 3, 0, 2 * Math.PI);
      ctx.fillStyle = isSelected ? '#FFFFFF' : '#00E5FF';
      ctx.fill();

      // Small center dot
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 2 : 1.2, 0, 2 * Math.PI);
      ctx.fillStyle = isSelected ? '#00E5FF' : '#FFFFFF';
      ctx.fill();

      if (isSelected) {
        // High-contrast selection halo
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, 2 * Math.PI);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, 11, 0, 2 * Math.PI);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Connect particle to its personal best position with dashed line
        const [pbx, pby] = toCanvasCoords(p.pbest_position[0], p.pbest_position[1], width, height);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(pbx, pby);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.strokeText(`P${p.id}`, px + 10, py - 4);
        ctx.fillText(`P${p.id}`, px + 10, py - 4);
      }
    });

    // 6. Draw Global Best (GBest: Bright Gold 5-point Star)
    const [gbx, gby] = toCanvasCoords(
      currentRecord.gbest_position[0],
      currentRecord.gbest_position[1],
      width,
      height
    );

    // Star shadow / dark outline
    ctx.fillStyle = '#78350F';
    drawStar(ctx, gbx, gby, 5, 8.5, 4.0);
    ctx.fill();

    // Star core (Bright Gold/Amber)
    ctx.fillStyle = '#F59E0B';
    drawStar(ctx, gbx, gby, 5, 7.5, 3.5);
    ctx.fill();

    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1;
    ctx.stroke();

    // GBest Badge
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.strokeText('★ GBest', gbx, gby - 11);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('★ GBest', gbx, gby - 11);
  }, [
    currentRecord,
    currentIterIndex,
    iterations,
    landscape,
    boundaries,
    toCanvasCoords,
    showTrails,
    showVelocities,
    showPBest,
    selectedParticleId,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !currentRecord) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let closestId: number | null = null;
    let minDist = 16;

    currentRecord.particles.forEach((p) => {
      const [px, py] = toCanvasCoords(p.position[0], p.position[1], rect.width, rect.height);
      const dist = Math.hypot(clickX - px, clickY - py);
      if (dist < minDist) {
        minDist = dist;
        closestId = p.id;
      }
    });

    setSelectedParticleId(closestId);
  };

  const selectedParticle = currentRecord?.particles.find((p) => p.id === selectedParticleId);

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Search Space Container */}
      <div className="border border-[#E5E5E5] rounded-md p-5 bg-white">
        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5]">
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#666666]">Iteration:</span>
            <span className="font-mono text-sm font-semibold text-[#111111]">
              {currentRecord?.iteration ?? 0}
              <span className="text-[#888888] font-normal text-xs"> / {maxIter}</span>
            </span>

            {currentRecord?.gbest_improved && (
              <span className="text-[11px] font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-semibold">
                ★ GBest Updated
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#666666]">GBest Fitness:</span>
              <span className="font-mono font-semibold text-[#111111]">
                {currentRecord?.gbest_fitness.toFixed(4) ?? '0.0000'} kWh/day
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-2">
              <span className="text-[#666666]">GBest Alignment:</span>
              <span className="font-mono text-[#111111]">
                {currentRecord?.gbest_position[0].toFixed(1)}° Tilt, {currentRecord?.gbest_position[1].toFixed(1)}° Az
              </span>
            </div>

            {onApplyOrientation && currentRecord && (
              <button
                onClick={() =>
                  onApplyOrientation(currentRecord.gbest_position[0], currentRecord.gbest_position[1])
                }
                className="px-2.5 py-1 text-[11px] font-medium text-[#111111] bg-neutral-100 hover:bg-neutral-200 border border-[#E5E5E5] rounded transition-colors"
              >
                Apply to 3D View
              </button>
            )}
          </div>
        </div>

        {/* 2D Canvas */}
        <div className="relative w-full h-[380px] sm:h-[440px] my-4">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="w-full h-full cursor-crosshair rounded block"
          />

          {/* Scientific Legend */}
          <div className="absolute top-3 left-16 bg-white/95 border border-[#E5E5E5] px-3 py-2 rounded text-[11px] flex flex-col gap-1 shadow-sm pointer-events-auto backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00E5FF] border border-[#0F172A]" />
              <span className="text-[#111111] font-medium">Active Particle (xᵢ)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#10B981] bg-emerald-50" />
              <span className="text-[#444444]">Personal Best (PBestᵢ)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-amber-500 font-bold leading-none text-xs">★</span>
              <span className="text-[#111111] font-medium">Global Best (GBest)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-neutral-800" />
              <span className="text-[#444444]">Velocity Vector (vᵢ)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-cyan-400" />
              <span className="text-[#444444]">Particle Trail</span>
            </div>
          </div>

          {/* Simulation Loading Overlay */}
          {isOptimizing && (
            <div className="absolute inset-0 bg-white/75 backdrop-blur-xs rounded flex flex-col items-center justify-center gap-2 z-10">
              <div className="w-6 h-6 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
              <div className="text-xs font-semibold text-[#111111]">Running Swarm Simulation...</div>
              <div className="text-[11px] text-[#666666]">Evaluating candidate panel orientations</div>
            </div>
          )}
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E5E5E5]">
          {/* Steppers & Playback */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentIterIndex(0)}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100 transition-colors"
              title="Reset"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentIterIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIterIndex <= 0}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100 disabled:opacity-30 transition-colors"
              title="Previous Step"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                if (currentIterIndex >= maxIter) setCurrentIterIndex(0);
                setIsPlaying(!isPlaying);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] transition-colors"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{currentIterIndex >= maxIter ? 'Replay' : 'Play'}</span>
                </>
              )}
            </button>
            <button
              onClick={() => setCurrentIterIndex((prev) => Math.min(maxIter, prev + 1))}
              disabled={currentIterIndex >= maxIter}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100 disabled:opacity-30 transition-colors"
              title="Next Step"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Iteration Slider */}
          <div className="flex-1 min-w-[180px] flex items-center gap-3">
            <span className="text-[11px] font-mono text-[#888888]">0</span>
            <input
              type="range"
              min={0}
              max={maxIter}
              value={currentIterIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentIterIndex(parseInt(e.target.value));
              }}
              className="w-full cursor-pointer"
            />
            <span className="text-[11px] font-mono text-[#888888]">{maxIter}</span>
          </div>

          {/* Speed & Layer Toggles */}
          <div className="flex items-center gap-2">
            <div className="flex items-center border border-[#E5E5E5] rounded p-0.5 text-xs">
              {[0.5, 1, 2, 4].map((speed) => (
                <button
                  key={speed}
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] ${
                    playbackSpeed === speed
                      ? 'bg-[#111111] text-white font-medium'
                      : 'text-[#666666] hover:text-[#111111]'
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-1 ml-2">
              <button
                onClick={() => setShowTrails(!showTrails)}
                className={`px-2 py-1 text-xs rounded border transition-colors ${
                  showTrails
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#666666] border-[#E5E5E5]'
                }`}
              >
                Trails
              </button>
              <button
                onClick={() => setShowVelocities(!showVelocities)}
                className={`px-2 py-1 text-xs rounded border transition-colors ${
                  showVelocities
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#666666] border-[#E5E5E5]'
                }`}
              >
                Vectors
              </button>
              <button
                onClick={() => setShowPBest(!showPBest)}
                className={`px-2 py-1 text-xs rounded border transition-colors ${
                  showPBest
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#666666] border-[#E5E5E5]'
                }`}
              >
                PBest
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Particle Telemetry (Requirement 6: Connected to Fitness Function) */}
      {selectedParticle && (
        <div className="border border-[#E5E5E5] p-5 rounded-md bg-[#FAFAFA] flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-white bg-[#111111] px-2.5 py-1 rounded">
                Particle P{selectedParticle.id}
              </span>
              <div>
                <span className="text-[#111111] font-semibold">Active Candidate Orientation:</span>{' '}
                <span className="font-mono text-[#111111] font-bold">
                  [{selectedParticle.position[0].toFixed(1)}° Tilt, {selectedParticle.position[1].toFixed(1)}° Azimuth]
                </span>
              </div>
            </div>

            <div className="text-[11px] font-mono text-[#666666] bg-white border border-[#E5E5E5] px-2.5 py-1 rounded">
              Iteration {currentRecord.iteration} Evaluation
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Current Fitness f(β, γ)</span>
              <span className="font-mono font-semibold text-[#111111] text-sm">
                {selectedParticle.fitness.toFixed(4)}
              </span>
              <span className="text-[10px] text-[#666666] ml-1">kWh/day</span>
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Personal Best (PBestᵢ)</span>
              <span className="font-mono font-semibold text-emerald-800 text-sm">
                {selectedParticle.pbest_fitness.toFixed(4)}
              </span>
              <span className="text-[10px] text-[#666666] ml-1">kWh/day</span>
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Global Best (GBest)</span>
              <span className="font-mono font-semibold text-amber-800 text-sm">
                {currentRecord.gbest_fitness.toFixed(4)}
              </span>
              <span className="text-[10px] text-[#666666] ml-1">kWh/day</span>
            </div>

            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Gap to Swarm GBest</span>
              <span className="font-mono font-semibold text-[#111111] text-sm">
                {(selectedParticle.fitness - currentRecord.gbest_fitness).toFixed(4)}
              </span>
              <span className="text-[10px] text-[#666666] ml-1">kWh/day</span>
            </div>
          </div>

          <div className="text-[11px] text-[#666666] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E5E5]">
            <div>
              <span className="font-semibold text-[#111111]">Fitness Evaluation: </span>
              Evaluated by mathematical objective function <span className="font-mono font-medium text-[#111111]">f(β, γ) = (1/12) × ∑ E_d</span> across clear-sky transposition model.
            </div>
            <div className="font-mono text-[#444444]">
              Velocity: [{selectedParticle.velocity[0].toFixed(2)}, {selectedParticle.velocity[1].toFixed(2)}]
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
