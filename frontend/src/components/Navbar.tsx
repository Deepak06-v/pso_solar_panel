import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  backendHealthy: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ backendHealthy }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Solar Model', href: '#solar-problem' },
    { label: 'Understanding PSO', href: '#understanding-pso' },
    { label: 'Fitness Function', href: '#fitness-function' },
    { label: 'Live Simulation', href: '#pso-simulation' },
    { label: 'Experiment Lab', href: '#experiment-lab' },
    { label: 'Results', href: '#results' },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 bg-white border-b ${
        isScrolled ? 'border-[#E5E5E5] shadow-xs' : 'border-[#E5E5E5]'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand */}
        <a href="#hero" className="flex items-center gap-3">
          <div className="w-7 h-7 bg-[#111111] text-white flex items-center justify-center font-mono font-bold text-xs rounded-sm">
            SS
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-[#111111]">
              SolarSwarm
            </div>
            <div className="text-[11px] text-[#666666]">
              PSO Research Laboratory
            </div>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-xs font-medium text-[#666666] hover:text-[#111111] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Actions & Status */}
        <div className="hidden sm:flex items-center gap-4">
          <div className="flex items-center gap-2 text-[11px] text-[#666666]">
            <span
              className={`w-2 h-2 rounded-full ${
                backendHealthy ? 'bg-emerald-600' : 'bg-neutral-400'
              }`}
            />
            <span>{backendHealthy ? 'Engine Connected' : 'Connecting Engine'}</span>
          </div>

          <a
            href="#experiment-lab"
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#111111] hover:bg-[#333333] rounded-md transition-colors"
          >
            Run Lab
          </a>
        </div>

        {/* Mobile Toggle */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-1.5 text-[#111111] hover:bg-neutral-100 rounded-md"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-[#E5E5E5] px-4 py-4 flex flex-col gap-3">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="text-sm text-[#444444] hover:text-[#111111] py-1"
            >
              {link.label}
            </a>
          ))}
          <div className="pt-2 border-t border-[#E5E5E5] flex items-center justify-between">
            <span className="text-xs text-[#666666]">
              {backendHealthy ? 'Engine Connected' : 'Connecting Engine'}
            </span>
            <a
              href="#experiment-lab"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-[#111111] rounded-md"
            >
              Run Lab
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
