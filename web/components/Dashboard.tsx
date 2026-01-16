import React, { useRef, useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sphere, MeshDistortMaterial } from "@react-three/drei";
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
  Search,
  Filter,
  ChevronLeft,
  MoreVertical,
  Trash2,
  Download,
  Eye,
  Activity,
  Cpu,
  Database,
  Shield,
} from "lucide-react";
import { db, auth } from "../firebase";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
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

const ITEMS_PER_PAGE = 6;

// 3D Animated Orb Component
const AnimatedOrb: React.FC<{ color: string }> = ({ color }) => {
  const meshRef = useRef<any>();

  useFrame(({ clock }) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = clock.getElapsedTime() * 0.2;
      meshRef.current.rotation.y = clock.getElapsedTime() * 0.3;
    }
  });

  return (
    <Sphere ref={meshRef} args={[1, 100, 100]} scale={2}>
      <MeshDistortMaterial
        color={color}
        attach="material"
        distort={0.4}
        speed={2}
        roughness={0.2}
      />
    </Sphere>
  );
};

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobMeta[]>([]);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "COMPLETED" | "PROCESSING" | "FAILED"
  >("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState<string | null>(null);

  // Stats
  const completedJobs = jobs.filter((j) => j.status === "COMPLETED").length;
  const processingJobs = jobs.filter((j) =>
    ["PROCESSING", "RUNNING"].includes(j.status)
  ).length;
  const failedJobs = jobs.filter((j) => j.status === "FAILED").length;
  const successRate = jobs.length
    ? Math.round((completedJobs / jobs.length) * 100)
    : 0;

  // Fetch jobs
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

  // Filter & Pagination
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const matchesSearch = job.filename
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL"
          ? true
          : statusFilter === "PROCESSING"
          ? ["PROCESSING", "RUNNING"].includes(job.status)
          : job.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [jobs, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredJobs.length / ITEMS_PER_PAGE);
  const currentJobs = filteredJobs.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Upload Logic
  const uploadVideo = async (file: File) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Not authenticated");
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const text = await res.text();
    if (!res.ok) throw new Error(text);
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
      setError(err instanceof Error ? err.message : "Failed to upload video.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (jobId: string) => {
    if (!confirm("Are you sure you want to delete this reconstruction?"))
      return;

    try {
      const user = auth.currentUser;
      if (!user) return;

      await deleteDoc(doc(db, "users", user.uid, "jobs", jobId));
      setSelectedJob(null);
    } catch (err) {
      console.error("Failed to delete:", err);
    }
  };

  // Handlers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) handleFile(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!uploading && e.dataTransfer.files?.[0])
      handleFile(e.dataTransfer.files[0]);
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "--";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };

  const getRelativeTime = (timestamp: any) => {
    if (!timestamp) return "";
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  return (
    <div className="min-h-screen bg-black text-slate-200 relative overflow-hidden">
      {/* Cyberpunk Grid Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)] opacity-30" />
      </div>

      {/* 3D Animated Orbs */}
      <div className="fixed top-20 right-20 w-64 h-64 pointer-events-none opacity-40">
        <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={1} />
          <AnimatedOrb color="#3b82f6" />
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            autoRotate
            autoRotateSpeed={0.5}
          />
        </Canvas>
      </div>

      {/* Animated Gradient Orbs */}
      <motion.div
        className="fixed top-40 left-20 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl"
        animate={{
          x: [0, 100, 0],
          y: [0, -80, 0],
          scale: [1, 1.3, 1],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="fixed bottom-40 right-20 w-96 h-96 bg-violet-500/20 rounded-full blur-3xl"
        animate={{
          x: [0, -100, 0],
          y: [0, 80, 0],
          scale: [1, 1.4, 1],
        }}
        transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Scanline Effect */}
      <div className="fixed inset-0 pointer-events-none opacity-5">
        <motion.div
          className="absolute inset-0 bg-gradient-to-b from-transparent via-cyan-500 to-transparent h-px"
          animate={{ y: ["0%", "100%"] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <div className="relative z-10 max-w-[1600px] mx-auto px-8 py-16">
        {/* Header Section - More Spacing */}
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-16"
        >
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="flex-1">
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-3 mb-4 px-4 py-2 bg-blue-500/10 border border-blue-500/30 rounded-full backdrop-blur-xl"
              >
                <Activity size={16} className="text-blue-400 animate-pulse" />
                <span className="text-blue-400 text-xs font-bold uppercase tracking-widest">
                  LIVE SYSTEM
                </span>
              </motion.div>

              <h1 className="text-6xl md:text-7xl lg:text-8xl font-black mb-4 tracking-tight leading-none">
                <span
                  className="text-white"
                  style={{ fontFamily: '"Orbitron", monospace' }}
                >
                  MISSION
                </span>
                <br />
                <span
                  className="bg-gradient-to-r from-blue-400 via-cyan-400 to-blue-400 bg-clip-text text-transparent"
                  style={{ fontFamily: '"Orbitron", monospace' }}
                >
                  CONTROL
                </span>
              </h1>

              <p className="text-slate-400 text-lg max-w-2xl">
                Real-time forensic reconstruction pipeline • Neural processing •
                3D analysis
              </p>
            </div>

            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 }}
              whileHover={{
                scale: 1.05,
                boxShadow: "0 0 30px rgba(59, 130, 246, 0.5)",
              }}
              whileTap={{ scale: 0.95 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="group relative px-8 py-4 bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 hover:from-blue-500 hover:via-cyan-500 hover:to-blue-600 text-white font-black rounded-2xl transition-all shadow-2xl shadow-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden"
            >
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                animate={{ x: ["-200%", "200%"] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              />
              <div className="relative flex items-center gap-3">
                {uploading ? (
                  <Loader2 className="animate-spin" size={24} />
                ) : (
                  <Plus
                    size={24}
                    className="group-hover:rotate-90 transition-transform duration-300"
                  />
                )}
                <span className="text-lg">NEW OPERATION</span>
              </div>
            </motion.button>
          </div>
        </motion.div>

        {/* Stats Grid - Enhanced with 3D cards */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16"
        >
          <StatCard3D
            icon={Database}
            label="TOTAL OPERATIONS"
            value={jobs.length}
            color="blue"
            delay={0}
            subtitle="All reconstructions"
          />
          <StatCard3D
            icon={CheckCircle2}
            label="COMPLETED"
            value={completedJobs}
            color="green"
            delay={0.1}
            subtitle={`${successRate}% success rate`}
          />
          <StatCard3D
            icon={Zap}
            label="PROCESSING"
            value={processingJobs}
            color="violet"
            animated={processingJobs > 0}
            delay={0.2}
            subtitle="Active pipelines"
          />
          <StatCard3D
            icon={Shield}
            label="FAILED"
            value={failedJobs}
            color="red"
            delay={0.3}
            subtitle="Requires attention"
          />
        </motion.div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-5 gap-8">
          {/* Upload Zone - Left Sidebar */}
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
            className="lg:col-span-2"
          >
            <div
              className={`
                relative h-[500px] border-2 border-dashed rounded-3xl flex flex-col items-center justify-center text-center p-8 transition-all backdrop-blur-2xl overflow-hidden
                ${
                  isDragging
                    ? "border-cyan-400 bg-cyan-500/20 shadow-2xl shadow-cyan-500/50 scale-105"
                    : "border-slate-700/50 hover:border-blue-500/50 bg-gradient-to-br from-slate-900/50 via-slate-800/30 to-slate-900/50 hover:shadow-xl hover:shadow-blue-500/20"
                }
                ${
                  uploading ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                }
              `}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
            >
              {/* Animated Border Glow */}
              <div className="absolute inset-0 rounded-3xl opacity-0 hover:opacity-100 transition-opacity duration-500 pointer-events-none">
                <div className="absolute inset-[-2px] bg-gradient-to-r from-blue-500 via-cyan-500 to-blue-500 rounded-3xl blur-md animate-pulse" />
              </div>

              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="video/*"
                onChange={handleFileChange}
                disabled={uploading}
              />

              {/* Upload Icon */}
              <motion.div
                animate={
                  uploading
                    ? {
                        rotate: 360,
                        scale: [1, 1.2, 1],
                      }
                    : isDragging
                    ? {
                        scale: 1.2,
                        y: -10,
                      }
                    : {}
                }
                transition={
                  uploading
                    ? {
                        rotate: {
                          duration: 2,
                          repeat: Infinity,
                          ease: "linear",
                        },
                        scale: { duration: 1, repeat: Infinity },
                      }
                    : { type: "spring", stiffness: 300 }
                }
                className="relative w-32 h-32 rounded-3xl bg-gradient-to-br from-blue-500/20 via-cyan-500/20 to-blue-500/20 flex items-center justify-center mb-8 border-2 border-blue-500/30 shadow-2xl"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-cyan-500/20 to-blue-500/0 rounded-3xl animate-pulse" />
                <UploadCloud
                  size={56}
                  className="text-cyan-400 relative z-10"
                />
              </motion.div>

              <h2
                className="text-3xl font-black text-white mb-3"
                style={{ fontFamily: '"Orbitron", monospace' }}
              >
                {uploading ? "UPLOADING..." : "UPLOAD FOOTAGE"}
              </h2>
              <p className="text-slate-400 mb-2 text-lg">
                Drag & drop or click to browse
              </p>
              <p className="text-xs text-slate-600 font-mono mb-6">
                Supported formats: MP4 • AVI • MOV • Maximum 500MB
              </p>

              {uploading && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="w-full max-w-xs"
                >
                  <div className="relative w-full h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                    <motion.div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 via-cyan-400 to-blue-500 rounded-full"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 3, ease: "easeInOut" }}
                    />
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                      animate={{ x: ["-100%", "200%"] }}
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-4">
                    <div className="w-2 h-2 bg-cyan-400 rounded-full animate-ping" />
                    <p className="text-xs text-cyan-400 font-bold font-mono">
                      PROCESSING FILE...
                    </p>
                  </div>
                </motion.div>
              )}

              {error && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="mt-6 px-4 py-3 bg-red-500/10 border border-red-500/30 rounded-xl backdrop-blur-xl"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle size={16} className="text-red-400" />
                    <span className="text-red-400 text-sm font-bold">
                      {error}
                    </span>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>

          {/* Operations List - Right Content Area */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 }}
            className="lg:col-span-3 flex flex-col"
          >
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                  size={20}
                />
                <input
                  type="text"
                  placeholder="Search operations by filename..."
                  className="w-full bg-slate-900/50 border border-slate-700/50 rounded-2xl pl-12 pr-6 py-4 text-sm focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all backdrop-blur-xl font-mono"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className="flex bg-slate-900/50 p-1.5 rounded-2xl border border-slate-700/50 backdrop-blur-xl">
                {(["ALL", "COMPLETED", "PROCESSING", "FAILED"] as const).map(
                  (status) => (
                    <motion.button
                      key={status}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setStatusFilter(status);
                        setCurrentPage(1);
                      }}
                      className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all uppercase tracking-wider ${
                        statusFilter === status
                          ? "bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-xl shadow-cyan-500/30"
                          : "text-slate-500 hover:text-white hover:bg-slate-800/50"
                      }`}
                    >
                      {status}
                    </motion.button>
                  )
                )}
              </div>
            </div>

            {/* List Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest bg-slate-900/30 rounded-t-2xl border border-b-0 border-slate-700/50">
              <div className="col-span-6">Filename</div>
              <div className="col-span-3">Status</div>
              <div className="col-span-3 text-right">Created</div>
            </div>

            {/* List Items */}
            <div className="space-y-3 flex-1 bg-slate-900/20 border border-t-0 border-slate-700/50 rounded-b-2xl p-3 min-h-[500px]">
              <AnimatePresence mode="popLayout">
                {currentJobs.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="text-center py-20"
                  >
                    <motion.div
                      animate={{
                        rotate: 360,
                        scale: [1, 1.1, 1],
                      }}
                      transition={{
                        rotate: {
                          duration: 20,
                          repeat: Infinity,
                          ease: "linear",
                        },
                        scale: { duration: 2, repeat: Infinity },
                      }}
                      className="inline-flex items-center justify-center w-24 h-24 mb-6 rounded-full bg-gradient-to-br from-slate-800 to-slate-900 border-2 border-slate-700"
                    >
                      <Database size={40} className="text-slate-600" />
                    </motion.div>
                    <h3
                      className="text-2xl font-black text-slate-600 mb-2"
                      style={{ fontFamily: '"Orbitron", monospace' }}
                    >
                      NO OPERATIONS FOUND
                    </h3>
                    <p className="text-slate-600 text-sm">
                      Upload a video to begin reconstruction
                    </p>
                  </motion.div>
                ) : (
                  currentJobs.map((job, idx) => {
                    const statusConfig = getStatusConfig(job.status);
                    const Icon = statusConfig.icon;
                    const isSelected = selectedJob === job.job_id;

                    return (
                      <motion.div
                        key={job.job_id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ delay: idx * 0.05 }}
                        layout
                        whileHover={{ scale: 1.02, x: 5 }}
                        className={`group grid grid-cols-12 gap-4 items-center p-5 rounded-2xl transition-all cursor-pointer backdrop-blur-xl ${
                          isSelected
                            ? "bg-cyan-500/10 border-2 border-cyan-500/50 shadow-xl shadow-cyan-500/20"
                            : "bg-slate-900/40 border border-slate-800/50 hover:border-cyan-500/30 hover:bg-slate-800/60 hover:shadow-lg"
                        }`}
                        onClick={() =>
                          setSelectedJob(isSelected ? null : job.job_id)
                        }
                      >
                        {/* File Info */}
                        <div className="col-span-6 flex items-center gap-4 overflow-hidden">
                          <motion.div
                            whileHover={{ rotate: 360 }}
                            transition={{ duration: 0.5 }}
                            className={`p-3 rounded-xl ${statusConfig.bg} ${statusConfig.color} border ${statusConfig.border} shadow-lg`}
                          >
                            <FileVideo size={20} />
                          </motion.div>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-white truncate group-hover:text-cyan-400 transition-colors text-base">
                              {job.filename}
                            </p>
                            <p className="text-xs text-slate-500 mt-1 font-mono">
                              {getRelativeTime(job.created_at)}
                            </p>
                          </div>
                        </div>

                        {/* Status Badge */}
                        <div className="col-span-3">
                          <div
                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border ${statusConfig.border} ${statusConfig.bg} ${statusConfig.color} shadow-lg`}
                          >
                            <Icon
                              size={14}
                              className={
                                statusConfig.spinning ? "animate-spin" : ""
                              }
                            />
                            {statusConfig.label}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="col-span-3 flex items-center justify-end gap-2">
                          <span className="text-xs text-slate-500 font-mono hidden lg:block">
                            {formatDate(job.created_at)}
                          </span>

                          {job.status === "COMPLETED" && (
                            <motion.button
                              whileHover={{ scale: 1.15, rotate: 5 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/viewer/${job.job_id}`);
                              }}
                              className="p-2.5 rounded-xl bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-400 hover:from-cyan-500 hover:to-blue-500 hover:text-white transition-all border border-cyan-500/30 shadow-lg"
                            >
                              <Play size={16} />
                            </motion.button>
                          )}

                          <motion.button
                            whileHover={{ scale: 1.15, rotate: -5 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(job.job_id);
                            }}
                            className="p-2.5 rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500 hover:text-white transition-all border border-red-500/30 shadow-lg"
                          >
                            <Trash2 size={16} />
                          </motion.button>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-between mt-6 pt-6 border-t border-slate-700/50"
              >
                <span className="text-sm text-slate-500 font-mono">
                  Page{" "}
                  <span className="text-cyan-400 font-bold">{currentPage}</span>{" "}
                  of{" "}
                  <span className="text-cyan-400 font-bold">{totalPages}</span>
                  {" • "}
                  Showing{" "}
                  <span className="text-cyan-400 font-bold">
                    {currentJobs.length}
                  </span>{" "}
                  of{" "}
                  <span className="text-cyan-400 font-bold">
                    {filteredJobs.length}
                  </span>
                </span>
                <div className="flex gap-2">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="p-3 rounded-xl bg-slate-800/50 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-slate-700/50"
                  >
                    <ChevronLeft size={20} />
                  </motion.button>

                  <div className="flex items-center gap-2">
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                      const pageNum = i + 1;
                      return (
                        <motion.button
                          key={pageNum}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`w-10 h-10 rounded-xl text-sm font-black transition-all ${
                            currentPage === pageNum
                              ? "bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-xl shadow-cyan-500/30"
                              : "bg-slate-800/50 hover:bg-slate-700 text-slate-400 border border-slate-700/50"
                          }`}
                        >
                          {pageNum}
                        </motion.button>
                      );
                    })}
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="p-3 rounded-xl bg-slate-800/50 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-slate-700/50"
                  >
                    <ChevronRight size={20} />
                  </motion.button>
                </div>
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>

      {/* Custom Fonts & Keyframes */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&display=swap');
        
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
      `}</style>
    </div>
  );
};

// --- Helper Components ---

const getStatusConfig = (status: string) => {
  switch (status) {
    case "COMPLETED":
      return {
        icon: CheckCircle2,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
        border: "border-emerald-500/30",
        label: "COMPLETED",
      };
    case "PROCESSING":
    case "RUNNING":
      return {
        icon: Loader2,
        color: "text-cyan-400",
        bg: "bg-cyan-500/10",
        border: "border-cyan-500/30",
        label: "PROCESSING",
        spinning: true,
      };
    case "FAILED":
      return {
        icon: AlertCircle,
        color: "text-red-400",
        bg: "bg-red-500/10",
        border: "border-red-500/30",
        label: "FAILED",
      };
    default:
      return {
        icon: Clock,
        color: "text-slate-400",
        bg: "bg-slate-800/10",
        border: "border-slate-600/30",
        label: "PENDING",
      };
  }
};

const StatCard3D: React.FC<{
  icon: any;
  label: string;
  value: any;
  color: string;
  animated?: boolean;
  delay?: number;
  subtitle?: string;
}> = ({ icon: Icon, label, value, color, animated, delay = 0, subtitle }) => {
  const colors: any = {
    blue: {
      text: "text-blue-400",
      bg: "bg-blue-500/10",
      border: "border-blue-500/30",
      glow: "shadow-blue-500/20",
    },
    green: {
      text: "text-emerald-400",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/30",
      glow: "shadow-emerald-500/20",
    },
    violet: {
      text: "text-violet-400",
      bg: "bg-violet-500/10",
      border: "border-violet-500/30",
      glow: "shadow-violet-500/20",
    },
    red: {
      text: "text-red-400",
      bg: "bg-red-500/10",
      border: "border-red-500/30",
      glow: "shadow-red-500/20",
    },
  };
  const theme = colors[color] || colors.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotateX: -15 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ delay, type: "spring", stiffness: 100 }}
      whileHover={{
        scale: 1.05,
        y: -10,
        boxShadow: `0 20px 40px ${theme.glow}`,
        rotateY: 5,
      }}
      style={{ perspective: 1000 }}
      className={`relative p-6 rounded-2xl border backdrop-blur-xl bg-gradient-to-br from-slate-900/50 to-slate-800/30 ${theme.border} shadow-xl overflow-hidden group`}
    >
      {/* Animated Gradient Background */}
      <div
        className={`absolute inset-0 ${theme.bg} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
      />

      {/* Scan Line Effect */}
      <motion.div
        className={`absolute inset-x-0 h-px ${theme.bg} opacity-50`}
        animate={{ y: ["0%", "100%", "0%"] }}
        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
      />

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <motion.div
            animate={animated ? { scale: [1, 1.2, 1], rotate: [0, 5, 0] } : {}}
            transition={{ duration: 2, repeat: Infinity }}
            className={`p-3 rounded-xl ${theme.bg} border ${theme.border}`}
          >
            <Icon
              className={`${theme.text} ${animated ? "animate-pulse" : ""}`}
              size={24}
            />
          </motion.div>
          <div
            className={`text-xs font-black ${theme.text} uppercase tracking-wider opacity-50`}
          >
            {label}
          </div>
        </div>

        <div
          className="text-5xl font-black text-white mb-2"
          style={{ fontFamily: '"Orbitron", monospace' }}
        >
          {value}
        </div>

        {subtitle && (
          <div className="text-xs text-slate-500 font-mono">{subtitle}</div>
        )}
      </div>
    </motion.div>
  );
};

export default Dashboard;
