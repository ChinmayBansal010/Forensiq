import React, { useState, useEffect, useRef } from "react";
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, Shield, Fingerprint, Scan } from "lucide-react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";

const Auth: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Sync mode with URL
  useEffect(() => {
    const mode = params.get("mode");
    setIsLogin(mode !== "signup");
  }, [params]);

  // Animated background grid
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
    let particles: Array<{ x: number; y: number; vx: number; vy: number; alpha: number }> = [];

    // Initialize particles
    for (let i = 0; i < 50; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        alpha: Math.random() * 0.5 + 0.2
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Grid
      const gridSize = 60;
      offset += 0.3;
      
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.1)';
      ctx.lineWidth = 1;
      
      for (let i = 0; i < canvas.height; i += gridSize) {
        const y = i + (offset % gridSize);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      
      for (let i = 0; i < canvas.width; i += gridSize) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }

      // Floating particles
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(59, 130, 246, ${p.alpha})`;
        ctx.fill();
      });
      
      animationFrame = requestAnimationFrame(draw);
    };
    
    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrame);
    };
  }, []);

  const passwordWeak = password.length > 0 && password.length < 6;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }

    if (!isLogin && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        navigate("/dashboard");
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        navigate("/auth?mode=login");
      }
    } catch (err: any) {
      if (err.code === "auth/invalid-email") {
        setError("Invalid email address.");
      } else if (err.code === "auth/user-not-found") {
        setError("No account found with this email.");
      } else if (err.code === "auth/wrong-password") {
        setError("Incorrect password.");
      } else if (err.code === "auth/email-already-in-use") {
        setError("Email already registered.");
      } else {
        setError("Authentication failed. Try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0a0e1a]">
      {/* Animated Background */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 opacity-30"
      />

      {/* Gradient Orbs */}
      <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] animate-pulse" />
      <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '1s' }} />

      {/* Scanline Effect */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.02]"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(59, 130, 246, 0.3) 2px, rgba(59, 130, 246, 0.3) 4px)',
          animation: 'scanline 8s linear infinite'
        }}
      />

      {/* Content */}
      <div className="relative z-10 min-h-screen pt-20 flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          
          {/* Security Badge */}
          <div className="flex justify-center mb-8">
            <div 
              className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl relative overflow-hidden group"
              style={{
                background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                boxShadow: '0 0 30px rgba(59, 130, 246, 0.2)'
              }}
            >
              <Shield className="text-blue-400" size={20} />
              <span className="text-blue-300 text-sm font-bold uppercase tracking-wider" style={{ fontFamily: '"Orbitron", monospace' }}>
                Secure Access Portal
              </span>
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)'
                }}
              />
            </div>
          </div>

          {/* Main Card */}
          <div 
            className="relative overflow-hidden rounded-3xl p-8 backdrop-blur-xl"
            style={{
              background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%)',
              border: '1px solid rgba(59, 130, 246, 0.2)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(59, 130, 246, 0.1) inset'
            }}
          >
            {/* Animated border glow */}
            <div 
              className="absolute inset-0 opacity-50"
              style={{
                background: 'linear-gradient(135deg, transparent 0%, rgba(59, 130, 246, 0.1) 50%, transparent 100%)',
                animation: 'border-glow 3s ease-in-out infinite'
              }}
            />

            {/* Header */}
            <div className="relative z-10 text-center mb-8">
              <div className="flex items-center justify-center mb-4">
                <div 
                  className="w-16 h-16 rounded-2xl flex items-center justify-center relative overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                    boxShadow: '0 0 30px rgba(59, 130, 246, 0.4)'
                  }}
                >
                  <Fingerprint className="text-blue-400" size={32} />
                  <div className="absolute inset-0 bg-blue-500/10 blur-xl" />
                </div>
              </div>

              <h2 className="text-3xl font-black text-white mb-2" style={{ fontFamily: '"Orbitron", monospace' }}>
                {isLogin ? "ACCESS SYSTEM" : "REGISTER"}
              </h2>

              <p className="text-slate-400 text-sm">
                {isLogin
                  ? "Authorized personnel verification required"
                  : "Create secure credentials for forensic access"}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
              {/* Email Field */}
              <div>
                <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  Email Address
                </label>
                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-violet-500/20 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div 
                    className="relative flex items-center rounded-xl overflow-hidden"
                    style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid rgba(59, 130, 246, 0.3)'
                    }}
                  >
                    <div className="pl-4 text-blue-400">
                      <Mail size={18} />
                    </div>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-transparent border-none py-3.5 px-3 text-white placeholder-slate-500 focus:outline-none font-mono text-sm"
                      placeholder="agent@forensics.gov"
                      style={{ caretColor: '#3b82f6' }}
                    />
                  </div>
                </div>
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  Security Passphrase
                </label>
                <div className="relative group">
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-violet-500/20 rounded-xl blur opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div 
                    className={`relative flex items-center rounded-xl overflow-hidden transition-all
                      ${passwordWeak ? 'border-red-500/50' : ''}
                    `}
                    style={{
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: passwordWeak ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid rgba(59, 130, 246, 0.3)'
                    }}
                  >
                    <div className="pl-4 text-blue-400">
                      <Lock size={18} />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-transparent border-none py-3.5 px-3 text-white placeholder-slate-500 focus:outline-none font-mono text-sm"
                      placeholder="••••••••••••"
                      style={{ caretColor: '#3b82f6' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="pr-4 text-slate-400 hover:text-blue-400 transition-colors"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {!isLogin && passwordWeak && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-red-400">
                    <div className="w-1 h-1 bg-red-400 rounded-full" />
                    <span>Minimum 6 characters required</span>
                  </div>
                )}
              </div>

              {/* Error Message */}
              {error && (
                <div 
                  className="p-4 rounded-xl flex items-start gap-3 animate-shake"
                  style={{
                    background: 'linear-gradient(135deg, rgba(220, 38, 38, 0.15) 0%, rgba(185, 28, 28, 0.1) 100%)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    boxShadow: '0 0 20px rgba(239, 68, 68, 0.2)'
                  }}
                >
                  <div className="mt-0.5 text-red-400">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                      <path d="M8 0C3.6 0 0 3.6 0 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8zm1 13H7v-2h2v2zm0-3H7V4h2v6z"/>
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-red-300 text-sm font-medium">{error}</p>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full py-4 rounded-xl font-bold text-white overflow-hidden transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                style={{
                  background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  boxShadow: '0 10px 40px rgba(59, 130, 246, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
                  fontFamily: '"Rajdhani", sans-serif',
                  fontSize: '16px',
                  letterSpacing: '0.05em'
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                
                {loading ? (
                  <div className="relative z-10 flex items-center justify-center gap-3">
                    <Loader2 className="animate-spin" size={20} />
                    <span>AUTHENTICATING...</span>
                  </div>
                ) : (
                  <div className="relative z-10 flex items-center justify-center gap-3">
                    <Scan size={20} />
                    <span>{isLogin ? "VERIFY CREDENTIALS" : "CREATE ACCOUNT"}</span>
                    <ArrowRight size={20} />
                  </div>
                )}
              </button>
            </form>

            {/* Toggle Mode */}
            <div className="relative z-10 mt-8 text-center">
              <div className="flex items-center justify-center gap-3 mb-3">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-600 to-transparent" />
                <span className="text-xs text-slate-500 uppercase tracking-wider">or</span>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-slate-600 to-transparent" />
              </div>
              
              <button
                type="button"
                onClick={() =>
                  navigate(isLogin ? "/auth?mode=signup" : "/auth?mode=login")
                }
                className="text-sm text-slate-400 hover:text-blue-400 transition-colors font-medium"
              >
                {isLogin
                  ? "Don't have clearance? Request access →"
                  : "Already registered? Sign in →"}
              </button>
            </div>

            {/* Security Notice */}
            <div className="relative z-10 mt-6 p-3 rounded-lg" style={{ background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.1)' }}>
              <p className="text-xs text-center text-slate-500 leading-relaxed">
                <span className="text-blue-400 font-mono">🔒</span> End-to-end encrypted • Zero-knowledge authentication
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Animations */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@400;600;700&display=swap');
        
        @keyframes scanline {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100%); }
        }
        
        @keyframes border-glow {
          0%, 100% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default Auth;