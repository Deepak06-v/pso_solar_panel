import React, { useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, Film } from 'lucide-react';

interface HeroSectionProps {
  onExploreClick: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onExploreClick }) => {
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
    <section className="w-full pt-16 pb-16 border-b border-[#E5E5E5]">
      <div className="max-w-4xl mx-auto flex flex-col items-center text-center">
        {/* Academic Tag */}
        <div className="text-xs uppercase tracking-widest font-mono text-[#666666] mb-4">
          Computational Nature-Inspired Optimization
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[#111111] max-w-3xl leading-tight">
          Particle Swarm Optimization for Solar Panel Orientation
        </h1>

        {/* One short description */}
        <p className="mt-4 text-base sm:text-lg text-[#666666] max-w-2xl leading-relaxed">
          Simulating how a swarm of candidate orientations explores a continuous search space to maximize modeled clear-sky solar electrical energy generation.
        </p>

        {/* Single clear button */}
        <div className="mt-6 mb-12">
          <button
            onClick={onExploreClick}
            className="px-6 py-2.5 bg-[#111111] text-white text-sm font-medium rounded-md hover:bg-[#333333] transition-colors"
          >
            Explore Simulation
          </button>
        </div>

        {/* Explainer Video */}
        <div className="w-full">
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
