import React, { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileVideo,
  Plus,
  Clock,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  Zap,
  Calendar,
  TrendingUp,
  FolderOpen,
} from "lucide-react";
import { db, auth } from "../firebase";
import {
  collection,
  doc,
  setDoc,
  serverTimestamp,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

interface JobMeta {
  job_id: string;
  filename: string;
  status: string;
  stage?: string;
  created_at?: any;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobMeta[]>([]);

  // Stats
  const completedJobs = jobs.filter((j) => j.status === "COMPLETED").length;
  const processingJobs = jobs.filter((j) => j.status === "PROCESSING" || j.status === "RUNNING").length;
  const failedJobs = jobs.filter((j) => j.status === "FAILED").length;

  // Fetch previous jobs
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const q = query(
      collection(db, "users", user.uid, "jobs"),
      orderBy("created_at", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const liveJobs = snapshot.docs.map((doc) => doc.data() as JobMeta);
      setJobs(liveJobs);
    });

    return () => unsubscribe();
  }, []);

  // Upload
  const uploadVideo = async (file: File) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Not authenticated");
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    const text = await res.text();
    if (!res.ok) {
      console.error("Upload failed:", text);
      throw new Error(text);
    }

    return JSON.parse(text);
  };

  const handleFile = async (file: File) => {
    try {
      setUploading(true);
      setError(null);

      const result = await uploadVideo(file);
      const user = auth.currentUser;

      if (user) {
        await setDoc(
          doc(collection(db, "users", user.uid, "jobs"), result.job_id),
          {
            job_id: result.job_id,
            filename: file.name,
            status: "PROCESSING",
            created_at: serverTimestamp(),
          }
        );
      }

      navigate(`/processing/${result.job_id}`);
    } catch (err) {
      console.error(err);
      setError("Failed to upload video. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    if (!uploading && e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return {
          icon: CheckCircle2,
          color: "text-green-400",
          bg: "bg-green-900/20",
          border: "border-green-500/30",
          label: "Complete",
        };
      case "PROCESSING":
      case "RUNNING":
        return {
          icon: Loader2,
          color: "text-blue-400",
          bg: "bg-blue-900/20",
          border: "border-blue-500/30",
          label: "Processing",
          spinning: true,
        };
      case "FAILED":
        return {
          icon: AlertCircle,
          color: "text-red-400",
          bg: "bg-red-900/20",
          border: "border-red-500/30",
          label: "Failed",
        };
      default:
        return {
          icon: Clock,
          color: "text-slate-400",
          bg: "bg-slate-900/20",
          border: "border-slate-500/30",
          label: "Pending",
        };
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "Just now";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a] relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-20 right-20 w-96 h-96 bg-blue-500/10 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-violet-500/10 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />

      <div className="relative z-10 pt-24 px-6 pb-12">
        <div className="max-w-7xl mx-auto">
          
          {/* Header */}
          <div className="mb-10">
            <div className="flex items-start justify-between mb-6">
              <div>
                <h1 
                  className="text-5xl font-black text-white mb-3 tracking-tight"
                  style={{ 
                    fontFamily: '"Orbitron", monospace',
                    textShadow: '0 0 30px rgba(59, 130, 246, 0.3)'
                  }}
                >
                  MISSION <span className="text-blue-400">CONTROL</span>
                </h1>
                <p className="text-slate-400 text-lg">
                  Manage and monitor your reconstruction operations
                </p>
              </div>

              <button
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className={`group relative px-6 py-3 rounded-xl font-bold overflow-hidden transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
                  ${uploading ? '' : 'hover:shadow-lg hover:shadow-blue-500/50'}
                `}
                style={{
                  background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                  boxShadow: '0 10px 30px rgba(59, 130, 246, 0.3)',
                  fontFamily: '"Rajdhani", sans-serif',
                  fontSize: '15px',
                  letterSpacing: '0.05em'
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-violet-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10 flex items-center gap-2 text-white">
                  <Plus size={20} />
                  NEW RECONSTRUCTION
                </div>
              </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <StatCard
                icon={FolderOpen}
                label="Total Projects"
                value={jobs.length}
                color="blue"
              />
              <StatCard
                icon={CheckCircle2}
                label="Completed"
                value={completedJobs}
                color="green"
              />
              <StatCard
                icon={Zap}
                label="Processing"
                value={processingJobs}
                color="violet"
                animated
              />
              <StatCard
                icon={TrendingUp}
                label="Success Rate"
                value={jobs.length > 0 ? `${Math.round((completedJobs / jobs.length) * 100)}%` : "0%"}
                color="pink"
              />
            </div>
          </div>

          {/* Upload Area */}
          <div className="mb-10">
            <div
              className={`
                relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 overflow-hidden
                ${uploading ? "opacity-60 cursor-not-allowed" : "cursor-pointer hover:scale-[1.01]"}
                ${
                  isDragging
                    ? "border-blue-500 bg-blue-900/20 scale-[1.01]"
                    : "border-slate-700/50 bg-slate-900/30 hover:border-blue-500/50 hover:bg-slate-900/50"
                }
              `}
              onDragOver={(e) => {
                e.preventDefault();
                if (!uploading) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              style={{
                backdropFilter: 'blur(10px)',
                boxShadow: isDragging ? '0 0 40px rgba(59, 130, 246, 0.3)' : 'none'
              }}
            >
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="video/*"
                onChange={handleFileChange}
                disabled={uploading}
              />

              {/* Background Gradient */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-violet-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />

              <div className="relative z-10">
                <div 
                  className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 transition-all duration-300
                    ${isDragging ? 'scale-110' : 'scale-100'}
                  `}
                  style={{
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                    boxShadow: '0 0 30px rgba(59, 130, 246, 0.3)'
                  }}
                >
                  <UploadCloud className={`text-blue-400 ${uploading ? 'animate-bounce' : ''}`} size={40} />
                </div>

                <h3 className="text-2xl font-bold text-white mb-2" style={{ fontFamily: '"Rajdhani", sans-serif' }}>
                  {uploading ? "UPLOADING..." : "DRAG & DROP VIDEO"}
                </h3>

                <p className="text-slate-400 max-w-md mx-auto mb-4">
                  {uploading 
                    ? "Initiating reconstruction pipeline..." 
                    : "Drop your forensic footage here or click to browse"}
                </p>

                <div className="flex items-center justify-center gap-3 text-xs text-slate-500">
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-blue-400 rounded-full" />
                    <span>MP4, MOV, AVI supported</span>
                  </div>
                  <div className="w-1 h-1 bg-slate-600 rounded-full" />
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-violet-400 rounded-full" />
                    <span>Max 2GB</span>
                  </div>
                </div>
              </div>

              {error && (
                <div 
                  className="mt-6 p-4 rounded-xl flex items-center justify-center gap-3"
                  style={{
                    background: 'linear-gradient(135deg, rgba(220, 38, 38, 0.15) 0%, rgba(185, 28, 28, 0.1) 100%)',
                    border: '1px solid rgba(239, 68, 68, 0.3)'
                  }}
                >
                  <AlertCircle className="text-red-400" size={20} />
                  <p className="text-red-300 font-medium">{error}</p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Projects */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{
                  background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
                  boxShadow: '0 0 20px rgba(59, 130, 246, 0.2)'
                }}
              >
                <Clock size={20} className="text-blue-400" />
              </div>
              <h2 
                className="text-2xl font-bold text-white"
                style={{ fontFamily: '"Rajdhani", sans-serif' }}
              >
                RECENT OPERATIONS
              </h2>
              <div className="h-px flex-1 bg-gradient-to-r from-slate-700 to-transparent" />
            </div>

            <div className="space-y-3">
              {jobs.length === 0 && (
                <div 
                  className="p-12 rounded-2xl text-center"
                  style={{
                    background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.6) 0%, rgba(30, 41, 59, 0.4) 100%)',
                    border: '1px solid rgba(59, 130, 246, 0.1)'
                  }}
                >
                  <div 
                    className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                    style={{
                      background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(139, 92, 246, 0.1) 100%)'
                    }}
                  >
                    <FileVideo className="text-slate-500" size={32} />
                  </div>
                  <p className="text-slate-500 text-lg">No operations yet</p>
                  <p className="text-slate-600 text-sm mt-1">Upload your first video to begin reconstruction</p>
                </div>
              )}

              {jobs.map((job, index) => {
                const statusConfig = getStatusConfig(job.status);
                const StatusIcon = statusConfig.icon;
                const isClickable = job.status === "COMPLETED";

                return (
                  <div
                    key={job.job_id}
                    onClick={() => {
                      if (isClickable) {
                        navigate(`/viewer/${job.job_id}`);
                      }
                    }}
                    className={`group relative p-5 rounded-xl transition-all duration-300 overflow-hidden
                      ${isClickable
                        ? "cursor-pointer hover:scale-[1.01] hover:shadow-lg hover:shadow-blue-500/20"
                        : "opacity-75"
                      }
                    `}
                    style={{
                      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%)',
                      border: `1px solid ${isClickable ? 'rgba(59, 130, 246, 0.2)' : 'rgba(71, 85, 105, 0.3)'}`,
                      backdropFilter: 'blur(10px)',
                      animationDelay: `${index * 50}ms`
                    }}
                  >
                    {/* Hover Glow */}
                    {isClickable && (
                      <div 
                        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{
                          background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.05) 0%, rgba(139, 92, 246, 0.05) 100%)'
                        }}
                      />
                    )}

                    <div className="relative z-10 flex items-center gap-4">
                      {/* Icon */}
                      <div 
                        className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 ${statusConfig.bg} ${statusConfig.border} border`}
                      >
                        <FileVideo className={statusConfig.color} size={24} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <h4 
                          className="text-white font-bold text-lg mb-1 truncate group-hover:text-blue-400 transition-colors"
                          style={{ fontFamily: '"Rajdhani", sans-serif' }}
                        >
                          {job.filename}
                        </h4>
                        
                        <div className="flex items-center gap-3 text-xs">
                          {/* Status Badge */}
                          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${statusConfig.bg} border ${statusConfig.border}`}>
                            <StatusIcon 
                              className={`${statusConfig.color} ${statusConfig.spinning ? 'animate-spin' : ''}`} 
                              size={12} 
                            />
                            <span className={`${statusConfig.color} font-bold uppercase tracking-wider`}>
                              {statusConfig.label}
                            </span>
                          </div>

                          {/* Stage */}
                          {job.stage && (
                            <>
                              <div className="w-1 h-1 bg-slate-600 rounded-full" />
                              <span className="text-violet-400 font-mono">
                                {job.stage.replace(/_/g, " ")}
                              </span>
                            </>
                          )}

                          {/* Time */}
                          <div className="w-1 h-1 bg-slate-600 rounded-full" />
                          <div className="flex items-center gap-1 text-slate-500">
                            <Calendar size={10} />
                            <span>{formatDate(job.created_at)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Action */}
                      {isClickable && (
                        <div className="flex items-center gap-2">
                          <div 
                            className="px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-bold text-blue-400 group-hover:bg-blue-900/30 transition-colors"
                            style={{ fontFamily: '"Rajdhani", sans-serif' }}
                          >
                            <Play size={14} />
                            VIEW
                          </div>
                          <ChevronRight
                            size={20}
                            className="text-slate-500 group-hover:translate-x-1 group-hover:text-blue-400 transition-all"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Custom Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Rajdhani:wght@400;600;700&display=swap');
      `}</style>
    </div>
  );
};

export default Dashboard;

/* ---------- Stat Card Component ---------- */

interface StatCardProps {
  icon: React.FC<any>;
  label: string;
  value: number | string;
  color: 'blue' | 'green' | 'violet' | 'pink';
  animated?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ icon: Icon, label, value, color, animated }) => {
  const colorConfig = {
    blue: {
      bg: 'rgba(59, 130, 246, 0.1)',
      border: 'rgba(59, 130, 246, 0.3)',
      iconBg: 'rgba(59, 130, 246, 0.2)',
      text: 'text-blue-400',
      glow: 'rgba(59, 130, 246, 0.3)'
    },
    green: {
      bg: 'rgba(34, 197, 94, 0.1)',
      border: 'rgba(34, 197, 94, 0.3)',
      iconBg: 'rgba(34, 197, 94, 0.2)',
      text: 'text-green-400',
      glow: 'rgba(34, 197, 94, 0.3)'
    },
    violet: {
      bg: 'rgba(139, 92, 246, 0.1)',
      border: 'rgba(139, 92, 246, 0.3)',
      iconBg: 'rgba(139, 92, 246, 0.2)',
      text: 'text-violet-400',
      glow: 'rgba(139, 92, 246, 0.3)'
    },
    pink: {
      bg: 'rgba(236, 72, 153, 0.1)',
      border: 'rgba(236, 72, 153, 0.3)',
      iconBg: 'rgba(236, 72, 153, 0.2)',
      text: 'text-pink-400',
      glow: 'rgba(236, 72, 153, 0.3)'
    }
  }[color];

  return (
    <div
      className="group relative p-5 rounded-xl transition-all duration-300 hover:scale-105 overflow-hidden"
      style={{
        background: `linear-gradient(135deg, ${colorConfig.bg} 0%, rgba(15, 23, 42, 0.6) 100%)`,
        border: `1px solid ${colorConfig.border}`,
        backdropFilter: 'blur(10px)',
        boxShadow: `0 0 20px ${colorConfig.glow}`,
      }}
    >
      <div className="relative z-10 flex items-center gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{
            background: colorConfig.iconBg,
            boxShadow: `0 0 20px ${colorConfig.glow}`
          }}
        >
          <Icon className={`${colorConfig.text} ${animated ? 'animate-pulse' : ''}`} size={24} />
        </div>
        <div>
          <div 
            className={`text-3xl font-black ${colorConfig.text} mb-1`}
            style={{ fontFamily: '"Orbitron", monospace' }}
          >
            {value}
          </div>
          <div className="text-xs text-slate-500 uppercase tracking-wider font-bold">
            {label}
          </div>
        </div>
      </div>
    </div>
  );
};