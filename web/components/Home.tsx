import React, { useEffect, useRef, useState } from "react";
import {
  Layers,
  Zap,
  Video,
  Globe,
  ShieldAlert,
  Lock,
  Scan,
  Database,
  Brain,
  Award,
  Users,
  Headphones,
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle,
  Cpu,
  Clock,
  Shield,
  FileCheck,
  Target,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

interface HomeProps {
  onGetStarted: () => void;
}

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    organization: "",
    message: "",
  });
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Animated grid background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    let animationFrame: number;
    let offset = 0;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const gridSize = 40;
      offset += 0.5;

      ctx.strokeStyle = "rgba(59, 130, 246, 0.15)";
      ctx.lineWidth = 1;

      for (let i = 0; i < canvas.height; i += gridSize) {
        const y = i + (offset % gridSize);
        const opacity = Math.max(0.05, 0.15 * (1 - y / canvas.height));
        ctx.strokeStyle = `rgba(59, 130, 246, ${opacity})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      for (let i = 0; i < canvas.width; i += gridSize) {
        ctx.strokeStyle = "rgba(59, 130, 246, 0.1)";
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
      }

      animationFrame = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationFrame);
    };
  }, []);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Here you would typically send the form data to your backend
    console.log("Contact form submitted:", contactForm);
    setFormSubmitted(true);
    setTimeout(() => {
      setFormSubmitted(false);
      setContactForm({ name: "", email: "", organization: "", message: "" });
    }, 3000);
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] relative overflow-hidden">
      {/* Animated Grid Background */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at top, #1e293b 0%, #0a0e1a 100%)",
        }}
      />

      {/* Scanline Effect */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          background:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(59, 130, 246, 0.3) 2px, rgba(59, 130, 246, 0.3) 4px)",
          animation: "scanline 8s linear infinite",
        }}
      />

      {/* Gradient Orbs */}
      <div className="absolute top-20 right-20 w-96 h-96 bg-blue-500/20 rounded-full blur-[120px] animate-pulse" />
      <div
        className="absolute bottom-20 left-20 w-96 h-96 bg-violet-500/20 rounded-full blur-[120px] animate-pulse"
        style={{ animationDelay: "1s" }}
      />

      {/* Content */}
      <div className="relative z-10 pt-20">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-6 py-20 text-center">
          <div
            className="inline-flex items-center gap-2 mb-6 px-5 py-2.5 rounded-full relative overflow-hidden group"
            style={{
              background:
                "linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              boxShadow:
                "0 0 20px rgba(239, 68, 68, 0.2), inset 0 0 20px rgba(239, 68, 68, 0.05)",
            }}
          >
            <Lock size={14} className="relative z-10" />
            <span className="text-red-400 text-xs font-bold uppercase tracking-widest relative z-10">
              Classified Access
            </span>
          </div>

          <h1 className="text-6xl md:text-8xl font-black text-white mb-6 tracking-tighter relative">
            <span
              className="block relative"
              style={{
                fontFamily: '"Orbitron", "Rajdhani", "Space Mono", monospace',
                textShadow:
                  "0 0 30px rgba(59, 130, 246, 0.5), 0 0 60px rgba(59, 130, 246, 0.3)",
                letterSpacing: "-0.03em",
              }}
            >
              FORENSIQ <span className="text-blue-400">3D</span>
            </span>
            <span
              className="block bg-clip-text text-transparent mt-2"
              style={{
                fontFamily: '"Orbitron", "Rajdhani", "Space Mono", monospace',
                background:
                  "linear-gradient(135deg, #3b82f6 0%, #8b5cf6 50%, #ec4899 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                animation: "gradient-shift 3s ease infinite",
                backgroundSize: "200% 200%",
              }}
            >
              RECONSTRUCTION
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-300 max-w-3xl mx-auto mb-12 leading-relaxed font-light">
            <span className="text-blue-400 font-semibold">Neural-powered</span>{" "}
            spatial analysis for law enforcement. Transform crime scene footage
            into{" "}
            <span className="text-violet-400 font-semibold">
              forensiq-grade
            </span>{" "}
            digital reconstructions with millimeter precision.
          </p>

          <div className="flex flex-col items-center gap-6">
            <button
              onClick={onGetStarted}
              className="group relative px-10 py-5 rounded-2xl font-bold text-lg overflow-hidden transition-all duration-300 hover:scale-105"
              style={{
                background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                boxShadow:
                  "0 10px 40px rgba(59, 130, 246, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.2)",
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
              <div
                className="text-4xl font-black text-blue-400 mb-2"
                style={{ fontFamily: '"Orbitron", monospace' }}
              >
                99.7<span className="text-2xl">%</span>
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Accuracy Rate
              </div>
            </div>
            <div className="text-center border-x border-slate-800">
              <div
                className="text-4xl font-black text-violet-400 mb-2"
                style={{ fontFamily: '"Orbitron", monospace' }}
              >
                &lt;2<span className="text-2xl">mm</span>
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Precision
              </div>
            </div>
            <div className="text-center">
              <div
                className="text-4xl font-black text-pink-400 mb-2"
                style={{ fontFamily: '"Orbitron", monospace' }}
              >
                24/7
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Processing
              </div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <h2
              className="text-4xl font-black text-white mb-4"
              style={{ fontFamily: '"Orbitron", monospace' }}
            >
              CORE <span className="text-blue-400">CAPABILITIES</span>
            </h2>
            <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-violet-500 mx-auto rounded-full" />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <FeatureCard
              icon={Video}
              color="blue"
              title="EVIDENTIAL CAPTURE"
              description="Multi-source ingestion with cryptographic chain-of-custody. Supports bodycam, dashcam, CCTV with real-time metadata validation."
              badge="AES-256 Encrypted"
              badgeIcon={Database}
            />

            <FeatureCard
              icon={Brain}
              color="violet"
              title="AI RECONSTRUCTION"
              description="Neural photogrammetry engine with trajectory synthesis. Sub-centimeter accuracy for velocity, distance, and spatial positioning."
              badge="GPU Accelerated"
              badgeIcon={Zap}
            />

            <FeatureCard
              icon={Globe}
              color="pink"
              title="COURTROOM READY"
              description="Interactive 3D visualization with annotation tools. Export to secure formats for legal proceedings and expert testimony."
              badge="Verified Exports"
              badgeIcon={ShieldAlert}
            />
          </div>
        </div>

        {/* Redesigned About Section - NO CARDS */}
        <div id="about" className="max-w-7xl mx-auto px-6 py-32">
          <div className="text-center mb-20">
            <div
              className="inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full"
              style={{
                background:
                  "linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
              }}
            >
              <Sparkles size={16} className="text-blue-400" />
              <span className="text-blue-400 text-xs font-bold uppercase tracking-widest">
                Who We Are
              </span>
            </div>

            <h2
              className="text-5xl md:text-7xl font-black text-white mb-6 tracking-tight"
              style={{ fontFamily: '"Orbitron", monospace' }}
            >
              ABOUT{" "}
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-violet-400 to-pink-400">
                FORENSIQ
              </span>
            </h2>

            <div className="h-1.5 w-32 bg-gradient-to-r from-blue-500 via-violet-500 to-pink-500 mx-auto rounded-full" />
          </div>

          <div className="max-w-5xl mx-auto">
            {/* Main Content Card */}
            <div
              className="relative p-12 md:p-16 rounded-3xl overflow-hidden group"
              style={{
                background:
                  "linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                boxShadow:
                  "0 20px 60px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(59, 130, 246, 0.1) inset",
              }}
            >
              {/* Animated gradient overlay */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700"
                style={{
                  background:
                    "radial-gradient(circle at center, rgba(59, 130, 246, 0.05) 0%, transparent 70%)",
                }}
              />

              {/* Corner accents */}
              <div className="absolute top-0 left-0 w-20 h-20 border-l-2 border-t-2 border-blue-500/50 rounded-tl-3xl" />
              <div className="absolute bottom-0 right-0 w-20 h-20 border-r-2 border-b-2 border-violet-500/50 rounded-br-3xl" />

              <div className="relative z-10 space-y-8">
                {/* Opening statement */}
                <div className="space-y-6">
                  <h3
                    className="text-3xl md:text-4xl font-bold text-white leading-tight"
                    style={{ fontFamily: '"Rajdhani", sans-serif' }}
                  >
                    Pioneering the Future of{" "}
                    <span className="text-blue-400">Forensic Intelligence</span>
                  </h3>

                  <p className="text-xl text-slate-300 leading-relaxed">
                    <span className="text-blue-400 font-bold">
                      Forensiq Suite
                    </span>{" "}
                    represents the cutting edge of forensic technology,
                    meticulously developed in collaboration with leading law
                    enforcement agencies worldwide.
                  </p>
                </div>

                {/* Key highlights with icons */}
                <div className="grid md:grid-cols-3 gap-6 py-8">
                  <HighlightItem
                    icon={Target}
                    text="Sub-millimeter precision reconstruction"
                    color="blue"
                  />
                  <HighlightItem
                    icon={Shield}
                    text="ISO 27001:2022 certified security"
                    color="violet"
                  />
                  <HighlightItem
                    icon={Globe}
                    text="Trusted across 45+ countries"
                    color="pink"
                  />
                </div>

                {/* Technology description */}
                <div className="space-y-6 pt-6 border-t border-slate-700/50">
                  <p className="text-lg text-slate-300 leading-relaxed">
                    Our platform leverages advanced{" "}
                    <span className="text-violet-400 font-semibold">
                      computer vision
                    </span>
                    ,
                    <span className="text-blue-400 font-semibold">
                      {" "}
                      neural networks
                    </span>
                    , and
                    <span className="text-pink-400 font-semibold">
                      {" "}
                      photogrammetry
                    </span>{" "}
                    to transform raw footage into actionable 3D intelligence.
                    Every reconstruction is verified, traceable, and
                    court-admissible.
                  </p>

                  <div
                    className="flex items-start gap-4 p-6 rounded-2xl"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(59, 130, 246, 0.08) 0%, rgba(139, 92, 246, 0.08) 100%)",
                      border: "1px solid rgba(59, 130, 246, 0.2)",
                    }}
                  >
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)",
                      }}
                    >
                      <CheckCircle2 className="text-blue-400" size={24} />
                    </div>
                    <div>
                      <h4 className="text-white font-bold text-lg mb-2">
                        Trusted by 500+ Agencies
                      </h4>
                      <p className="text-slate-400 leading-relaxed">
                        From metropolitan police departments to international
                        investigative bodies, we're committed to delivering
                        justice through cutting-edge technology and unwavering
                        accuracy.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mission statement */}
                <div
                  className="mt-8 p-8 rounded-2xl relative overflow-hidden"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                    border: "1px solid rgba(59, 130, 246, 0.3)",
                  }}
                >
                  <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl" />
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-1 h-12 bg-gradient-to-b from-blue-500 to-violet-500 rounded-full" />
                      <h4
                        className="text-2xl font-bold text-white"
                        style={{ fontFamily: '"Rajdhani", sans-serif' }}
                      >
                        Our Mission
                      </h4>
                    </div>
                    <p className="text-lg text-slate-300 leading-relaxed ml-7">
                      To revolutionize forensic investigation by providing law
                      enforcement with unparalleled clarity, precision, and
                      reliability in 3D crime scene reconstruction—enabling
                      faster case resolution and stronger judicial outcomes.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom accent line */}
            <div className="mt-12 flex justify-center">
              <div className="h-1 w-96 bg-gradient-to-r from-transparent via-blue-500 to-transparent rounded-full opacity-50" />
            </div>
          </div>
        </div>

        {/* Contact Section */}
        <div id="contact" className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <h2
              className="text-4xl font-black text-white mb-4"
              style={{ fontFamily: '"Orbitron", monospace' }}
            >
              SECURE <span className="text-blue-400">CONTACT</span>
            </h2>
            <div className="h-1 w-20 bg-gradient-to-r from-blue-500 to-violet-500 mx-auto rounded-full" />
            <p className="text-slate-400 mt-4">
              Reach out to our specialized team for inquiries
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12">
            {/* Contact Form */}
            <div
              className="p-8 rounded-2xl relative overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%)",
                border: "1px solid rgba(59, 130, 246, 0.2)",
                backdropFilter: "blur(10px)",
              }}
            >
              <h3
                className="text-2xl font-bold text-white mb-6"
                style={{ fontFamily: '"Rajdhani", sans-serif' }}
              >
                Send Encrypted Message
              </h3>

              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, name: e.target.value })
                    }
                    className="w-full px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                    placeholder="Enter your full name"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, email: e.target.value })
                    }
                    className="w-full px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                    placeholder="your.email@agency.gov"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider">
                    Organization
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.organization}
                    onChange={(e) =>
                      setContactForm({
                        ...contactForm,
                        organization: e.target.value,
                      })
                    }
                    className="w-full px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                    placeholder="Your agency or department"
                  />
                </div>

                <div>
                  <label className="block text-xs uppercase text-blue-400 mb-2 font-bold tracking-wider">
                    Message
                  </label>
                  <textarea
                    required
                    value={contactForm.message}
                    onChange={(e) =>
                      setContactForm({
                        ...contactForm,
                        message: e.target.value,
                      })
                    }
                    rows={4}
                    className="w-full px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none resize-none"
                    placeholder="Describe your inquiry or requirements"
                  />
                </div>

                <button
                  type="submit"
                  disabled={formSubmitted}
                  className="w-full py-4 rounded-lg font-bold text-white relative overflow-hidden group transition-all disabled:opacity-50"
                  style={{
                    background:
                      "linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)",
                    boxShadow: "0 10px 30px rgba(59, 130, 246, 0.3)",
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-violet-500 to-pink-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <div className="relative z-10 flex items-center justify-center gap-2">
                    {formSubmitted ? (
                      <>
                        <CheckCircle size={20} />
                        MESSAGE SENT
                      </>
                    ) : (
                      <>
                        <Send size={20} />
                        TRANSMIT SECURELY
                      </>
                    )}
                  </div>
                </button>
              </form>
            </div>

            {/* Contact Info */}
            <div className="space-y-6">
              <ContactInfoCard
                icon={Mail}
                title="Email Support"
                info="forensiq@gmail.com"
                subtitle="Response within 24 hours"
              />

              <ContactInfoCard
                icon={Phone}
                title="Emergency Hotline"
                info="+91 7011012512"
                subtitle="Available 24/7 for critical cases"
              />

              <ContactInfoCard
                icon={MapPin}
                title="Headquarters"
                info="Nimri Colony,Ashok Vihar, Phase-4"
                subtitle="Delhi,India"
              />

              <div
                className="p-6 rounded-xl"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                  border: "1px solid rgba(59, 130, 246, 0.2)",
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)",
                    }}
                  >
                    <Lock className="text-blue-400" size={20} />
                  </div>
                  <div>
                    <h4 className="text-white font-bold mb-1">
                      Secure Communications
                    </h4>
                    <p className="text-slate-400 text-sm leading-relaxed">
                      All communications are encrypted with end-to-end AES-256
                      encryption. For classified inquiries, request our PGP key.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Creators Section */}
        <div id="creators" className="max-w-7xl mx-auto px-6 py-32">
          <div className="text-center mb-20">
            <div
              className="inline-flex items-center gap-2 mb-6 px-5 py-2.5 rounded-full relative overflow-hidden"
              style={{
                background:
                  "linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
                border: "1px solid rgba(59, 130, 246, 0.3)",
                boxShadow:
                  "0 0 20px rgba(59, 130, 246, 0.2), inset 0 0 20px rgba(59, 130, 246, 0.05)",
              }}
            >
              <Users size={14} className="text-blue-400" />
              <span className="text-blue-400 text-xs font-bold uppercase tracking-widest">
                Core Development Team
              </span>
            </div>

            <h2
              className="text-5xl md:text-6xl font-black text-white mb-6"
              style={{
                fontFamily: '"Orbitron", monospace',
                textShadow:
                  "0 0 30px rgba(59, 130, 246, 0.3), 0 0 60px rgba(139, 92, 246, 0.2)",
              }}
            >
              THE <span className="text-blue-400">ARCHITECTS</span>
            </h2>
            <p className="text-slate-400 max-w-2xl mx-auto text-lg">
              Elite engineers and designers behind Forensiq's neural
              reconstruction engine
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <CreatorCard
              name="Chinmay Bansal"
              role="AI-ML Lead"
              specialty="Neural Architecture"
              avatar="CB"
              image="/chinmay.jpg"
              color="blue"
              gradient="from-blue-500 to-cyan-500"
            />
            <CreatorCard
              name="Daksh Lohchab"
              role="Frontend Lead"
              specialty="Interface Design"
              avatar="DL"
              image="/daksh.jpg"
              color="violet"
              gradient="from-violet-500 to-purple-500"
            />
            <CreatorCard
              name="Moksh Kumar Gupta"
              role="Design Lead"
              specialty="Visual Systems"
              avatar="MG"
              image="/moksh.jpg"
              color="pink"
              gradient="from-pink-500 to-rose-500"
            />
            <CreatorCard
              name="Shivam Bansal"
              role="Backend Lead"
              specialty="Core Infrastructure"
              avatar="SB"
              image="/shivam.jpg"
              color="emerald"
              gradient="from-emerald-500 to-teal-500"
            />
          </div>
        </div>

        {/* Footer */}
        <div
          className="border-t mt-20 py-10 text-center text-slate-600 text-sm relative"
          style={{
            borderColor: "rgba(59, 130, 246, 0.1)",
            background:
              "linear-gradient(180deg, transparent 0%, rgba(10, 14, 26, 0.8) 100%)",
          }}
        >
          <div className="max-w-7xl mx-auto px-6">
            <p className="font-mono text-xs mb-2">
              &copy; 2026 Forensiq Suite • CONFIDENTIAL
            </p>
            <p className="text-xs text-slate-700">
              For Official Law Enforcement Use Only • Unauthorized Access
              Prohibited
            </p>
          </div>
        </div>
      </div>

      {/* Custom Animations */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@400;600;700&display=swap');
        
        html {
          scroll-behavior: smooth;
          scroll-padding-top: 80px;
        }
        
        @keyframes scanline {
          0% { transform: translateY(0); }
          100% { transform: translateY(100%); }
        }
        
        @keyframes gradient-shift {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        
        @keyframes scan {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100%); }
        }
      `}</style>
    </div>
  );
};

export default Home;

/* ---------- Helper Components ---------- */

interface FeatureCardProps {
  icon: React.FC<any>;
  color: "blue" | "violet" | "pink";
  title: string;
  description: string;
  badge: string;
  badgeIcon: React.FC<any>;
}

const FeatureCard: React.FC<FeatureCardProps> = ({
  icon: Icon,
  color,
  title,
  description,
  badge,
  badgeIcon: BadgeIcon,
}) => {
  const colorMap = {
    blue: {
      from: "rgba(59, 130, 246, 0.2)",
      to: "rgba(37, 99, 235, 0.3)",
      text: "text-blue-400",
      border: "rgba(59, 130, 246, 0.2)",
    },
    violet: {
      from: "rgba(139, 92, 246, 0.2)",
      to: "rgba(124, 58, 237, 0.3)",
      text: "text-violet-400",
      border: "rgba(139, 92, 246, 0.2)",
    },
    pink: {
      from: "rgba(236, 72, 153, 0.2)",
      to: "rgba(219, 39, 119, 0.3)",
      text: "text-pink-400",
      border: "rgba(236, 72, 153, 0.2)",
    },
  }[color];

  return (
    <div
      className="group relative p-8 rounded-2xl transition-all duration-500 hover:scale-105 cursor-pointer overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)",
        border: `1px solid ${colorMap.border}`,
        boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
      }}
    >
      <div className="relative z-10">
        <div
          className="w-16 h-16 rounded-xl flex items-center justify-center mb-6 relative overflow-hidden group-hover:scale-110 transition-transform duration-300"
          style={{
            background: `linear-gradient(135deg, ${colorMap.from} 0%, ${colorMap.to} 100%)`,
            boxShadow: `0 0 30px ${colorMap.from}`,
          }}
        >
          <Icon size={28} className={`${colorMap.text} relative z-10`} />
        </div>

        <h3
          className="text-xl font-bold text-white mb-3"
          style={{ fontFamily: '"Rajdhani", sans-serif' }}
        >
          {title}
        </h3>
        <p className="text-slate-400 text-sm leading-relaxed mb-4">
          {description}
        </p>

        <div className={`flex items-center gap-2 text-xs ${colorMap.text}`}>
          <BadgeIcon size={14} />
          <span className="font-mono">{badge}</span>
        </div>
      </div>
    </div>
  );
};

interface HighlightItemProps {
  icon: React.FC<any>;
  text: string;
  color: "blue" | "violet" | "pink";
}

const HighlightItem: React.FC<HighlightItemProps> = ({
  icon: Icon,
  text,
  color,
}) => {
  const colorMap = {
    blue: "text-blue-400",
    violet: "text-violet-400",
    pink: "text-pink-400",
  }[color];

  return (
    <div className="flex items-center gap-3 group">
      <div
        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform"
        style={{
          background:
            "linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)",
        }}
      >
        <Icon className={colorMap} size={20} />
      </div>
      <p className="text-slate-300 text-sm leading-snug">{text}</p>
    </div>
  );
};

interface ContactInfoCardProps {
  icon: React.FC<any>;
  title: string;
  info: string;
  subtitle: string;
}

const ContactInfoCard: React.FC<ContactInfoCardProps> = ({
  icon: Icon,
  title,
  info,
  subtitle,
}) => (
  <div
    className="p-6 rounded-xl"
    style={{
      background:
        "linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)",
      border: "1px solid rgba(59, 130, 246, 0.2)",
    }}
  >
    <div className="flex items-start gap-4">
      <div
        className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)",
        }}
      >
        <Icon className="text-blue-400" size={24} />
      </div>
      <div>
        <h4 className="text-white font-bold mb-1">{title}</h4>
        <p className="text-blue-400 font-mono mb-1">{info}</p>
        <p className="text-slate-500 text-sm">{subtitle}</p>
      </div>
    </div>
  </div>
);

interface CreatorCardProps {
  name: string;
  role: string;
  specialty: string;
  avatar: string;
  image?: string;
  color: "blue" | "violet" | "pink" | "emerald";
  gradient: string;
}

const CreatorCard: React.FC<CreatorCardProps> = ({
  name,
  role,
  specialty,
  avatar,
  image,
  color,
  gradient,
}) => {
  const colorMap = {
    blue: {
      glow: "rgba(59, 130, 246, 0.4)",
      text: "text-blue-400",
      border: "rgba(59, 130, 246, 0.3)",
      bg: "rgba(59, 130, 246, 0.1)",
    },
    violet: {
      glow: "rgba(139, 92, 246, 0.4)",
      text: "text-violet-400",
      border: "rgba(139, 92, 246, 0.3)",
      bg: "rgba(139, 92, 246, 0.1)",
    },
    pink: {
      glow: "rgba(236, 72, 153, 0.4)",
      text: "text-pink-400",
      border: "rgba(236, 72, 153, 0.3)",
      bg: "rgba(236, 72, 153, 0.1)",
    },
    emerald: {
      glow: "rgba(16, 185, 129, 0.4)",
      text: "text-emerald-400",
      border: "rgba(16, 185, 129, 0.3)",
      bg: "rgba(16, 185, 129, 0.1)",
    },
  }[color];

  return (
    <div
      className="group relative rounded-2xl transition-all duration-500 hover:scale-105 cursor-pointer overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%)",
        border: `1px solid ${colorMap.border}`,
        boxShadow: `0 8px 32px rgba(0, 0, 0, 0.4)`,
      }}
    >
      {/* Animated glow effect on hover */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${colorMap.glow} 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 p-8">
        {/* Avatar with geometric pattern */}
        <div className="mb-6 relative">
          <div
            className={`w-48 h-48 mx-auto rounded-2xl relative overflow-hidden bg-gradient-to-br ${gradient} p-[2px] group-hover:scale-110 transition-transform duration-500`}
            style={{
              boxShadow: `0 0 40px ${colorMap.glow}`,
            }}
          >
            <div
              className="w-full h-full rounded-2xl flex items-center justify-center relative overflow-hidden"
              style={{
                background: image
                  ? "#0a0e1a"
                  : "linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.95) 100%)",
              }}
            >
              {image ? (
                // Display image if provided
                <>
                  <img
                    src={image}
                    alt={name}
                    className="w-full h-full object-cover object-top"
                    style={{
                      objectPosition: "center top",
                    }}
                  />
                  {/* Color overlay on image */}
                  <div
                    className="absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none"
                    style={{
                      background: `linear-gradient(135deg, ${colorMap.glow} 0%, transparent 100%)`,
                    }}
                  />
                  {/* Scan line effect on image */}
                  <div
                    className="absolute inset-0 opacity-20 group-hover:opacity-40 pointer-events-none"
                    style={{
                      background: `linear-gradient(180deg, transparent 0%, ${colorMap.bg} 50%, transparent 100%)`,
                      animation: "scan 3s linear infinite",
                    }}
                  />
                </>
              ) : (
                // Fallback to initials if no image
                <>
                  {/* Geometric background pattern */}
                  <div
                    className="absolute inset-0 opacity-20"
                    style={{
                      backgroundImage: `
                        linear-gradient(45deg, ${colorMap.bg} 25%, transparent 25%),
                        linear-gradient(-45deg, ${colorMap.bg} 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, ${colorMap.bg} 75%),
                        linear-gradient(-45deg, transparent 75%, ${colorMap.bg} 75%)
                      `,
                      backgroundSize: "20px 20px",
                      backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
                    }}
                  />

                  {/* Avatar initials */}
                  <span
                    className={`text-4xl font-black ${colorMap.text} relative z-10`}
                    style={{
                      fontFamily: '"Orbitron", monospace',
                      textShadow: `0 0 20px ${colorMap.glow}`,
                    }}
                  >
                    {avatar}
                  </span>

                  {/* Scan line effect */}
                  <div
                    className="absolute inset-0 opacity-30 group-hover:animate-pulse"
                    style={{
                      background: `linear-gradient(180deg, transparent 0%, ${colorMap.bg} 50%, transparent 100%)`,
                      animation: "scan 3s linear infinite",
                    }}
                  />
                </>
              )}
            </div>
          </div>

          {/* Status indicator */}
          <div
            className="absolute -top-2 -right-2 w-6 h-6 rounded-full border-2 border-slate-900 flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${colorMap.glow} 0%, ${colorMap.border} 100%)`,
              boxShadow: `0 0 15px ${colorMap.glow}`,
            }}
          >
            <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
          </div>
        </div>

        {/* Info */}
        <div className="text-center space-y-3">
          <h3
            className="text-xl font-black text-white"
            style={{ fontFamily: '"Rajdhani", sans-serif' }}
          >
            {name}
          </h3>

          <div
            className={`inline-block px-4 py-1.5 rounded-full text-xs font-bold ${colorMap.text} uppercase tracking-wider`}
            style={{
              background: colorMap.bg,
              border: `1px solid ${colorMap.border}`,
            }}
          >
            {role}
          </div>

          <p className="text-slate-400 text-sm font-mono">{specialty}</p>

          {/* Tech indicator bars */}
          <div className="flex gap-1 justify-center pt-2">
            {[1, 2, 3, 4, 5].map((bar) => (
              <div
                key={bar}
                className={`w-1 rounded-full transition-all duration-300 ${
                  bar <= 4 ? "h-3" : "h-2"
                }`}
                style={{
                  background:
                    bar <= 4
                      ? `linear-gradient(to top, ${colorMap.glow}, ${colorMap.border})`
                      : colorMap.bg,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
