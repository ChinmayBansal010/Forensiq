import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Loader2, 
  CheckCircle2, 
  Server, 
  AlertTriangle,
  Zap,
  Eye,
  Cpu,
  Box,
  GitBranch,
  Layers,
  Sparkles,
  ArrowRight
} from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, auth } from "../firebase";
import { PIPELINE_STAGES, stageProgress } from "../pipelineStages";

interface ProcessingViewProps {
  jobId: string;
  onComplete: (jobId: string) => void;
}

type JobStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";

// Stage icons mapping
const stageIcons: { [key: string]: React.ElementType } = {
  UPLOAD: Server,
  EXTRACT_FRAMES: Eye,
  SFM: GitBranch,
  GAUSSIAN_SPLATTING: Sparkles,
  DETECTION: Cpu,
  TRAJECTORIES: Zap,
  TIMELINE: Layers,
  COMPLETED: CheckCircle2,
};

const ProcessingView: React.FC<ProcessingViewProps> = ({
  jobId,
  onComplete,
}) => {
  const [status, setStatus] = useState<JobStatus>("PENDING");
  const [stage, setStage] = useState<string>("UPLOAD");
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setError("User not authenticated");
      return;
    }

    const jobRef = doc(db, "users", user.uid, "jobs", jobId);

    const unsubscribe = onSnapshot(
      jobRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setError("Job not found");
          return;
        }

        const data = snapshot.data();

        setStatus(data.status as JobStatus);
        const newStage = data.stage || "UPLOAD";
        
        // Add log entry when stage changes
        if (newStage !== stage) {
          setLogs(prev => [...prev, `✓ Completed: ${stage}`]);
          setStage(newStage);
        }

        if (data.status === "FAILED") {
          setError(data.error || "Processing failed");
        }

        if (data.status === "COMPLETED") {
          setLogs(prev => [...prev, `✓ Reconstruction completed!`]);
          setTimeout(() => onComplete(jobId), 1500);
        }
      },
      () => {
        setError("Failed to subscribe to job updates");
      }
    );

    return () => unsubscribe();
  }, [jobId, onComplete, stage]);

  const progress = stageProgress(stage);

  const allStages = [
    { key: "UPLOAD", label: "Upload" },
    { key: "EXTRACT_FRAMES", label: "Frame Extraction" },
    { key: "SFM", label: "COLMAP Reconstruction" },
    { key: "GAUSSIAN_SPLATTING", label: "Gaussian Splatting" },
    { key: "DETECTION", label: "Object Detection" },
    { key: "TRAJECTORIES", label: "Trajectory Tracking" },
    { key: "TIMELINE", label: "Timeline Generation" },
    { key: "COMPLETED", label: "Completed" },
  ];

  const currentStageIndex = allStages.findIndex(s => s.key === stage);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-950 flex items-center justify-center px-6 py-12 relative overflow-hidden">
      
      {/* Animated Background */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute top-1/4 -left-20 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"
          animate={{
            x: [0, 100, 0],
            y: [0, 50, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute bottom-1/4 -right-20 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl"
          animate={{
            x: [0, -100, 0],
            y: [0, -50, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      <div className="w-full max-w-4xl relative z-10">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <motion.div
            className="inline-flex items-center justify-center w-20 h-20 mb-6 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 shadow-2xl"
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          >
            <Sparkles className="w-10 h-10 text-white" />
          </motion.div>
          
          <h1 className="text-4xl md:text-5xl font-black text-white mb-3 bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-violet-400 to-blue-400" style={{ fontFamily: '"Orbitron", monospace' }}>
            Processing Reconstruction
          </h1>
          <p className="text-slate-400 font-mono text-sm">
            Job ID: <span className="text-blue-400">{jobId}</span>
          </p>
        </motion.div>

        {/* Main Progress Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 mb-6 shadow-2xl"
        >
          
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-bold text-slate-300">Pipeline Progress</span>
              <span className="text-2xl font-black text-blue-400">{progress}%</span>
            </div>

            <div className="relative w-full h-4 bg-slate-800/50 rounded-full overflow-hidden border border-slate-700/50">
              <motion.div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 via-violet-500 to-blue-500 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
              <motion.div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                style={{ width: `${progress}%` }}
                animate={{ x: ['-100%', '200%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
              />
            </div>

            <div className="mt-4 flex items-center gap-2 text-sm">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/30 rounded-full">
                <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse" />
                <span className="text-blue-300 font-mono font-bold">{stage.replace(/_/g, ' ')}</span>
              </div>
            </div>
          </div>

          {/* Stage Timeline */}
          <div className="relative">
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-500/50 via-violet-500/50 to-transparent" />
            
            <div className="space-y-4">
              {allStages.map((stageItem, index) => {
                const StageIcon = stageIcons[stageItem.key] || Box;
                const isCompleted = index < currentStageIndex;
                const isCurrent = index === currentStageIndex;
                const isPending = index > currentStageIndex;

                return (
                  <motion.div
                    key={stageItem.key}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className="relative flex items-center gap-4"
                  >
                    {/* Icon */}
                    <motion.div
                      className={`
                        relative z-10 flex items-center justify-center w-12 h-12 rounded-xl border-2 transition-all
                        ${isCompleted ? 'bg-green-500/20 border-green-500/50 text-green-400' : ''}
                        ${isCurrent ? 'bg-blue-500/20 border-blue-500 text-blue-400 shadow-lg shadow-blue-500/50' : ''}
                        ${isPending ? 'bg-slate-800/50 border-slate-700/50 text-slate-600' : ''}
                      `}
                      animate={isCurrent ? { scale: [1, 1.1, 1] } : {}}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-6 h-6" />
                      ) : (
                        <StageIcon className={`w-6 h-6 ${isCurrent ? 'animate-pulse' : ''}`} />
                      )}
                    </motion.div>

                    {/* Label */}
                    <div className="flex-1">
                      <h3 className={`
                        font-bold text-base
                        ${isCompleted ? 'text-green-400' : ''}
                        ${isCurrent ? 'text-white' : ''}
                        ${isPending ? 'text-slate-600' : ''}
                      `}>
                        {stageItem.label}
                      </h3>
                      {isCurrent && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="text-xs text-slate-400 mt-1 flex items-center gap-2"
                        >
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Processing...
                        </motion.p>
                      )}
                      {isCompleted && (
                        <p className="text-xs text-green-400/60 mt-1">Completed</p>
                      )}
                    </div>

                    {/* Arrow */}
                    {index < allStages.length - 1 && !isPending && (
                      <ArrowRight className={`w-5 h-5 ${isCurrent ? 'text-blue-400' : 'text-green-400/50'}`} />
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>

        </motion.div>

        {/* Error Display */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-red-500/10 backdrop-blur-xl border border-red-500/30 rounded-2xl p-6 mb-6 flex items-start gap-4"
            >
              <AlertTriangle className="w-6 h-6 text-red-400 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="text-red-400 font-bold mb-1">Processing Error</h3>
                <p className="text-red-300/80 text-sm">{error}</p>
                
                {status === "FAILED" && (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={async () => {
                      const token = await auth.currentUser?.getIdToken();
                      await fetch(
                        `${import.meta.env.VITE_API_BASE}/jobs/${jobId}/retry`,
                        {
                          method: "POST",
                          headers: {
                            Authorization: `Bearer ${token}`,
                          },
                        }
                      );
                    }}
                    className="mt-4 px-6 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-red-500/30"
                  >
                    Retry Job
                  </motion.button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Activity Logs */}
        {logs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-slate-900/30 backdrop-blur-xl border border-slate-700/30 rounded-2xl p-6 max-h-48 overflow-y-auto"
          >
            <h3 className="text-slate-400 text-sm font-bold mb-3 flex items-center gap-2">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              Activity Log
            </h3>
            <div className="space-y-2 font-mono text-xs">
              {logs.map((log, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="text-green-400/70"
                >
                  {log}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

      </div>

      {/* Custom Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&display=swap');
      `}</style>
    </div>
  );
};

export default ProcessingView;