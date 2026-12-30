import React, { useMemo, useEffect, useState, useCallback } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { GaussianSplatPLYLoader } from "three/addons/loaders/GaussianSplatPLYLoader.js";
import { KSPLATLoader } from "three/addons/loaders/KSPLATLoader.js";
import { GaussianSplat } from "three/addons/objects/GaussianSplat.js";
import * as THREE from "three";
import * as THREE_WEBGPU from "three/webgpu";
import { SceneData, Trajectory } from "../types";
import { CameraFrustums } from "./CameraFrustums";
import { fetchAuthenticatedBlob } from "../services/api";

const ScenePoints = ({ points }: { points: SceneData["points"] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((point, index) => {
      pos[index * 3] = point.xyz[0];
      pos[index * 3 + 1] = -point.xyz[1];
      pos[index * 3 + 2] = -point.xyz[2];
      col[index * 3] = THREE.MathUtils.clamp(point.rgb[0] / 255, 0, 1);
      col[index * 3 + 1] = THREE.MathUtils.clamp(point.rgb[1] / 255, 0, 1);
      col[index * 3 + 2] = THREE.MathUtils.clamp(point.rgb[2] / 255, 0, 1);
    });

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    return geo;
  }, [points]);

  return (
    <points geometry={geometry} frustumCulled>
      <pointsMaterial
        size={0.22}
        vertexColors
        sizeAttenuation
        transparent={false}
        opacity={1}
        depthWrite
        toneMapped={false}
      />
    </points>
  );
};

const DensePointCloud = ({ url }: { url: string }) => {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);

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
      } catch (error) {
        if (active) {
          console.error("Failed to load the dense point cloud:", error);
        }
      }
    };

    void loadGeometry();

    return () => {
      active = false;
      loadedGeometry?.dispose();
    };
  }, [url]);

  if (!geometry) return null;

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial size={0.02} vertexColors sizeAttenuation />
    </points>
  );
};

const GaussianSplatLayer = ({
  url,
  shDegree,
  onLoadError,
}: {
  url: string;
  shDegree: number;
  onLoadError: (error: unknown) => void;
}) => {
  const { camera } = useThree();
  const controls = useThree((state) => state.controls);
  const [splatMesh, setSplatMesh] = useState<GaussianSplat | null>(null);

  useEffect(() => {
    let disposed = false;
    let parsedGeometry: THREE.BufferGeometry | null = null;
    let activeSplat: GaussianSplat | null = null;
    setSplatMesh(null);

    const loadSplatScene = async () => {
      try {
        const blob = await fetchAuthenticatedBlob(url);
        if (disposed) return;

        const buffer = await blob.arrayBuffer();
        const isPly = url.toLowerCase().split(/[?#]/, 1)[0].endsWith(".ply");
        parsedGeometry = isPly
          ? new GaussianSplatPLYLoader().parse(buffer)
          : new KSPLATLoader().parse(buffer);

        if (disposed) {
          parsedGeometry.dispose();
          return;
        }

        const actualShDegree = parsedGeometry.getAttribute("sphericalHarmonics3")
          ? 3
          : parsedGeometry.getAttribute("sphericalHarmonics2")
            ? 2
            : parsedGeometry.getAttribute("sphericalHarmonics1")
              ? 1
              : 0;

        const expectedShDegree = Math.min(3, Math.max(0, shDegree));
        if (actualShDegree < expectedShDegree) {
          throw new Error(
            `The scene metadata expects SH degree ${expectedShDegree}, but the asset contains degree ${actualShDegree}.`,
          );
        }

        activeSplat = new GaussianSplat(parsedGeometry, {
          antialiased: true,
        });
        activeSplat.scale.set(1, -1, -1);
        activeSplat.updateMatrixWorld(true);
        activeSplat.computeBoundingBox();

        const bounds = activeSplat.boundingBox?.clone();
        if (!bounds || bounds.isEmpty()) {
          throw new Error("The Gaussian scene contains no valid splat bounds.");
        }
        bounds.applyMatrix4(activeSplat.matrixWorld);

        const center = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const radius = Math.max(size.length() * 0.5, 0.1);

        const perspectiveCamera = camera as THREE.PerspectiveCamera;
        const verticalFov = THREE.MathUtils.degToRad(perspectiveCamera.fov);
        const horizontalFov =
          2 * Math.atan(Math.tan(verticalFov * 0.5) * perspectiveCamera.aspect);
        const limitingFov = Math.min(verticalFov, horizontalFov);
        const distance = (radius / Math.sin(limitingFov * 0.5)) * 1.35;

        perspectiveCamera.position
          .copy(center)
          .add(new THREE.Vector3(0, 0, distance));
        perspectiveCamera.near = Math.max(distance / 10000, 0.001);
        perspectiveCamera.far = Math.max(distance + radius * 10, 5000);
        perspectiveCamera.lookAt(center);
        perspectiveCamera.updateProjectionMatrix();

        const orbitControls = controls as
          | { target: THREE.Vector3; update: () => void }
          | null;
        if (orbitControls?.target) {
          orbitControls.target.copy(center);
          orbitControls.update();
        }

        if (!disposed) {
          setSplatMesh(activeSplat);
        }
      } catch (error: unknown) {
        if (parsedGeometry && !activeSplat) {
          parsedGeometry.dispose();
        }
        if (!disposed) {
          console.error("Failed to load Gaussian Splat scene:", error);
          onLoadError(error);
        }
      }
    };

    void loadSplatScene();

    return () => {
      disposed = true;
      if (activeSplat) {
        activeSplat.dispose();
        activeSplat.splatGeometry.dispose();
      } else if (parsedGeometry) {
        parsedGeometry.dispose();
      }
    };
  }, [camera, controls, onLoadError, shDegree, url]);

  return splatMesh ? (
    <primitive object={splatMesh} scale={[1, -1, -1]} dispose={null} />
  ) : null;
};

const Trajectories = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => {
  const trailLength = 15;

  return (
    <>
      {trajectories.map((trajectory) => {
        const visible = trajectory.points.filter(
          (point) =>
            point.frame <= currentFrame &&
            point.frame >= currentFrame - trailLength,
        );
        if (visible.length < 2) return null;

        const points = visible.map(
          (point) =>
            new THREE.Vector3(
              point.xyz[0],
              -point.xyz[1],
              -point.xyz[2],
            ),
        );
        const geometry = new THREE.BufferGeometry().setFromPoints(points);

        return (
          <line key={trajectory.id} geometry={geometry}>
            <lineBasicMaterial color="#ff3333" />
          </line>
        );
      })}
    </>
  );
};

const FrameObjectAnchors = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => (
  <>
    {trajectories.map((trajectory) => {
      const point = trajectory.points.find(
        (item) => item.frame === currentFrame,
      );
      if (!point) return null;

      return (
        <mesh
          key={trajectory.id}
          position={[
            point.xyz[0],
            -point.xyz[1],
            -point.xyz[2],
          ]}
        >
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshBasicMaterial color="#ff0000" />
        </mesh>
      );
    })}
  </>
);

interface SceneViewerProps {
  sceneData: SceneData;
  trajectories: Trajectory[];
  currentFrame: number;
  selectedTrajectoryId: string | null;
  onDepthClick: () => void;
}

type SceneViewMode = "gaussian" | "colmap";

const SceneViewer: React.FC<SceneViewerProps> = ({
  sceneData,
  trajectories,
  currentFrame,
  onDepthClick,
}) => {
  const gaussianUrl = sceneData.assets?.gaussian_splats_ply || sceneData.assets?.gaussian_splats;
  const gaussianShDegree = Math.min(
    3,
    Math.max(0, sceneData.assets?.gaussian_splats_sh_degree ?? 2),
  );
  const densePointCloudUrl = sceneData.assets?.dense_pointcloud;
  const [renderDpr, setRenderDpr] = useState(1);
  const [maxRenderDpr, setMaxRenderDpr] = useState(1);
  const [viewMode, setViewMode] = useState<SceneViewMode>(
    gaussianUrl ? "gaussian" : "colmap",
  );
  const [gaussianError, setGaussianError] = useState<string | null>(null);

  useEffect(() => {
    const deviceDpr = window.devicePixelRatio || 1;
    const cappedDpr = Math.min(2, Math.max(1, deviceDpr));
    setMaxRenderDpr(cappedDpr);
    setRenderDpr(cappedDpr);
  }, []);

  const handleGaussianLoadError = useCallback((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "Unknown Gaussian loading error";
    setGaussianError(message);
    setViewMode("colmap");
  }, []);

  useEffect(() => {
    if (gaussianUrl) {
      setGaussianError(null);
      setViewMode("gaussian");
    }
  }, [gaussianUrl]);

  const hasColmapView = sceneData.points.length > 0 || Boolean(densePointCloudUrl);

  return (
    <div className="relative h-full min-h-0 w-full min-w-0 overflow-hidden">
      <div className="absolute left-4 top-4 z-20 flex items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-950/90 p-1 shadow-xl backdrop-blur">
        {gaussianUrl && (
          <button
            type="button"
            onClick={() => setViewMode("gaussian")}
            aria-pressed={viewMode === "gaussian"}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              viewMode === "gaussian"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            Gaussian splats
          </button>
        )}
        {hasColmapView && (
          <button
            type="button"
            onClick={() => setViewMode("colmap")}
            aria-pressed={viewMode === "colmap"}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              viewMode === "colmap"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            COLMAP
          </button>
        )}
        <button
          type="button"
          onClick={onDepthClick}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-slate-800"
        >
          Depth map
        </button>
      </div>

      {gaussianError && viewMode === "colmap" && (
        <div className="absolute bottom-4 left-4 z-20 max-w-xl rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-2 text-xs text-amber-200 shadow-lg">
          Couldn't load Gaussian splats. Showing the COLMAP reconstruction instead.
          <span className="mt-1 block break-words text-amber-100/70">{gaussianError}</span>
        </div>
      )}

      <Canvas
        dpr={renderDpr}
        gl={async (defaults) => {
          const renderer = new THREE_WEBGPU.WebGPURenderer({
            ...defaults,
            antialias: false,
            alpha: false,
            powerPreference: "high-performance",
          });
          await renderer.init();
          return renderer;
        }}
        style={{ background: "#ffffff", width: "100%", height: "100%", display: "block" }}
        camera={{
          position: [0, 0, 5],
          near: 0.01,
          far: 5000,
          fov: 60,
        }}
        >
        <PerformanceMonitor
          factor={1}
          bounds={(refreshRate) => (refreshRate > 90 ? [50, 90] : [50, 60])}
          onChange={({ factor }) => {
            setRenderDpr(
              Math.max(1, Math.min(maxRenderDpr, 1 + (maxRenderDpr - 1) * factor)),
            );
          }}
          onFallback={() => setRenderDpr(1)}
        />
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.7}
          zoomSpeed={1.1}
          panSpeed={0.6}
          screenSpacePanning={false}
        />

        <ambientLight intensity={0.4} />

        {viewMode === "gaussian" && gaussianUrl ? (
          <GaussianSplatLayer
            key={gaussianUrl}
            url={gaussianUrl}
            shDegree={gaussianShDegree}
            onLoadError={handleGaussianLoadError}
          />
        ) : (
          <>
            {densePointCloudUrl && <DensePointCloud url={densePointCloudUrl} />}
            <ScenePoints points={sceneData.points} />
          </>
        )}

        <CameraFrustums scene={sceneData} />

        <Trajectories
          trajectories={trajectories}
          currentFrame={currentFrame}
        />

        <FrameObjectAnchors
          trajectories={trajectories}
          currentFrame={currentFrame}
        />

        <axesHelper args={[1]} />
      </Canvas>
    </div>
  );
};

export default SceneViewer;
