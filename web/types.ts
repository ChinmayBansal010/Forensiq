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
  rotation: number[][];
  translation: number[];
  camera_id?: number;
}

export interface ScenePoint {
  xyz: [number, number, number];
  rgb: [number, number, number];
  track_len: number;
  error: number;
}

export interface SceneAssets {
  dense_pointcloud?: string;
  gaussian_splats?: string;
  depth_maps?: string;
}

export interface SceneData {
  camera: SceneCamera;
  frames: FrameData[];
  points: ScenePoint[];
  assets?: SceneAssets;
}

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
