import json
from pathlib import Path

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

    params = cam.params.tolist()
    single_focal_models = {"SIMPLE_PINHOLE", "SIMPLE_RADIAL", "RADIAL"}
    dual_focal_models = {
        "PINHOLE",
        "OPENCV",
        "FULL_OPENCV",
        "OPENCV_FISHEYE",
    }

    if cam.model in single_focal_models:
        fx = fy = params[0]
        cx, cy = params[1:3]
    elif cam.model in dual_focal_models:
        fx, fy, cx, cy = params[:4]
    else:
        raise ValueError(
            f"Scene metadata does not support COLMAP camera model {cam.model}"
        )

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
    for point in points.values():
        parsed.append({
            "xyz": point.xyz.tolist(),
            "rgb": point.rgb.tolist(),
            "track_len": len(point.image_ids),
            "error": float(point.error),
        })

    # Keep only genuine COLMAP points; never fabricate visualization points.
    parsed.sort(key=lambda point: point["track_len"], reverse=True)
    return parsed[:max_points]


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
