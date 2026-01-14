import React, { useState, useEffect, useCallback } from "react";
import SceneViewer from "./SceneViewer";
import TimelineSlider from "./TimelineSlider";
import EventList from "./EventList";
import InfoPanel from "./InfoPanel";
import { SceneData, Trajectory, TimelineEvent } from "../types";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";

interface ProjectViewerProps {
  jobId: string;
  onBack: () => void;
}

const API_BASE =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

const ProjectViewer: React.FC<ProjectViewerProps> = ({ jobId, onBack }) => {
  // ---------------------------
  // Data State
  // ---------------------------
  const [sceneData, setSceneData] = useState<SceneData | null>(null);
  const [trajectories, setTrajectories] = useState<Trajectory[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ---------------------------
  // Playback State
  // ---------------------------
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // ---------------------------
  // Interaction
  // ---------------------------
  const [selectedTrajectoryId, setSelectedTrajectoryId] =
    useState<string | null>(null);

  // ---------------------------
  // Load results
  // ---------------------------
  useEffect(() => {
    let cancelled = false;

    const loadResults = async () => {
      try {
        setLoading(true);
        setError(null);
        setIsPlaying(false);
        setCurrentFrame(0);
        setSelectedTrajectoryId(null);

        const res = await fetch(`${API_BASE}/results/${jobId}`);
        if (!res.ok) {
          throw new Error("Failed to load reconstruction results");
        }

        const data = await res.json();
        if (cancelled) return;

        const frames = data.scene?.frames ?? [];

        setSceneData(data.scene);
        setTrajectories(data.trajectories ?? []);
        setTimelineEvents(data.timeline ?? []);
        setTotalFrames(frames.length);
        setLoading(false);
      } catch (e) {
        if (cancelled) return;
        const message =
          e instanceof Error ? e.message : "Unknown error occurred";
        setError(message);
        setLoading(false);
      }
    };

    loadResults();

    return () => {
      cancelled = true;
    };
  }, [jobId]);

  // ---------------------------
  // Playback loop
  // ---------------------------
  useEffect(() => {
    if (!isPlaying || totalFrames <= 1) return;

    const intervalId = window.setInterval(() => {
      setCurrentFrame((prev) =>
        prev >= totalFrames - 1 ? 0 : prev + 1
      );
    }, 100);

    return () => clearInterval(intervalId);
  }, [isPlaying, totalFrames]);

  // ---------------------------
  // Handlers
  // ---------------------------
  const handleTogglePlay = useCallback(() => {
    if (totalFrames > 1) {
      setIsPlaying((p) => !p);
    }
  }, [totalFrames]);

  const handleFrameChange = useCallback((frame: number) => {
    setCurrentFrame(frame);
    setIsPlaying(false);
  }, []);

  const handleEventClick = useCallback(
    (frame: number, trajectoryId: string) => {
      setCurrentFrame(frame);
      setSelectedTrajectoryId(trajectoryId);
      setIsPlaying(false);
    },
    []
  );

  // ---------------------------
  // Loading UI
  // ---------------------------
  if (loading) {
    return (
      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-white">
        <Loader2 className="animate-spin mb-4" size={48} />
        <h2 className="text-xl font-semibold">
          Loading Reconstruction Results…
        </h2>
      </div>
    );
  }

  // ---------------------------
  // Error UI
  // ---------------------------
  if (error || !sceneData || totalFrames === 0) {
    return (
      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-red-400">
        <AlertCircle size={48} className="mb-4" />
        <h2 className="text-xl font-bold">Failed to Load Project</h2>
        <p className="mt-2 text-sm text-center max-w-md">
          {error || "No frames available for this reconstruction."}
        </p>
        <button
          onClick={onBack}
          className="mt-6 px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-white"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  // ---------------------------
  // Main View
  // ---------------------------
  return (
    <div className="relative w-full h-screen overflow-hidden bg-black pt-16">
      {/* Back Button */}
      <button
        onClick={onBack}
        className="absolute top-20 left-4 z-30 bg-slate-900/80 p-2 rounded-full text-white hover:bg-slate-800 border border-slate-700 backdrop-blur"
      >
        <ArrowLeft size={20} />
      </button>

      {/* Scene */}
      <div className="flex h-full">
        <div className="flex-1 relative">
          <SceneViewer
            sceneData={sceneData}
            trajectories={trajectories}
            currentFrame={currentFrame}
            selectedTrajectoryId={selectedTrajectoryId}
          />

          <InfoPanel
            selectedTrajectoryId={selectedTrajectoryId}
            trajectories={trajectories}
            currentFrame={currentFrame}
          />
        </div>

        {/* Timeline Events */}
        <div className="w-80 h-full relative z-20">
          <EventList
            events={timelineEvents}
            currentFrame={currentFrame}
            onEventClick={handleEventClick}
          />
        </div>
      </div>
      {/* Playback */}
      <div className="absolute bottom-0 left-0 right-80 z-30">
        <TimelineSlider
          currentFrame={currentFrame}
          totalFrames={totalFrames}
          isPlaying={isPlaying}
          onFrameChange={handleFrameChange}
          onTogglePlay={handleTogglePlay}
        />
      </div>
    </div>
  );
};

export default ProjectViewer;
