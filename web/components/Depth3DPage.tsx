import React, { Suspense, useCallback, useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import * as THREE from "three";
import { ArrowLeft, CheckCircle2, Loader2, Play, AlertCircle } from "lucide-react";
import { authenticatedFetch, fetchAuthenticatedBlob } from "../services/api";

type DepthStatus = {
  status: "NOT_BUILT" | "RUNNING" | "COMPLETED" | "FAILED";
  error?: string;
  point_cloud?: string;
  images_processed?: number;
  point_count?: number;
  duration_seconds?: number;
};

const DepthCloud = ({
  url,
  onLoadError,
}: {
  url: string;
  onLoadError: (message: string) => void;
}) => {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const { camera } = useThree();
  const controls = useThree((state) => state.controls);

  useEffect(() => {
    let active = true;
    let loadedGeometry: THREE.BufferGeometry | null = null;

    const loadGeometry = async () => {
      try {
        const blob = await fetchAuthenticatedBlob(url);
        const buffer = await blob.arrayBuffer();
        const parsedGeometry = new PLYLoader().parse(buffer);
        loadedGeometry = parsedGeometry;

        if (active) {
          setGeometry(parsedGeometry);
        } else {
          parsedGeometry.dispose();
        }
      } catch (loadError) {
        if (active) {
          onLoadError(
            loadError instanceof Error ? loadError.message : "The depth map could not be loaded.",
          );
        }
      }
    };

    void loadGeometry();

    return () => {
      active = false;
      loadedGeometry?.dispose();
    };
  }, [url, onLoadError]);

  useEffect(() => {
    if (!geometry) return;
    geometry.computeBoundingSphere();
    const sphere = geometry.boundingSphere;
    if (!sphere) return;
    const center = sphere.center.clone();
    center.y *= -1;
    center.z *= -1;
    const radius = Math.max(sphere.radius, 0.1);
    const perspective = camera as THREE.PerspectiveCamera;
    const distance = radius / Math.sin(THREE.MathUtils.degToRad(perspective.fov) / 2) * 1.25;
    perspective.position.copy(center).add(new THREE.Vector3(0, 0, distance));
    perspective.near = Math.max(distance / 10000, 0.001);
    perspective.far = Math.max(distance + radius * 10, 1000);
    perspective.lookAt(center);
    perspective.updateProjectionMatrix();
    const orbit = controls as { target: THREE.Vector3; update: () => void } | null;
    if (orbit) {
      orbit.target.copy(center);
      orbit.update();
    }
  }, [camera, controls, geometry]);

  if (!geometry) return null;

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial size={0.012} vertexColors sizeAttenuation />
    </points>
  );
};

const Depth3DPage: React.FC<{ jobId: string; onBack: () => void }> = ({ jobId, onBack }) => {
  const [status, setStatus] = useState<DepthStatus>({ status: "NOT_BUILT" });
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleCloudError = useCallback((message: string) => setError(message), []);

  const refreshStatus = useCallback(async () => {
    const response = await authenticatedFetch(`/depth/${jobId}/status`);
    if (!response.ok) throw new Error("Unable to retrieve Depth 3D status.");
    const data = await response.json();
    setStatus(data);
  }, [jobId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await authenticatedFetch(`/depth/${jobId}/status`);
        if (!response.ok) throw new Error("Unable to retrieve Depth 3D status.");
        const data = await response.json();
        if (active) setStatus(data);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Unable to load depth status.");
      }
    };
    void load();
    return () => { active = false; };
  }, [jobId]);

  useEffect(() => {
    if (status.status !== "RUNNING") return;
    const timer = window.setInterval(() => {
      void refreshStatus().catch((e) => setError(e instanceof Error ? e.message : "Status refresh failed."));
    }, 2500);
    return () => window.clearInterval(timer);
  }, [status.status, refreshStatus]);

  const buildDepth = async () => {
    setStarting(true);
    setError(null);
    try {
      const response = await authenticatedFetch(`/depth/${jobId}/build`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Unable to start Depth 3D generation.");
      setStatus(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start Depth 3D generation.");
    } finally {
      setStarting(false);
    }
  };

  const cloudUrl = status.status === "COMPLETED" && status.point_cloud
    ? `${status.point_cloud}?v=${status.point_count || 0}`
    : null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#070b14] text-white">
      <header className="z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-800 bg-slate-950/95 px-5">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">
            <ArrowLeft size={17} /> Back
          </button>
          <div className="h-8 w-px bg-slate-700" />
          <div>
            <h1 className="text-sm font-bold tracking-wide">Depth 3D</h1>
            <p className="text-[11px] text-slate-500">Depth Anything V2 Small · Job {jobId.slice(0, 8)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {status.status === "COMPLETED" && <span className="flex items-center gap-1 text-emerald-400"><CheckCircle2 size={15} /> Ready</span>}
          {status.status === "RUNNING" && <span className="flex items-center gap-1 text-blue-300"><Loader2 className="animate-spin" size={15} /> Building</span>}
          {status.status === "FAILED" && <span className="flex items-center gap-1 text-red-300"><AlertCircle size={15} /> Failed</span>}
        </div>
      </header>

      <main className="relative min-h-0 flex-1 bg-[#090e18]">
        <Canvas dpr={1} camera={{ position: [0, 0, 5], fov: 55, near: 0.01, far: 10000 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          style={{ background: "#090e18" }}>
          <color attach="background" args={["#090e18"]} />
          <ambientLight intensity={1.2} />
          <directionalLight position={[4, 6, 5]} intensity={1.4} />
          <OrbitControls makeDefault enableDamping dampingFactor={0.06} />
          {cloudUrl && <Suspense fallback={<Html center><div className="rounded-lg bg-slate-900/90 px-4 py-2 text-sm text-white">Loading depth geometry…</div></Html>}><DepthCloud url={cloudUrl} onLoadError={handleCloudError} /></Suspense>}
          <gridHelper args={[10, 20, "#263449", "#172235"]} />
        </Canvas>

        {!cloudUrl && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="pointer-events-auto mx-5 flex max-w-md flex-col items-center rounded-2xl border border-slate-700/80 bg-slate-950/90 p-8 text-center shadow-2xl backdrop-blur-xl">
              <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                {status.status === "RUNNING" ? <Loader2 className="animate-spin" size={30} /> : <Play size={28} />}
              </div>
              <h2 className="text-xl font-bold">{status.status === "RUNNING" ? "Building depth map" : status.status === "FAILED" ? "Depth generation failed" : "No depth map yet"}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                {status.status === "RUNNING"
                  ? "The depth model is processing the registered COLMAP images. You can leave this page; the result will be available here."
                  : status.status === "FAILED"
                    ? status.error || "We couldn't generate the depth map."
                    : "Build a separate depth view. This won't rerun or change the COLMAP or Gaussian Splatting results."}
              </p>
              {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
              {status.status !== "RUNNING" && (
                <button onClick={buildDepth} disabled={starting}
                  className="mt-6 flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50">
                  {starting ? <Loader2 className="animate-spin" size={17} /> : <Play size={17} />}
                  {starting ? "Building depth map..." : status.status === "FAILED" ? "Retry depth map" : "Build depth map"}
                </button>
              )}
            </div>
          </div>
        )}

        {cloudUrl && error && (
          <div role="alert" className="absolute bottom-5 right-5 z-20 max-w-md rounded-xl border border-red-500/30 bg-slate-950/90 px-4 py-3 text-xs text-red-300 backdrop-blur">
            {error}
          </div>
        )}

        {cloudUrl && (
          <div className="absolute bottom-5 left-5 rounded-xl border border-slate-700 bg-slate-950/85 px-4 py-3 text-xs text-slate-300 backdrop-blur">
            <div className="font-semibold text-white">Depth map</div>
            <div className="mt-1">{status.images_processed} images · {status.point_count?.toLocaleString()} points · {status.duration_seconds}s</div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Depth3DPage;
