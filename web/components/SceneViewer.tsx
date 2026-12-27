import React, { useMemo, useEffect } from "react";
import { Canvas, useLoader } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PLYLoader } from "three/examples/jsm/loaders/PLYLoader.js";
import { DropInViewer } from "@mkkellogg/gaussian-splats-3d";
import * as THREE from "three";
import { SceneData, Trajectory } from "../types";
import { CameraFrustums } from "./CameraFrustums";

const API_BASE = (import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000").replace(/\/$/, "");

const resolveAssetUrl = (url: string) =>
  /^https?:\/\//i.test(url) ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;

const ScenePoints = ({ points }: { points: SceneData["points"] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);

    points.forEach((point, index) => {
      pos[index * 3] = point.xyz[0];
      pos[index * 3 + 1] = -point.xyz[1];
      pos[index * 3 + 2] = -point.xyz[2];
      col[index * 3] = point.rgb[0] / 255;
      col[index * 3 + 1] = point.rgb[1] / 255;
      col[index * 3 + 2] = point.rgb[2] / 255;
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
        sizeAttenuation
        transparent
        opacity={0.6}
      />
    </points>
  );
};

const DensePointCloud = ({ url }: { url: string }) => {
  const geometry = useLoader(PLYLoader, resolveAssetUrl(url));

  return (
    <points geometry={geometry} scale={[1, -1, -1]}>
      <pointsMaterial size={0.02} vertexColors sizeAttenuation />
    </points>
  );
};

const GaussianSplatLayer = ({ url }: { url: string }) => {
  const viewer = useMemo(
    () =>
      new DropInViewer({
        gpuAcceleratedSort: false,
        sharedMemoryForWorkers: false,
        integerBasedSort: true,
        halfPrecisionCovariancesOnGPU: true,
        logLevel: 0,
      }),
    [],
  );

  useEffect(() => {
    let disposed = false;

    viewer
      .addSplatScene(resolveAssetUrl(url), {
        showLoadingUI: false,
        progressiveLoad: true,
        splatAlphaRemovalThreshold: 1,
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error("Failed to load Gaussian Splat scene:", error);
        }
      });

    return () => {
      disposed = true;
      void viewer.dispose();
    };
  }, [url, viewer]);

  return (
    <primitive
      object={viewer}
      scale={[1, -1, -1]}
      dispose={null}
    />
  );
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
}

const SceneViewer: React.FC<SceneViewerProps> = ({
  sceneData,
  trajectories,
  currentFrame,
}) => {
  const gaussianUrl = sceneData.assets?.gaussian_splats;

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
        <directionalLight position={[5, 10, 5]} intensity={1.2} castShadow />

        {gaussianUrl ? (
          <GaussianSplatLayer key={gaussianUrl} url={gaussianUrl} />
        ) : sceneData.assets?.dense_pointcloud ? (
          <DensePointCloud url={sceneData.assets.dense_pointcloud} />
        ) : null}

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
