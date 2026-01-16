import React, { useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, Maximize2, Volume2 } from "lucide-react";
import { TimelineEvent } from "../types";

interface TimelineSliderProps {
  currentFrame: number;
  totalFrames: number;
  isPlaying: boolean;
  events?: TimelineEvent[];
  onFrameChange: (frame: number) => void;
  onTogglePlay: () => void;
}

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

const TimelineSlider: React.FC<TimelineSliderProps> = ({
  currentFrame,
  totalFrames,
  isPlaying,
  events = [],
  onFrameChange,
  onTogglePlay,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isHovering, setIsHovering] = useState(false);

  const handleFrameChange = (frame: number) => {
    onFrameChange(clamp(frame, 0, totalFrames - 1));
  };

  const progress = totalFrames > 0 ? (currentFrame / (totalFrames - 1)) * 100 : 0;

  // Format time
  const formatTime = (frame: number) => {
    const seconds = Math.floor(frame / 30); // Assuming 30fps
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", damping: 20 }}
      className="relative w-full bg-gradient-to-t from-slate-950/98 via-slate-900/95 to-slate-900/90 border-t border-slate-700/50 backdrop-blur-xl shadow-2xl z-30"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <div className="px-6 py-4">
        
        {/* Timeline Slider */}
        <div className="mb-4">
          <div className="relative group">
            
            {/* Event Markers Background */}
            <div className="absolute -top-2 left-0 right-0 h-6 pointer-events-none">
              {events.map((e, i) => {
                const position = totalFrames > 0 ? (e.time / (totalFrames - 1)) * 100 : 0;
                const eventColor = 
                  e.type === "enter" ? "bg-green-400" :
                  e.type === "exit" ? "bg-red-400" :
                  "bg-indigo-400";
                
                return (
                  <motion.div
                    key={`${e.trajectory}-${e.time}-${i}`}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className={`absolute top-1/2 -translate-y-1/2 w-1 h-4 rounded-full ${eventColor} shadow-lg transition-all
                      ${isHovering ? 'scale-125' : ''}`}
                    style={{ left: `${position}%` }}
                    title={`${e.type} @ frame ${e.time}`}
                  />
                );
              })}
            </div>

            {/* Track Background */}
            <div className="relative h-2 bg-slate-800/80 rounded-full overflow-hidden border border-slate-700/50">
              {/* Progress Fill */}
              <motion.div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 via-blue-400 to-violet-500 rounded-full"
                style={{ width: `${progress}%` }}
                transition={{ duration: 0.1 }}
              >
                {/* Shimmer effect */}
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                  animate={{ x: ['-100%', '200%'] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                />
              </motion.div>

              {/* Slider Input */}
              <input
                type="range"
                min={0}
                max={totalFrames - 1}
                value={currentFrame}
                onChange={(e) => handleFrameChange(parseInt(e.target.value, 10))}
                onMouseDown={() => {
                  setIsDragging(true);
                  if (isPlaying) onTogglePlay();
                }}
                onMouseUp={() => setIsDragging(false)}
                onTouchStart={() => setIsDragging(true)}
                onTouchEnd={() => setIsDragging(false)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              />

              {/* Playhead */}
              <motion.div
                className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-xl border-2 border-blue-500 z-20 pointer-events-none"
                style={{ left: `${progress}%`, x: '-50%' }}
                animate={{ 
                  scale: isDragging ? 1.3 : 1,
                  boxShadow: isDragging 
                    ? '0 0 20px rgba(59, 130, 246, 0.8)' 
                    : '0 0 10px rgba(59, 130, 246, 0.5)'
                }}
              />
            </div>

            {/* Hover tooltip */}
            <AnimatePresence>
              {isHovering && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute -top-12 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-900/95 border border-slate-700/50 rounded-lg backdrop-blur-sm"
                >
                  <p className="text-xs font-mono text-white whitespace-nowrap">
                    Frame {currentFrame} • {formatTime(currentFrame)}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Controls Row */}
        <div className="flex items-center justify-between gap-4">
          
          {/* Left: Playback Controls */}
          <div className="flex items-center gap-2">
            <ControlButton
              onClick={() => handleFrameChange(0)}
              icon={<SkipBack size={18} />}
              tooltip="First Frame"
            />

            <motion.button
              onClick={onTogglePlay}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 rounded-xl text-white transition-all shadow-lg shadow-blue-500/30"
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
            </motion.button>

            <ControlButton
              onClick={() => handleFrameChange(totalFrames - 1)}
              icon={<SkipForward size={18} />}
              tooltip="Last Frame"
            />
          </div>

          {/* Center: Time Display */}
          <div className="flex-1 flex items-center justify-center">
            <div className="px-4 py-2 bg-slate-800/50 rounded-xl border border-slate-700/50 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="text-center">
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Frame</p>
                  <p className="text-lg font-mono font-black text-white">
                    {currentFrame.toString().padStart(4, "0")}
                  </p>
                </div>
                <div className="w-px h-8 bg-slate-700/50" />
                <div className="text-center">
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Total</p>
                  <p className="text-lg font-mono font-black text-slate-400">
                    {(totalFrames - 1).toString().padStart(4, "0")}
                  </p>
                </div>
                <div className="w-px h-8 bg-slate-700/50" />
                <div className="text-center">
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Time</p>
                  <p className="text-lg font-mono font-black text-blue-400">
                    {formatTime(currentFrame)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Additional Controls */}
          <div className="flex items-center gap-2">
            <ControlButton
              onClick={() => {}}
              icon={<Volume2 size={18} />}
              tooltip="Volume"
              disabled
            />
            <ControlButton
              onClick={() => {}}
              icon={<Maximize2 size={18} />}
              tooltip="Fullscreen"
              disabled
            />
          </div>

        </div>

        {/* Status Indicator */}
        <div className="mt-3 flex items-center justify-center gap-2">
          <motion.div
            className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-green-400' : 'bg-slate-600'}`}
            animate={isPlaying ? { scale: [1, 1.2, 1] } : {}}
            transition={{ duration: 1, repeat: Infinity }}
          />
          <span className="text-xs font-mono text-slate-500">
            {isPlaying ? 'Playing' : 'Paused'} • {events.length} events detected
          </span>
        </div>

      </div>

      <style>{`
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
        }
        
        input[type="range"]::-moz-range-thumb {
          appearance: none;
        }
      `}</style>
    </motion.div>
  );
};

// Helper Component
const ControlButton: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  tooltip?: string;
  disabled?: boolean;
}> = ({ onClick, icon, tooltip, disabled }) => (
  <motion.button
    onClick={onClick}
    disabled={disabled}
    whileHover={{ scale: disabled ? 1 : 1.05 }}
    whileTap={{ scale: disabled ? 1 : 0.95 }}
    className={`p-2.5 rounded-xl transition-all ${
      disabled 
        ? 'bg-slate-800/30 text-slate-700 cursor-not-allowed'
        : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 hover:text-white border border-slate-700/50'
    }`}
    title={tooltip}
  >
    {icon}
  </motion.button>
);

export default TimelineSlider;