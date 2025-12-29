import React from 'react';
import { Trajectory } from '../types';
import { Info, Target, Activity } from 'lucide-react';

interface InfoPanelProps {
  selectedTrajectoryId: string | null;
  trajectories: Trajectory[];
  currentFrame: number;
}

const InfoPanel: React.FC<InfoPanelProps> = ({ selectedTrajectoryId, trajectories, currentFrame }) => {
  if (!selectedTrajectoryId) return null;

  const trajectory = trajectories.find(t => t.id === selectedTrajectoryId);
  if (!trajectory) return null;

  const currentPoint = trajectory.points.find(p => p.frame === currentFrame);
  const startFrame = trajectory.points[0]?.frame;
  const endFrame = trajectory.points[trajectory.points.length - 1]?.frame;

  return (
    <div className="absolute top-4 left-4 w-64 bg-slate-900/95 border border-slate-600 rounded-lg shadow-xl backdrop-blur-md p-4 text-white z-10">
      <div className="flex items-center gap-2 mb-4 border-b border-slate-700 pb-2">
        <Info size={18} className="text-blue-400" />
        <h2 className="font-bold text-lg">{trajectory.id}</h2>
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">Class</span>
          <span className="font-mono">{trajectory.class}</span>
        </div>
        
        <div className="flex justify-between">
          <span className="text-slate-400">Confidence</span>
          <span className="font-mono">{(trajectory.confidence * 100).toFixed(1)}%</span>
        </div>

        <div className="flex justify-between">
          <span className="text-slate-400">Frame Range</span>
          <span className="font-mono">{startFrame} - {endFrame}</span>
        </div>

        {currentPoint ? (
           <div className="mt-4 p-2 bg-slate-800 rounded border border-slate-700">
             <div className="flex items-center gap-2 mb-2 text-xs text-slate-400 uppercase font-bold">
                <Target size={12} />
                Current State (Fr {currentFrame})
             </div>
             <div className="grid grid-cols-3 gap-2 text-xs font-mono mb-2">
                <div className="bg-slate-900 p-1 rounded text-center">
                    <span className="block text-slate-500 text-[10px]">X</span>
                    {currentPoint.xyz[0].toFixed(2)}
                </div>
                <div className="bg-slate-900 p-1 rounded text-center">
                    <span className="block text-slate-500 text-[10px]">Y</span>
                    {currentPoint.xyz[1].toFixed(2)}
                </div>
                <div className="bg-slate-900 p-1 rounded text-center">
                    <span className="block text-slate-500 text-[10px]">Z</span>
                    {currentPoint.xyz[2].toFixed(2)}
                </div>
             </div>
             <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Uncertainty</span>
                <span className="text-red-300 flex items-center gap-1">
                    <Activity size={10} /> ±{currentPoint.error.toFixed(2)}m
                </span>
             </div>
           </div>
        ) : (
            <div className="mt-4 p-2 bg-slate-800/50 rounded text-center text-xs text-slate-500 italic">
                Object not visible in this frame
            </div>
        )}
      </div>
    </div>
  );
};

export default InfoPanel;