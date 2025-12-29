import React from 'react';
import { Box, User, LogOut } from 'lucide-react';

interface NavbarProps {
  isLoggedIn: boolean;
  onNavigate: (page: string) => void;
  onLogout: () => void;
  currentPage: string;
}

const Navbar: React.FC<NavbarProps> = ({ isLoggedIn, onNavigate, onLogout, currentPage }) => {
  return (
    <nav className="w-full h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 flex items-center justify-between px-6 fixed top-0 z-50">
      <div 
        className="flex items-center gap-2 cursor-pointer" 
        onClick={() => onNavigate('home')}
      >
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
          <Box className="text-white" size={20} />
        </div>
        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-violet-400">
          ReconAI Pro
        </span>
      </div>

      <div className="flex items-center gap-6 text-sm font-medium text-slate-300">
        {!isLoggedIn ? (
          <>
            <button onClick={() => onNavigate('home')} className="hover:text-white transition-colors">Features</button>
            <button 
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 rounded-full border border-slate-600 hover:border-slate-400 text-white transition-all"
            >
              Log In
            </button>
            <button 
              onClick={() => onNavigate('auth')}
              className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/50 transition-all"
            >
              Sign Up
            </button>
          </>
        ) : (
          <>
            <button 
              onClick={() => onNavigate('dashboard')} 
              className={`hover:text-white transition-colors ${currentPage === 'dashboard' ? 'text-white' : ''}`}
            >
              Dashboard
            </button>
            <div className="h-6 w-px bg-slate-700 mx-2"></div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center border border-slate-600">
                <User size={16} />
              </div>
              <button onClick={onLogout} title="Logout" className="text-slate-400 hover:text-red-400 transition-colors">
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