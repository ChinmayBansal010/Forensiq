import React from 'react';
import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';

interface TimelineSliderProps {
  currentFrame: number;
  totalFrames: number;
  isPlaying: boolean;
  onFrameChange: (frame: number) => void;
  onTogglePlay: () => void;
}

const TimelineSlider: React.FC<TimelineSliderProps> = ({
  currentFrame,
  totalFrames,
  isPlaying,
  onFrameChange,
  onTogglePlay,
}) => {
  return (
    <div className="absolute bottom-0 left-0 w-full bg-slate-900/90 border-t border-slate-700 p-4 backdrop-blur-sm z-10">
      <div className="flex items-center gap-4 max-w-6xl mx-auto">
        
        {/* Controls */}
        <div className="flex items-center gap-2">
          <button 
            onClick={() => onFrameChange(0)}
            className="p-2 hover:bg-slate-700 rounded text-slate-300 transition-colors"
          >
            <SkipBack size={16} />
          </button>
          
          <button 
            onClick={onTogglePlay}
            className="p-2 bg-blue-600 hover:bg-blue-500 rounded text-white transition-colors"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>

          <button 
             onClick={() => onFrameChange(totalFrames - 1)}
             className="p-2 hover:bg-slate-700 rounded text-slate-300 transition-colors"
          >
            <SkipForward size={16} />
          </button>
        </div>

        {/* Time Display */}
        <div className="w-24 text-center font-mono text-sm text-slate-300">
          Frame {currentFrame.toString().padStart(4, '0')}
        </div>

        {/* Slider */}
        <div className="flex-1 flex items-center">
          <input
            type="range"
            min={0}
            max={totalFrames - 1}
            value={currentFrame}
            onChange={(e) => onFrameChange(parseInt(e.target.value, 10))}
            className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400"
          />
        </div>
      </div>
    </div>
  );
};

export default TimelineSlider;