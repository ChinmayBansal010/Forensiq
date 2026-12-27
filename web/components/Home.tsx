import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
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
      <div aria-hidden="true" className="home-texture pointer-events-none absolute inset-0" />

      {/* Content */}
      <div className="relative z-10 pt-20">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-6 py-20 text-center">
          <div className="inline-flex items-center gap-3 mb-7 text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
            Video-based 3D reconstruction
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
                Open workspace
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
            <p className="text-sm text-slate-500 mb-3">What the software does</p>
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
            >
              Contact <span className="text-blue-400">the project</span>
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
              >
                Send a message
              </h3>

              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-2 font-semibold tracking-wider">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) =>
                      setContactForm({ ...contactForm, name: e.target.value })
                    }
                    className="w-full px-4 py-3 rounded-lg bg-slate-900/50 border border-slate-700 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                    placeholder="Your name"
                  />
                </div>

                <div>
                  <label className="block text-xs text-blue-400 mb-2 font-semibold tracking-wider">
                    Email address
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
                    placeholder="Your organization or department"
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
                    placeholder="Tell us how we can help"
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
                      Open email draft
                    </>
                  </div>
                </button>
              </form>
            </div>

            <div className="space-y-5 pt-2">
              <div className="border-t border-slate-700 pt-5">
                <p className="text-xs uppercase tracking-wider text-slate-500 mb-2">Email</p>
                <a className="text-slate-200 hover:text-blue-400 transition-colors" href="mailto:chinmay8521@gmail.com">chinmay8521@gmail.com</a>
              </div>
              <p className="max-w-sm text-sm leading-7 text-slate-500">
                This form opens a draft in your email app. The site does not send or store your message.
              </p>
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
              &copy; 2026 Forensiq
            </p>
            <p className="text-xs text-slate-700">
              Video-based 3D reconstruction and scene visualization
            </p>
            <nav aria-label="Legal information" className="mt-5 flex justify-center gap-5 text-xs">
              <Link to="/privacy" className="text-slate-400 transition-colors hover:text-blue-300">Privacy</Link>
              <Link to="/terms" className="text-slate-400 transition-colors hover:text-blue-300">Terms</Link>
            </nav>
          </div>
        </div>
      </div>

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

