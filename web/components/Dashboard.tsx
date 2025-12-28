import React, { useRef, useState } from 'react';
import { UploadCloud, FileVideo, Plus, Clock, ChevronRight } from 'lucide-react';

interface DashboardProps {
  onUploadStart: (file: File) => void;
  onSelectProject: () => void; // For demo purposes to open "existing" project
}

const Dashboard: React.FC<DashboardProps> = ({ onUploadStart, onSelectProject }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onUploadStart(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onUploadStart(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] pt-20 px-6">
      <div className="max-w-6xl mx-auto">
        <header className="mb-8 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-white">Dashboard</h1>
            <p className="text-slate-400 mt-1">Manage your reconstruction projects</p>
          </div>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium transition-colors"
          >
            <Plus size={18} />
            New Project
          </button>
        </header>

        {/* Upload Area */}
        <div 
          className={`
            border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer mb-10
            ${isDragging ? 'border-blue-500 bg-blue-900/10' : 'border-slate-700 bg-slate-900/50 hover:border-slate-600'}
          `}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="video/*"
            onChange={handleFileChange}
          />
          <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-400">
            <UploadCloud size={32} />
          </div>
          <h3 className="text-xl font-semibold text-white mb-2">Upload Video for Reconstruction</h3>
          <p className="text-slate-400 max-w-md mx-auto">
            Drag and drop your video file here, or click to browse. 
            Supported formats: MP4, MOV (Max 500MB).
          </p>
        </div>

        {/* Recent Projects */}
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <Clock size={20} className="text-slate-400" />
          Recent Projects
        </h2>
        
        <div className="grid gap-4">
          {/* Demo Project Item */}
          <div 
            onClick={onSelectProject}
            className="group bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between cursor-pointer hover:border-blue-500/50 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-indigo-900/30 rounded-lg flex items-center justify-center text-indigo-400">
                <FileVideo size={24} />
              </div>
              <div>
                <h4 className="text-white font-medium group-hover:text-blue-400 transition-colors">Downtown_Street_Scene_001.mp4</h4>
                <div className="flex gap-4 text-xs text-slate-500 mt-1">
                  <span>Processed 2 hours ago</span>
                  <span>•</span>
                  <span>1080p · 30fps</span>
                  <span>•</span>
                  <span className="text-green-400">Ready to View</span>
                </div>
              </div>
            </div>
            <div className="text-slate-500 group-hover:translate-x-1 transition-transform">
              <ChevronRight size={20} />
            </div>
          </div>

           {/* Placeholder Projects */}
           <div className="group bg-slate-900 border border-slate-800 p-4 rounded-xl flex items-center justify-between opacity-60">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-800 rounded-lg flex items-center justify-center text-slate-500">
                <FileVideo size={24} />
              </div>
              <div>
                <h4 className="text-slate-300 font-medium">Indoor_Room_Scan.mov</h4>
                <div className="flex gap-4 text-xs text-slate-600 mt-1">
                  <span>Processed yesterday</span>
                  <span>•</span>
                  <span>4k · 60fps</span>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;