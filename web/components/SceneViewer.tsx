import React, { useMemo, useEffect  } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { SceneData, Trajectory } from "../types";
import { CameraFrustums } from "./CameraFrustums";

/* ---------- Sparse Point Cloud ---------- */


const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

const ScenePoints = ({ points }: { points: SceneData["points"] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();

    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((p, i) => {
      // COLMAP (OpenCV) → Three.js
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
        size={0.22}
        vertexColors
        sizeAttenuation={true}
        transparent
        opacity={0.6}
      />
    </points>
  );
};

/* ---------- Dense Point Cloud ---------- */

const DenseMesh = ({ url }: { url: string }) => {
  const geometry = useLoader(PLYLoader, url)

  useEffect(() => {
    geometry.computeVertexNormals()

    // VERY IMPORTANT
    if (!geometry.index) {
      geometry.setIndex(
        Array.from(
          { length: geometry.attributes.position.count },
          (_, i) => i
        )
      )
    }

    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()

    console.log(
      "Dense mesh vertices:",
      geometry.attributes.position.count
    )
  }, [geometry])

  return (
    <mesh
      geometry={geometry}
      scale={[1, -1, -1]} // OpenCV → Three.js
      frustumCulled={false}
    >
      <meshStandardMaterial
        vertexColors
        roughness={0.8}
        metalness={0.0}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

const DensePointCloud = ({ url }: { url: string }) => {
  const geometry = useLoader(PLYLoader, url)

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial
        size={0.02}
        vertexColors
        sizeAttenuation
      />
    </points>
  )
}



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
      {trajectories.map(traj => {
        const visible = traj.points.filter(
          p => p.frame <= currentFrame && p.frame >= currentFrame - TRAIL
        );
        if (visible.length < 2) return null;

        const pts = visible.map(
          p =>
            new THREE.Vector3(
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

/* ---------- Per-frame Object Anchors ---------- */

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

      return (
        <mesh
          key={traj.id}
          position={[
            p.xyz[0],
            -p.xyz[1],
            -p.xyz[2],
          ]}
        >
          <sphereGeometry args={[0.18, 16, 16]} />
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
  currentFrame,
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
          fov: 60,
        }}
      >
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
        <directionalLight
          position={[5, 10, 5]}
          intensity={1.2}
          castShadow
        />

        {/* ---------- Scene ---------- */}

        {sceneData.assets?.dense_pointcloud && (
          <DensePointCloud url={sceneData.assets.dense_pointcloud} />
        )}

        {/* <DensePointCloud url={`${API_BASE}${sceneData.assets.dense_pointcloud}`} /> */}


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

        <axesHelper args={[1]} />
      </Canvas>
    </div>
  );
};

export default SceneViewer;
