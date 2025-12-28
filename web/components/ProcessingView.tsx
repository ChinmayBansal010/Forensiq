import React, { useEffect, useState } from 'react';
import { Loader2, CheckCircle2, Server, Box } from 'lucide-react';

interface ProcessingViewProps {
  onComplete: () => void;
  file: File | null;
}

const ProcessingView: React.FC<ProcessingViewProps> = ({ onComplete, file }) => {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);

  const steps = [
    { label: "Uploading to Secure Cloud...", icon: Server },
    { label: "Extracting Keyframes & Features...", icon: Loader2 },
    { label: "Structure-from-Motion (SfM)...", icon: Box },
    { label: "Generating Trajectories...", icon: CheckCircle2 }
  ];

  useEffect(() => {
    // Simulated backend process
    const duration = 5000; // 5 seconds total simulation
    const intervalTime = 50;
    const stepsCount = steps.length;
    let current = 0;

    const interval = setInterval(() => {
      current += intervalTime;
      const pct = Math.min(100, (current / duration) * 100);
      setProgress(pct);

      // Update steps based on percentage
      if (pct < 25) setStep(0);
      else if (pct < 50) setStep(1);
      else if (pct < 85) setStep(2);
      else setStep(3);

      if (current >= duration) {
        clearInterval(interval);
        setTimeout(onComplete, 500);
      }
    }, intervalTime);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-white mb-2">Processing Footage</h2>
          <p className="text-slate-400">{file ? file.name : 'Unknown File'}</p>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 bg-slate-800 rounded-full mb-8 overflow-hidden">
          <div 
            className="h-full bg-blue-600 transition-all duration-300 ease-out shadow-[0_0_15px_rgba(37,99,235,0.5)]"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Steps */}
        <div className="space-y-4">
          {steps.map((s, idx) => {
            const isActive = idx === step;
            const isCompleted = idx < step;
            const Icon = s.icon;

            return (
              <div 
                key={idx}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-all duration-500
                  ${isActive ? 'bg-blue-900/20 border-blue-500/50 text-white scale-105' : 
                    isCompleted ? 'bg-slate-900/50 border-slate-800 text-green-400 opacity-50' : 
                    'bg-transparent border-transparent text-slate-600 opacity-30'}
                `}
              >
                <div className={`${isActive ? 'animate-spin' : ''}`}>
                  {isCompleted ? <CheckCircle2 size={24} /> : <Icon size={24} />}
                </div>
                <span className="font-medium">{s.label}</span>
                {isActive && <span className="ml-auto text-sm font-mono text-blue-400">{Math.round(progress)}%</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ProcessingView;