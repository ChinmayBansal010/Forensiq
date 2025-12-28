import { SceneData, Trajectory, TimelineEvent } from '../types';

const createMockData = (): { scene: SceneData, trajectories: Trajectory[], timeline: TimelineEvent[] } => {
  const frames = [];
  const points: SceneData['points'] = [];
  const totalFrames = 100;
  
  // 1. Create Mock Frames (Camera Movement)
  // Move camera back along Z, bobbing slightly
  for (let i = 0; i < totalFrames; i++) {
    frames.push({
      image: `frame_${i.toString().padStart(5, '0')}.jpg`,
      rotation: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], // Identity rotation
      translation: [0, 0, 10 + i * 0.05] // Moving linearly
    });
  }

  // 2. Create Mock Points (Scene Geometry)
  // A simple sphere cloud
  for (let i = 0; i < 500; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 5;
    points.push({
      xyz: [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      ],
      track_len: 15,
      error: Math.random() * 0.1
    });
  }

  const scene: SceneData = {
    camera: {
      width: 1920,
      height: 1080,
      fx: 1200,
      fy: 1200,
      cx: 960,
      cy: 540,
      model: "PINHOLE"
    },
    frames,
    points
  };

  // 3. Create Mock Trajectories
  const trajectories: Trajectory[] = [
    {
      id: "traj_demo_1",
      class: "person",
      confidence: 0.88,
      points: []
    },
    {
      id: "traj_demo_2",
      class: "vehicle",
      confidence: 0.95,
      points: []
    }
  ];

  // Populate trajectory points
  for (let i = 0; i < totalFrames; i++) {
    // Person walking across X axis
    if (i >= 10 && i <= 90) {
      trajectories[0].points.push({
        frame: i,
        xyz: [-4 + (i - 10) * 0.1, 0, 0],
        error: 0.05
      });
    }
    // Vehicle stationary then moving
    if (i >= 30 && i <= 90) {
       trajectories[1].points.push({
        frame: i,
        xyz: [2, -2, -2 + (i-30) * 0.2],
        error: 0.02
      });     
    }
  }

  // 4. Create Timeline Events
  const timeline: TimelineEvent[] = [
    { time: 10, type: 'enter', trajectory: 'traj_demo_1', class: 'person' },
    { time: 30, type: 'enter', trajectory: 'traj_demo_2', class: 'vehicle' },
    { time: 50, type: 'move', trajectory: 'traj_demo_1', distance: 2.0 },
    { time: 90, type: 'exit', trajectory: 'traj_demo_1' },
    { time: 90, type: 'exit', trajectory: 'traj_demo_2' }
  ];

  return { scene, trajectories, timeline };
};

export const loadData = async () => {
  try {
    const [sceneRes, trajRes, timelineRes] = await Promise.all([
      fetch('/results/scene.json'),
      fetch('/results/trajectories.json'),
      fetch('/results/timeline.json')
    ]);

    // Check for 404s
    if (!sceneRes.ok || !trajRes.ok || !timelineRes.ok) {
      console.warn("Missing data files in /results/. Switching to Demo Mode.");
      return createMockData();
    }

    // Attempt to parse JSON
    // Note: If the server returns HTML (SPA fallback), this will fail and go to catch block
    const scene: SceneData = await sceneRes.json();
    const trajectories: Trajectory[] = await trajRes.json();
    const timeline: TimelineEvent[] = await timelineRes.json();

    return { scene, trajectories, timeline };
  } catch (error) {
    console.warn("Failed to load or parse data. Switching to Demo Mode.", error);
    return createMockData();
  }
};