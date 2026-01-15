import React from "react";
import { Box, User, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface NavbarProps {
  isLoggedIn: boolean;
  onLogout: () => void;
}

const Navbar: React.FC<NavbarProps> = ({ isLoggedIn, onLogout }) => {
  const navigate = useNavigate();

  return (
    <nav className="fixed top-0 z-50 w-full h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800">
      <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between">

        {/* Logo */}
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 focus:outline-none"
        >
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Box className="text-white" size={20} />
          </div>
          <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-violet-400">
            ReconAI Pro
          </span>
        </button>

        {/* Actions */}
        <div className="flex items-center gap-4 text-sm font-medium text-slate-300">
          {!isLoggedIn ? (
            <>
              <button
                onClick={() => {
                  navigate("/");
                  setTimeout(() => {
                    const featuresSection = document.getElementById("features");
                    if (featuresSection) {
                      featuresSection.scrollIntoView({ behavior: "smooth", block: "start" });
                    }
                  }, 100);
                }}
                className="hover:text-white transition-colors"
              >
                Features
              </button>

              <button
                onClick={() => navigate("/auth?mode=login")}
                className="px-4 py-2 rounded-full border border-slate-600 hover:border-slate-400 text-white transition-all"
              >
                Log In
              </button>

              <button
                onClick={() => navigate("/auth?mode=signup")}
                className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/40 transition-all"
              >
                Sign Up
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate("/dashboard")}
                className="hover:text-white transition-colors"
              >
                Dashboard
              </button>

              <div className="flex items-center gap-2 pl-2 border-l border-slate-700">
                <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center border border-slate-600">
                  <User size={16} />
                </div>

                <button
                  onClick={onLogout}
                  title="Logout"
                  className="text-slate-400 hover:text-red-400 transition-colors"
                >
                  <LogOut size={18} />
                </button>
              </div>
            </>
          )}
        </div>

      </div>
    </nav>
  );
};

export default Navbar;