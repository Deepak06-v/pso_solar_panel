import React, { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, Layers, Sparkles, AlertCircle, ShieldCheck } from 'lucide-react';

export const AboutSection: React.FC = () => {
  const [assumptionsOpen, setAssumptionsOpen] = useState(true);

  return (
    <footer id="about" className="w-full bg-[#050D18] border-t border-[#1E385B] pt-16 pb-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col gap-12">
        {/* Three Variable Classifications Card */}
        <div className="bg-[#0A1728] rounded-2xl border border-[#1E385B] p-6 shadow-xl">
          <div className="flex items-center gap-2.5 mb-4">
            <BookOpen className="w-5 h-5 text-[#3DD6F5]" />
            <h3 className="text-base font-bold text-white">Mathematical & Educational Transparency</h3>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-6">
            In computational optimization problems, confusing algorithm controls with physical design variables leads to conceptual errors. Here is how variables are classified in this platform:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 1. Decision Variables */}
            <div className="bg-[#07111F] p-4 rounded-xl border border-[#3DD6F5]/40">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#3DD6F5]">Category 1</span>
              <h4 className="text-sm font-bold text-white mt-1 mb-2">Decision Variables (x)</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                The parameters that the algorithm is optimizing: <strong className="text-white">Tilt angle (β)</strong> and <strong className="text-white">Azimuth angle (γ)</strong>. Each particle position vector is defined as <code className="text-[#3DD6F5]">[β, γ]</code>.
              </p>
            </div>

            {/* 2. PSO Hyperparameters */}
            <div className="bg-[#07111F] p-4 rounded-xl border border-blue-400/40">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400">Category 2</span>
              <h4 className="text-sm font-bold text-white mt-1 mb-2">PSO Hyperparameters</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Internal parameters governing swarm kinematics: Swarm size (<em className="text-white">N</em>), iterations (<em className="text-white">t</em>), inertia (<em className="text-white">w</em>), cognitive acceleration (<em className="text-white">c₁</em>), social acceleration (<em className="text-white">c₂</em>), and random seed.
              </p>
            </div>

            {/* 3. Solar Parameters */}
            <div className="bg-[#07111F] p-4 rounded-xl border border-[#FFB84D]/40">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFB84D]">Category 3</span>
              <h4 className="text-sm font-bold text-white mt-1 mb-2">Solar Model Parameters</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Physical environmental parameters defining the objective function: Latitude, longitude, altitude, Linke turbidity, panel area, efficiency, ground albedo, and temporal sampling resolution.
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible Assumptions & Model Limitations */}
        <div className="bg-[#0A1728] rounded-2xl border border-[#1E385B] p-6 shadow-xl">
          <button
            onClick={() => setAssumptionsOpen(!assumptionsOpen)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-base font-bold text-white">Scientific Assumptions & Modeling Boundaries</h3>
                <p className="text-xs text-slate-400">Review the physical and computational assumptions of this platform</p>
              </div>
            </div>
            {assumptionsOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </button>

          {assumptionsOpen && (
            <div className="mt-6 pt-4 border-t border-[#1E385B] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300 leading-relaxed">
              <div className="bg-[#07111F] p-4 rounded-xl border border-[#1E385B]">
                <strong className="text-amber-300 block mb-1">1. Clear-Sky Irradiance:</strong>
                Calculations use pvlib's Ineichen atmospheric clear-sky model with Linke turbidity. This models peak potential solar resources and does not simulate localized cloud patterns or meteorological rain events.
              </div>
              <div className="bg-[#07111F] p-4 rounded-xl border border-[#1E385B]">
                <strong className="text-amber-300 block mb-1">2. Fixed-Orientation Optimization:</strong>
                This platform searches for the optimal <em>fixed, year-round static installation angle</em>. It is not an active sun-tracking actuator algorithm that rotates continuously through each day.
              </div>
              <div className="bg-[#07111F] p-4 rounded-xl border border-[#1E385B]">
                <strong className="text-amber-300 block mb-1">3. Stochastic Algorithm Nature:</strong>
                Particle Swarm Optimization is a metaheuristic, stochastic optimization algorithm. GBest represents the highest fitness evaluated during the run; it provides an empirical optimal orientation rather than an analytical mathematical guarantee.
              </div>
              <div className="bg-[#07111F] p-4 rounded-xl border border-[#1E385B]">
                <strong className="text-amber-300 block mb-1">4. 12 Representative Day Sampling:</strong>
                Following standard photovoltaic engineering methodologies, the annual objective function integrates the 15th day of each month across 15-minute timesteps to balance astronomical precision with responsive performance.
              </div>
            </div>
          )}
        </div>

        {/* Footer Bottom Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#1E385B]/60 text-xs text-slate-500">
          <div>
            SolarSwarm • Nature-Inspired Computing Laboratory • Academic Educational Platform
          </div>
          <div>
            Computational Engine powered by <span className="text-slate-300 font-mono">FastAPI</span> & <span className="text-slate-300 font-mono">pvlib-python</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
