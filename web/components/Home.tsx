import React, { useEffect, useState } from "react";
import { ShieldAlert, Lock } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import "swiper/css";

interface HomeProps {
  onGetStarted: () => void;
}

const slides = [
  "/crime1.jpg",
  "/crime2.jpg",
  "/crime3.jpg",
];

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  const [showFeature, setShowFeature] = useState(false);

  /* ✅ favicon (safe) */
  useEffect(() => {
    let link =
      document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;

    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }

    link.type = "image/jpeg";
    link.href = "/favicon1.jpeg";
  }, []);

  return (
    <div className="w-full bg-[#0b1220] text-white overflow-x-hidden">

      {/* HERO */}
      <section className="min-h-screen flex flex-col items-center pt-24 px-6 text-center">

        {/* LOGO */}
        <img
          src="/favicon1.jpeg"
          alt="ForensiQ Logo"
          className="w-28 h-28 mb-10 object-contain
          drop-shadow-[0_0_40px_rgba(59,130,246,0.45)]
          hover:drop-shadow-[0_0_70px_rgba(99,102,241,0.9)]
          transition-all duration-300"
        />

        {/* BADGE */}
        <div className="inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full
          bg-red-900/20 border border-red-500/30 text-red-400 text-xs font-bold
          hover:shadow-[0_0_20px_rgba(239,68,68,0.6)] transition">
          <Lock size={12} />
          Restricted Access
        </div>

        {/* TITLE */}
        <h1 className="text-5xl md:text-6xl font-extrabold leading-tight max-w-4xl">
          ForensiQ 3D <br />
          <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">
            Scene Reconstruction
          </span>
        </h1>

        {/* DESCRIPTION */}
        <p className="mt-6 text-slate-400 text-lg max-w-2xl">
          Transform real crime scene footage into accurate 3D reconstructions
          for investigations, courts, and intelligence analysis.
        </p>

        {/* CTA */}
        <button
          onClick={onGetStarted}
          className="mt-10 inline-flex items-center gap-3 px-10 py-4 rounded-xl
          bg-blue-600 hover:bg-blue-500 text-lg font-semibold
          shadow-xl hover:shadow-[0_0_40px_rgba(59,130,246,0.9)]
          transition-all duration-300"
        >
          <ShieldAlert size={20} />
          Request Access
        </button>

        {/* FEATURES */}
        <button
          onClick={() => {
            setShowFeature(true);
            setTimeout(() => {
              document
                .getElementById("features-section")
                ?.scrollIntoView({ behavior: "smooth" });
            }, 80);
          }}
          className="mt-8 text-sm text-blue-400 hover:text-blue-300
          hover:drop-shadow-[0_0_12px_rgba(59,130,246,0.8)]
          transition"
        >
          Features
        </button>
      </section>

      {/* FEATURES PANEL */}
      {showFeature && (
        <section
          id="features-section"
          className="py-24 px-6 flex justify-center"
        >
          <div className="max-w-xl w-full p-6 rounded-2xl
            bg-slate-900/80 border border-slate-700
            shadow-[0_0_40px_rgba(99,102,241,0.25)]
            backdrop-blur-md">

            <h3 className="text-2xl font-bold mb-3">
              3D Video Scene Reconstruction
            </h3>

            <p className="text-slate-400 mb-6">
              Convert crime scene videos into spatially accurate,
              court-admissible 3D reconstructions with forensic precision.
            </p>

            <button
              onClick={onGetStarted}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg
              bg-blue-600 hover:bg-blue-500
              shadow-lg hover:shadow-[0_0_30px_rgba(59,130,246,0.9)]
              transition-all"
            >
              <ShieldAlert size={18} />
              Get Started
            </button>
          </div>
        </section>
      )}

      {/* CAROUSEL */}
      <section className="py-24 bg-gradient-to-b from-[#0b1220] to-[#0f172a]">
        <div className="max-w-7xl mx-auto px-6">
          <Swiper
            modules={[Autoplay]}
            autoplay={{ delay: 2500, disableOnInteraction: false }}
            loop
            spaceBetween={32}
            slidesPerView={1}
            breakpoints={{
              768: { slidesPerView: 2 },
              1024: { slidesPerView: 3 },
            }}
          >
            {slides.map((src, i) => (
              <SwiperSlide key={i}>
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900
                  hover:scale-[1.03]
                  hover:shadow-[0_0_35px_rgba(99,102,241,0.6)]
                  transition-all duration-300">
                  <img
                    src={src}
                    alt="Crime Scene"
                    className="h-72 w-full object-cover"
                  />
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-800 py-10 text-center text-slate-500 text-sm">
        <p className="font-medium text-slate-400 mb-1">Team ForensiQ</p>
        <p>© 2026 ForensiQ. All rights reserved.</p>
        <p className="mt-2 text-xs text-slate-600">
          For official, investigative, and judicial use only.
        </p>
      </footer>
    </div>
  );
};

export default Home;
