import json
from pathlib import Path

from app.pipelines.detection.detector import ObjectDetector
from app.pipelines.detection.project_to_3d import project_detection_to_3d


def run_detection_and_projection(
    frames_dir: Path,
    scene_json_path: Path,
    output_path: Path
):
    # --- Load scene data ---
    with open(scene_json_path, "r") as f:
        scene = json.load(f)

    camera = scene["camera"]
    frames = scene["frames"]
    sparse_points = scene["points"]

    detector = ObjectDetector(conf_threshold=0.10)

    # --- Collect frame paths ---
    frame_map = {}
    image_paths = []

    for frame_data in frames:
        image_name = frame_data["image"]
        frame_path = frames_dir / image_name

        if frame_path.exists():
            image_paths.append(str(frame_path))
            frame_map[str(frame_path)] = frame_data

    # --- Batch detection ---
    batch_results = detector.detect_batch(image_paths)

    events = []

    # --- Projection loop ---
    for img_path, detections in batch_results.items():
        frame_data = frame_map[img_path]
        image_name = frame_data["image"]

        for det in detections:
            projected = project_detection_to_3d(
                bbox=det["bbox"],
                frame_data=frame_data,
                camera=camera,
                sparse_points=sparse_points
            )

            if projected is None:
                continue

            events.append({
                "frame": image_name,
                "class": det["class"],
                "confidence": det["confidence"],
                "xyz": projected["xyz"],
                "error": projected["error"]
            })

    # --- Save output ---
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w") as f:
        json.dump(events, f, indent=2)

    return output_path
