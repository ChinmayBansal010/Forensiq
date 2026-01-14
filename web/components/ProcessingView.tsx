import React, { useEffect, useState } from "react";
import { Loader2, CheckCircle2, Server, AlertTriangle } from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { db, auth } from "../firebase";
import { PIPELINE_STAGES, stageProgress } from "../pipelineStages";

interface ProcessingViewProps {
  jobId: string;
  onComplete: (jobId: string) => void;
}

type JobStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";

const ProcessingView: React.FC<ProcessingViewProps> = ({
  jobId,
  onComplete,
}) => {
  const [status, setStatus] = useState<JobStatus>("PENDING");
  const [stage, setStage] = useState<string>("UPLOAD");
  const [error, setError] = useState<string | null>(null);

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
        setStage(data.stage || "UPLOAD");

        if (data.status === "FAILED") {
          setError(data.error || "Processing failed");
        }

        if (data.status === "COMPLETED") {
          setTimeout(() => onComplete(jobId), 500);
        }
      },
      () => {
        setError("Failed to subscribe to job updates");
      }
    );

    return () => unsubscribe();
  }, [jobId, onComplete]);

  const progress = stageProgress(stage);

  return (
    <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-xl">

        {/* Header */}
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-white mb-1">
            Processing Reconstruction
          </h2>
          <p className="text-slate-400 font-mono text-xs">
            Job ID: {jobId}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex justify-between text-xs text-slate-400 mb-1">
            <span>Pipeline Progress</span>
            <span>{progress}%</span>
          </div>

          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-slate-400">
            Current stage:{" "}
            <span className="text-blue-400 font-mono">{stage}</span>
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-900/30 border border-red-500/40 text-red-300 flex gap-3 items-center">
            <AlertTriangle size={20} />
            <span>{error}</span>
          </div>
        )}

        {status === "FAILED" && (
            <button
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
              className="mt-4 w-full bg-red-600 hover:bg-red-500 py-2 rounded-lg"
            >
              Retry Job
            </button>
          )}


        {/* Status Rows */}
        <div className="space-y-3">
          <StatusRow
            active={status === "PENDING"}
            completed={status !== "PENDING"}
            icon={Server}
            label="Job Queued"
          />

          <StatusRow
            active={status === "RUNNING"}
            completed={status === "COMPLETED"}
            icon={Loader2}
            spinning
            label="Processing Pipeline"
          />

          <StatusRow
            active={status === "COMPLETED"}
            completed={status === "COMPLETED"}
            icon={CheckCircle2}
            label="Completed"
          />
        </div>

      </div>
    </div>
  );
};

export default ProcessingView;

/* ---------- Helper ---------- */

interface StatusRowProps {
  label: string;
  icon: React.FC<any>;
  active?: boolean;
  completed?: boolean;
  spinning?: boolean;
}

const StatusRow: React.FC<StatusRowProps> = ({
  label,
  icon: Icon,
  active = false,
  completed = false,
  spinning = false,
}) => (
  <div
    className={`flex items-center gap-4 p-4 rounded-xl border transition-all
      ${
        active
          ? "bg-blue-900/20 border-blue-500/50 text-white"
          : completed
          ? "bg-slate-900/50 border-slate-800 text-green-400"
          : "bg-transparent border-slate-800 text-slate-600 opacity-40"
      }
    `}
  >
    <div className={spinning && active ? "animate-spin" : ""}>
      {completed ? <CheckCircle2 size={24} /> : <Icon size={24} />}
    </div>
    <span className="font-medium">{label}</span>
  </div>
);