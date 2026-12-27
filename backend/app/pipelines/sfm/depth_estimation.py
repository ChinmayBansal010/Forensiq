import json
import time
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import qvec2rotmat, read_model

logger = get_logger()
MODEL_ID = "depth-anything/Depth-Anything-V2-Small-hf"


def _write_colored_ply(path: Path, points: np.ndarray, colors: np.ndarray):
    valid = np.isfinite(points).all(axis=1)
    points = points[valid].astype("<f4")
    colors = np.clip(colors[valid], 0, 255).astype(np.uint8)
    if len(points) == 0:
        raise RuntimeError("Depth estimation did not produce valid 3D points.")
    header = [
        "ply",
        "format binary_little_endian 1.0",
        f"element vertex {len(points)}",
        "property float x",
        "property float y",
        "property float z",
        "property uchar red",
        "property uchar green",
        "property uchar blue",
        "end_header",
    ]
    dtype = np.dtype([
        ("x", "<f4"), ("y", "<f4"), ("z", "<f4"),
        ("red", "u1"), ("green", "u1"), ("blue", "u1"),
    ])
    data = np.empty(len(points), dtype=dtype)
    data["x"], data["y"], data["z"] = points.T
    data["red"], data["green"], data["blue"] = colors.T
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as output:
        output.write(("\n".join(header) + "\n").encode("ascii"))
        data.tofile(output)
    return len(points)


def build_depth_output(model_dir: Path, image_dir: Path, output_dir: Path) -> dict:
    try:
        from transformers import AutoImageProcessor, AutoModelForDepthEstimation
    except ImportError as error:
        raise RuntimeError(
            "Depth Anything requires the transformers package. Install backend requirements."
        ) from error

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    processor = AutoImageProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForDepthEstimation.from_pretrained(MODEL_ID).to(device).eval()
    cameras, images, points3d = read_model(str(model_dir), ext=".bin")
    if not images:
        raise RuntimeError("COLMAP model contains no registered images.")

    depth_dir = output_dir / "maps"
    depth_dir.mkdir(parents=True, exist_ok=True)
    all_points, all_colors = [], []
    completed = 0
    started = time.perf_counter()

    with torch.inference_mode():
        for image in sorted(images.values(), key=lambda item: item.name):
            image_path = image_dir / image.name
            if not image_path.is_file():
                continue
            rgb = cv2.cvtColor(cv2.imread(str(image_path)), cv2.COLOR_BGR2RGB)
            if rgb is None:
                continue
            height, width = rgb.shape[:2]
            pil_image = Image.fromarray(rgb)
            inputs = processor(images=pil_image, return_tensors="pt").to(device)
            prediction = model(**inputs).predicted_depth
            prediction = torch.nn.functional.interpolate(
                prediction.unsqueeze(1),
                size=(height, width),
                mode="bicubic",
                align_corners=False,
            ).squeeze().float().cpu().numpy()

            camera = cameras[image.camera_id]
            params = np.asarray(camera.params, dtype=np.float64)
            if camera.model in ("SIMPLE_PINHOLE", "SIMPLE_RADIAL", "RADIAL"):
                fx = fy = params[0]
                cx, cy = params[1:3]
            else:
                fx, fy, cx, cy = params[:4]

            sampled_depth = []
            sampled_z = []
            for point2d in image.xys:
                x, y = np.rint(point2d).astype(int)
                if not (0 <= x < width and 0 <= y < height):
                    continue
                point_id = image.point3D_ids[len(sampled_z)] if False else None
            for point2d, point_id in zip(image.xys, image.point3D_ids):
                if point_id == -1 or point_id not in points3d:
                    continue
                x, y = np.rint(point2d).astype(int)
                if 0 <= x < width and 0 <= y < height:
                    point = points3d[point_id]
                    camera_xyz = qvec2rotmat(image.qvec) @ point.xyz + image.tvec
                    if camera_xyz[2] > 0 and np.isfinite(prediction[y, x]):
                        sampled_depth.append(float(prediction[y, x]))
                        sampled_z.append(float(camera_xyz[2]))

            if len(sampled_depth) >= 8:
                design = np.column_stack([sampled_depth, np.ones(len(sampled_depth))])
                coefficients, _, _, _ = np.linalg.lstsq(design, np.asarray(sampled_z), rcond=None)
                metric_depth = prediction * coefficients[0] + coefficients[1]
            else:
                positive = prediction[np.isfinite(prediction)]
                low, high = np.percentile(positive, [2, 98])
                metric_depth = 0.5 + (prediction - low) / max(high - low, 1e-6) * 4.5

            metric_depth = np.clip(metric_depth, 0.05, 1000.0)
            normalized = cv2.normalize(prediction, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)
            cv2.imwrite(str(depth_dir / f"{Path(image.name).stem}.png"), normalized)

            stride = max(1, int(max(width, height) / 320))
            ys, xs = np.mgrid[0:height:stride, 0:width:stride]
            z = metric_depth[::stride, ::stride]
            x_cam = (xs - cx) * z / fx
            y_cam = (ys - cy) * z / fy
            camera_points = np.stack([x_cam, y_cam, z], axis=-1).reshape(-1, 3)
            rotation = qvec2rotmat(image.qvec)
            world_points = (rotation.T @ (camera_points - np.asarray(image.tvec).reshape(1, 3)).T).T
            sampled_colors = rgb[::stride, ::stride].reshape(-1, 3)
            valid = np.isfinite(world_points).all(axis=1) & (z.reshape(-1) > 0)
            all_points.append(world_points[valid])
            all_colors.append(sampled_colors[valid])
            completed += 1
            logger.info("Depth Anything processed {}/{} images", completed, len(images))

    if not all_points:
        raise RuntimeError("No registered images could be processed for depth.")
    point_count = _write_colored_ply(
        output_dir / "depth_cloud.ply",
        np.concatenate(all_points),
        np.concatenate(all_colors),
    )
    result = {
        "status": "COMPLETED",
        "model": MODEL_ID,
        "images_processed": completed,
        "point_count": point_count,
        "point_cloud": f"/jobs/{output_dir.parents[1].name}/results/depth/depth_cloud.ply",
        "duration_seconds": round(time.perf_counter() - started, 2),
    }
    with (output_dir / "status.json").open("w", encoding="utf-8") as output:
        json.dump(result, output, indent=2)
    return result
