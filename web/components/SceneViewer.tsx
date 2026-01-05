import React, { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { SceneData, Trajectory } from "../types";
import { Frame } from "lucide-react";
import { CameraFrustums } from "./CameraFrustums";

/* ---------- Point Cloud ---------- */

const ScenePoints = ({ points }: { points: SceneData["points"] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();

    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((p, i) => {
      // COLMAP xyz (OpenCV)
      pos[i * 3 + 0] = p.xyz[0];
      pos[i * 3 + 1] = -p.xyz[1]; // Y flip
      pos[i * 3 + 2] = -p.xyz[2]; // Z flip

      if (p.rgb) {
        col[i * 3 + 0] = p.rgb[0] / 255;
        col[i * 3 + 1] = p.rgb[1] / 255;
        col[i * 3 + 2] = p.rgb[2] / 255;
      } else {
        col.set([0.6, 0.6, 0.6], i * 3);
      }
    });

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();

    return geo;
  }, [points]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={0.25}              // denser / bolder
        vertexColors
        sizeAttenuation
      />
    </points>
  );
};

/* ---------- Trajectories ---------- */

const Trajectories = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => {
  const TRAIL = 15;

  return (
    <>
      {trajectories.map((traj) => {
        const visible = traj.points.filter(
          p => p.frame <= currentFrame && p.frame >= currentFrame - TRAIL
        );
        if (visible.length < 2) return null;

        const pts = visible.map(
          p => new THREE.Vector3(
            p.xyz[0],
            -p.xyz[1],
            -p.xyz[2]
          )
        );

        return (
          <line key={traj.id}>
            <bufferGeometry setFromPoints={pts} />
            <lineBasicMaterial color="#ff3333" />
          </line>
        );
      })}
    </>
  );
};


/* ---------- Per-frame 3D Bounding Box ---------- */

const FrameObjectAnchors = ({
  trajectories,
  currentFrame,
}: {
  trajectories: Trajectory[];
  currentFrame: number;
}) => (
  <>
    {trajectories.map(traj => {
      const p = traj.points.find(pt => pt.frame === currentFrame);
      if (!p) return null;

      const pos = new THREE.Vector3(
        p.xyz[0],
        -p.xyz[1],
        -p.xyz[2]
      );

      return (
        <mesh key={traj.id} position={pos}>
          <sphereGeometry args={[0.2, 16, 16]} />
          <meshBasicMaterial color="#ff0000" />
        </mesh>
      );
    })}
  </>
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
  currentFrame
}) => {
  return (
    <div className="w-full h-full">
      <Canvas
        gl={{ antialias: true }}
        style={{ background: "#ffffff" }}
        camera={{
          position: [0, 0, 5],
          near: 0.01,
          far: 5000,
          fov: 60
        }}
      >
        {/* COLMAP-style navigation */}
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.7}
          zoomSpeed={1.1}
          panSpeed={0.6}
          screenSpacePanning={false}
        />

        <ambientLight intensity={0.9} />

        {/* Scene */}
        <ScenePoints points={sceneData.points} />
        <CameraFrustums scene={sceneData} />
        <Trajectories
          trajectories={trajectories}
          currentFrame={currentFrame}
        />
        <FrameObjectAnchors
          trajectories={trajectories}
          currentFrame={currentFrame}
        />


        {/* REMOVE GRID – forensic clarity */}
        {/* axesHelper optional */}
        <axesHelper args={[1]} />
      </Canvas>
    </div>
  );
};

export default SceneViewer;
