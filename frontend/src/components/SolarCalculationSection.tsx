import React from 'react';
import { Sun, CloudSun, Layers, Compass, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { EvaluationResponse } from '../types';

interface SolarCalculationSectionProps {
  evaluation: EvaluationResponse | null;
}

export const SolarCalculationSection: React.FC<SolarCalculationSectionProps> = ({ evaluation }) => {
  return (
    <div className="w-full flex flex-col gap-8">
      {/* 3 Irradiance Components Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Component 1: Direct Beam */}
        <div className="bg-[#0D1C2E]/80 backdrop-blur-md rounded-2xl p-6 border border-[#1E385B] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">Component 1</span>
              <h4 className="text-base font-bold text-white">Direct / Beam Irradiance</h4>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-4">
            Unscattered solar radiation traveling directly from the solar disc to the panel surface. Directly dependent on angle of incidence (AOI) cos(θ).
          </p>
          <div className="bg-[#07111F] p-3 rounded-xl border border-[#1E385B] flex justify-between items-center text-xs">
            <span className="text-slate-400">Modeled Yield:</span>
            <span className="font-mono font-bold text-amber-400">
              {evaluation ? `${evaluation.beam_component_kwh.toFixed(4)} kWh/day` : '2.0708 kWh/day'}
            </span>
          </div>
        </div>

        {/* Component 2: Sky Diffuse */}
        <div className="bg-[#0D1C2E]/80 backdrop-blur-md rounded-2xl p-6 border border-[#1E385B] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-400">
              <CloudSun className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">Component 2</span>
              <h4 className="text-base font-bold text-white">Sky-Diffuse Irradiance</h4>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-4">
            Sunlight scattered by molecules and aerosols in the atmosphere. Transposed from horizontal (DHI) using pvlib's isotropic sky view factor (1 + cos β)/2.
          </p>
          <div className="bg-[#07111F] p-3 rounded-xl border border-[#1E385B] flex justify-between items-center text-xs">
            <span className="text-slate-400">Modeled Yield:</span>
            <span className="font-mono font-bold text-cyan-400">
              {evaluation ? `${evaluation.diffuse_component_kwh.toFixed(4)} kWh/day` : '0.2764 kWh/day'}
            </span>
          </div>
        </div>

        {/* Component 3: Ground Reflected */}
        <div className="bg-[#0D1C2E]/80 backdrop-blur-md rounded-2xl p-6 border border-[#1E385B] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl"></div>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Component 3</span>
              <h4 className="text-base font-bold text-white">Ground-Reflected Irradiance</h4>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed mb-4">
            Sunlight reflected upward from the surrounding terrain based on surface albedo ρ (default 0.20) and ground view factor (1 - cos β)/2.
          </p>
          <div className="bg-[#07111F] p-3 rounded-xl border border-[#1E385B] flex justify-between items-center text-xs">
            <span className="text-slate-400">Modeled Yield:</span>
            <span className="font-mono font-bold text-emerald-400">
              {evaluation ? `${evaluation.ground_component_kwh.toFixed(4)} kWh/day` : '0.0078 kWh/day'}
            </span>
          </div>
        </div>
      </div>

      {/* Plane of Array Irradiance & Integration Formula */}
      <div className="bg-[#0A1728] rounded-2xl border border-[#1E385B] p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3DD6F5]"></span>
          Plane-of-Array (POA) Power & Energy Equations
        </h3>
        <p className="text-xs text-slate-400 mb-6">
          The fitness function evaluates daily electrical production by transposing solar vectors and integrating clear-sky power across 12 seasonal representative days.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Equation 1: Instantaneous Power */}
          <div className="bg-[#07111F] p-5 rounded-xl border border-[#1E385B]">
            <div className="text-xs font-semibold text-[#3DD6F5] uppercase tracking-wider mb-2">
              1. Modeled Electrical Power (Watts)
            </div>
            <div className="font-mono text-xl text-white font-bold my-3 text-center bg-[#0D1C2E] py-3 rounded-lg border border-[#1E385B]/60">
              P<sub className="text-xs">t</sub> = G<sub className="text-xs">POA,t</sub> × A × η
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 mt-4">
              <li>• <span className="font-mono text-[#3DD6F5]">G_POA,t</span>: Total plane-of-array irradiance (W/m²)</li>
              <li>• <span className="font-mono text-[#3DD6F5]">A</span>: Physical panel surface area (1.6 m²)</li>
              <li>• <span className="font-mono text-[#3DD6F5]">η</span>: Photovoltaic conversion efficiency (20% = 0.20)</li>
            </ul>
          </div>

          {/* Equation 2: Daily Integrated Energy */}
          <div className="bg-[#07111F] p-5 rounded-xl border border-[#1E385B]">
            <div className="text-xs font-semibold text-[#FFB84D] uppercase tracking-wider mb-2">
              2. Integrated Daily Energy (kWh/day)
            </div>
            <div className="font-mono text-xl text-white font-bold my-3 text-center bg-[#0D1C2E] py-3 rounded-lg border border-[#1E385B]/60">
              E<sub className="text-xs">day</sub> = Σ (P<sub className="text-xs">t</sub> × Δt) / 1000
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 mt-4">
              <li>• <span className="font-mono text-[#FFB84D]">Δt</span>: Simulation time interval (15 minutes = 0.25 hours)</li>
              <li>• <span className="font-mono text-[#FFB84D]">Σ</span>: Summation across daylight steps of representative day</li>
              <li>• <span className="font-mono text-[#FFB84D]">Average</span>: Mean over 12 months (15th of each month)</li>
            </ul>
          </div>
        </div>

        {/* Scientific Transparency & Assumptions Banner */}
        <div className="mt-6 bg-[#07111F]/80 p-4 rounded-xl border border-amber-500/30 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 leading-relaxed">
            <span className="font-semibold text-amber-300">Clear-Sky Model Transparency: </span>
            This simulation uses the pvlib Ineichen clear-sky atmospheric model with Linke turbidity. It calculates potential clear-sky solar generation and does not model intermittent cloud cover, thermal derating losses, inverter clipping, or physical dust/soiling unless specifically parameterized.
          </div>
        </div>
      </div>
    </div>
  );
};
