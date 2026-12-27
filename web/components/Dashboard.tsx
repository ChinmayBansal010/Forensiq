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
      setError(err instanceof Error ? err.message : "We couldn't upload the video.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (jobId: string) => {
    if (!confirm("Delete this reconstruction? This can't be undone."))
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
    <div className="min-h-screen bg-[#080d18] text-[#e8efff] relative overflow-hidden">
      {/* Cyberpunk Grid Background */}
      <div className="fixed inset-0 pointer-events-none">
      </div>

      {/* Main workspace */}
      <div className="fixed inset-0 pointer-events-none opacity-5">
        <motion.div
          className="absolute inset-0 bg-gradient-to-b from-transparent via-blue-500 to-transparent h-px"
          animate={{ y: ["0%", "100%"] }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <div className="relative z-10 max-w-[1600px] mx-auto px-6 sm:px-8 pt-32 pb-16">
        {/* Header Section - More Spacing */}
        <motion.div
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="flex-1">
<p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#8fa3c2]">Workspace</p>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">Your reconstructions</h1>

              <p className="text-[#a9b8d2] text-lg max-w-2xl">
                Upload footage, track processing, and open completed 3D scenes.
              </p>
            </div>

            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 }}
              whileHover={{ backgroundColor: "#2563eb" }}
              whileTap={{ scale: 0.99 }}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="dashboard-primary-action group inline-flex items-center rounded-md border px-6 py-3 text-sm font-semibold tracking-wide text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="relative flex items-center gap-3">
                {uploading ? (
                  <Loader2 className="animate-spin" size={24} />
                ) : (
                  <Plus
                    size={24}
                    className="group-hover:rotate-90 transition-transform duration-300"
                  />
                )}
                <span>New reconstruction</span>
              </div>
            </motion.button>
          </div>
        </motion.div>

        <section className="dashboard-stats mb-8 grid grid-cols-2 gap-4 rounded-lg border border-[#263b5d] bg-[#101a2d]/72 px-5 py-4 md:grid-cols-4">
          <div><p className="text-xs uppercase tracking-wide text-[#8fa3c2]">Total jobs</p><p className="mt-2 text-2xl font-semibold text-white">{jobs.length}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-[#8fa3c2]">Completed</p><p className="mt-2 text-2xl font-semibold text-white">{completedJobs}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-[#8fa3c2]">Processing</p><p className="mt-2 text-2xl font-semibold text-white">{processingJobs}</p></div>
          <div><p className="text-xs uppercase tracking-wide text-[#8fa3c2]">Failed</p><p className="mt-2 text-2xl font-semibold text-white">{failedJobs}</p></div>
        </section>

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
                dashboard-upload-panel relative min-h-[390px] rounded-lg border flex flex-col items-center justify-center text-center p-8 transition-colors overflow-hidden
                ${
                  isDragging
                    ? "border-[#93c5fd] bg-[#17345b]"
                    : "border-dashed border-[#263b5d] bg-[#111d33]/78 hover:border-[#60a5fa] hover:bg-[#1b3152]"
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
                className="mb-6 flex h-14 w-14 items-center justify-center rounded-lg border border-[#3b82f6]/50 bg-[#142b4b]/72"
              >
                <UploadCloud
                  size={27}
                  className="relative z-10 text-[#93c5fd]"
                />
              </motion.div>

              <h2
                className="mb-3 text-2xl font-semibold tracking-tight text-white"
              >
                {uploading ? "Uploading video..." : "Upload a video"}
              </h2>
              <p className="text-[#c3d2ec] mb-2 text-lg">
                Drag a video here, or choose a file.
              </p>
              <p className="text-xs text-[#a9b8d2] mb-6">
                MP4, AVI, or MOV · Up to 500 MB.
              </p>

              {uploading && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="w-full max-w-xs"
                >
                  <div className="relative w-full h-3 bg-[#17243a] rounded-full overflow-hidden border border-[#263b5d]">
                    <motion.div
                      className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#2563eb] via-[#93c5fd] to-[#2563eb] rounded-full"
                      initial={{ width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 3, ease: "easeInOut" }}
                    />
                  </div>
                  <div className="flex items-center justify-center gap-2 mt-4">
                    <div className="w-2 h-2 bg-[#93c5fd] rounded-full animate-ping" />
                    <p className="text-xs text-[#93c5fd] font-bold font-mono">
                      Uploading video...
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
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8fa3c2]"
                  size={20}
                />
                <input
                  type="text"
                  placeholder="Search by filename..."
                  className="dashboard-search-input w-full rounded-md border py-3 pl-11 pr-4 text-sm transition-colors focus:outline-none"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#263b5d] bg-[#101a2d]/72 p-1">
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
                      className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all tracking-wider ${
                        statusFilter === status
                          ? "bg-[#2563eb] text-white"
                          : "text-[#c3d2ec] hover:text-white hover:bg-[#1b3152]"
                      }`}
                    >
                      {status === "ALL" ? "All" : status.charAt(0) + status.slice(1).toLowerCase()}
                    </motion.button>
                  )
                )}
              </div>
            </div>

            {/* List Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 text-xs font-semibold text-[#8fa3c2] tracking-widest bg-[#15233b]/72 rounded-t-lg border border-b-0 border-[#263b5d]">
              <div className="col-span-6">Filename</div>
              <div className="col-span-3">Status</div>
              <div className="col-span-3 text-right">Created</div>
            </div>

            {/* List Items */}
            <div className="space-y-3 flex-1 bg-[#0e192a]/65 backdrop-blur-xl border border-t-0 border-[#263b5d]/80 rounded-b-lg p-3 min-h-[500px]">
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
                      className="inline-flex items-center justify-center w-24 h-24 mb-6 rounded-full bg-[#14243d]/68 border-[#263b5d] border-2 border-[#263b5d]"
                    >
                      <Database size={40} className="text-[#8fa3c2]" />
                    </motion.div>
                    <h3
                      className="text-2xl font-black text-[#8fa3c2] mb-2"
                      style={{ fontFamily: '"Orbitron", monospace' }}
                    >
                      {jobs.length === 0 ? "No reconstructions yet" : "No matching reconstructions"}
                    </h3>
                    <p className="text-[#8fa3c2] text-sm">
                      {jobs.length === 0 ? "Upload a video to create your first reconstruction." : "Try a different filename or status filter."}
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
                            ? "bg-[#1b3b69] border-2 border-blue-400/70"
                            : "bg-[#14243d]/68 border border-[#2d4268] hover:border-[#60a5fa]/70 hover:bg-[#1a3155]"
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
                            <p className="font-semibold text-white truncate group-hover:text-[#93c5fd] transition-colors text-base">
                              {job.filename}
                            </p>
                            <p className="text-xs text-[#8fa3c2] mt-1 font-mono">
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
                          <span className="text-xs text-[#8fa3c2] font-mono hidden lg:block">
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
                              aria-label="Open reconstruction"
                              title="Open reconstruction"
                              className="p-2.5 rounded-lg bg-[#1d3b66] text-[#93c5fd] hover:bg-[#2563eb] hover:text-white transition-colors border border-[#3b82f6]"
                            >
                              <Play size={16} aria-hidden="true" />
                            </motion.button>
                          )}

                          <motion.button
                            whileHover={{ scale: 1.15, rotate: -5 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(job.job_id);
                            }}
                            aria-label="Delete reconstruction"
                            title="Delete reconstruction"
                            className="p-2.5 rounded-lg bg-[#3a202b] text-rose-300 hover:bg-rose-600 hover:text-white transition-colors border border-[#74404d]"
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
                className="flex items-center justify-between mt-6 pt-6 border-t border-[#263b5d]"
              >
                <span className="text-sm text-[#8fa3c2] font-mono">
                  Page{" "}
                  <span className="text-[#93c5fd] font-bold">{currentPage}</span>{" "}
                  of{" "}
                  <span className="text-[#93c5fd] font-bold">{totalPages}</span>
                  {" • "}
                  Showing{" "}
                  <span className="text-[#93c5fd] font-bold">
                    {currentJobs.length}
                  </span>{" "}
                  of{" "}
                  <span className="text-[#93c5fd] font-bold">
                    {filteredJobs.length}
                  </span>
                </span>
                <div className="flex gap-2">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    title="Previous page"
                    onClick={() => setCurrentPage((p) => p - 1)}
                    className="p-3 rounded-lg bg-[#15233b]/72 hover:bg-[#20385f] disabled:opacity-30 disabled:cursor-not-allowed transition-colors border border-[#263b5d]"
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
                              ? "bg-[#2563eb] text-white"
                              : "bg-[#15233b]/72 hover:bg-[#20385f] text-[#c3d2ec] border border-[#263b5d]"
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
                    aria-label="Next page"
                    title="Next page"
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="p-3 rounded-xl bg-[#17243a] hover:bg-[#20385f] disabled:opacity-30 disabled:cursor-not-allowed transition-all border border-[#263b5d]"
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
        color: "text-blue-300",
        bg: "bg-blue-500/10",
        border: "border-blue-400/30",
        label: "Completed",
      };
    case "PROCESSING":
    case "RUNNING":
      return {
        icon: Loader2,
        color: "text-[#93c5fd]",
        bg: "bg-[#2563eb]/10",
        border: "border-blue-500/30",
        label: "Processing",
        spinning: true,
      };
    case "FAILED":
      return {
        icon: AlertCircle,
        color: "text-red-400",
        bg: "bg-red-500/10",
        border: "border-red-500/30",
        label: "Failed",
      };
    default:
      return {
        icon: Clock,
        color: "text-[#a9b8d2]",
        bg: "bg-[#17243a]/10",
        border: "border-slate-600/30",
        label: "Pending",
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
      text: "text-[#60a5fa]",
      bg: "bg-[#2563eb]/10",
      border: "border-[#3b82f6]/30",
      glow: "shadow-blue-500/20",
    },
    success: {
      text: "text-blue-300",
      bg: "bg-blue-500/10",
      border: "border-blue-400/30",
      glow: "shadow-blue-500/20",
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
            className={`text-xs font-black ${theme.text} tracking-wider opacity-50`}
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
          <div className="text-xs text-[#8fa3c2] font-mono">{subtitle}</div>
        )}
      </div>
    </motion.div>
  );
};

export default Dashboard;
