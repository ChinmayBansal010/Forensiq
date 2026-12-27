import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Send } from "lucide-react";

interface HomeProps {
  onGetStarted: () => void;
}

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  const location = useLocation();
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    organization: "",
    message: "",
  });

  useEffect(() => {
    if (!location.hash) return;
    const sectionId = decodeURIComponent(location.hash.slice(1));
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Forensiq inquiry from ${contactForm.name}`);
    const body = encodeURIComponent(
      `Name: ${contactForm.name}\nEmail: ${contactForm.email}\nOrganization: ${contactForm.organization}\n\nMessage:\n${contactForm.message}`,
    );
    window.location.href = `mailto:chinmay8521@gmail.com?subject=${subject}&body=${body}`;
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "linear-gradient(rgba(148,163,184,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.035) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "linear-gradient(to bottom, black, transparent 75%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 pt-20">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-6 py-20 text-center">
          <div className="inline-flex items-center gap-3 mb-7 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
            VIDEO-BASED 3D RECONSTRUCTION
          </div>

          <h1 className="text-6xl md:text-8xl font-black text-white mb-6 tracking-tighter relative">
            <span
              className="block tracking-tight">
              Forensiq <span className="text-slate-400">3D</span>
            </span>
            <span className="block text-slate-400 mt-2 text-4xl md:text-6xl font-semibold tracking-tight">
              Video reconstruction workspace
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-300 max-w-3xl mx-auto mb-12 leading-relaxed font-light">
            A video-to-3D workflow for exploring recorded spaces. Extract frames,
            estimate camera motion and scene geometry with COLMAP, then inspect
            the result through Gaussian Splatting and depth-based views.
          </p>

          <div className="flex flex-col items-center gap-6">
            <button
              onClick={onGetStarted}
              className="group relative px-8 py-4 rounded-md font-semibold text-base transition-colors duration-200 hover:bg-blue-700"
              style={{
                background: "#2563eb",
              }}
            >
              
              <div className="relative z-10 flex items-center gap-3 text-white">
                OPEN WORKSPACE
              </div>
            </button>

            <p className="text-slate-500 text-sm">
              Start with a video. Review the reconstructed scene in your browser.
            </p>
          </div>

          <div className="mt-20 border-y border-slate-800/80 py-8 text-left">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
              {[
                ["01", "Extract", "Sample video frames for processing."],
                ["02", "Register", "Estimate camera poses with COLMAP."],
                ["03", "Reconstruct", "Generate a Gaussian Splatting scene."],
                ["04", "Inspect", "Explore the scene and depth output."],
              ].map(([number, title, description]) => (
                <div key={number}>
                  <span className="font-mono text-xs text-blue-400">{number}</span>
                  <h3 className="mt-2 text-lg font-semibold text-white">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-500">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div id="features" className="max-w-7xl mx-auto px-6 py-20">
          <div className="mb-12 max-w-2xl">
            <p className="text-sm text-slate-500 mb-3">WHAT THE SOFTWARE DOES</p>
            <h2 className="text-3xl md:text-4xl font-semibold text-white tracking-tight">A practical reconstruction pipeline</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-10">
            <FeatureCard
              title="Video frame extraction"
              detail="01 / INPUT"
              description="Samples frames from uploaded footage to prepare images for camera registration and reconstruction."
            />
            <FeatureCard
              title="Camera registration"
              detail="02 / GEOMETRY"
              description="COLMAP detects and matches image features, then estimates camera poses and sparse scene geometry."
            />
            <FeatureCard
              title="Scene reconstruction"
              detail="03 / OUTPUT"
              description="Creates a Gaussian Splatting scene for interactive viewing, alongside a separate depth-based point-cloud workflow."
            />
          </div>
        </div>

        <section id="about" className="mx-auto max-w-7xl px-6 py-24">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-400">
                About the project
              </p>
              <h2 className="mt-5 text-4xl font-bold leading-tight text-white md:text-5xl">
                From recorded footage
                <span className="block text-slate-500">to a space you can explore.</span>
              </h2>
            </div>
            <div className="space-y-6 border-l border-slate-800 pl-6 md:pl-9">
              <p className="text-lg leading-relaxed text-slate-300">
                Forensiq is a browser-based 3D reconstruction project. It brings
                together video frame extraction, photogrammetry, Gaussian
                Splatting, and depth estimation so reconstructed scenes can be
                reviewed in one place.
              </p>
              <p className="leading-relaxed text-slate-400">
                COLMAP estimates camera poses and sparse geometry from the
                extracted frames. The Gaussian Splatting pipeline creates a
                viewable scene, while the Depth Anything V2 workflow produces
                an additional depth-based point-cloud view. These outputs are
                complementary representations, not a guarantee of
                survey-grade measurements or courtroom-ready evidence.
              </p>
              <div className="grid gap-5 border-t border-slate-800 pt-6 sm:grid-cols-2">
                <div>
                  <div className="text-sm font-semibold text-white">Reconstruction</div>
                  <p className="mt-1 text-sm text-slate-500">COLMAP · Gaussian Splatting</p>
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">Depth workflow</div>
                  <p className="mt-1 text-sm text-slate-500">Depth Anything V2 · point cloud</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Contact Section */}
        <div id="contact" className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-16">
            <h2
              className="text-4xl font-black text-white mb-4"
              style={{ fontFamily: '"Orbitron", monospace' }}
            >
              CONTACT <span className="text-blue-400">THE PROJECT</span>
            </h2>
            <div className="h-px w-16 bg-slate-600" />
            <p className="text-slate-400 mt-4">
              Questions or feedback about Forensiq? Send an email.
            </p>
          </div>

          <div className="grid md:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-14 items-start">
            {/* Contact Form */}
            <div
              className="p-7 border border-slate-800 rounded-md relative overflow-hidden"
              style={{ background: "#101722" }}
            >
              <h3
                className="text-2xl font-bold text-white mb-6"
                style={{ fontFamily: '"Rajdhani", sans-serif' }}
              >
                Send a Message
              </h3>

              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs uppercase text-slate-400 mb-2 font-semibold tracking-wider">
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
                    placeholder="you@example.com"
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
                  className="w-full py-4 rounded-lg font-bold text-white relative overflow-hidden group transition-all"
                  style={{
                    background: "#2563eb",
                    boxShadow: "0 5px 16px rgba(37, 99, 235, 0.16)",
                  }}
                >
                  
                  <div className="relative z-10 flex items-center justify-center gap-2">
                    <>
                      <Send size={20} />
                      OPEN EMAIL DRAFT
                    </>
                  </div>
                </button>
              </form>
            </div>

            {/* Contact Info */}
            <div className="space-y-6">
              <ContactInfoCard
                icon={Mail}
                title="Email Support"
                info="chinmay8521@gmail.com"
                subtitle="Email contact"
              />

              <div
                className="p-7 rounded-xl"
                style={{
                  background: "rgba(15, 23, 42, 0.72)",
                  border: "1px solid rgba(100, 116, 139, 0.22)",
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{
                      background: "rgba(37, 99, 235, 0.12)",
                    }}
                  >
                    <Lock className="text-blue-400" size={20} />
                  </div>
                  <div>
                    <h4 className="text-white font-bold mb-1">
                      About this project
                    </h4>
                    <p className="text-slate-400 text-sm leading-relaxed">
                      Forensiq is a reconstruction and visualization project.
                      The contact form opens your email application with the
                      details you entered; it does not submit data to a server.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="border-t mt-20 py-10 text-center text-slate-600 text-sm relative"
          style={{
            borderColor: "#263241",
            background: "#0a0e1a",
          }}
        >
          <div className="max-w-7xl mx-auto px-6">
            <p className="font-mono text-xs mb-2">
              &copy; 2026 Forensiq Suite
            </p>
            <p className="text-xs text-slate-700">
              Video-based 3D reconstruction and scene visualization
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
  title: string;
  description: string;
  detail: string;
}

const FeatureCard: React.FC<FeatureCardProps> = ({ title, description, detail }) => (
  <article className="border-t border-slate-700 pt-6">
    <p className="font-mono text-xs text-slate-500 mb-4">{detail}</p>
    <h3 className="text-xl font-semibold text-white mb-3">{title}</h3>
    <p className="text-slate-400 text-sm leading-7">{description}</p>
  </article>
);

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
