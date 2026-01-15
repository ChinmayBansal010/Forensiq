import React, { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  UploadCloud,
  FileVideo,
  Plus,
  Clock,
  ChevronRight,
} from "lucide-react";
import { db, auth } from "../firebase";
import {
  collection,
  doc,
  setDoc,
  serverTimestamp,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";

const API_BASE =
  import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

interface JobMeta {
  job_id: string;
  filename: string;
  status: string;
  stage?: string;
  created_at?: any;
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<JobMeta[]>([]);

  /* ✅ favicon (safe) */
    useEffect(() => {
      let link =
        document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
  
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
  
      link.type = "image/jpeg";
      link.href = "/favicon1.jpeg";
    }, []);

  /* ---------------- Fetch Jobs ---------------- */
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const q = query(
      collection(db, "users", user.uid, "jobs"),
      orderBy("created_at", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setJobs(snapshot.docs.map((doc) => doc.data() as JobMeta));
    });

    return () => unsubscribe();
  }, []);

  /* ---------------- Upload ---------------- */
  const uploadVideo = async (file: File) => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Not authenticated");

    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });

    const text = await res.text();
    if (!res.ok) throw new Error(text);

    return JSON.parse(text);
  };

  const handleFile = async (file: File) => {
    try {
      setUploading(true);
      setError(null);

      const result = await uploadVideo(file);
      const user = auth.currentUser;

      if (user) {
        await setDoc(
          doc(collection(db, "users", user.uid, "jobs"), result.job_id),
          {
            job_id: result.job_id,
            filename: file.name,
            status: "PROCESSING",
            created_at: serverTimestamp(),
          }
        );
      }

      navigate(`/processing/${result.job_id}`);
    } catch (err) {
      console.error(err);
      setError("Failed to upload video. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  /* ---------------- Handlers ---------------- */
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) handleFile(e.target.files[0]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!uploading && e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  /* ---------------- Render ---------------- */
  return (
    <div className="min-h-screen bg-[#0f172a] pt-20 px-6 overflow-x-hidden">
      <div className="max-w-6xl mx-auto">

        {/* HEADER */}
        <header className="mb-10 flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-white">Dashboard</h1>
            <p className="text-slate-400 mt-1">
              Manage your reconstruction projects
            </p>
          </div>

          <button
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 font-medium
              transition-all duration-300
              ${
                uploading
                  ? "bg-slate-700 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-500 hover:shadow-[0_0_25px_rgba(59,130,246,0.9)]"
              }`}
          >
            <Plus size={18} />
            New Project
          </button>
        </header>

        {/* UPLOAD AREA */}
        <div
          className={`
            border-2 border-dashed rounded-2xl p-12 text-center mb-12
            transition-all duration-300
            ${uploading ? "opacity-60" : "cursor-pointer"}
            ${
              isDragging
                ? "border-blue-500 bg-blue-900/10 shadow-[0_0_30px_rgba(59,130,246,0.8)]"
                : "border-slate-700 bg-slate-900/50 hover:border-slate-500 hover:shadow-[0_0_25px_rgba(99,102,241,0.4)]"
            }
          `}
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="video/*"
            onChange={handleFileChange}
            disabled={uploading}
          />

          <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-400
            hover:shadow-[0_0_20px_rgba(59,130,246,0.8)] transition">
            <UploadCloud size={32} />
          </div>

          <h3 className="text-xl font-semibold text-white mb-2">
            Upload Video for Reconstruction
          </h3>

          <p className="text-slate-400 max-w-md mx-auto">
            Drag and drop your video file here, or click to browse.
          </p>

          {uploading && (
            <p className="mt-4 text-blue-400 font-medium">
              Uploading and starting reconstruction…
            </p>
          )}

          {error && (
            <p className="mt-4 text-red-400 font-medium">{error}</p>
          )}
        </div>

        {/* RECENT PROJECTS */}
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <Clock size={20} className="text-slate-400" />
          Recent Projects
        </h2>

        <div className="grid gap-4">
          {jobs.length === 0 && (
            <p className="text-slate-500 text-sm">No projects yet</p>
          )}

          {jobs.map((job) => (
            <div
              key={job.job_id}
              onClick={() => {
                if (job.status === "COMPLETED") {
                  navigate(`/viewer/${job.job_id}`);
                }
              }}
              className={`group bg-slate-900 border border-slate-800 p-4 rounded-xl
                flex items-center justify-between transition-all duration-300
                ${
                  job.status === "COMPLETED"
                    ? "cursor-pointer hover:border-blue-500 hover:shadow-[0_0_25px_rgba(59,130,246,0.5)]"
                    : "opacity-50 cursor-not-allowed"
                }
              `}
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-indigo-900/30 rounded-lg flex items-center justify-center text-indigo-400
                  group-hover:shadow-[0_0_20px_rgba(99,102,241,0.8)] transition">
                  <FileVideo size={24} />
                </div>
                <div>
                  <h4 className="text-white font-medium group-hover:text-blue-400 transition-colors">
                    {job.filename}
                  </h4>
                  <div className="text-xs text-slate-500 mt-1">
                    Status: <span className="text-blue-400">{job.status}</span>
                    {job.stage && (
                      <>
                        {" • "}
                        <span className="text-violet-400">
                          {job.stage.replace("_", " ")}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <ChevronRight
                size={20}
                className="text-slate-500 group-hover:translate-x-1 transition-transform"
              />
            </div>
          ))}
        </div>
      </div>

      {/* FOOTER */}
      <footer className="mt-24 border-t border-slate-800 py-8 text-center text-slate-500 text-sm">
        © 2026 ForensiQ. All rights reserved.
      </footer>
    </div>
  );
};

export default Dashboard;
