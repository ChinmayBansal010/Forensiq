import json
import time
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
    all_points = scene["points"]
    geometry_points = [
        point for point in all_points
        if not point.get("synthetic", False)
    ]

    print(f"[DETECTION] Frames: {len(frames)}")
    print(f"[DETECTION] Visualization points: {len(all_points)}")
    print(f"[DETECTION] Genuine COLMAP geometry points: {len(geometry_points)}")
    print(
        f"[DETECTION] Synthetic visualization points excluded from projection: "
        f"{len(all_points) - len(geometry_points)}"
    )

    if not geometry_points:
        raise RuntimeError("Scene contains no genuine COLMAP points for 3D projection.")

    points_xyz = np.asarray(
        [point["xyz"] for point in geometry_points],
        dtype=np.float32,
    )
    kdtree = cKDTree(points_xyz)

    detector = ObjectDetector(conf_threshold=0.10, batch_size=16)

    frame_map = {}
    image_paths = []

    for frame_data in frames:
        image_path = frames_dir / frame_data["image"]
        if image_path.exists():
            image_key = str(image_path)
            image_paths.append(image_key)
            frame_map[image_key] = frame_data

    print(f"[DETECTION] Images to process: {len(image_paths)}")

    print("[DETECTION] Running YOLO with batch size 16")
    yolo_started_at = time.perf_counter()
    batch_results = detector.detect_batch(image_paths)
    print(
        f"[DETECTION] YOLO finished in "
        f"{time.perf_counter() - yolo_started_at:.2f} seconds"
    )

    events = []
    projection_started_at = time.perf_counter()

    for index, (image_path, detections) in enumerate(batch_results.items()):
        print(f"[PROJECTION] Frame {index + 1}/{len(batch_results)}")

        frame_data = frame_map[image_path]

        for detection in detections:
            projected = project_detection_to_3d(
                bbox=detection["bbox"],
                frame_data=frame_data,
                camera=camera,
                kdtree=kdtree,
                points_xyz=points_xyz,
            )

            if projected is None:
                continue

            events.append({
                "frame": frame_data["image"],
                "class": detection["class"],
                "confidence": detection["confidence"],
                "xyz": projected["xyz"],
                "error": projected["error"],
            })

    print(
        f"[PROJECTION] Completed in "
        f"{time.perf_counter() - projection_started_at:.2f} seconds"
    )
    print(f"[DETECTION] Total events: {len(events)}")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(events, f, indent=2)

    print("[DETECTION] events.json written")
    return output_path
