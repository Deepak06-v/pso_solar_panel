import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  GenerationRecord,
  LandscapeResponse,
  SearchBoundaries,
  ReferenceSolution,
} from '../types';
import { drawHeatmapAndAxes, drawStar, mapToCanvas } from '../utils/canvasLandscape';

interface GASimulationViewProps {
  generations: GenerationRecord[];
  landscape: LandscapeResponse | null;
  boundaries: SearchBoundaries;
  reference?: ReferenceSolution | null;
  onApplyOrientation?: (tilt: number, azimuth: number) => void;
  isOptimizing?: boolean;
}

export const GASimulationView: React.FC<GASimulationViewProps> = ({
  generations,
  landscape,
  boundaries,
  reference,
  onApplyOrientation,
  isOptimizing = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentGenIndex, setCurrentGenIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [selectedChromId, setSelectedChromId] = useState<number | null>(null);
  const [showOffspringOrigins, setShowOffspringOrigins] = useState<boolean>(true);
  const [showHistoricalSpread, setShowHistoricalSpread] = useState<boolean>(true);

  const maxGen = Math.max(0, generations.length - 1);
  const currentRecord = generations[currentGenIndex] || generations[0];

  useEffect(() => {
    setCurrentGenIndex(0);
    setSelectedChromId(null);
    setIsPlaying(false);
  }, [generations]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.max(60, Math.floor(280 / playbackSpeed));
    const timer = setInterval(() => {
      setCurrentGenIndex((prev) => {
        if (prev >= maxGen) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, maxGen, playbackSpeed]);

  const toCanvasCoords = useCallback(
    (tilt: number, azimuth: number, width: number, height: number): [number, number] =>
      mapToCanvas(tilt, azimuth, boundaries, width, height),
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

    // Draw identical Viridis solar fitness landscape & axes
    drawHeatmapAndAxes(ctx, landscape, boundaries, width, height);

    if (!currentRecord) return;

    // Optional faint historical population exploration footprint up to current generation
    if (showHistoricalSpread && currentGenIndex > 0) {
      for (let g = 0; g < currentGenIndex; g++) {
        const alpha = 0.08 + 0.16 * (g / Math.max(1, currentGenIndex));
        generations[g].chromosomes.forEach((c) => {
          const [cx, cy] = toCanvasCoords(c.position[0], c.position[1], width, height);
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2, 0, 2 * Math.PI);
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
          ctx.fill();
        });
      }
    }

    // Reference Grid-Search Optimum if available
    if (reference) {
      const [rx, ry] = toCanvasCoords(reference.tilt, reference.azimuth, width, height);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry);
      ctx.lineTo(rx + 5, ry);
      ctx.moveTo(rx, ry - 5);
      ctx.lineTo(rx, ry + 5);
      ctx.stroke();
    }

    // Draw Chromosomes in current generation color-coded by GA operator origin
    currentRecord.chromosomes.forEach((c) => {
      const [cx, cy] = toCanvasCoords(c.position[0], c.position[1], width, height);
      const isSelected = selectedChromId === c.id;

      let fillColor = '#38BDF8'; // init / copied: sky blue
      if (c.is_elite || c.origin === 'elite') {
        fillColor = '#F59E0B'; // Elite: gold
      } else if (c.origin === 'mutation') {
        fillColor = '#F43F5E'; // Mutated offspring: rose/magenta
      } else if (c.origin === 'crossover') {
        fillColor = '#10B981'; // Crossover offspring: emerald
      }

      if (!showOffspringOrigins && !c.is_elite) {
        fillColor = '#10B981';
      }

      // Dark halo for contrast on bright yellow
      ctx.beginPath();
      ctx.arc(cx, cy, c.is_elite ? 6.2 : isSelected ? 5.8 : 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#0F172A';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, c.is_elite ? 4.8 : isSelected ? 4.5 : 3.4, 0, 2 * Math.PI);
      ctx.fillStyle = fillColor;
      ctx.fill();

      if (c.is_elite) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(cx, cy, 9.5, 0, 2 * Math.PI);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.font = '700 11px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.strokeText(`C${c.id}`, cx + 10, cy - 4);
        ctx.fillText(`C${c.id}`, cx + 10, cy - 4);
      }
    });

    // Draw All-Time Best Chromosome Star
    const [bx, by] = toCanvasCoords(
      currentRecord.best_position[0],
      currentRecord.best_position[1],
      width,
      height
    );
    ctx.fillStyle = '#78350F';
    drawStar(ctx, bx, by, 5, 8.5, 4.0);
    ctx.fill();

    ctx.fillStyle = '#F59E0B';
    drawStar(ctx, bx, by, 5, 7.5, 3.5);
    ctx.fill();
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.font = '700 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.strokeText('★ GA Best', bx, by - 12);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText('★ GA Best', bx, by - 12);
  }, [
    currentRecord,
    currentGenIndex,
    generations,
    landscape,
    boundaries,
    reference,
    toCanvasCoords,
    showOffspringOrigins,
    showHistoricalSpread,
    selectedChromId,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !currentRecord) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    let closestId: number | null = null;
    let minDist = 16;

    currentRecord.chromosomes.forEach((c) => {
      const [cx, cy] = toCanvasCoords(c.position[0], c.position[1], rect.width, rect.height);
      const dist = Math.hypot(clickX - cx, clickY - cy);
      if (dist < minDist) {
        minDist = dist;
        closestId = c.id;
      }
    });

    setSelectedChromId(closestId);
  };

  const selectedChrom = currentRecord?.chromosomes.find((c) => c.id === selectedChromId);

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="border border-[#E5E5E5] rounded-md p-5 bg-white">
        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E5E5]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#666666]">Generation:</span>
            <span className="font-mono text-sm font-semibold text-[#111111]">
              {currentRecord?.generation ?? 0}
              <span className="text-[#888888] font-normal text-xs"> / {maxGen}</span>
            </span>
            <span className="text-xs font-mono text-[#666666] bg-[#FAFAFA] border border-[#E5E5E5] px-2 py-0.5 rounded">
              {currentRecord?.evaluations ?? 0} evals
            </span>
            {currentRecord?.best_improved && (
              <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-semibold">
                ★ Best Updated
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[#666666]">GA Best:</span>
              <span className="font-mono font-semibold text-[#111111]">
                {currentRecord?.best_fitness.toFixed(4) ?? '0.0000'} kWh/day
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-[#666666]">Pop Mean:</span>
              <span className="font-mono text-[#444444]">
                {currentRecord?.mean_fitness.toFixed(4) ?? '0.0000'}
              </span>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <span className="text-[#666666]">Alignment:</span>
              <span className="font-mono text-[#111111]">
                {currentRecord?.best_position[0].toFixed(1)}° Tilt, {currentRecord?.best_position[1].toFixed(1)}° Az
              </span>
            </div>

            {onApplyOrientation && currentRecord && (
              <button
                onClick={() =>
                  onApplyOrientation(currentRecord.best_position[0], currentRecord.best_position[1])
                }
                className="px-2.5 py-1 text-[11px] font-medium text-[#111111] bg-neutral-100 hover:bg-neutral-200 border border-[#E5E5E5] rounded transition-colors"
              >
                Apply to 3D View
              </button>
            )}
          </div>
        </div>

        {/* 2D GA Population Canvas */}
        <div className="relative w-full h-[380px] sm:h-[440px] my-4">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="w-full h-full cursor-crosshair rounded block"
          />

          {/* GA Legend */}
          <div className="absolute top-3 left-16 bg-white/95 border border-[#E5E5E5] px-3 py-2 rounded text-[11px] flex flex-col gap-1 shadow-sm backdrop-blur-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] border border-[#0F172A]" />
              <span className="text-[#111111] font-medium">BLX-α Crossover Offspring</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E] border border-[#0F172A]" />
              <span className="text-[#444444]">Gaussian Mutated Offspring</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#0F172A]" />
              <span className="text-[#111111] font-medium">Elitism Preserved</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] border border-[#0F172A]" />
              <span className="text-[#444444]">Initial / Unmodified Parent</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-amber-500 font-bold leading-none text-xs">★</span>
              <span className="text-[#111111] font-medium">GA Best Solution</span>
            </div>
          </div>

          {isOptimizing && (
            <div className="absolute inset-0 bg-white/75 backdrop-blur-xs rounded flex flex-col items-center justify-center gap-2 z-10">
              <div className="w-6 h-6 border-2 border-[#111111] border-t-transparent rounded-full animate-spin" />
              <div className="text-xs font-semibold text-[#111111]">Evolving GA Population...</div>
            </div>
          )}
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#E5E5E5]">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentGenIndex(0)}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100"
              title="Reset to Generation 0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentGenIndex((p) => Math.max(0, p - 1))}
              disabled={currentGenIndex <= 0}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100 disabled:opacity-30"
              title="Previous Generation"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                if (currentGenIndex >= maxGen) setCurrentGenIndex(0);
                setIsPlaying(!isPlaying);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#111111] text-white text-xs font-medium hover:bg-[#333333]"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{currentGenIndex >= maxGen ? 'Replay' : 'Play'}</span>
                </>
              )}
            </button>
            <button
              onClick={() => setCurrentGenIndex((p) => Math.min(maxGen, p + 1))}
              disabled={currentGenIndex >= maxGen}
              className="p-1.5 rounded border border-[#E5E5E5] text-[#444444] hover:bg-neutral-100 disabled:opacity-30"
              title="Next Generation"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-w-[180px] flex items-center gap-3">
            <span className="text-[11px] font-mono text-[#888888]">0</span>
            <input
              type="range"
              min={0}
              max={maxGen}
              value={currentGenIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentGenIndex(parseInt(e.target.value));
              }}
              className="w-full cursor-pointer"
            />
            <span className="text-[11px] font-mono text-[#888888]">{maxGen}</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center border border-[#E5E5E5] rounded p-0.5 text-xs">
              {[0.5, 1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  onClick={() => setPlaybackSpeed(spd)}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] ${
                    playbackSpeed === spd ? 'bg-[#111111] text-white' : 'text-[#666666]'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-1 ml-2">
              <button
                onClick={() => setShowHistoricalSpread(!showHistoricalSpread)}
                className={`px-2 py-1 text-xs rounded border ${
                  showHistoricalSpread ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#666666] border-[#E5E5E5]'
                }`}
              >
                History
              </button>
              <button
                onClick={() => setShowOffspringOrigins(!showOffspringOrigins)}
                className={`px-2 py-1 text-xs rounded border ${
                  showOffspringOrigins ? 'bg-[#111111] text-white border-[#111111]' : 'bg-white text-[#666666] border-[#E5E5E5]'
                }`}
              >
                Operators
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Selected Chromosome Telemetry */}
      {selectedChrom && (
        <div className="border border-[#E5E5E5] p-5 rounded-md bg-[#FAFAFA] flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
            <div className="flex items-center gap-3">
              <span className="font-mono font-semibold text-white bg-[#111111] px-2.5 py-1 rounded">
                Chromosome C{selectedChrom.id}
              </span>
              <span className="font-mono text-[#111111] font-bold">
                [{selectedChrom.position[0].toFixed(1)}° Tilt, {selectedChrom.position[1].toFixed(1)}° Azimuth]
              </span>
            </div>
            <div className="font-mono text-[11px] bg-white border border-[#E5E5E5] px-2.5 py-1 rounded uppercase">
              Origin: {selectedChrom.is_elite ? 'Elite Carryover (Cached)' : selectedChrom.origin}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Chromosome Fitness</span>
              <span className="font-mono font-semibold text-sm text-[#111111]">{selectedChrom.fitness.toFixed(4)} kWh/day</span>
            </div>
            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Generation Best</span>
              <span className="font-mono font-semibold text-sm text-emerald-800">{currentRecord.best_fitness.toFixed(4)} kWh/day</span>
            </div>
            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Population Mean</span>
              <span className="font-mono font-semibold text-sm text-[#111111]">{currentRecord.mean_fitness.toFixed(4)} kWh/day</span>
            </div>
            <div className="border border-[#E5E5E5] p-3 rounded bg-white">
              <span className="text-[11px] text-[#888888] block">Population Worst</span>
              <span className="font-mono font-semibold text-sm text-[#666666]">{currentRecord.worst_fitness.toFixed(4)} kWh/day</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
