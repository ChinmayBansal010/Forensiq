import React, { useState, useEffect, useCallback } from 'react';
import SceneViewer from './SceneViewer';
import TimelineSlider from './TimelineSlider';
import EventList from './EventList';
import InfoPanel from './InfoPanel';
import { loadData } from '../services/dataService';
import { SceneData, Trajectory, TimelineEvent } from '../types';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';

interface ProjectViewerProps {
  onBack: () => void;
}

const ProjectViewer: React.FC<ProjectViewerProps> = ({ onBack }) => {
  // Data State
  const [sceneData, setSceneData] = useState<SceneData | null>(null);
  const [trajectories, setTrajectories] = useState<Trajectory[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Playback State
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(100); 
  const [isPlaying, setIsPlaying] = useState(false);

  // Interactive State
  const [selectedTrajectoryId, setSelectedTrajectoryId] = useState<string | null>(null);

  // Load Data
  useEffect(() => {
    loadData()
      .then(({ scene, trajectories, timeline }) => {
        setSceneData(scene);
        setTrajectories(trajectories);
        setTimelineEvents(timeline);
        setTotalFrames(scene.frames.length);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  // Playback Loop
  useEffect(() => {
    let interval: number;
    if (isPlaying) {
      interval = window.setInterval(() => {
        setCurrentFrame((prev) => {
          if (prev >= totalFrames - 1) {
            return 0; // Loop
          }
          return prev + 1;
        });
      }, 100); // 10fps playback approximation
    }
    return () => clearInterval(interval);
  }, [isPlaying, totalFrames]);

  // Handlers
  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleFrameChange = useCallback((frame: number) => {
    setCurrentFrame(frame);
    setIsPlaying(false); // Stop playing when scrubbing
  }, []);

  const handleEventClick = useCallback((time: number, trajectoryId: string) => {
    setCurrentFrame(time);
    setSelectedTrajectoryId(trajectoryId);
    setIsPlaying(false);
  }, []);

  if (loading) {
    return (
      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-white">
        <Loader2 className="animate-spin mb-4" size={48} />
        <h2 className="text-xl font-semibold">Loading Reconstruction Data...</h2>
      </div>
    );
  }

  if (error || !sceneData) {
    return (
      <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center text-red-400">
        <AlertCircle size={48} className="mb-4" />
        <h2 className="text-xl font-bold">Error Loading Data</h2>
        <p className="mt-2">{error || "Unknown error occurred"}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen overflow-hidden flex bg-black pt-16"> 
      {/* pt-16 accounts for Navbar */}
      
      {/* Back Button Overlay */}
      <button 
        onClick={onBack}
        className="absolute top-20 left-4 z-30 bg-slate-900/80 p-2 rounded-full text-white hover:bg-slate-800 border border-slate-700 backdrop-blur"
      >
        <ArrowLeft size={20} />
      </button>

      {/* Main 3D Viewport */}
      <div className="flex-1 relative">
        <SceneViewer 
          sceneData={sceneData}
          trajectories={trajectories}
          currentFrame={currentFrame}
          selectedTrajectoryId={selectedTrajectoryId}
        />
        
        {/* Overlays */}
        <InfoPanel 
          selectedTrajectoryId={selectedTrajectoryId} 
          trajectories={trajectories} 
          currentFrame={currentFrame}
        />
      </div>

      {/* Sidebar - fixed width */}
      <div className="w-80 h-full relative z-20 pt-16 lg:pt-0"> {/* Adjust for navbar overlap in sidebar */}
         <EventList 
            events={timelineEvents} 
            currentFrame={currentFrame} 
            onEventClick={handleEventClick} 
         />
      </div>

      {/* Bottom Timeline */}
      <TimelineSlider 
        currentFrame={currentFrame} 
        totalFrames={totalFrames} 
        isPlaying={isPlaying} 
        onFrameChange={handleFrameChange}
        onTogglePlay={handleTogglePlay}
      />
    </div>
  );
};

export default ProjectViewer;