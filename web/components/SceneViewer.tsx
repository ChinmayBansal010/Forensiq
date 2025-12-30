import React, { useMemo, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Line, Sphere } from '@react-three/drei';
import * as THREE from 'three';
import { SceneData, Trajectory } from '../types';

/* ----------------- Camera Math ----------------- */

// Vertical FOV from fy (COLMAP intrinsics)
const calculateVerticalFOV = (height: number, fy: number): number => {
  return 2 * Math.atan(height / (2 * fy)) * (180 / Math.PI);
};

// Convert COLMAP pose → Three.js pose
const getCameraPose = (Rwc: number[][], t: number[]) => {
  const R = new THREE.Matrix3().set(
    Rwc[0][0], Rwc[0][1], Rwc[0][2],
    Rwc[1][0], Rwc[1][1], Rwc[1][2],
    Rwc[2][0], Rwc[2][1], Rwc[2][2]
  );

  const Rcw = R.clone().transpose();
  const tVec = new THREE.Vector3(...t);

  // Camera center
  const C = tVec.clone().applyMatrix3(Rcw).negate();

  // Convert to Matrix4
  const rot4 = new THREE.Matrix4().setFromMatrix3(Rcw);

  // COLMAP → Three.js axis fix (flip Z)
  const axisFix = new THREE.Matrix4().makeScale(1, 1, -1);
  rot4.multiply(axisFix);

  const quat = new THREE.Quaternion().setFromRotationMatrix(rot4);

  return { position: C, quaternion: quat };
};

/* ----------------- Scene Components ----------------- */

const ScenePoints = ({ points }: { points: SceneData['points'] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);
    const c = new THREE.Color();

    points.forEach((p, i) => {
      pos.set(p.xyz, i * 3);
      const e = Math.min(1, p.error * 2);
      c.setHSL(0.3 - 0.3 * e, 1, 0.5);
      col.set([c.r, c.g, c.b], i * 3);
    });

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }, [points]);

  return (
    <points geometry={geometry}>
      <pointsMaterial size={0.04} vertexColors />
    </points>
  );
};

const TrajectoryVisualizer = ({
  trajectories,
  currentFrame,
  selectedId
}: {
  trajectories: Trajectory[];
  currentFrame: number;
  selectedId: string | null;
}) => {
  return (
    <>
      {trajectories.map(traj => {
        const visible = traj.points.filter(p => p.frame <= currentFrame);
        if (!visible.length) return null;

        const color = selectedId === traj.id ? '#ffffff' : '#4da3ff';
        const path = visible.map(p => new THREE.Vector3(...p.xyz));
        const current = traj.points.find(p => p.frame === currentFrame);

        return (
          <group key={traj.id}>
            {path.length > 1 && <Line points={path} color={color} />}
            {current && (
              <Sphere position={current.xyz} args={[0.06, 16, 16]}>
                <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
              </Sphere>
            )}
          </group>
        );
      })}
    </>
  );
};

const CameraAnimator = ({
  frames,
  currentFrame,
  cameraIntrinsics
}: {
  frames: SceneData['frames'];
  currentFrame: number;
  cameraIntrinsics: SceneData['camera'];
}) => {
  const { camera } = useThree();

  useEffect(() => {
    const idx = Math.min(currentFrame, frames.length - 1);
    const f = frames[idx];
    if (!f) return;

    const { position, quaternion } = getCameraPose(f.rotation, f.translation);

    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.updateMatrixWorld();
  }, [currentFrame, frames, camera]);

  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = calculateVerticalFOV(cameraIntrinsics.height, cameraIntrinsics.fy);
      camera.near = 0.05;
      camera.far = 1000;
      camera.updateProjectionMatrix();
    }
  }, [camera, cameraIntrinsics]);

  return null;
};

/* ----------------- Main Viewer ----------------- */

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
  selectedTrajectoryId
}) => {
  return (
    <div className="w-full h-full bg-black">
      <Canvas>
        <PerspectiveCamera makeDefault />
        <ambientLight intensity={0.3} />
        <pointLight position={[10, 10, 10]} />

        <ScenePoints points={sceneData.points} />

        <TrajectoryVisualizer
          trajectories={trajectories}
          currentFrame={currentFrame}
          selectedId={selectedTrajectoryId}
        />

        <CameraAnimator
          frames={sceneData.frames}
          currentFrame={currentFrame}
          cameraIntrinsics={sceneData.camera}
        />

        <gridHelper args={[40, 40]} position={[0, -2, 0]} />
        <axesHelper args={[1]} />
      </Canvas>
    </div>
  );
};

export default SceneViewer;
