import json
import numpy as np
from pathlib import Path
from scipy.spatial import cKDTree

from app.pipelines.detection.detector import ObjectDetector
from app.pipelines.detection.project_to_3d import project_detection_to_3d


def run_detection_and_projection(
    frames_dir: Path,
    scene_json_path: Path,
    output_path: Path
):
    print("[DETECTION] Loading scene")

    with open(scene_json_path, "r") as f:
        scene = json.load(f)

    camera = scene["camera"]
    frames = scene["frames"]
    sparse_points = scene["points"]

    print(f"[DETECTION] Frames: {len(frames)}")
    print(f"[DETECTION] Sparse points: {len(sparse_points)}")

    # --- Build KD-tree once ---
    points_xyz = np.array([p["xyz"] for p in sparse_points], dtype=np.float32)
    kdtree = cKDTree(points_xyz)

    detector = ObjectDetector(conf_threshold=0.10)

    frame_map = {}
    image_paths = []

    for frame_data in frames:
        img = frames_dir / frame_data["image"]
        if img.exists():
            image_paths.append(str(img))
            frame_map[str(img)] = frame_data

    print(f"[DETECTION] Images to process: {len(image_paths)}")

    print("[DETECTION] Running YOLO")
    batch_results = detector.detect_batch(image_paths)
    print("[DETECTION] YOLO finished")

    events = []

    for i, (img_path, detections) in enumerate(batch_results.items()):
        print(f"[PROJECTION] Frame {i+1}/{len(batch_results)}")

        frame_data = frame_map[img_path]

        for det in detections:
            projected = project_detection_to_3d(
                bbox=det["bbox"],
                frame_data=frame_data,
                camera=camera,
                kdtree=kdtree,
                points_xyz=points_xyz
            )

            if projected is None:
                continue

            events.append({
                "frame": frame_data["image"],
                "class": det["class"],
                "confidence": det["confidence"],
                "xyz": projected["xyz"],
                "error": projected["error"]
            })

    print(f"[DETECTION] Total events: {len(events)}")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(events, f, indent=2)

    print("[DETECTION] events.json written")
    return output_path
