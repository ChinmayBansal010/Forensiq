import json
from pathlib import Path
import numpy as np

from app.pipelines.sfm.colmap_io import (
    read_cameras_binary,
    read_images_binary,
    read_points3D_binary,
    qvec2rotmat,
)


def parse_camera(model_dir: Path):
    cameras = read_cameras_binary(model_dir / "cameras.bin")

    # Video SfM → single camera assumption is valid
    cam = next(iter(cameras.values()))

    # Handle different camera models safely
    params = cam.params.tolist()

    fx = params[0]
    fy = params[1] if len(params) > 1 else params[0]
    cx = params[2]
    cy = params[3]

    return {
        "width": cam.width,
        "height": cam.height,
        "fx": fx,
        "fy": fy,
        "cx": cx,
        "cy": cy,
        "model": cam.model,
    }


def parse_frames(model_dir: Path):
    images = read_images_binary(model_dir / "images.bin")

    frames = []
    for img in images.values():
        R = qvec2rotmat(img.qvec)

        frames.append({
            "image": img.name,
            "rotation": R.tolist(),
            "translation": img.tvec.tolist(),
            "camera_id": img.camera_id,
        })

    # Timeline MUST be ordered
    frames.sort(key=lambda f: f["image"])
    return frames


def parse_sparse_points(model_dir: Path, max_points=30000):
    points = read_points3D_binary(model_dir / "points3D.bin")

    parsed = []
    for p in points.values():
        parsed.append({
            "xyz": p.xyz.tolist(),
            "rgb": p.rgb.tolist(),
            "track_len": len(p.image_ids),
            "error": float(p.error),
        })

    # Keep strongest points only (web sanity)
    parsed.sort(key=lambda p: p["track_len"], reverse=True)
    parsed = parsed[:max_points]

    parsed = densify_points(
        parsed,
        points_per_anchor=30,
        noise_std=0.0025,
        max_total=2000000,
    )

    return parsed


def build_scene_json(
    model_dir: Path,
    output_path: Path,
    dense_pointcloud: str | None = None,
):
    scene = {
        "camera": parse_camera(model_dir),
        "frames": parse_frames(model_dir),
        "points": parse_sparse_points(model_dir),
        "assets": {}
    }

    if dense_pointcloud is not None:
        scene["assets"]["dense_pointcloud"] = dense_pointcloud

    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w") as f:
        json.dump(scene, f, indent=2)

    return output_path



def densify_points(
    points,
    points_per_anchor=5,
    noise_std=0.002,
    max_total=120000,
):
    """
    Artificially densify sparse points by jittering around each anchor point.
    Visualization-only. Do not use for geometry.
    """

    rng = np.random.default_rng(42)
    dense = []

    for p in points:
        base_xyz = np.array(p["xyz"])
        base_rgb = p["rgb"]
        base_track = p["track_len"]
        base_error = p["error"]

        dense.append(p)  # keep original

        for _ in range(points_per_anchor):
            jitter = rng.normal(0, noise_std, size=3)
            dense.append({
                "xyz": (base_xyz + jitter).tolist(),
                "rgb": base_rgb,
                "track_len": max(1, base_track - 1),
                "error": base_error,
                "synthetic": True,
            })

        if len(dense) >= max_total:
            break

    return dense[:max_total]
