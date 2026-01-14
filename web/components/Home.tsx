import React from 'react';
import { Layers, Zap, Video, Globe, ShieldAlert, Lock } from 'lucide-react';

interface HomeProps {
  onGetStarted: () => void;
}

const Home: React.FC<HomeProps> = ({ onGetStarted }) => {
  return (
    <div className="min-h-screen bg-[#0f172a] pt-20">
      {/* Hero */}
      <div className="max-w-7xl mx-auto px-6 py-20 text-center">
        <div className="inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-red-900/20 border border-red-500/30 text-red-400 text-xs font-bold uppercase tracking-wider">
          <Lock size={12} />
          Restricted Access System
        </div>
        <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 tracking-tight">
          Forensic 3D <br />
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400">
            Scene Reconstruction
          </span>
        </h1>
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Secure evidential analysis platform for Law Enforcement, Judiciary, and Forensic Teams. 
          Convert crime scene footage into spatially accurate digital twins.
        </p>
        
        <div className="flex flex-col items-center gap-6">
          <button 
            onClick={onGetStarted}
            className="px-10 py-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-lg shadow-xl shadow-blue-900/20 transition-all flex items-center gap-3"
          >
            <ShieldAlert size={20} />
            Authorized Personnel Login
          </button>
          
          <p className="text-slate-500 text-sm max-w-md">
            Access is strictly limited to authorized agencies. Contact your department administrator for credentials.
          </p>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-6 py-20 grid md:grid-cols-3 gap-8">
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 hover:border-blue-500/30 transition-colors">
          <div className="w-12 h-12 bg-blue-900/20 rounded-lg flex items-center justify-center mb-6 text-blue-400">
            <Video size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Evidential Video Ingest</h3>
          <p className="text-slate-400">Secure upload for bodycam, dashcam, and CCTV footage. Chain of custody metadata preservation.</p>
        </div>
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 hover:border-violet-500/30 transition-colors">
          <div className="w-12 h-12 bg-violet-900/20 rounded-lg flex items-center justify-center mb-6 text-violet-400">
            <Zap size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Forensic Processing</h3>
          <p className="text-slate-400">Automated photogrammetry and trajectory analysis. Calculate speed, distance, and position with high precision.</p>
        </div>
        <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 hover:border-purple-500/30 transition-colors">
          <div className="w-12 h-12 bg-purple-900/20 rounded-lg flex items-center justify-center mb-6 text-purple-400">
            <Globe size={24} />
          </div>
          <h3 className="text-xl font-bold text-white mb-3">Courtroom Visualization</h3>
          <p className="text-slate-400">Interactive 3D reconstruction for case briefing and courtroom presentation. Read-only exportable formats.</p>
        </div>
      </div>
      
      {/* Footer */}
      <div className="border-t border-slate-800 mt-20 py-10 text-center text-slate-500 text-sm">
        &copy; 2024 ReconAI Forensic Suite. For Official Use Only.
      </div>
    </div>
  );
};

export default Home;