import React, { useMemo, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera, Line, Sphere, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { SceneData, Trajectory, TrajectoryPoint } from '../types';

// Fix for missing R3F types in the JSX namespace
declare global {
  namespace JSX {
    interface IntrinsicElements {
      points: any;
      pointsMaterial: any;
      group: any;
      meshStandardMaterial: any;
      ambientLight: any;
      pointLight: any;
      gridHelper: any;
      axesHelper: any;
    }
  }
}

// --- Math Utilities for Camera ---

const calculateFOV = (height: number, fx: number): number => {
  // fov = 2 * atan(height / (2 * fx)) in radians, convert to degrees
  return 2 * Math.atan(height / (2 * fx)) * (180 / Math.PI);
};

const getCameraPose = (rotation: number[][], translation: number[]) => {
  // Input: Rwc (World -> Camera) and t (World -> Camera)
  // Need: Rcw (Camera -> World) and C (Camera Center)
  
  // 1. Convert nested array to Matrix3
  const Rwc = new THREE.Matrix3();
  Rwc.set(
    rotation[0][0], rotation[0][1], rotation[0][2],
    rotation[1][0], rotation[1][1], rotation[1][2],
    rotation[2][0], rotation[2][1], rotation[2][2]
  );

  // 2. Rcw = Transpose(Rwc)
  const Rcw = Rwc.clone().transpose();

  // 3. t Vector
  const t = new THREE.Vector3(translation[0], translation[1], translation[2]);

  // 4. C = -Rcw * t
  const C = t.clone().applyMatrix3(Rcw).negate();

  return { position: C, rotationMatrix: Rcw };
};

// --- Sub-Components ---

const ScenePoints = ({ points }: { points: SceneData['points'] }) => {
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const vertices = new Float32Array(points.length * 3);
    const colors = new Float32Array(points.length * 3);
    const colorObj = new THREE.Color();

    points.forEach((pt, i) => {
      vertices[i * 3] = pt.xyz[0];
      vertices[i * 3 + 1] = pt.xyz[1];
      vertices[i * 3 + 2] = pt.xyz[2];

      // Map error to color (Green low error -> Red high error)
      const intensity = Math.min(1, Math.max(0, pt.error * 2)); // simple scaling
      colorObj.setHSL(0.3 - intensity * 0.3, 1, 0.5);
      
      colors[i * 3] = colorObj.r;
      colors[i * 3 + 1] = colorObj.g;
      colors[i * 3 + 2] = colorObj.b;
    });

    geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [points]);

  return (
    <points geometry={geometry}>
      <pointsMaterial size={0.05} vertexColors sizeAttenuation={true} />
    </points>
  );
};

const TrajectoryVisualizer = ({ 
  trajectories, 
  currentFrame, 
  selectedId 
}: { 
  trajectories: Trajectory[], 
  currentFrame: number, 
  selectedId: string | null 
}) => {
  
  // Deterministic color generation based on string ID
  const getColor = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
  };

  return (
    <group>
      {trajectories.map((traj) => {
        const isSelected = selectedId === traj.id;
        const color = isSelected ? '#ffffff' : getColor(traj.id);
        const opacity = isSelected ? 1 : 0.6;
        
        // Filter points up to current frame for path drawing (history)
        // Or show full path? Prompt implies "Objects appear, move..."
        // Let's show the path available so far in the data, but highlight current position
        
        const validPoints = traj.points.filter(p => p.frame <= currentFrame);
        if (validPoints.length === 0) return null;

        const pathPoints = validPoints.map(p => new THREE.Vector3(...p.xyz));
        
        // Current position (if active in this frame)
        const currentPoint = traj.points.find(p => p.frame === currentFrame);

        return (
          <group key={traj.id}>
            {/* Trajectory Path Line */}
            {pathPoints.length > 1 && (
              <Line 
                points={pathPoints} 
                color={color} 
                lineWidth={isSelected ? 3 : 1} 
                transparent 
                opacity={opacity} 
              />
            )}

            {/* Current Position Sphere */}
            {currentPoint && (
              <Sphere 
                position={currentPoint.xyz} 
                args={[Math.max(0.05, currentPoint.error), 16, 16]} // Size prop to error
              >
                <meshStandardMaterial 
                  color={color} 
                  emissive={color}
                  emissiveIntensity={0.5}
                  transparent
                  opacity={isSelected ? 0.9 : 0.7}
                />
              </Sphere>
            )}
          </group>
        );
      })}
    </group>
  );
};

const CameraController = ({ 
  frames, 
  currentFrame, 
  intrinsics 
}: { 
  frames: SceneData['frames'], 
  currentFrame: number,
  intrinsics: SceneData['camera']
}) => {
  const { camera } = useThree();
  
  useEffect(() => {
    // Safety check for frame index
    if (!frames || frames.length === 0) return;
    const safeIndex = Math.min(Math.max(0, currentFrame), frames.length - 1);
    const frameData = frames[safeIndex];

    if (!frameData) return;

    // Calculate Pose
    const { position, rotationMatrix } = getCameraPose(frameData.rotation, frameData.translation);

    // Update ThreeJS Camera
    camera.position.copy(position);
    
    // Set Rotation from Matrix3 (convert to Matrix4 first)
    const rotMat4 = new THREE.Matrix4();
    rotMat4.setFromMatrix3(rotationMatrix);
    
    // We need to be careful with coordinate systems. 
    // Assuming standard CV -> GL conversion isn't needed beyond the R transpose provided in prompt.
    // However, ThreeJS cameras look down -Z. 
    // We apply the rotation directly to the camera object via quaternion.
    const quaternion = new THREE.Quaternion();
    quaternion.setFromRotationMatrix(rotMat4);
    camera.quaternion.copy(quaternion);

    camera.updateMatrixWorld();

  }, [currentFrame, frames, camera]);

  // Set FOV once
  useEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = calculateFOV(intrinsics.height, intrinsics.fx);
      camera.updateProjectionMatrix();
    }
  }, [camera, intrinsics]);

  return null;
};

// --- Main Scene Viewer Component ---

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
    <div className="w-full h-full bg-black relative">
      <Canvas>
        <PerspectiveCamera makeDefault near={0.1} far={1000} />
        
        <ambientLight intensity={0.2} />
        <pointLight position={[10, 10, 10]} intensity={0.5} />
        
        {/* Render Sparse Point Cloud */}
        <ScenePoints points={sceneData.points} />

        {/* Render Trajectories */}
        <TrajectoryVisualizer 
          trajectories={trajectories} 
          currentFrame={currentFrame} 
          selectedId={selectedTrajectoryId} 
        />

        {/* Animate Camera */}
        <CameraController 
          frames={sceneData.frames} 
          currentFrame={currentFrame}
          intrinsics={sceneData.camera}
        />

        {/* Grid for reference */}
        <gridHelper args={[20, 20, 0x333333, 0x111111]} position={[0, -2, 0]} />
        <axesHelper args={[1]} /> 

        {/* Allow orbital override if paused? 
            The prompt implies "Camera moves through reconstructed space" based on timeline.
            Strictly following prompt: "Animate camera pose based on timeline slider".
            OrbitControls might fight with this. Leaving it out for strict compliance 
            or enabling it only when 'detached' which isn't in spec. 
            I will omit OrbitControls to ensure the camera strictly follows the solved path.
        */}
      </Canvas>
      
      <div className="absolute top-4 left-4 text-white text-xs opacity-50 pointer-events-none">
        <p>R3F Viewport</p>
        <p>Resolution: {sceneData.camera.width}x{sceneData.camera.height}</p>
      </div>
    </div>
  );
};

export default SceneViewer;