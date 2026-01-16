import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trajectory } from '../types';
import { Info, Target, Activity, MapPin, Gauge, Clock, X } from 'lucide-react';

interface InfoPanelProps {
  selectedTrajectoryId: string | null;
  trajectories: Trajectory[];
  currentFrame: number;
  onClose?: () => void;
}

const InfoPanel: React.FC<InfoPanelProps> = ({ 
  selectedTrajectoryId, 
  trajectories, 
  currentFrame,
  onClose 
}) => {
  const trajectory = trajectories.find(t => t.id === selectedTrajectoryId);

  return (
    <AnimatePresence>
      {trajectory && (
        <motion.div
          initial={{ opacity: 0, x: -50, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -50, scale: 0.9 }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className="absolute top-4 left-4 w-80 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-blue-900/80 border border-blue-500/30 rounded-2xl shadow-2xl backdrop-blur-xl z-20 overflow-hidden"
        >
          {/* Animated gradient background */}
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 via-transparent to-violet-500/5 opacity-50" />
          
          {/* Close button */}
          {onClose && (
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-3 right-3 z-30 p-1.5 rounded-lg bg-slate-800/50 hover:bg-slate-700/50 border border-slate-600/50 transition-all"
            >
              <X size={16} className="text-slate-400" />
            </motion.button>
          )}

          {/* Header */}
          <div className="relative p-5 border-b border-slate-700/50 bg-gradient-to-r from-blue-500/10 to-violet-500/10">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.1, type: "spring" }}
              className="flex items-center gap-3"
            >
              <div className="p-2.5 bg-blue-500/20 rounded-xl border border-blue-500/30">
                <Info size={20} className="text-blue-400" />
              </div>
              <div>
                <h2 className="font-black text-lg text-white" style={{ fontFamily: '"Space Grotesk", sans-serif' }}>
                  {trajectory.id}
                </h2>
                <p className="text-xs text-slate-400">Trajectory Details</p>
              </div>
            </motion.div>
          </div>

          {/* Content */}
          <div className="relative p-5 space-y-4">
            
            {/* Basic Info Grid */}
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon={<Target size={16} />}
                label="Class"
                value={trajectory.class}
                gradient="from-blue-500/20 to-blue-600/20"
                delay={0.1}
              />
              <StatCard
                icon={<Gauge size={16} />}
                label="Confidence"
                value={`${(trajectory.confidence * 100).toFixed(1)}%`}
                gradient="from-violet-500/20 to-violet-600/20"
                delay={0.15}
              />
            </div>

            {/* Frame Range */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/50"
            >
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-slate-400" />
                <span className="text-xs text-slate-400">Frame Range</span>
              </div>
              <span className="font-mono text-sm font-bold text-white">
                {trajectory.points[0]?.frame} - {trajectory.points[trajectory.points.length - 1]?.frame}
              </span>
            </motion.div>

            {/* Current State */}
            {(() => {
              const currentPoint = trajectory.points.find(p => p.frame === currentFrame);
              
              if (currentPoint) {
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="relative p-4 bg-gradient-to-br from-blue-500/10 to-violet-500/10 rounded-xl border border-blue-500/30 overflow-hidden"
                  >
                    {/* Animated glow */}
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-transparent"
                      animate={{ x: ['-100%', '100%'] }}
                      transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                    />
                    
                    <div className="relative z-10">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="p-1.5 bg-blue-500/20 rounded-lg">
                          <MapPin size={14} className="text-blue-400" />
                        </div>
                        <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                          Current Position (Frame {currentFrame})
                        </span>
                      </div>
                      
                      {/* Coordinates */}
                      <div className="grid grid-cols-3 gap-2 mb-3">
                        {['X', 'Y', 'Z'].map((axis, i) => (
                          <motion.div
                            key={axis}
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.3 + i * 0.05, type: "spring" }}
                            className="p-2 bg-slate-900/80 rounded-lg border border-slate-700/50 text-center"
                          >
                            <span className="block text-[10px] text-slate-500 font-bold mb-1">{axis}</span>
                            <span className="block text-sm font-mono font-bold text-white">
                              {currentPoint.xyz[i].toFixed(2)}
                            </span>
                          </motion.div>
                        ))}
                      </div>
                      
                      {/* Uncertainty */}
                      <div className="flex items-center justify-between p-2 bg-slate-900/50 rounded-lg border border-slate-700/30">
                        <div className="flex items-center gap-2">
                          <Activity size={12} className="text-orange-400" />
                          <span className="text-xs text-slate-400">Uncertainty</span>
                        </div>
                        <span className="text-sm font-mono font-bold text-orange-300">
                          ±{currentPoint.error.toFixed(2)}m
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              } else {
                return (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="p-4 bg-slate-800/30 rounded-xl border border-dashed border-slate-700/50 text-center"
                  >
                    <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-slate-800/50 flex items-center justify-center">
                      <Target size={20} className="text-slate-600" />
                    </div>
                    <p className="text-xs text-slate-500 italic">
                      Object not visible in this frame
                    </p>
                  </motion.div>
                );
              }
            })()}

            {/* Trajectory Stats */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="p-3 bg-slate-800/30 rounded-xl border border-slate-700/30"
            >
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Trajectory Stats
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Points</span>
                  <span className="font-mono font-bold text-white">{trajectory.points.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Duration</span>
                  <span className="font-mono font-bold text-white">
                    {trajectory.points[trajectory.points.length - 1]?.frame - trajectory.points[0]?.frame} frames
                  </span>
                </div>
              </div>
            </motion.div>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// Helper Component
const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  gradient: string;
  delay: number;
}> = ({ icon, label, value, gradient, delay }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.8 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay, type: "spring", stiffness: 200 }}
    className={`p-3 bg-gradient-to-br ${gradient} rounded-xl border border-slate-700/30 backdrop-blur-sm`}
  >
    <div className="flex items-center gap-2 mb-1">
      <div className="text-slate-300">{icon}</div>
      <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">{label}</span>
    </div>
    <p className="font-mono font-bold text-base text-white truncate">{value}</p>
  </motion.div>
);

export default InfoPanel;