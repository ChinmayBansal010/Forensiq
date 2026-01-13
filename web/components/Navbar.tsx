import React from 'react';
import { Box, User, LogOut } from 'lucide-react';

interface NavbarProps {
  isLoggedIn: boolean;
  onNavigate: (page: string) => void;
  onLogout: () => void;
  currentPage: string;
}

const Navbar: React.FC<NavbarProps> = ({
  isLoggedIn,
  onNavigate,
  onLogout,
  currentPage
}) => {
  return (
    <nav className="w-full h-16 fixed top-0 z-50 flex items-center justify-between px-6
      bg-slate-900/70 backdrop-blur-xl border-b border-white/10">

      {/* Brand */}
      <div
        className="flex items-center gap-3 cursor-pointer group"
        onClick={() => onNavigate('home')}
      >
        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-violet-500 rounded-lg flex items-center justify-center shadow-lg shadow-blue-900/40 group-hover:scale-105 transition-transform">
          <Box className="text-white" size={20} />
        </div>

        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-violet-400 tracking-tight">
          ReconAI Pro
        </span>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-6 text-sm font-medium text-slate-300">
        {!isLoggedIn ? (
          <>
            <button
              onClick={() => onNavigate('home')}
              className="relative hover:text-white transition-colors after:absolute after:-bottom-1 after:left-0 after:h-px after:w-0 after:bg-blue-400 hover:after:w-full after:transition-all"
            >
              Features
            </button>

            <button
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 rounded-full border border-white/20 hover:border-white/40 text-white transition-all backdrop-blur"
            >
              Log In
            </button>

            <button
              onClick={() => onNavigate('auth')}
              className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/40 transition-all hover:scale-[1.03]"
            >
              Sign Up
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => onNavigate('dashboard')}
              className={`relative transition-colors ${
                currentPage === 'dashboard'
                  ? 'text-white after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:bg-blue-400'
                  : 'hover:text-white'
              }`}
            >
              Dashboard
            </button>

            <div className="h-6 w-px bg-white/20 mx-1" />

            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-white/5 backdrop-blur-md flex items-center justify-center border border-white/10">
                <User size={16} />
              </div>

              <button
                onClick={onLogout}
                title="Logout"
                className="text-slate-400 hover:text-red-400 transition-colors hover:scale-110"
              >
                <LogOut size={18} />
              </button>
            </div>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
