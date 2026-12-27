import React from "react";
import { Play, Pause, SkipBack, SkipForward } from "lucide-react";
import { TimelineEvent } from "../types";

interface TimelineSliderProps {
  currentFrame: number;
  totalFrames: number;
  isPlaying: boolean;
  events?: TimelineEvent[]; // optional but recommended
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
  const handleFrameChange = (frame: number) => {
    onFrameChange(clamp(frame, 0, totalFrames - 1));
  };

  return (
    <div className="absolute bottom-0 left-0 w-full bg-slate-900/90 border-t border-slate-700 p-4 backdrop-blur-sm z-10">
      <div className="flex items-center gap-4 max-w-6xl mx-auto">

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleFrameChange(0)}
            aria-label="Go to first frame"
            title="Go to first frame"
            className="p-2 hover:bg-slate-700 rounded text-slate-300 transition-colors"
          >
            <SkipBack size={16} />
          </button>

          <button
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause playback" : "Play playback"}
            title={isPlaying ? "Pause playback" : "Play playback"}
            className="p-2 bg-blue-600 hover:bg-blue-500 rounded text-white transition-colors"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>

          <button
            onClick={() => handleFrameChange(totalFrames - 1)}
            aria-label="Go to last frame"
            title="Go to last frame"
            className="p-2 hover:bg-slate-700 rounded text-slate-300 transition-colors"
          >
            <SkipForward size={16} />
          </button>
        </div>

        {/* Time Display */}
        <div className="w-28 text-center font-mono text-sm text-slate-300">
          Frame {currentFrame.toString().padStart(4, "0")}
        </div>

        {/* Slider */}
        <div className="relative flex-1">
          {/* Event Markers */}
          {events.map((e, i) => (
            <div
              key={`${e.trajectory}-${e.time}-${i}`}
              className={`absolute top-1/2 -translate-y-1/2 w-1 h-3 rounded
                ${e.type === "enter" ? "bg-green-400" : ""}
                ${e.type === "move" ? "bg-indigo-400" : ""}
                ${e.type === "exit" ? "bg-red-400" : ""}
              `}
              style={{
                left: `${(e.time / Math.max(1, totalFrames - 1)) * 100}%`,
              }}
              title={`${e.type} @ frame ${e.time}`}
            />
          ))}

          <input
            type="range"
            min={0}
            max={totalFrames - 1}
            value={currentFrame}
            onChange={(e) => handleFrameChange(parseInt(e.target.value, 10))}
            onMouseDown={() => isPlaying && onTogglePlay()} // stop playback on scrub
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400"
          />
        </div>
      </div>
    </div>
  );
};

export default TimelineSlider;
