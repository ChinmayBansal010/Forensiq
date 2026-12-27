import React, { useState, useEffect } from "react";
import {
  Box,
  User,
  LogOut,
  FileText,
  DollarSign,
  Mail,
  Shield,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router-dom";

interface NavbarProps {
  isLoggedIn: boolean;
  onLogout: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ isLoggedIn, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogoClick = (e: React.MouseEvent) => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToSection = (sectionId: string) => {
    if (location.pathname !== "/") {
      navigate("/");
      setTimeout(() => {
        const element = document.getElementById(sectionId);
        if (element) {
          const navbarHeight = 64;
          const elementPosition = element.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - navbarHeight;
          
          window.scrollTo({
            top: offsetPosition,
            behavior: "smooth"
          });
        }
      }, 100);
    } else {
      const element = document.getElementById(sectionId);
      if (element) {
        const navbarHeight = 64;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - navbarHeight;
        
        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth"
        });
      }
    }
    setMobileMenuOpen(false);
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%_-_2rem)] max-w-7xl h-16 rounded-2xl transition-all duration-300
        ${
          scrolled
            ? "bg-slate-950/45 border border-white/10 shadow-lg shadow-black/10"
            : "bg-slate-950/30 border border-white/10 shadow-md shadow-black/10"
        }
      `}
      style={{ backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)" }}
    >
      <div className="w-full h-full px-5 sm:px-7 flex items-center justify-between">
        {/* Logo - Using Link component for more reliable routing */}
        <Link
          to="/"
          onClick={handleLogoClick}
          className="flex items-center gap-2 focus:outline-none group active:scale-95 transition-transform no-underline"
          aria-label="Go to home page"
        >
          <div className="w-9 h-9 rounded-lg flex items-center justify-center overflow-hidden transition-all duration-300 group-hover:scale-110 shadow-[0_0_20px_rgba(59,130,246,0.4)]">
            <img
              src="/favicon1.jpeg"
              alt="Forensiq Logo"
              className="w-full h-full object-contain pointer-events-none"
            />
          </div>

          <div className="pointer-events-none">
            <span
              className="text-xl font-black text-blue-400 block select-none"
              style={{ fontFamily: '"Orbitron", monospace' }}
            >
              FORENSIQ
            </span>
            <span className="text-[8px] text-slate-500 uppercase tracking-wider block -mt-1 select-none">
              Forensiq Suite
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden lg:flex items-center gap-1">
          {!isLoggedIn ? (
            <>
              <NavLink
                onClick={() => scrollToSection("features")}
                active={false}
              >
                Features
              </NavLink>

              <NavLink onClick={() => scrollToSection("about")} active={false}>
                About
              </NavLink>

              <NavLink
                onClick={() => scrollToSection("contact")}
                active={false}
              >
                Contact
              </NavLink>

              <NavLink
                onClick={() => scrollToSection("creators")}
                active={false}
              >
                Creators
              </NavLink>

              <div className="w-px h-6 bg-slate-700 mx-2" />

              <button
                onClick={() => navigate("/auth?mode=login")}
                className="px-4 py-2 rounded-lg text-sm font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-all"
                style={{ fontFamily: '"Rajdhani", sans-serif' }}
              >
                Log In
              </button>

              <button
                onClick={() => navigate("/auth?mode=signup")}
                className="group relative px-5 py-2 rounded-lg text-sm font-bold text-white overflow-hidden transition-all hover:scale-105"
                style={{
                  background:
                    "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                  boxShadow: "0 4px 15px rgba(59, 130, 246, 0.3)",
                  fontFamily: '"Rajdhani", sans-serif',
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10 flex items-center gap-2">
                  <Shield size={14} />
                  Get Access
                </div>
              </button>
            </>
          ) : (
            <>
              <NavLink
                onClick={() => navigate("/dashboard")}
                active={isActive("/dashboard")}
              >
                Dashboard
              </NavLink>

              <NavLink
                onClick={() => scrollToSection("contact")}
                active={false}
              >
                Support
              </NavLink>

              <div className="w-px h-6 bg-slate-700 mx-2" />

              <div className="flex items-center gap-3 pl-2">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center relative overflow-hidden"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)",
                    border: "1px solid rgba(59, 130, 246, 0.3)",
                  }}
                >
                  <User size={16} className="text-blue-400" />
                </div>

                <button
                  onClick={onLogout}
                  title="Logout"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-900/20 transition-all"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors"
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden absolute top-full left-0 right-0 mt-2 rounded-xl border border-slate-700 shadow-xl overflow-hidden"
          style={{
            background:
              "rgba(8, 12, 22, 0.82)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="max-w-7xl mx-auto px-6 py-4 space-y-2">
            {!isLoggedIn ? (
              <>
                <MobileNavLink onClick={() => scrollToSection("features")}>
                  Features
                </MobileNavLink>
                <MobileNavLink onClick={() => scrollToSection("about")}>
                  About
                </MobileNavLink>
                <MobileNavLink onClick={() => scrollToSection("contact")}>
                  Contact
                </MobileNavLink>
                <MobileNavLink onClick={() => scrollToSection("creators")}>
                  Creators
                </MobileNavLink>

                <div className="h-px bg-slate-800 my-3" />

                <button
                  onClick={() => {
                    navigate("/auth?mode=login");
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-4 py-3 rounded-lg text-left text-sm font-bold text-slate-300 hover:bg-slate-800 transition-all"
                >
                  Log In
                </button>

                <button
                  onClick={() => {
                    navigate("/auth?mode=signup");
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-4 py-3 rounded-lg text-sm font-bold text-white"
                  style={{
                    background:
                      "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                  }}
                >
                  Get Access
                </button>
              </>
            ) : (
              <>
                <MobileNavLink
                  onClick={() => {
                    navigate("/dashboard");
                    setMobileMenuOpen(false);
                  }}
                >
                  Dashboard
                </MobileNavLink>
                <MobileNavLink onClick={() => scrollToSection("contact")}>
                  Support
                </MobileNavLink>

                <div className="h-px bg-slate-800 my-3" />

                <button
                  onClick={() => {
                    onLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-4 py-3 rounded-lg text-left text-sm font-bold text-red-400 hover:bg-red-900/20 transition-all"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Custom Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@400;600;700&display=swap');
        
        html {
          scroll-behavior: smooth;
        }
      `}</style>
    </nav>
  );
};

export default Navbar;

/* ---------- Helper Components ---------- */

interface NavLinkProps {
  onClick: () => void;
  active: boolean;
  children: React.ReactNode;
}

const NavLink: React.FC<NavLinkProps> = ({ onClick, active, children }) => (
  <button
    onClick={onClick}
    className={`px-4 py-2 rounded-lg text-sm font-bold transition-all relative overflow-hidden group
      ${active ? "text-blue-400" : "text-slate-300 hover:text-white"}
    `}
    style={{ fontFamily: '"Rajdhani", sans-serif' }}
  >
    {active && (
      <div
        className="absolute inset-0 rounded-lg"
        style={{
          background:
            "linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)",
          border: "1px solid rgba(59, 130, 246, 0.3)",
        }}
      />
    )}
    <div className="absolute inset-0 bg-slate-800 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg" />
    <span className="relative z-10">{children}</span>
  </button>
);

interface MobileNavLinkProps {
  onClick: () => void;
  children: React.ReactNode;
}

const MobileNavLink: React.FC<MobileNavLinkProps> = ({ onClick, children }) => (
  <button
    onClick={onClick}
    className="w-full px-4 py-3 rounded-lg text-left text-sm font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-all"
    style={{ fontFamily: '"Rajdhani", sans-serif' }}
  >
    {children}
  </button>
);