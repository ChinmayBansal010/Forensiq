import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import SceneViewer from "./SceneViewer";
import TimelineSlider from "./TimelineSlider";
import EventList from "./EventList";
import InfoPanel from "./InfoPanel";
import { SceneData, Trajectory, TimelineEvent } from "../types";
import { AlertCircle, ArrowLeft, Info, Eye, EyeOff, Layers } from "lucide-react";

interface ProjectViewerProps {
  jobId: string;
  onBack: () => void;
  onDepthClick: () => void;
}

const API_BASE = (import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000").replace(/\\/$/, "");

const ProjectViewer: React.FC<ProjectViewerProps> = ({ jobId, onBack, onDepthClick }) => {
  // Data State
  const [sceneData, setSceneData] = useState<SceneData | null>(null);
  const [trajectories, setTrajectories] = useState<Trajectory[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Playback State
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // UI State
  const [selectedTrajectoryId, setSelectedTrajectoryId] = useState<string | null>(null);
  const [showEventList, setShowEventList] = useState(true);
  const [showInfoPanel, setShowInfoPanel] = useState(true);

  // Load results
  useEffect(() => {
    let cancelled = false;

    const loadResults = async () => {
      try {
        setLoading(true);
        setError(null);
        setIsPlaying(false);
        setCurrentFrame(0);
        setSelectedTrajectoryId(null);

        const controller = new AbortController();
        let timeoutId: number | undefined;

        const timeout = new Promise<never>((_, reject) => {
          timeoutId = window.setTimeout(() => {
            controller.abort();
            reject(
              new Error(
                `Request timed out after 12 seconds: GET ${API_BASE}/results/${jobId}. Check that the backend is running and VITE_API_BASE points to it.`,
              ),
            );
          }, 12000);
        });

        try {
          const request = (async () => {
            const response = await fetch(`${API_BASE}/results/${jobId}`, {
              signal: controller.signal,
              headers: { Accept: "application/json" },
            });

            if (!response.ok) {
              const detail = await response.text().catch(() => "");
              throw new Error(
                `Backend returned HTTP ${response.status} for /results/${jobId}${detail ? `: ${detail.slice(0, 300)}` : ""}`,
              );
            }

            const data = await response.json();
            if (!data.scene || !Array.isArray(data.scene.frames) || data.scene.frames.length === 0) {
              throw new Error(
                "The backend response contains no reconstruction frames. Confirm that the job completed and results/scene.json contains frames.",
              );
            }
            return data;
          })();

          const data = await Promise.race([request, timeout]);
          if (cancelled) return;

          setSceneData(data.scene);
          setTrajectories(Array.isArray(data.trajectories) ? data.trajectories : []);
          setTimelineEvents(Array.isArray(data.timeline) ? data.timeline : []);
          setTotalFrames(data.scene.frames.length);
        } finally {
          if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        }
      } catch (e) {
        if (cancelled) return;
        const message =
          e instanceof TypeError
            ? `Cannot connect to the backend at ${API_BASE}. Check the backend process, VITE_API_BASE, and CORS settings. Details: ${e.message}`
            : e instanceof Error
              ? e.message
              : "Unknown error occurred";
        setError(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadResults();
    return () => { cancelled = true; };
  }, [jobId, reloadKey]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || totalFrames <= 1) return;

    const intervalId = window.setInterval(() => {
      setCurrentFrame((prev) => (prev >= totalFrames - 1 ? 0 : prev + 1));
    }, 100);

    return () => clearInterval(intervalId);
  }, [isPlaying, totalFrames]);

  // Handlers
  const handleTogglePlay = useCallback(() => {
    if (totalFrames > 1) setIsPlaying((p) => !p);
  }, [totalFrames]);

  const handleFrameChange = useCallback((frame: number) => {
    setCurrentFrame(frame);
    setIsPlaying(false);
  }, []);

  const handleEventClick = useCallback((frame: number, trajectoryId: string) => {
    setCurrentFrame(frame);
    setSelectedTrajectoryId(trajectoryId);
    setIsPlaying(false);
  }, []);

  // Loading UI
  if (loading) {
    return (
      <div
        className="fixed inset-0 z-[100] flex min-h-screen w-screen flex-col items-center justify-center overflow-hidden bg-[#0b1220] text-white"
        style={{ background: "#0b1220", backgroundImage: "none" }}
      >
        <div
          aria-hidden="true"
          className="mb-5 h-9 w-9 animate-spin rounded-full border-[3px] border-slate-700 border-t-blue-400"
        />
        <h2 className="mb-2 text-xl font-semibold tracking-tight">Loading reconstruction</h2>
        <p className="text-sm text-slate-400">Connecting to reconstruction data...</p>
      </div>
    );
  }

  // Error UI
  if (error || !sceneData || totalFrames === 0) {
    return (
      <div className="w-full h-full min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white p-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring" }}
        >
          <AlertCircle size={64} className="text-red-400 mb-6" />
        </motion.div>
        <h2 className="text-3xl font-black mb-3">Failed to Load Project</h2>
        <p className="text-slate-400 text-center max-w-md mb-6">
          {error || "No frames available for this reconstruction."}
        </p>
        <div className="mb-6 flex flex-wrap justify-center gap-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setSceneData(null);
              setError(null);
              setLoading(true);
              setReloadKey((value) => value + 1);
            }}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg"
          >
            Retry Loading
          </motion.button>
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onBack}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg"
        >
          Back to Dashboard
        </motion.button>
      </div>
    );
  }

  // Main View
  return (
    <div className="relative w-full h-screen overflow-hidden bg-black">
      
      {/* Top Bar */}
      <motion.div
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-slate-900/95 to-slate-900/80 backdrop-blur-xl border-b border-slate-700/50 z-40 flex items-center justify-between px-6"
      >
        <div className="flex items-center gap-4">
          <motion.button
            whileHover={{ scale: 1.05, x: -2 }}
            whileTap={{ scale: 0.95 }}
            onClick={onBack}
            className="p-2 bg-slate-800/50 hover:bg-slate-700/50 rounded-xl border border-slate-700/50 text-white transition-all flex items-center gap-2"
          >
            <ArrowLeft size={20} />
            <span className="text-sm font-bold">Back</span>
          </motion.button>

          <div className="h-8 w-px bg-slate-700/50" />

          <div>
            <h1 className="text-lg font-black text-white" style={{ fontFamily: '"Orbitron", monospace' }}>
              3D Reconstruction Viewer
            </h1>
            <p className="text-xs text-slate-400 font-mono">Job: {jobId}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ViewToggleButton
            active={showInfoPanel}
            onClick={() => setShowInfoPanel(!showInfoPanel)}
            icon={showInfoPanel ? <Eye size={18} /> : <EyeOff size={18} />}
            label="Info Panel"
          />
          <ViewToggleButton
            active={showEventList}
            onClick={() => setShowEventList(!showEventList)}
            icon={<Layers size={18} />}
            label="Events"
          />
        </div>
      </motion.div>

      {/* Main Content */}
      <div className="absolute inset-x-0 top-16 bottom-0 flex min-h-0">
        
        {/* Scene Viewer */}
        <motion.div
          className="relative min-h-0 min-w-0 flex-1"
          animate={{ 
            marginRight: showEventList ? '320px' : '0px'
          }}
          transition={{ type: "spring", damping: 20 }}
        >
          <SceneViewer
            sceneData={sceneData}
            trajectories={trajectories}
            currentFrame={currentFrame}
            selectedTrajectoryId={selectedTrajectoryId}
            onDepthClick={onDepthClick}
          />

          {/* Info Panel Overlay */}
          <AnimatePresence>
            {showInfoPanel && selectedTrajectoryId && (
              <InfoPanel
                selectedTrajectoryId={selectedTrajectoryId}
                trajectories={trajectories}
                currentFrame={currentFrame}
                onClose={() => setSelectedTrajectoryId(null)}
              />
            )}
          </AnimatePresence>

          {/* Frame Counter Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="absolute top-4 right-4 px-4 py-2 bg-slate-900/90 backdrop-blur-xl rounded-xl border border-slate-700/50 shadow-xl"
          >
            <p className="text-xs text-slate-400 mb-1 font-bold">Current Frame</p>
            <p className="text-2xl font-mono font-black text-blue-400">
              {currentFrame.toString().padStart(4, '0')}
            </p>
          </motion.div>
        </motion.div>

        {/* Event List Sidebar */}
        <AnimatePresence>
          {showEventList && (
            <motion.div
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              transition={{ type: "spring", damping: 20 }}
              className="fixed top-16 right-0 h-[calc(100vh-64px)] w-80 z-30"
            >
              <EventList
                events={timelineEvents}
                currentFrame={currentFrame}
                onEventClick={handleEventClick}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Timeline Slider */}
      <div className="absolute bottom-0 left-0 right-0 z-40">
        <TimelineSlider
          currentFrame={currentFrame}
          totalFrames={totalFrames}
          isPlaying={isPlaying}
          events={timelineEvents}
          onFrameChange={handleFrameChange}
          onTogglePlay={handleTogglePlay}
        />
      </div>

      {/* Custom Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700;900&display=swap');
      `}</style>
    </div>
  );
};

// Helper Component
const ViewToggleButton: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <motion.button
    whileHover={{ scale: 1.05 }}
    whileTap={{ scale: 0.95 }}
    onClick={onClick}
    className={`
      px-3 py-2 rounded-xl border transition-all flex items-center gap-2 text-sm font-bold
      ${active 
        ? 'bg-blue-500/20 border-blue-500/50 text-blue-400' 
        : 'bg-slate-800/30 border-slate-700/50 text-slate-400 hover:text-white'
      }
    `}
  >
    {icon}
    <span className="hidden md:inline">{label}</span>
  </motion.button>
);

export default ProjectViewer;