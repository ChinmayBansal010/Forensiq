import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface HomeProps {
  onGetStarted: () => void;
}

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  return (
    <div className="w-full min-h-screen bg-[#0f172a] text-white overflow-x-hidden">

      {/* ================= HERO ================= */}
      <section className="relative min-h-screen flex flex-col items-center justify-center text-center px-6">

        {/* Soft background glow */}
        <div className="absolute top-[-300px] left-1/2 -translate-x-1/2 w-[900px] h-[900px] bg-blue-600/10 blur-[160px] rounded-full pointer-events-none" />

        {/* Logo */}
        <img
          src="/favicon1.jpeg"
          alt="Forensiq Logo"
          className="w-44 h-44 object-contain mb-10 drop-shadow-2xl"
        />

        {/* Title */}
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight max-w-3xl">
          ForensiQ Intelligence <br />
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-violet-400">
            Reimagined
          </span>
        </h1>

        {/* Subtitle */}
        <p className="mt-6 text-lg text-slate-400 max-w-2xl leading-relaxed">
          A secure, AI-powered platform for crime-scene analysis, evidence reconstruction,
          and courtroom-ready visualization.
        </p>

        {/* CTA */}
        <button
          onClick={onGetStarted}
          className="mt-10 px-10 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-lg font-semibold flex items-center gap-3 shadow-xl shadow-blue-900/40 transition-all hover:scale-[1.05]"
        >
          <ShieldAlert size={20} />
          Get Started
        </button>
      </section>

      {/* ================= IMAGE GRID ================= */}
      <section className="relative max-w-7xl mx-auto px-6 py-32">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 items-stretch">

          {/* Left image */}
          <div className="rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
            <img
              src="/images/home/crime1.png"
              alt="Evidence Analysis"
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
            />
          </div>

          {/* Center image (featured) */}
          <div className="rounded-3xl overflow-hidden border border-white/10 shadow-2xl md:scale-105">
            <img
              src="/images/home/crime2.png"
              alt="Crime Scene Investigation"
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
            />
          </div>

          {/* Right image */}
          <div className="rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
            <img
              src="/images/home/crime3.png"
              alt="Forensic Field Work"
              className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
            />
          </div>

        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-white/10 py-10 text-center text-slate-500 text-sm">
        © 2024 FORENSIQ — Restricted to Authorized Personnel
      </footer>
    </div>
  );
};

export default Home;
