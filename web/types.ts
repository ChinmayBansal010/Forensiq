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
  twodgs_surfels?: string; // 2DGS oriented surfel PLY, rendered with the 2DGS viewer
  twodgs_mesh?: string; // Mesh extracted from the 2DGS surface representation
  // future-proofing:
  // depth_maps?: string;
}

/* ---------- Scene ---------- */

export interface GeometryDistanceMetrics {
  prediction_representation?: string;
  reference?: string;
  prediction_to_reference_mean_scene_units?: number;
  prediction_to_reference_p95_scene_units?: number;
  reference_to_prediction_mean_scene_units?: number;
  reference_to_prediction_p95_scene_units?: number;
  symmetric_chamfer_mean_scene_units?: number;
  sample_count_prediction?: number;
  sample_count_reference?: number;
  note?: string;
}

export interface SceneData {
  camera: SceneCamera;
  frames: FrameData[];
  points: ScenePoint[];
  assets?: SceneAssets;
  reconstruction_comparison?: {
    evaluation_protocol?: {
      holdout?: string;
      twodgs_training_images?: number;
      twodgs_held_out_images?: number;
      threedgs_training_images?: number | null;
      threedgs_held_out_images?: number | null;
    };
    novel_view_rendering?: {
      metric?: string;
      twodgs?: { psnr?: number | null; iteration?: number | null };
      threedgs?: {
        psnr?: number | null;
        ssim?: number | null;
        iteration?: number | null;
      };
    };
    surface_geometry?: {
      available?: boolean;
      reference?: string;
      twodgs_mesh_vs_mvs?: GeometryDistanceMetrics | null;
      threedgs_centers_vs_mvs?: GeometryDistanceMetrics | null;
      interpretation?: string;
      reason?: string;
    };
    interpretation?: string;
  };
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
