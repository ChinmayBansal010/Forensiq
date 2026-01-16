import React, { useMemo, useEffect, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment, Grid, PerspectiveCamera } from "@react-three/drei";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { SceneData, Trajectory } from "../types";
import { CameraFrustums } from "./CameraFrustums";
import { Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

/* ---------- Sparse Point Cloud ---------- */
const ScenePoints = ({ points }: { points: SceneData["points"] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();

    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((p, i) => {
      pos[i * 3 + 0] = p.xyz[0];
      pos[i * 3 + 1] = -p.xyz[1];
      pos[i * 3 + 2] = -p.xyz[2];

      col[i * 3 + 0] = p.rgb[0] / 255;
      col[i * 3 + 1] = p.rgb[1] / 255;
      col[i * 3 + 2] = p.rgb[2] / 255;
    });

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();

    return geo;
  }, [points]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={0.02}
        vertexColors
        sizeAttenuation={true}
        transparent
        opacity={0.8}
      />
    </points>
  );
};

/* ---------- Dense Point Cloud ---------- */
const DensePointCloud = ({ url }: { url: string }) => {
  const geometry = useLoader(PLYLoader, url);

  useEffect(() => {
    geometry.computeVertexNormals();
    if (!geometry.index) {
      geometry.setIndex(
        Array.from({ length: geometry.attributes.position.count }, (_, i) => i)
      );
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }, [geometry]);

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial
        size={0.015}
        vertexColors
        sizeAttenuation
        transparent
        opacity={0.95}
      />
    </points>
  );
};

/* ---------- Trajectories ---------- */
const Trajectories = ({
  trajectories,
  currentFrame,
  selectedId,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
  selectedId: string | null;
}) => {
  const TRAIL = 15;

  return (
    <>
      {trajectories.map(traj => {
        const isSelected = traj.id === selectedId;
        const visible = traj.points.filter(
          p => p.frame <= currentFrame && p.frame >= currentFrame - TRAIL
        );
        if (visible.length < 2) return null;

        const pts = visible.map(
          p => new THREE.Vector3(p.xyz[0], -p.xyz[1], -p.xyz[2])
        );

        return (
          <group key={traj.id}>
            {/* Trajectory Line */}
            <line>
              <bufferGeometry>
                <bufferAttribute
                  attach="attributes-position"
                  count={pts.length}
                  array={new Float32Array(pts.flatMap(p => [p.x, p.y, p.z]))}
                  itemSize={3}
                />
              </bufferGeometry>
              <lineBasicMaterial
                color={isSelected ? "#00ffff" : "#ff3333"}
                linewidth={isSelected ? 3 : 2}
                transparent
                opacity={isSelected ? 1 : 0.8}
              />
            </line>

            {/* Glow effect for selected */}
            {isSelected && (
              <line>
                <bufferGeometry>
                  <bufferAttribute
                    attach="attributes-position"
                    count={pts.length}
                    array={new Float32Array(pts.flatMap(p => [p.x, p.y, p.z]))}
                    itemSize={3}
                  />
                </bufferGeometry>
                <lineBasicMaterial
                  color="#00ffff"
                  linewidth={6}
                  transparent
                  opacity={0.3}
                />
              </line>
            )}
          </group>
        );
      })}
    </>
  );
};

/* ---------- Frame Object Anchors ---------- */
const FrameObjectAnchors = ({
  trajectories,
  currentFrame,
  selectedId,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
  selectedId: string | null;
}) => (
  <>
    {trajectories.map(traj => {
      const p = traj.points.find(pt => pt.frame === currentFrame);
      if (!p) return null;

      const isSelected = traj.id === selectedId;

      return (
        <group key={traj.id} position={[p.xyz[0], -p.xyz[1], -p.xyz[2]]}>
          {/* Main sphere */}
          <mesh>
            <sphereGeometry args={[isSelected ? 0.25 : 0.18, 32, 32]} />
            <meshStandardMaterial
              color={isSelected ? "#00ffff" : "#ff0000"}
              emissive={isSelected ? "#00ffff" : "#ff0000"}
              emissiveIntensity={isSelected ? 0.5 : 0.3}
              metalness={0.8}
              roughness={0.2}
            />
          </mesh>

          {/* Glow sphere for selected */}
          {isSelected && (
            <mesh>
              <sphereGeometry args={[0.35, 32, 32]} />
              <meshBasicMaterial
                color="#00ffff"
                transparent
                opacity={0.2}
                side={THREE.BackSide}
              />
            </mesh>
          )}
        </group>
      );
    })}
  </>
);

/* ---------- Scene Lights ---------- */
const SceneLights = () => (
  <>
    <ambientLight intensity={0.4} />
    <directionalLight
      position={[10, 10, 5]}
      intensity={1.2}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
    />
    <directionalLight position={[-10, -10, -5]} intensity={0.5} color="#60a5fa" />
    <pointLight position={[0, 10, 0]} intensity={0.5} color="#a78bfa" />
  </>
);

/* ---------- Loading Fallback ---------- */
const LoadingFallback = () => (
  <div className="w-full h-full flex items-center justify-center bg-slate-950">
    <div className="text-center">
      <Loader2 className="w-12 h-12 text-blue-400 animate-spin mx-auto mb-4" />
      <p className="text-white font-bold">Loading 3D Scene...</p>
    </div>
  </div>
);

/* ---------- Main Viewer ---------- */
interface SceneViewerProps {
  sceneData: SceneData;
  trajectories: Trajectory[];
  currentFrame: number;
  selectedTrajectoryId: string | null;
}

const SceneViewer: React.FC<SceneViewerProps> = ({
  sceneData,
  trajectories,
  currentFrame,
  selectedTrajectoryId,
}) => {
  return (
    <div className="w-full h-full relative">
      <Suspense fallback={<LoadingFallback />}>
        <Canvas
          gl={{ 
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          }}
          shadows
          style={{ background: "linear-gradient(to bottom, #0f172a 0%, #020617 100%)" }}
        >
          <PerspectiveCamera
            makeDefault
            position={[0, 5, 10]}
            fov={60}
            near={0.01}
            far={5000}
          />

          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.05}
            rotateSpeed={0.5}
            zoomSpeed={0.8}
            panSpeed={0.5}
            minDistance={1}
            maxDistance={500}
            screenSpacePanning={false}
          />

          {/* Lighting */}
          <SceneLights />

          {/* Environment */}
          <Environment preset="city" />

          {/* Grid Helper */}
          <Grid
            args={[100, 100]}
            cellSize={1}
            cellThickness={0.5}
            cellColor="#1e293b"
            sectionSize={10}
            sectionThickness={1}
            sectionColor="#334155"
            fadeDistance={100}
            fadeStrength={1}
            followCamera={false}
            infiniteGrid
          />

          {/* Scene Content */}
          {sceneData.assets?.dense_pointcloud && (
            <DensePointCloud url={sceneData.assets.dense_pointcloud} />
          )}

          <ScenePoints points={sceneData.points} />
          
          <CameraFrustums scene={sceneData} />

          <Trajectories
            trajectories={trajectories}
            currentFrame={currentFrame}
            selectedId={selectedTrajectoryId}
          />

          <FrameObjectAnchors
            trajectories={trajectories}
            currentFrame={currentFrame}
            selectedId={selectedTrajectoryId}
          />

          {/* Axis Helper */}
          <axesHelper args={[2]} />
        </Canvas>
      </Suspense>

      {/* Instructions Overlay */}
      <div className="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-xl p-3 text-xs text-slate-400 max-w-xs">
        <p className="font-bold text-white mb-2">Controls:</p>
        <ul className="space-y-1">
          <li>• <span className="text-blue-400">Left Click + Drag</span> - Rotate</li>
          <li>• <span className="text-blue-400">Right Click + Drag</span> - Pan</li>
          <li>• <span className="text-blue-400">Scroll</span> - Zoom</li>
        </ul>
      </div>
    </div>
  );
};

export default SceneViewer;