export interface SceneCamera {
  width: number;
  height: number;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  model: string;
}

export interface FrameData {
  image: string;
  rotation: number[][]; // 3x3 matrix
  translation: number[]; // [x, y, z]
}

export interface ScenePoint {
  xyz: [number, number, number];
  rgb: [number, number, number];
  track_len: number;
  error: number;
}

/* ---------- NEW ---------- */

export interface SceneAssets {
  dense_pointcloud?: string;   // URL to GLB
  gaussian_splats?: string;    // URL to viewer-ready KSPLAT or compatible PLY
  gaussian_splats_ply?: string; // Full Gaussian PLY export
  gaussian_splats_sh_degree?: number; // Maximum SH degree stored in the full Gaussian PLY
  // future-proofing:
  // depth_maps?: string;
}

/* ---------- Scene ---------- */

export interface SceneData {
  camera: SceneCamera;
  frames: FrameData[];
  points: ScenePoint[];
  assets?: SceneAssets;
}

/* ---------- Trajectories ---------- */

export interface TrajectoryPoint {
  frame: number;
  xyz: [number, number, number];
  error: number;
}

export interface Trajectory {
  id: string;
  class: string;
  confidence: number;
  points: TrajectoryPoint[];
}

export interface TimelineEvent {
  time: number;
  type: "enter" | "move" | "exit";
  trajectory: string;
  class?: string;
  distance?: number;
}

export interface AppState {
  currentFrame: number;
  isPlaying: boolean;
  selectedTrajectoryId: string | null;
  totalFrames: number;
}
