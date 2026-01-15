import React, { useEffect, useRef } from 'react';
import { Layers, Zap, Video, Globe, ShieldAlert, Lock, Scan, Database, Brain } from 'lucide-react';

interface HomeProps {
  onGetStarted: () => void;
}

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Animated grid background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let animationFrame: number;
    let offset = 0;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Grid settings
      const gridSize = 40;
      offset += 0.5;
      
      // Draw perspective grid
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.15)';
      ctx.lineWidth = 1;
      
      // Horizontal lines with perspective
      for (let i = 0; i < canvas.height; i += gridSize) {
        const y = i + (offset % gridSize);
        const opacity = Math.max(0.05, 0.15 * (1 - y / canvas.height));
        ctx.strokeStyle = `rgba(59, 130, 246, ${opacity})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      
      // Vertical lines
      for (let i = 0; i < canvas.width; i += gridSize) {
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.1)';
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }
      
      animationFrame = requestAnimationFrame(draw);
    };
    
    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrame);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0e1a] relative overflow-hidden">
      {/* Animated Grid Background */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 opacity-40"
        style={{ background: 'radial-gradient(ellipse at top, #1e293b 0%, #0a0e1a 100%)' }}
      />
      
      {/* Scanline Effect */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(59, 130, 246, 0.3) 2px, rgba(59, 130, 246, 0.3) 4px)',
          animation: 'scanline 8s linear infinite'
        }}
      />
      
      {/* Gradient Orbs */}
      <div className="absolute top-20 right-20 w-96 h-96 bg-blue-500/20 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-violet-500/20 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
      
      {/* Content */}
      <div className="relative z-10 pt-20">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-6 py-20 text-center">
          {/* Restricted Badge */}
          <div 
            className="inline-flex items-center gap-2 mb-6 px-5 py-2.5 rounded-full relative overflow-hidden group"
            style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              boxShadow: '0 0 20px rgba(239, 68, 68, 0.2), inset 0 0 20px rgba(239, 68, 68, 0.05)'
            }}
          >
            <Lock size={14} className="relative z-10" />
            <span className="text-red-400 text-xs font-bold uppercase tracking-widest relative z-10">
              Classified Access
            </span>
            <div 
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              style={{
                background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.2) 0%, rgba(220, 38, 38, 0.2) 100%)'
              }}
            />
          </div>

          {/* Main Title with Glitch Effect */}
          <h1 className="text-6xl md:text-8xl font-black text-white mb-6 tracking-tighter relative">
            <span 
              className="block relative"
              style={{
                fontFamily: '"Orbitron", "Rajdhani", "Space Mono", monospace',
                textShadow: '0 0 30px rgba(59, 130, 246, 0.5), 0 0 60px rgba(59, 130, 246, 0.3)',
                letterSpacing: '-0.03em'
              }}
            >
              FORENSIQ <span className="text-blue-400">3D</span>
            </span>
            <span 
              className="block bg-clip-text text-transparent mt-2"
              style={{
                fontFamily: '"Orbitron", "Rajdhani", "Space Mono", monospace',
                background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 50%, #ec4899 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                animation: 'gradient-shift 3s ease infinite',
                backgroundSize: '200% 200%'
              }}
            >
              RECONSTRUCTION
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-slate-300 max-w-3xl mx-auto mb-12 leading-relaxed font-light">
            <span className="text-blue-400 font-semibold">Neural-powered</span> spatial analysis for law enforcement.
            Transform crime scene footage into <span className="text-violet-400 font-semibold">forensiq-grade</span> digital reconstructions with millimeter precision.
          </p>
          
          {/* CTA Section */}
          <div className="flex flex-col items-center gap-6">
            <button 
              onClick={onGetStarted}
              className="group relative px-10 py-5 rounded-2xl font-bold text-lg overflow-hidden transition-all duration-300 hover:scale-105"
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                boxShadow: '0 10px 40px rgba(59, 130, 246, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2)'
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="relative z-10 flex items-center gap-3 text-white">
                <ShieldAlert size={22} />
                AUTHORIZED ACCESS
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              </div>
            </button>
            
            <p className="text-slate-500 text-sm max-w-md flex items-center gap-2">
              <Scan size={14} className="text-blue-400" />
              <span className="font-mono">
                Biometric verification required • LEVEL 5 clearance
              </span>
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-8 max-w-3xl mx-auto mt-20">
            <div className="text-center">
              <div className="text-4xl font-black text-blue-400 mb-2" style={{ fontFamily: '"Orbitron", monospace' }}>
                99.7<span className="text-2xl">%</span>
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Accuracy Rate</div>
            </div>
            <div className="text-center border-x border-slate-800">
              <div className="text-4xl font-black text-violet-400 mb-2" style={{ fontFamily: '"Orbitron", monospace' }}>
                &lt;2<span className="text-2xl">mm</span>
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Precision</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-black text-pink-400 mb-2" style={{ fontFamily: '"Orbitron", monospace' }}>
                24/7
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">Processing</div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black text-white mb-4" style={{ fontFamily: '"Orbitron", monospace' }}>
              CORE <span className="text-blue-400">CAPABILITIES</span>
            </h2>
            <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-violet-500 mx-auto rounded-full" />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Feature 1 */}
            <div 
              className="group relative p-8 rounded-2xl transition-all duration-500 hover:scale-105 cursor-pointer overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
              }}
            >
              {/* Animated Border */}
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)',
                  border: '1px solid rgba(59, 130, 246, 0.5)'
                }}
              />
              
              <div className="relative z-10">
                <div 
                  className="w-16 h-16 rounded-xl flex items-center justify-center mb-6 relative overflow-hidden group-hover:scale-110 transition-transform duration-300"
                  style={{
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(37, 99, 235, 0.3) 100%)',
                    boxShadow: '0 0 30px rgba(59, 130, 246, 0.3)'
                  }}
                >
                  <Video size={28} className="text-blue-400 relative z-10" />
                  <div className="absolute inset-0 bg-blue-500/20 blur-xl" />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-3" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  EVIDENTIAL CAPTURE
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Multi-source ingestion with cryptographic chain-of-custody. 
                  Supports bodycam, dashcam, CCTV with real-time metadata validation.
                </p>
                
                <div className="mt-4 flex items-center gap-2 text-xs text-blue-400">
                  <Database size={14} />
                  <span className="font-mono">AES-256 Encrypted</span>
                </div>
              </div>
            </div>

            {/* Feature 2 */}
            <div 
              className="group relative p-8 rounded-2xl transition-all duration-500 hover:scale-105 cursor-pointer overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)',
                border: '1px solid rgba(139, 92, 246, 0.2)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
              }}
            >
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(168, 85, 247, 0.1) 100%)',
                  border: '1px solid rgba(139, 92, 246, 0.5)'
                }}
              />
              
              <div className="relative z-10">
                <div 
                  className="w-16 h-16 rounded-xl flex items-center justify-center mb-6 relative overflow-hidden group-hover:scale-110 transition-transform duration-300"
                  style={{
                    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2) 0%, rgba(124, 58, 237, 0.3) 100%)',
                    boxShadow: '0 0 30px rgba(139, 92, 246, 0.3)'
                  }}
                >
                  <Brain size={28} className="text-violet-400 relative z-10" />
                  <div className="absolute inset-0 bg-violet-500/20 blur-xl" />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-3" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  AI RECONSTRUCTION
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Neural photogrammetry engine with trajectory synthesis. 
                  Sub-centimeter accuracy for velocity, distance, and spatial positioning.
                </p>
                
                <div className="mt-4 flex items-center gap-2 text-xs text-violet-400">
                  <Zap size={14} />
                  <span className="font-mono">GPU Accelerated</span>
                </div>
              </div>
            </div>

            {/* Feature 3 */}
            <div 
              className="group relative p-8 rounded-2xl transition-all duration-500 hover:scale-105 cursor-pointer overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)',
                border: '1px solid rgba(236, 72, 153, 0.2)',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)'
              }}
            >
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{
                  background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.1) 0%, rgba(219, 39, 119, 0.1) 100%)',
                  border: '1px solid rgba(236, 72, 153, 0.5)'
                }}
              />
              
              <div className="relative z-10">
                <div 
                  className="w-16 h-16 rounded-xl flex items-center justify-center mb-6 relative overflow-hidden group-hover:scale-110 transition-transform duration-300"
                  style={{
                    background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.2) 0%, rgba(219, 39, 119, 0.3) 100%)',
                    boxShadow: '0 0 30px rgba(236, 72, 153, 0.3)'
                  }}
                >
                  <Globe size={28} className="text-pink-400 relative z-10" />
                  <div className="absolute inset-0 bg-pink-500/20 blur-xl" />
                </div>
                
                <h3 className="text-xl font-bold text-white mb-3" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  COURTROOM READY
                </h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Interactive 3D visualization with annotation tools. 
                  Export to secure formats for legal proceedings and expert testimony.
                </p>
                
                <div className="mt-4 flex items-center gap-2 text-xs text-pink-400">
                  <ShieldAlert size={14} />
                  <span className="font-mono">Verified Exports</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div 
          className="border-t mt-20 py-10 text-center text-slate-600 text-sm relative"
          style={{
            borderColor: 'rgba(59, 130, 246, 0.1)',
            background: 'linear-gradient(180deg, transparent 0%, rgba(10, 14, 26, 0.8) 100%)'
          }}
        >
          <div className="max-w-7xl mx-auto px-6">
            <p className="font-mono text-xs mb-2">
              &copy; 2026 ReconAI Forensiq Suite • CONFIDENTIAL
            </p>
            <p className="text-xs text-slate-700">
              For Official Law Enforcement Use Only • Unauthorized Access Prohibited
            </p>
          </div>
        </div>
      </div>

      {/* Custom Animations */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@400;600;700&display=swap');
        
        @keyframes scanline {
          0% { transform: translateY(0); }
          100% { transform: translateY(100%); }
        }
        
        @keyframes gradient-shift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        
        @keyframes pulse-glow {
          0%, 100% { box-shadow: 0 0 20px rgba(59, 130, 246, 0.3); }
          50% { box-shadow: 0 0 40px rgba(59, 130, 246, 0.6); }
        }
      `}</style>
    </div>
  );
};

export default Home;