import React, { useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, Film, ArrowRight } from 'lucide-react';
import { BenchmarkConfig, SearchBoundaries } from '../types';

interface HeroSectionProps {
  onExploreClick: () => void;
  onCompareClick: () => void;
  benchmarkConfig: BenchmarkConfig;
  boundaries: SearchBoundaries;
  bestAvailableSolution: {
    source: string;
    energy: number;
    tilt: number;
    azimuth: number;
  } | null;
  comparisonStatus: 'Pending' | 'Running' | 'Synchronized' | 'Outdated';
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onExploreClick,
  onCompareClick,
  benchmarkConfig,
  boundaries,
  bestAvailableSolution,
  comparisonStatus,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [hasError, setHasError] = useState<boolean>(false);

  const videoUrl =
    import.meta.env.VITE_EXPLAINER_VIDEO_URL || '/PSO_Solar_Panel_Explainer.mp4';

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setHasError(true));
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;
    const time = parseFloat(e.target.value);
    videoRef.current.currentTime = time;
    setCurrentTime(time);
  };

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current.requestFullscreen();
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <section className="w-full pt-12 pb-16 border-b border-[#E5E5E5]">
      <div className="max-w-5xl mx-auto flex flex-col items-center text-center">
        {/* Academic Tag */}
        <div className="text-xs uppercase tracking-widest font-mono text-[#666666] mb-3">
          Nature-Inspired Computing • Comparative Experimental Study
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-[#111111] max-w-4xl leading-tight">
          Comparative Performance Analysis of Particle Swarm Optimization and Genetic Algorithm for Solar Panel Orientation Optimization
        </h1>

        {/* Subtitle */}
        <p className="mt-3 text-sm sm:text-base text-[#666666] max-w-2xl leading-relaxed">
          An experimental study of two nature-inspired optimization algorithms for maximizing solar energy generation.
        </p>

        {/* Action Buttons */}
        <div className="mt-6 mb-10 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={onCompareClick}
            className="px-5 py-2.5 bg-[#111111] text-white text-xs sm:text-sm font-medium rounded-md hover:bg-[#333333] transition-colors flex items-center gap-2"
          >
            <span>Open Comparative Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={onExploreClick}
            className="px-5 py-2.5 bg-white text-[#111111] border border-[#E5E5E5] text-xs sm:text-sm font-medium rounded-md hover:bg-neutral-50 transition-colors"
          >
            Explore 3D Solar Model
          </button>
        </div>

        {/* Section A: 6 Overview Summary Cards */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-left mb-10">
          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              01 / Algorithms Compared
            </div>
            <div className="text-sm font-semibold text-[#111111] mt-1">
              PSO vs. Real-Valued GA
            </div>
            <div className="text-xs text-[#666666] mt-1">
              Swarm velocity kinematics vs. tournament selection, BLX-α crossover &amp; Gaussian mutation.
            </div>
          </div>

          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              02 / Independent Runs
            </div>
            <div className="text-sm font-mono font-semibold text-[#111111] mt-1">
              {benchmarkConfig.num_runs} Paired Runs
            </div>
            <div className="text-xs text-[#666666] mt-1">
              Reproducible seed schedule ({benchmarkConfig.base_seed}–{benchmarkConfig.base_seed + benchmarkConfig.num_runs - 1}) for statistical rigor.
            </div>
          </div>

          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              03 / Fitness Evaluation Budget
            </div>
            <div className="text-sm font-mono font-semibold text-[#111111] mt-1">
              {benchmarkConfig.evaluation_budget.toLocaleString()} Evals / Algorithm
            </div>
            <div className="text-xs text-[#666666] mt-1">
              Equal computational effort enforced via explicit objective evaluation counters.
            </div>
          </div>

          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              04 / Decision Variables X = [θ, φ]
            </div>
            <div className="text-sm font-mono font-semibold text-[#111111] mt-1">
              Tilt {boundaries.min_tilt}°–{boundaries.max_tilt}° | Az {boundaries.min_azimuth}°–{boundaries.max_azimuth}°
            </div>
            <div className="text-xs text-[#666666] mt-1">
              Fixed-panel orientation maximizing modeled average daily energy E_day (kWh/day).
            </div>
          </div>

          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              05 / Best Available Solution
            </div>
            {bestAvailableSolution ? (
              <>
                <div className="text-sm font-mono font-semibold text-[#111111] mt-1">
                  {bestAvailableSolution.energy.toFixed(4)} kWh/day
                </div>
                <div className="text-xs text-[#666666] mt-1 font-mono">
                  {bestAvailableSolution.source}: {bestAvailableSolution.tilt.toFixed(1)}° Tilt, {bestAvailableSolution.azimuth.toFixed(1)}° Az
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-mono font-semibold text-[#888888] mt-1">
                  Awaiting Execution
                </div>
                <div className="text-xs text-[#666666] mt-1">
                  Run PSO, GA, or the 30-run experiment below to compute real energy results.
                </div>
              </>
            )}
          </div>

          <div className="border border-[#E5E5E5] rounded-md p-4 bg-white">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#888888]">
              06 / Comparison Status
            </div>
            <div className="text-sm font-semibold text-[#111111] mt-1 flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  comparisonStatus === 'Synchronized'
                    ? 'bg-emerald-600'
                    : comparisonStatus === 'Running'
                    ? 'bg-amber-500 animate-pulse'
                    : comparisonStatus === 'Outdated'
                    ? 'bg-amber-600'
                    : 'bg-neutral-400'
                }`}
              />
              <span>{comparisonStatus}</span>
            </div>
            <div className="text-xs text-[#666666] mt-1">
              Objective: pvlib Ineichen clear-sky irradiance + isotropic transposition (12 rep. days).
            </div>
          </div>
        </div>

        {/* Explainer Video */}
        <div className="w-full max-w-4xl">
          <div
            ref={containerRef}
            className="relative w-full aspect-video rounded-lg overflow-hidden bg-[#111111] border border-[#E5E5E5] group"
          >
            <video
              ref={videoRef}
              src={videoUrl}
              muted={isMuted}
              playsInline
              onTimeUpdate={() => {
                if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
              }}
              onLoadedMetadata={() => {
                if (videoRef.current) setDuration(videoRef.current.duration);
              }}
              onError={() => setHasError(true)}
              onEnded={() => setIsPlaying(false)}
              className="w-full h-full object-cover"
            />

            {/* Video Placeholder if not uploaded yet */}
            {hasError && (
              <div className="absolute inset-0 bg-[#F9F9F9] flex flex-col items-center justify-center p-8 text-center border border-[#E5E5E5]">
                <div className="w-12 h-12 rounded-md bg-white border border-[#E5E5E5] flex items-center justify-center text-[#111111] mb-3">
                  <Film className="w-6 h-6" />
                </div>
                <h4 className="text-base font-semibold text-[#111111] mb-1">
                  Explainer Video Placement
                </h4>
                <p className="text-xs text-[#666666] max-w-md mb-2 leading-relaxed">
                  Place the rendered Manim explainer video MP4 at:
                </p>
                <code className="text-xs font-mono bg-white px-2 py-1 border border-[#E5E5E5] text-[#111111] rounded mb-3">
                  frontend/public/PSO_Solar_Panel_Explainer.mp4
                </code>
                <span className="text-[11px] text-[#888888]">
                  The interactive 3D solar model and live 2D PSO simulation below are fully active.
                </span>
              </div>
            )}

            {/* Centered Play Button when paused */}
            {!isPlaying && !hasError && (
              <button
                onClick={togglePlay}
                className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-white/90 text-[#111111] flex items-center justify-center hover:bg-white transition-transform hover:scale-105 shadow-sm"
                aria-label="Play Explainer Video"
              >
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </button>
            )}

            {/* Minimal Video Controls Strip */}
            {!hasError && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col gap-2">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-1 accent-white bg-neutral-600 rounded cursor-pointer"
                />

                <div className="flex items-center justify-between text-xs text-white">
                  <div className="flex items-center gap-3">
                    <button onClick={togglePlay} className="hover:text-neutral-300">
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                    </button>
                    <button onClick={toggleMute} className="hover:text-neutral-300">
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <span className="font-mono text-[11px] text-neutral-300">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>

                  <button onClick={handleFullscreen} className="hover:text-neutral-300">
                    <Maximize className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
