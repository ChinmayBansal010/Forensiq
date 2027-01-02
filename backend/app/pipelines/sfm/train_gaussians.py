import os
import random
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from gsplat import rasterization
from gsplat.strategy import DefaultStrategy, MCMCStrategy

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import qvec2rotmat, read_model

logger = get_logger()

_SH_C0 = 0.28209479177387814


def _srgb_to_linear(values: np.ndarray) -> np.ndarray:
    values = np.asarray(values, dtype=np.float32)
    return np.where(
        values <= 0.04045,
        values / 12.92,
        np.power((values + 0.055) / 1.055, 2.4),
    ).astype(np.float32)


def _camera_parameters(camera):
    params = np.asarray(camera.params, dtype=np.float64)
    model = camera.model

    if model == "SIMPLE_PINHOLE":
        fx = fy = params[0]
        cx, cy = params[1:3]
        distortion = None
    elif model == "PINHOLE":
        fx, fy, cx, cy = params[:4]
        distortion = None
    elif model == "SIMPLE_RADIAL":
        fx = fy = params[0]
        cx, cy = params[1:3]
        distortion = np.asarray([params[3], 0.0, 0.0, 0.0], dtype=np.float64)
    elif model == "RADIAL":
        fx = fy = params[0]
        cx, cy = params[1:3]
        distortion = np.asarray([params[3], params[4], 0.0, 0.0], dtype=np.float64)
    elif model == "OPENCV":
        fx, fy, cx, cy = params[:4]
        distortion = np.asarray(params[4:8], dtype=np.float64)
    elif model == "FULL_OPENCV":
        fx, fy, cx, cy = params[:4]
        distortion = np.asarray(params[4:12], dtype=np.float64)
    elif model == "OPENCV_FISHEYE":
        fx, fy, cx, cy = params[:4]
        distortion = np.asarray(params[4:8], dtype=np.float64)
    else:
        raise ValueError(
            f"Gaussian training does not support COLMAP camera model {model}"
        )

    intrinsics = np.asarray(
        [[fx, 0.0, cx], [0.0, fy, cy], [0.0, 0.0, 1.0]],
        dtype=np.float32,
    )
    return intrinsics, distortion


def _scale_intrinsics_to_image(
    intrinsics: np.ndarray,
    camera_width: int,
    camera_height: int,
    image_width: int,
    image_height: int,
) -> np.ndarray:
    dimensions = (camera_width, camera_height, image_width, image_height)
    if any(int(value) <= 0 for value in dimensions):
        raise ValueError("Camera and training image dimensions must be positive.")

    scaled = np.asarray(intrinsics, dtype=np.float32).copy()
    scaled[0, :] *= float(image_width) / float(camera_width)
    scaled[1, :] *= float(image_height) / float(camera_height)
    return scaled


def _load_training_image(image_path, camera, max_image_size, device):
    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
    if image is None:
        raise RuntimeError(f"Unable to read COLMAP training image: {image_path}")

    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    image = _srgb_to_linear(image / np.float32(255.0))
    intrinsics, distortion = _camera_parameters(camera)
    height, width = image.shape[:2]
    intrinsics = _scale_intrinsics_to_image(
        intrinsics,
        camera.width,
        camera.height,
        width,
        height,
    )

    if distortion is not None:
        if camera.model == "OPENCV_FISHEYE":
            image = cv2.fisheye.undistortImage(
                image,
                intrinsics,
                distortion.reshape(4, 1),
                Knew=intrinsics,
            )
        else:
            image = cv2.undistort(image, intrinsics, distortion)

    factor = min(1.0, float(max_image_size) / max(width, height))
    if factor < 1.0:
        new_width = max(1, int(round(width * factor)))
        new_height = max(1, int(round(height * factor)))
        image = cv2.resize(
            image,
            (new_width, new_height),
            interpolation=cv2.INTER_AREA,
        )
        intrinsics[0, :] *= new_width / width
        intrinsics[1, :] *= new_height / height

    target = torch.from_numpy(np.ascontiguousarray(image)).to(
        device=device,
        dtype=torch.float32,
    )
    target = target.unsqueeze(0)
    return target, torch.from_numpy(intrinsics).to(device=device).unsqueeze(0)


def _ssim_loss(prediction, target):
    prediction = prediction.permute(0, 3, 1, 2)
    target = target.permute(0, 3, 1, 2)

    mu_x = F.avg_pool2d(prediction, 3, stride=1, padding=1)
    mu_y = F.avg_pool2d(target, 3, stride=1, padding=1)
    sigma_x = F.avg_pool2d(prediction * prediction, 3, 1, 1) - mu_x * mu_x
    sigma_y = F.avg_pool2d(target * target, 3, 1, 1) - mu_y * mu_y
    sigma_xy = F.avg_pool2d(prediction * target, 3, 1, 1) - mu_x * mu_y

    c1 = 0.01 ** 2
    c2 = 0.03 ** 2
    numerator = (2 * mu_x * mu_y + c1) * (2 * sigma_xy + c2)
    denominator = (mu_x.square() + mu_y.square() + c1) * (
        sigma_x + sigma_y + c2
    )
    return 1.0 - (numerator / denominator.clamp_min(1e-8)).mean()


def _spatially_balanced_indices(points, scores, max_count):
    points = np.asarray(points, dtype=np.float32)
    scores = np.asarray(scores, dtype=np.float32).reshape(-1)
    if points.ndim != 2 or points.shape[1] != 3 or len(points) != len(scores):
        raise ValueError("Spatial sampling expects matching Nx3 points and N scores.")
    if max_count < 1:
        raise ValueError("max_count must be at least one.")
    if len(points) <= max_count:
        return np.arange(len(points), dtype=np.int64)

    lower = np.nanmin(points, axis=0)
    axis_extent = np.ptp(points, axis=0).astype(np.float64)
    scene_extent = max(float(np.linalg.norm(axis_extent)), 1e-6)
    active_dimensions = max(
        1,
        int(np.count_nonzero(axis_extent > scene_extent * 1e-5)),
    )
    axis_extent = np.maximum(axis_extent, scene_extent * 1e-5)
    voxel_sizes = axis_extent / max(float(np.sqrt(max_count)), 1.0)
    selected = np.arange(len(points), dtype=np.int64)

    for _ in range(32):
        cells = np.floor((points - lower) / voxel_sizes).astype(np.int64)
        order = np.lexsort((-scores, cells[:, 2], cells[:, 1], cells[:, 0]))
        ordered_cells = cells[order]
        first_in_cell = np.ones(len(order), dtype=bool)
        first_in_cell[1:] = np.any(
            ordered_cells[1:] != ordered_cells[:-1],
            axis=1,
        )
        selected = order[first_in_cell]
        if len(selected) <= max_count:
            return selected
        adjustment = max(
            1.05,
            float((len(selected) / max_count) ** (1.0 / active_dimensions)) * 1.02,
        )
        voxel_sizes *= adjustment

    return selected[
        np.argsort(scores[selected], kind="stable")[-max_count:]
    ]


def _estimate_scene_scale(images) -> float:
    camera_centers = []
    for image in images:
        rotation = qvec2rotmat(image.qvec).astype(np.float64)
        translation = np.asarray(image.tvec, dtype=np.float64)
        if rotation.shape != (3, 3) or translation.shape != (3,):
            continue
        center = -rotation.T @ translation
        if np.isfinite(center).all():
            camera_centers.append(center)

    if len(camera_centers) < 2:
        raise RuntimeError(
            "At least two valid COLMAP camera centres are required to scale "
            "the Gaussian position learning rate."
        )

    centers = np.asarray(camera_centers, dtype=np.float64)
    center_mean = centers.mean(axis=0)
    radius = float(np.linalg.norm(centers - center_mean, axis=1).max())
    if not np.isfinite(radius) or radius <= 1e-6:
        raise RuntimeError(
            "COLMAP camera centres do not provide a valid scene scale."
        )
    return max(radius * 1.1, 1e-3)


def _pca_surface_initialization(points: np.ndarray, neighbor_count: int = 16):
    points = np.asarray(points, dtype=np.float32)
    if points.ndim != 2 or points.shape[1] != 3 or len(points) < 3:
        raise ValueError("PCA initialization expects at least three Nx3 points.")
    if not np.isfinite(points).all():
        raise ValueError("PCA initialization points must be finite.")

    neighbor_count = min(max(3, int(neighbor_count)), len(points))
    distances, neighbor_indices = cKDTree(points).query(points, k=neighbor_count)
    neighbors = points[neighbor_indices]
    centered = neighbors - neighbors.mean(axis=1, keepdims=True)
    covariance = np.einsum("nki,nkj->nij", centered, centered) / float(
        max(neighbor_count - 1, 1)
    )
    eigenvalues, eigenvectors = np.linalg.eigh(covariance)
    eigenvalues = np.maximum(eigenvalues, 0.0)

    spacing_candidates = distances[:, 1:min(4, neighbor_count)]
    spacing_valid = np.isfinite(spacing_candidates) & (spacing_candidates > 1e-7)
    spacing_count = spacing_valid.sum(axis=1)
    spacing = np.divide(
        np.where(spacing_valid, spacing_candidates, 0.0).sum(axis=1),
        np.maximum(spacing_count, 1),
    )
    global_spacing_values = spacing[spacing_count > 0]
    scene_extent = max(float(np.linalg.norm(np.ptp(points, axis=0))), 1e-6)
    fallback_spacing = (
        float(np.median(global_spacing_values))
        if len(global_spacing_values)
        else scene_extent * 1e-4
    )
    spacing = np.where(spacing_count > 0, spacing, max(fallback_spacing, 1e-6))

    tangent_major = np.maximum(
        0.5 * np.sqrt(eigenvalues[:, 2]),
        spacing * 0.35,
    )
    tangent_minor = np.maximum(
        0.5 * np.sqrt(eigenvalues[:, 1]),
        spacing * 0.35,
    )
    normal_scale = np.maximum(
        0.5 * np.sqrt(eigenvalues[:, 0]),
        spacing * 0.025,
    )
    normal_scale = np.minimum(
        normal_scale,
        np.minimum(tangent_major, tangent_minor) * 0.25,
    )
    linear_scales = np.stack(
        [tangent_major, tangent_minor, normal_scale],
        axis=1,
    ).astype(np.float32)

    normals = eigenvectors[:, :, 0]
    tangent_major_axes = eigenvectors[:, :, 2]
    tangent_minor_axes = np.cross(normals, tangent_major_axes)
    tangent_minor_axes /= np.maximum(
        np.linalg.norm(tangent_minor_axes, axis=1, keepdims=True),
        1e-8,
    )
    tangent_major_axes = np.cross(tangent_minor_axes, normals)
    tangent_major_axes /= np.maximum(
        np.linalg.norm(tangent_major_axes, axis=1, keepdims=True),
        1e-8,
    )
    rotations = np.stack(
        [tangent_major_axes, tangent_minor_axes, normals],
        axis=2,
    ).astype(np.float64)
    quaternions_xyzw = Rotation.from_matrix(rotations).as_quat()
    quaternions = quaternions_xyzw[:, [3, 0, 1, 2]].astype(np.float32)
    quaternions /= np.maximum(
        np.linalg.norm(quaternions, axis=1, keepdims=True),
        1e-8,
    )
    quaternions[quaternions[:, 0] < 0.0] *= -1.0

    return np.log(np.maximum(linear_scales, 1e-8)).astype(np.float32), quaternions


def _initial_gaussians(points, max_points, device, dense_point_cloud_path=None):
    xyz = np.empty((0, 3), dtype=np.float32)
    rgb = np.empty((0, 3), dtype=np.float32)

    if dense_point_cloud_path is not None and Path(dense_point_cloud_path).is_file():
        try:
            import open3d as o3d

            dense_cloud = o3d.io.read_point_cloud(str(dense_point_cloud_path))
            dense_xyz = np.asarray(dense_cloud.points, dtype=np.float32)
            dense_rgb = np.asarray(dense_cloud.colors, dtype=np.float32)
            valid = np.isfinite(dense_xyz).all(axis=1)
            if dense_rgb.shape == dense_xyz.shape:
                valid &= np.isfinite(dense_rgb).all(axis=1)
                dense_rgb = _srgb_to_linear(np.clip(dense_rgb, 0.0, 1.0))
            else:
                dense_rgb = np.full_like(dense_xyz, 0.5)
            dense_xyz = dense_xyz[valid]
            dense_rgb = np.clip(dense_rgb[valid], 0.0, 1.0)
            if len(dense_xyz) >= 32:
                if len(dense_xyz) > max_points:
                    selected = _spatially_balanced_indices(
                        dense_xyz,
                        np.zeros(len(dense_rgb), dtype=np.float32),
                        max_points,
                    )
                    dense_xyz = dense_xyz[selected]
                    dense_rgb = dense_rgb[selected]
                xyz, rgb = dense_xyz, dense_rgb
                logger.info(
                    "Using {} dense COLMAP points for PCA Gaussian initialization",
                    len(xyz),
                )
        except Exception:
            logger.exception(
                "Dense point-cloud initialization failed; falling back to sparse COLMAP points"
            )

    if len(xyz) < 32:
        valid_points = [
            point
            for point in points.values()
            if len(point.image_ids) >= 2
            and np.isfinite(point.xyz).all()
            and np.isfinite(point.error)
        ]
        valid_points.sort(
            key=lambda point: (-len(point.image_ids), float(point.error))
        )
        if len(valid_points) > max_points:
            valid_points = valid_points[:max_points]
        if len(valid_points) < 32:
            raise RuntimeError(
                f"COLMAP produced only {len(valid_points)} usable 3D points; "
                "at least 32 are required for Gaussian initialization."
            )
        xyz = np.asarray([point.xyz for point in valid_points], dtype=np.float32)
        rgb = _srgb_to_linear(
            np.asarray([point.rgb for point in valid_points], dtype=np.float32)
            / 255.0
        )

    log_scales, quaternions = _pca_surface_initialization(xyz)
    means = torch.from_numpy(np.ascontiguousarray(xyz)).to(device)
    colors = torch.from_numpy(np.clip(rgb, 0.0, 1.0)).to(device)
    scales = torch.from_numpy(log_scales).to(device)
    initial_quats = torch.from_numpy(quaternions).to(device)

    return means, colors, scales, initial_quats


def _read_colmap_depth_map(path: Path) -> np.ndarray:
    with path.open("rb") as file:
        header = bytearray()
        delimiter_count = 0
        while delimiter_count < 3:
            value = file.read(1)
            if not value:
                raise RuntimeError(f"COLMAP depth-map header is incomplete: {path}")
            header.extend(value)
            if value == b"&":
                delimiter_count += 1

        dimensions = [
            int(value)
            for value in header.decode("ascii").strip("&").split("&")
        ]
        if len(dimensions) != 3:
            raise RuntimeError(f"Invalid COLMAP depth-map dimensions: {path}")
        width, height, channels = dimensions
        if width <= 0 or height <= 0 or channels != 1:
            raise RuntimeError(
                f"Expected a positive single-channel COLMAP depth map: {path}"
            )

        values = np.fromfile(file, dtype="<f4")
    expected_values = width * height * channels
    if values.size != expected_values:
        raise RuntimeError(
            f"COLMAP depth map is truncated: found {values.size} values, "
            f"expected {expected_values}: {path}"
        )
    return values.reshape((width, height, channels), order="F").transpose(
        1, 0, 2
    )[:, :, 0]


def _load_colmap_depth_target(
    depth_map_dir: Path | None,
    image_name: str,
    target_size: tuple[int, int],
):
    if depth_map_dir is None:
        return None, None
    depth_path = depth_map_dir / f"{image_name}.geometric.bin"
    if not depth_path.is_file():
        return None, None

    try:
        depth = _read_colmap_depth_map(depth_path)
    except Exception:
        logger.exception("Could not read COLMAP geometric depth map: {}", depth_path)
        return None, None

    valid = np.isfinite(depth) & (depth > 0.0)
    target_height, target_width = target_size
    if depth.shape != (target_height, target_width):
        interpolation = (
            cv2.INTER_AREA
            if target_width < depth.shape[1] or target_height < depth.shape[0]
            else cv2.INTER_LINEAR
        )
        valid_weight = cv2.resize(
            valid.astype(np.float32),
            (target_width, target_height),
            interpolation=interpolation,
        )
        weighted_depth = cv2.resize(
            np.where(valid, depth, 0.0).astype(np.float32),
            (target_width, target_height),
            interpolation=interpolation,
        )
        valid = valid_weight >= 0.5
        depth = weighted_depth / np.maximum(valid_weight, 1e-6)

    valid &= np.isfinite(depth) & (depth > 0.0)
    depth = np.where(valid, depth, 0.0).astype(np.float32)
    return (
        torch.from_numpy(depth[None, :, :, None]),
        torch.from_numpy(valid[None, :, :, None]),
    )


def _resize_depth_target(depth, valid, height: int, width: int):
    valid_float = valid.float().permute(0, 3, 1, 2)
    weights = F.interpolate(
        valid_float,
        size=(height, width),
        mode="bilinear",
        align_corners=False,
    )
    weighted_depth = F.interpolate(
        (depth * valid.to(dtype=depth.dtype)).permute(0, 3, 1, 2),
        size=(height, width),
        mode="bilinear",
        align_corners=False,
    )
    resized_depth = weighted_depth / weights.clamp_min(1e-6)
    resized_valid = weights > 0.5
    return (
        resized_depth.permute(0, 2, 3, 1).contiguous(),
        resized_valid.permute(0, 2, 3, 1).contiguous(),
    )


def _depth_to_normals(depth: torch.Tensor, intrinsics: torch.Tensor) -> torch.Tensor:
    depth_map = depth[..., 0]
    batch_size, height, width = depth_map.shape
    y, x = torch.meshgrid(
        torch.arange(height, device=depth.device, dtype=depth.dtype),
        torch.arange(width, device=depth.device, dtype=depth.dtype),
        indexing="ij",
    )
    fx = intrinsics[:, 0, 0].view(batch_size, 1, 1)
    fy = intrinsics[:, 1, 1].view(batch_size, 1, 1)
    cx = intrinsics[:, 0, 2].view(batch_size, 1, 1)
    cy = intrinsics[:, 1, 2].view(batch_size, 1, 1)
    points = torch.stack(
        [
            (x.unsqueeze(0) - cx) * depth_map / fx.clamp_min(1e-6),
            (y.unsqueeze(0) - cy) * depth_map / fy.clamp_min(1e-6),
            depth_map,
        ],
        dim=-1,
    )
    horizontal = points[:, 1:-1, 2:] - points[:, 1:-1, :-2]
    vertical = points[:, 2:, 1:-1] - points[:, :-2, 1:-1]
    return F.normalize(
        torch.cross(horizontal, vertical, dim=-1),
        dim=-1,
        eps=1e-6,
    )


def _geometric_regularization_losses(
    rendered_depth: torch.Tensor,
    target_depth: torch.Tensor,
    target_valid: torch.Tensor,
    rendered_alpha: torch.Tensor,
    intrinsics: torch.Tensor,
) -> tuple[torch.Tensor, torch.Tensor]:
    zero = rendered_depth.new_zeros(())
    if rendered_depth.shape[1] < 3 or rendered_depth.shape[2] < 3:
        return zero, zero

    predicted = rendered_depth[..., 0]
    target = target_depth[..., 0]
    alpha = rendered_alpha[..., 0].detach()
    valid = (
        target_valid[..., 0].bool()
        & torch.isfinite(target)
        & torch.isfinite(predicted)
        & (target > 1e-6)
        & (predicted > 1e-6)
        & (alpha > 0.2)
    )
    safe_predicted = torch.where(valid, predicted, torch.ones_like(predicted))
    safe_target = torch.where(valid, target, torch.ones_like(target))
    depth_values = F.smooth_l1_loss(
        torch.log(safe_predicted),
        torch.log(safe_target),
        beta=0.1,
        reduction="none",
    )
    valid_float = valid.to(dtype=depth_values.dtype)
    valid_count = valid_float.sum()
    depth_loss = (depth_values * valid_float).sum() / valid_count.clamp_min(1.0)
    depth_loss = torch.where(valid_count >= 64, depth_loss, zero)

    predicted_normals = _depth_to_normals(rendered_depth, intrinsics)
    safe_target_depth = torch.where(
        target_valid.bool(),
        target_depth,
        torch.zeros_like(target_depth),
    )
    target_normals = _depth_to_normals(safe_target_depth, intrinsics)
    center_valid = valid[:, 1:-1, 1:-1]
    normal_valid = (
        center_valid
        & valid[:, 1:-1, :-2]
        & valid[:, 1:-1, 2:]
        & valid[:, :-2, 1:-1]
        & valid[:, 2:, 1:-1]
    )
    normal_alignment = torch.sum(
        predicted_normals * target_normals,
        dim=-1,
    ).abs().clamp(0.0, 1.0)
    normal_mask = normal_valid.to(dtype=normal_alignment.dtype)
    normal_values = 1.0 - normal_alignment
    normal_count = normal_mask.sum()
    normal_loss = (
        (normal_values * normal_mask).sum()
        / normal_count.clamp_min(1.0)
    )
    normal_loss = torch.where(normal_count >= 64, normal_loss, zero)
    return depth_loss, normal_loss


def _write_gaussian_ply(path, params, max_gaussians: int):
    with torch.no_grad():
        means = params["means"].detach().float().cpu().numpy()
        scales = params["scales"].detach().float().cpu().numpy()
        quats = F.normalize(params["quats"].detach().float(), dim=-1).cpu().numpy()
        opacities = params["opacities"].detach().float().cpu().numpy()
        sh_coefficients = torch.cat(
            [params["sh0"].detach(), params["shN"].detach()],
            dim=1,
        ).float().cpu().numpy()

    sh_basis_count = sh_coefficients.shape[1]
    inferred_sh_degree = int(round(sh_basis_count ** 0.5)) - 1
    if (inferred_sh_degree + 1) ** 2 != sh_basis_count or not 0 <= inferred_sh_degree <= 3:
        raise RuntimeError(
            f"Unsupported Gaussian SH coefficient count: {sh_basis_count}"
        )

    linear_scales = np.exp(np.clip(scales, -20.0, 20.0))
    opacity_values = 1.0 / (1.0 + np.exp(-np.clip(opacities, -30.0, 30.0)))
    scene_extent = max(float(np.linalg.norm(np.ptp(means, axis=0))), 1e-6)
    configured_scale_ratio = float(os.getenv("GSPLAT_EXPORT_MAX_SCALE_RATIO", "0.1"))
    configured_min_opacity = float(os.getenv("GSPLAT_EXPORT_MIN_OPACITY", "0.005"))
    if (
        not np.isfinite(configured_scale_ratio)
        or configured_scale_ratio <= 0.0
        or not np.isfinite(configured_min_opacity)
        or not 0.0 <= configured_min_opacity <= 1.0
    ):
        raise ValueError("Gaussian export filtering thresholds are invalid.")

    max_scale_ratio = min(configured_scale_ratio, 0.1)
    min_opacity = max(configured_min_opacity, 0.005)
    max_scale = scene_extent * max_scale_ratio

    finite = (
        np.isfinite(means).all(axis=1)
        & np.isfinite(scales).all(axis=1)
        & np.isfinite(quats).all(axis=1)
        & np.isfinite(opacities)
        & np.isfinite(sh_coefficients).all(axis=(1, 2))
    )
    largest_scale = linear_scales.max(axis=1)
    smallest_scale = linear_scales.min(axis=1).clip(min=1e-8)
    anisotropy = largest_scale / smallest_scale

    keep_finite = finite
    keep_opacity = opacity_values >= min_opacity
    keep_scale = largest_scale <= max_scale
    keep = keep_finite & keep_opacity & keep_scale

    original_count = len(means)
    logger.info(
        "Gaussian export filter removals: non-finite={}, low-opacity={}, oversized={}",
        int((~keep_finite).sum()),
        int((keep_finite & ~keep_opacity).sum()),
        int((keep_finite & keep_opacity & ~keep_scale).sum()),
    )
    means = means[keep]
    scales = scales[keep]
    quats = quats[keep]
    opacities = opacities[keep]
    sh_coefficients = sh_coefficients[keep]
    opacity_values = opacity_values[keep]

    logger.info(
        "Gaussian export filtering: {} → {} splats (opacity ≥ {:.3f}, max scale {:.5f}; anisotropy reported only)",
        original_count,
        len(means),
        min_opacity,
        max_scale,
    )

    if len(means) == 0:
        raise RuntimeError(
            "Gaussian export filtering removed every splat. Relax the export thresholds."
        )

    if len(means) > max_gaussians:
        selected = _spatially_balanced_indices(
            means,
            opacity_values,
            max_gaussians,
        )
        means = means[selected]
        scales = scales[selected]
        quats = quats[selected]
        opacities = opacities[selected]
        sh_coefficients = sh_coefficients[selected]

    sh_dc = sh_coefficients[:, 0, :]
    sh_rest = sh_coefficients[:, 1:, :].transpose(0, 2, 1).reshape(
        len(sh_coefficients), -1
    )
    normals = np.zeros_like(means, dtype=np.float32)
    columns = np.concatenate(
        [means, normals, sh_dc, sh_rest, opacities[:, None], scales, quats],
        axis=1,
    ).astype("<f4")

    header = [
        "ply",
        "format binary_little_endian 1.0",
        f"element vertex {len(columns)}",
        "property float x",
        "property float y",
        "property float z",
        "property float nx",
        "property float ny",
        "property float nz",
        "property float f_dc_0",
        "property float f_dc_1",
        "property float f_dc_2",
        *[f"property float f_rest_{index}" for index in range(3 * (sh_basis_count - 1))],
        "property float opacity",
        "property float scale_0",
        "property float scale_1",
        "property float scale_2",
        "property float rot_0",
        "property float rot_1",
        "property float rot_2",
        "property float rot_3",
        "end_header",
    ]

    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("wb") as file:
        file.write(("\n".join(header) + "\n").encode("ascii"))
        columns.tofile(file)

    return len(columns)


def _validate_gaussian_ply(
    path: Path,
    expected_count: int,
    expected_sh_degree: int,
) -> int:
    if not path.is_file() or path.stat().st_size == 0:
        raise RuntimeError(f"Gaussian PLY export is missing or empty: {path}")

    vertex_count = None
    property_names = []
    header_complete = False

    with path.open("rb") as file:
        if file.readline().strip() != b"ply":
            raise RuntimeError("Gaussian export is not a valid PLY file.")

        for raw_line in file:
            line = raw_line.decode("ascii").strip()
            if line.startswith("format ") and line != "format binary_little_endian 1.0":
                raise RuntimeError("Gaussian PLY must use binary little-endian encoding.")
            if line.startswith("element vertex "):
                vertex_count = int(line.split()[-1])
            elif line.startswith("property "):
                property_names.append(line.split()[-1])
            elif line == "end_header":
                header_complete = True
                break

        if not header_complete or vertex_count is None:
            raise RuntimeError("Gaussian PLY header is incomplete.")
        if vertex_count <= 0 or vertex_count != expected_count:
            raise RuntimeError(
                f"Gaussian PLY vertex count mismatch: header={vertex_count}, "
                f"expected={expected_count}"
            )
        expected_property_names = [
            "x", "y", "z", "nx", "ny", "nz",
            "f_dc_0", "f_dc_1", "f_dc_2",
            *[f"f_rest_{index}" for index in range(3 * ((expected_sh_degree + 1) ** 2 - 1))],
            "opacity", "scale_0", "scale_1", "scale_2",
            "rot_0", "rot_1", "rot_2", "rot_3",
        ]
        if property_names != expected_property_names:
            raise RuntimeError(
                "Gaussian PLY properties do not match the expected "
                f"SH degree {expected_sh_degree} layout."
            )

        property_count = len(property_names)
        values = np.fromfile(file, dtype="<f4", count=vertex_count * property_count)
        if values.size != vertex_count * property_count:
            raise RuntimeError(
                f"Gaussian PLY is truncated: found {values.size} float values; "
                f"expected {vertex_count * property_count}."
            )
        if file.read(1):
            raise RuntimeError("Gaussian PLY contains unexpected trailing binary data.")
        if not np.isfinite(values).all():
            raise RuntimeError("Gaussian PLY contains non-finite values.")

    return vertex_count


def _linear_to_srgb_tensor(values: torch.Tensor) -> torch.Tensor:
    values = values.clamp(0.0, 1.0)
    srgb = torch.where(
        values <= 0.0031308,
        values * 12.92,
        1.055 * values.pow(1.0 / 2.4) - 0.055,
    )
    return srgb.clamp(0.0, 1.0)


def _evaluate_views(params, views, sh_degree: int, device) -> dict | None:
    if not views:
        return None

    psnr_values = []
    ssim_values = []
    with torch.no_grad():
        for view in views:
            target = view["target"]
            intrinsics = view["intrinsics"]
            if target.device != device:
                target = target.to(device, non_blocking=True)
                intrinsics = intrinsics.to(device, non_blocking=True)

            rendered, _, _ = rasterization(
                means=params["means"],
                quats=F.normalize(params["quats"], dim=-1),
                scales=torch.exp(params["scales"]),
                opacities=torch.sigmoid(params["opacities"]),
                colors=torch.cat([params["sh0"], params["shN"]], dim=1),
                viewmats=view["viewmat"],
                Ks=intrinsics,
                width=target.shape[2],
                height=target.shape[1],
                packed=True,
                sh_degree=sh_degree,
                rasterize_mode="antialiased",
            )
            rendered_srgb = _linear_to_srgb_tensor(rendered)
            target_srgb = _linear_to_srgb_tensor(target)
            mse = float(F.mse_loss(rendered_srgb, target_srgb).item())
            psnr_values.append(-10.0 * float(np.log10(max(mse, 1e-10))))
            ssim_values.append(
                1.0 - float(_ssim_loss(rendered_srgb, target_srgb).item())
            )

    return {
        "psnr": float(np.mean(psnr_values)),
        "ssim": float(np.mean(ssim_values)),
        "views": len(views),
    }


def _active_sh_degree(step: int, max_degree: int, degree_interval: int) -> int:
    if step < 0:
        raise ValueError("Training step cannot be negative.")
    if not 0 <= max_degree <= 3:
        raise ValueError("Maximum SH degree must be between 0 and 3.")
    if degree_interval < 1:
        raise ValueError("SH degree interval must be at least one step.")
    return min(step // degree_interval, max_degree)


def train_gaussian_splats(
    model_dir: Path,
    image_dir: Path,
    output_path: Path,
    dense_point_cloud_path: Path | None = None,
) -> dict:
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA is required for Gaussian Splatting training.")

    device = torch.device("cuda")
    torch.set_float32_matmul_precision("high")

    training_model_dir = Path(model_dir)
    training_image_dir = Path(image_dir)
    depth_map_dir = None
    if dense_point_cloud_path is not None:
        dense_workspace = Path(dense_point_cloud_path).parent
        dense_model_dir = dense_workspace / "sparse"
        dense_image_dir = dense_workspace / "images"
        required_model_files = (
            dense_model_dir / "cameras.bin",
            dense_model_dir / "images.bin",
            dense_model_dir / "points3D.bin",
        )
        if dense_image_dir.is_dir() and all(
            path.is_file() for path in required_model_files
        ):
            training_model_dir = dense_model_dir
            training_image_dir = dense_image_dir
            candidate_depth_dir = dense_workspace / "stereo" / "depth_maps"
            if candidate_depth_dir.is_dir():
                depth_map_dir = candidate_depth_dir
            logger.info(
                "Using COLMAP-undistorted training images and cameras from {}",
                dense_workspace,
            )

    cameras, images, points = read_model(str(training_model_dir), ext=".bin")
    if not images:
        raise RuntimeError("COLMAP model contains no registered images.")

    max_points = int(os.getenv("GSPLAT_MAX_INITIAL_GAUSSIANS", "50000"))
    max_gaussians = int(os.getenv("GSPLAT_MAX_GAUSSIANS", "200000"))
    growth_stop_ratio = float(os.getenv("GSPLAT_GROWTH_STOP_RATIO", "0.98"))
    max_steps = int(os.getenv("GSPLAT_MAX_STEPS", "24000"))
    max_image_size = int(os.getenv("GSPLAT_MAX_IMAGE_SIZE", "1600"))
    refine_stop_ratio = float(os.getenv("GSPLAT_REFINE_STOP_RATIO", "0.92"))
    absgrad_grow_grad2d = float(os.getenv("GSPLAT_ABSGRAD_GROW_GRAD2D", "0.0008"))
    depth_loss_weight = float(os.getenv("GSPLAT_DEPTH_LOSS_WEIGHT", "0.1"))
    normal_loss_weight = float(os.getenv("GSPLAT_NORMAL_LOSS_WEIGHT", "0.025"))
    max_sh_degree = int(os.getenv("GSPLAT_MAX_SH_DEGREE", "3"))
    sh_degree_interval = int(os.getenv("GSPLAT_SH_DEGREE_INTERVAL", "1000"))
    validation_interval = max(100, int(os.getenv("GSPLAT_VALIDATION_INTERVAL", "1000")))
    densification_strategy = os.getenv(
        "GSPLAT_DENSIFICATION_STRATEGY", "default"
    ).strip().lower()
    mcmc_noise_lr = float(os.getenv("GSPLAT_MCMC_NOISE_LR", "500000"))
    opacity_reg = float(
        os.getenv(
            "GSPLAT_OPACITY_REG",
            "0.01" if densification_strategy == "mcmc" else "0.0",
        )
    )
    scale_reg = float(
        os.getenv(
            "GSPLAT_SCALE_REG",
            "0.01" if densification_strategy == "mcmc" else "0.0",
        )
    )
    if densification_strategy not in {"default", "mcmc"}:
        raise ValueError(
            "GSPLAT_DENSIFICATION_STRATEGY must be 'default' or 'mcmc'."
        )
    if not np.isfinite(mcmc_noise_lr) or mcmc_noise_lr <= 0.0:
        raise ValueError("GSPLAT_MCMC_NOISE_LR must be a finite positive value.")
    if (
        not np.isfinite(opacity_reg)
        or opacity_reg < 0.0
        or not np.isfinite(scale_reg)
        or scale_reg < 0.0
    ):
        raise ValueError("Gaussian opacity and scale regularization must be non-negative.")
    if max_steps < 1:
        raise ValueError("GSPLAT_MAX_STEPS must be greater than zero.")
    if max_gaussians < 1:
        raise ValueError("GSPLAT_MAX_GAUSSIANS must be greater than zero.")
    if not 0.0 < growth_stop_ratio <= 1.0:
        raise ValueError("GSPLAT_GROWTH_STOP_RATIO must be in the range (0, 1].")
    if not 0.0 < refine_stop_ratio <= 1.0:
        raise ValueError("GSPLAT_REFINE_STOP_RATIO must be in the range (0, 1].")
    if not np.isfinite(absgrad_grow_grad2d) or absgrad_grow_grad2d <= 0.0:
        raise ValueError("GSPLAT_ABSGRAD_GROW_GRAD2D must be a finite positive value.")
    if (
        not np.isfinite(depth_loss_weight)
        or depth_loss_weight < 0.0
        or not np.isfinite(normal_loss_weight)
        or normal_loss_weight < 0.0
    ):
        raise ValueError("Gaussian geometric loss weights must be finite and non-negative.")
    if max_image_size < 64:
        raise ValueError("GSPLAT_MAX_IMAGE_SIZE must be at least 64.")
    if not 0 <= max_sh_degree <= 3:
        raise ValueError("GSPLAT_MAX_SH_DEGREE must be between 0 and 3.")
    if sh_degree_interval < 1:
        raise ValueError("GSPLAT_SH_DEGREE_INTERVAL must be at least one.")

    means, initial_colors, initial_scales, initial_quats = _initial_gaussians(
        points,
        max_points=max_points,
        device=device,
        dense_point_cloud_path=dense_point_cloud_path,
    )
    initial_gaussian_count = len(means)

    training_views = []
    for image in sorted(images.values(), key=lambda item: item.name):
        image_path = training_image_dir / image.name
        if not image_path.is_file():
            logger.warning("Skipping missing COLMAP image: {}", image_path)
            continue

        camera = cameras[image.camera_id]
        rotation = qvec2rotmat(image.qvec).astype(np.float32)
        viewmat = np.eye(4, dtype=np.float32)
        viewmat[:3, :3] = rotation
        viewmat[:3, 3] = np.asarray(image.tvec, dtype=np.float32)

        target, intrinsics = _load_training_image(
            image_path,
            camera,
            max_image_size,
            torch.device("cpu"),
        )
        depth_target, depth_valid = _load_colmap_depth_target(
            depth_map_dir,
            image.name,
            target.shape[1:3],
        )

        training_views.append(
            {
                "path": image_path,
                "camera": camera,
                "viewmat": torch.from_numpy(viewmat).to(device).unsqueeze(0),
                "target": target,
                "intrinsics": intrinsics,
                "depth_target": depth_target,
                "depth_valid": depth_valid,
            }
        )

    if len(training_views) < 2:
        raise RuntimeError(
            "At least two registered COLMAP images must be available for training."
        )
    geometry_supervision_views = sum(
        view["depth_target"] is not None for view in training_views
    )
    logger.info(
        "Loaded COLMAP geometric depth supervision for {}/{} training views",
        geometry_supervision_views,
        len(training_views),
    )
    if geometry_supervision_views == 0:
        logger.warning(
            "No COLMAP geometric depth maps were found; geometric losses will be skipped."
        )

    validation_views = []
    if len(training_views) >= 12:
        validation_indices = set(range(0, len(training_views), 8))
        validation_views = [
            view for index, view in enumerate(training_views)
            if index in validation_indices
        ]
        training_views = [
            view for index, view in enumerate(training_views)
            if index not in validation_indices
        ]

    all_views = training_views + validation_views
    image_cache_bytes = sum(
        view["target"].numel() * view["target"].element_size()
        + view["intrinsics"].numel() * view["intrinsics"].element_size()
        for view in all_views
    )
    free_memory, _ = torch.cuda.mem_get_info(device)
    cache_images_on_gpu = image_cache_bytes <= free_memory * 0.5

    if cache_images_on_gpu:
        for view in all_views:
            view["target"] = view["target"].to(device)
            view["intrinsics"] = view["intrinsics"].to(device)
        logger.info(
            "Cached {} preprocessed training images on GPU ({:.2f} GB)",
            len(all_views),
            image_cache_bytes / (1024 ** 3),
        )
    else:
        logger.info(
            "Cached {} preprocessed training images in CPU memory ({:.2f} GB); "
            "transferring selected images per iteration",
            len(all_views),
            image_cache_bytes / (1024 ** 3),
        )

    initial_sh = torch.zeros(
        (len(means), (max_sh_degree + 1) ** 2, 3),
        device=device,
        dtype=torch.float32,
    )
    initial_sh[:, 0, :] = (initial_colors - 0.5) / _SH_C0

    scene_scale = _estimate_scene_scale(images.values())
    initial_opacity = 0.5 if densification_strategy == "mcmc" else 0.1
    params = torch.nn.ParameterDict(
        {
            "means": torch.nn.Parameter(means),
            "scales": torch.nn.Parameter(initial_scales),
            "quats": torch.nn.Parameter(initial_quats),
            "opacities": torch.nn.Parameter(
                torch.full(
                    (len(means),),
                    float(np.log(initial_opacity / (1.0 - initial_opacity))),
                    device=device,
                )
            ),
            "sh0": torch.nn.Parameter(initial_sh[:, :1, :].contiguous()),
            "shN": torch.nn.Parameter(initial_sh[:, 1:, :].contiguous()),
        }
    )

    learning_rates = {
        "means": 1.6e-4 * scene_scale,
        "scales": 5.0e-3,
        "quats": 1.0e-3,
        "opacities": 5.0e-2,
        "sh0": 2.5e-3,
        "shN": 2.5e-3 / 20.0,
    }
    optimizers = {
        name: torch.optim.Adam(
            [parameter],
            lr=learning_rates[name],
            eps=1e-15,
            foreach=False,
            fused=False,
        )
        for name, parameter in params.items()
    }

    if densification_strategy == "mcmc":
        strategy = MCMCStrategy(
            cap_max=max_gaussians,
            noise_lr=mcmc_noise_lr,
            refine_start_iter=min(500, max(10, max_steps // 10)),
            refine_stop_iter=max(1, int(max_steps * refine_stop_ratio)),
            refine_every=100,
            min_opacity=0.005,
        )
        absgrad_enabled = False
        if opacity_reg == 0.0 or scale_reg == 0.0:
            logger.warning(
                "MCMC densification is most effective with non-zero opacity "
                "and scale regularization (currently opacity={}, scale={})",
                opacity_reg,
                scale_reg,
            )
    else:
        strategy = DefaultStrategy(
            grow_grad2d=absgrad_grow_grad2d,
            prune_opa=0.005,
            refine_start_iter=min(500, max(10, max_steps // 10)),
            refine_stop_iter=max(1, int(max_steps * refine_stop_ratio)),
            refine_every=100,
            reset_every=max(100, min(3000, max_steps // 2)),
            pause_refine_after_reset=min(max(100, len(training_views)), 1000),
            absgrad=True,
        )
        absgrad_enabled = True

    strategy.check_sanity(params, optimizers)
    strategy_state = (
        strategy.initialize_state()
        if isinstance(strategy, MCMCStrategy)
        else strategy.initialize_state(scene_scale=scene_scale)
    )

    means_scheduler = torch.optim.lr_scheduler.ExponentialLR(
        optimizers["means"],
        gamma=0.01 ** (1.0 / max_steps),
    )
    other_schedulers = {
        name: torch.optim.lr_scheduler.CosineAnnealingLR(
            optimizer,
            T_max=max_steps,
            eta_min=0.0,
        )
        for name, optimizer in optimizers.items()
        if name != "means"
    }

    logger.info(
        "Starting gsplat training: {} images, {} PCA-initialized Gaussians, {} steps, image max {}, scene scale {:.5f}, means LR {:.6g}, strategy {}, max SH degree {}, degree interval {}, AbsGrad threshold {}",
        len(training_views),
        len(means),
        max_steps,
        max_image_size,
        scene_scale,
        learning_rates["means"],
        densification_strategy,
        max_sh_degree,
        sh_degree_interval,
        absgrad_grow_grad2d if absgrad_enabled else 0.0,
    )

    resolution_stages = sorted(
        {min(max_image_size, size) for size in (512, 896, 1280, 1600, 1920)}
        | {max_image_size}
    )
    last_resolution = None
    last_loss = None
    last_active_sh_degree = -1
    best_validation_psnr = float("-inf")
    best_validation_metrics = None
    best_checkpoint_path = output_path.with_suffix(".best.pt")
    best_checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
    growth_stopped = False
    growth_stop_count = max(1, int(max_gaussians * growth_stop_ratio))
    for step in range(max_steps):
        active_sh_degree = _active_sh_degree(
            step,
            max_sh_degree,
            sh_degree_interval,
        )
        if active_sh_degree != last_active_sh_degree:
            logger.info(
                "Activating spherical harmonics degree {} at training step {}",
                active_sh_degree,
                step,
            )
            last_active_sh_degree = active_sh_degree

        view = random.choice(training_views)
        target = view["target"]
        intrinsics = view["intrinsics"]
        depth_target = view["depth_target"]
        depth_valid = view["depth_valid"]
        if target.device != device:
            target = target.to(device, non_blocking=True)
            intrinsics = intrinsics.to(device, non_blocking=True)
        if depth_target is not None:
            depth_target = depth_target.to(device, non_blocking=True)
            depth_valid = depth_valid.to(device, non_blocking=True)

        stage_index = min(
            len(resolution_stages) - 1,
            int((step + 1) * len(resolution_stages) / max_steps),
        )
        stage_resolution = resolution_stages[stage_index]
        if stage_resolution != last_resolution:
            logger.info("Gaussian training resolution stage: {}px", stage_resolution)
            last_resolution = stage_resolution
        source_height, source_width = target.shape[1:3]
        scale = min(1.0, stage_resolution / max(source_width, source_height))
        stage_width = max(1, int(round(source_width * scale)))
        stage_height = max(1, int(round(source_height * scale)))
        if stage_width != source_width or stage_height != source_height:
            target = F.interpolate(
                target.permute(0, 3, 1, 2),
                size=(stage_height, stage_width),
                mode="area",
            ).permute(0, 2, 3, 1).contiguous()
            intrinsics = intrinsics.clone()
            intrinsics[:, 0, :] *= stage_width / source_width
            intrinsics[:, 1, :] *= stage_height / source_height
            if depth_target is not None:
                depth_target, depth_valid = _resize_depth_target(
                    depth_target,
                    depth_valid,
                    stage_height,
                    stage_width,
                )

        rendered, rendered_alpha, info = rasterization(
            means=params["means"],
            quats=F.normalize(params["quats"], dim=-1),
            scales=torch.exp(params["scales"]),
            opacities=torch.sigmoid(params["opacities"]),
            colors=torch.cat([params["sh0"], params["shN"]], dim=1),
            viewmats=view["viewmat"],
            Ks=intrinsics,
            width=target.shape[2],
            height=target.shape[1],
            packed=True,
            sh_degree=active_sh_degree,
            rasterize_mode="antialiased",
            render_mode="RGB+ED",
            absgrad=absgrad_enabled,
        )

        rendered_rgb = rendered[..., :3]
        rendered_depth = rendered[..., 3:4]

        if isinstance(strategy, DefaultStrategy):
            strategy.step_pre_backward(
                params,
                optimizers,
                strategy_state,
                step,
                info,
            )

        photometric_loss = (
            F.l1_loss(rendered_rgb, target)
            + 0.2 * _ssim_loss(rendered_rgb, target)
        )
        depth_loss = rendered_rgb.new_zeros(())
        normal_loss = rendered_rgb.new_zeros(())
        if depth_target is not None:
            depth_loss, normal_loss = _geometric_regularization_losses(
                rendered_depth,
                depth_target,
                depth_valid,
                rendered_alpha,
                intrinsics,
            )
        geometry_ramp = min(
            1.0,
            (step + 1) / max(500, int(max_steps * 0.1)),
        )
        opacity_regularization = (
            opacity_reg * torch.sigmoid(params["opacities"]).mean()
            if opacity_reg > 0.0 else rendered_rgb.new_zeros(())
        )
        scale_regularization = (
            scale_reg * torch.exp(params["scales"]).mean()
            if scale_reg > 0.0 else rendered_rgb.new_zeros(())
        )
        loss = (
            photometric_loss
            + depth_loss_weight * geometry_ramp * depth_loss
            + normal_loss_weight * geometry_ramp * normal_loss
            + opacity_regularization
            + scale_regularization
        )
        loss.backward()

        if (
            isinstance(strategy, DefaultStrategy)
            and not growth_stopped
            and len(params["means"]) >= growth_stop_count
        ):
            strategy.grow_grad2d = float("inf")
            growth_stopped = True
            logger.warning(
                "Gaussian count reached the configured growth budget ({} of {}); "
                "continuing opacity pruning without further densification",
                len(params["means"]),
                max_gaussians,
            )

        for optimizer in optimizers.values():
            optimizer.step()
            optimizer.zero_grad(set_to_none=True)

        means_scheduler.step()
        for scheduler in other_schedulers.values():
            scheduler.step()

        if isinstance(strategy, DefaultStrategy):
            strategy.step_post_backward(
                params,
                optimizers,
                strategy_state,
                step,
                info,
                packed=True,
            )
        else:
            strategy.step_post_backward(
                params,
                optimizers,
                strategy_state,
                step,
                info,
                lr=means_scheduler.get_last_lr()[0],
            )

        last_loss = float(loss.detach().item())
        should_validate = (
            validation_views
            and ((step + 1) % validation_interval == 0 or step + 1 == max_steps)
        )
        if should_validate:
            metrics = _evaluate_views(
                params,
                validation_views,
                sh_degree=active_sh_degree,
                device=device,
            )
            if metrics is not None:
                logger.info(
                    "Gaussian validation at step {}: PSNR {:.3f} dB | SSIM {:.5f}",
                    step + 1,
                    metrics["psnr"],
                    metrics["ssim"],
                )
                if metrics["psnr"] > best_validation_psnr:
                    best_validation_psnr = metrics["psnr"]
                    best_validation_metrics = {
                        **metrics,
                        "step": step + 1,
                        "sh_degree": active_sh_degree,
                    }
                    torch.save(
                        {
                            name: parameter.detach().cpu()
                            for name, parameter in params.items()
                        },
                        best_checkpoint_path,
                    )
        if (step + 1) % 100 == 0 or step == 0:
            logger.info(
                "gsplat step {}/{} | loss {:.6f} | rgb {:.6f} | depth {:.6f} | normal {:.6f} | opacity reg {:.6f} | scale reg {:.6f} | Gaussians {}",
                step + 1,
                max_steps,
                last_loss,
                float(photometric_loss.detach().item()),
                float(depth_loss.detach().item()),
                float(normal_loss.detach().item()),
                float(opacity_regularization.detach().item()),
                float(scale_regularization.detach().item()),
                len(params["means"]),
            )

    if best_validation_metrics is not None and best_checkpoint_path.is_file():
        best_parameters = torch.load(
            best_checkpoint_path,
            map_location=device,
            weights_only=True,
        )
        for name in list(params.keys()):
            params[name] = torch.nn.Parameter(
                best_parameters[name].to(device=device).contiguous()
            )
        best_checkpoint_path.unlink()
        logger.info(
            "Restored best held-out checkpoint: PSNR {:.3f} dB | SSIM {:.5f}",
            best_validation_metrics["psnr"],
            best_validation_metrics["ssim"],
        )

    logger.info("Gaussian optimization finished; synchronizing CUDA before export")
    torch.cuda.synchronize()
    logger.info("Exporting Gaussian PLY to {}", output_path)
    exported_count = _write_gaussian_ply(output_path, params, max_gaussians)
    validated_count = _validate_gaussian_ply(
        output_path,
        exported_count,
        expected_sh_degree=max_sh_degree,
    )
    output_size_mb = output_path.stat().st_size / (1024.0 * 1024.0)

    result = {
        "iterations": max_steps,
        "training_images": len(training_views),
        "initial_gaussian_count": initial_gaussian_count,
        "geometry_supervision_views": geometry_supervision_views,
        "depth_loss_weight": depth_loss_weight,
        "normal_loss_weight": normal_loss_weight,
        "max_image_size": max_image_size,
        "densification_strategy": densification_strategy,
        "scene_scale": round(scene_scale, 6),
        "initial_means_lr": learning_rates["means"],
        "final_means_lr": means_scheduler.get_last_lr()[0],
        "opacity_regularization": opacity_reg,
        "scale_regularization": scale_reg,
        "absgrad_enabled": absgrad_enabled,
        "absgrad_grow_grad2d": absgrad_grow_grad2d if absgrad_enabled else None,
        "gaussian_count": int(len(params["means"])),
        "exported_gaussian_count": exported_count,
        "validated_gaussian_count": validated_count,
        "output_size_mb": round(output_size_mb, 2),
        "final_loss": last_loss,
        "validation_psnr": (
            round(best_validation_metrics["psnr"], 4)
            if best_validation_metrics is not None else None
        ),
        "validation_ssim": (
            round(best_validation_metrics["ssim"], 6)
            if best_validation_metrics is not None else None
        ),
        "validation_views": (
            best_validation_metrics["views"]
            if best_validation_metrics is not None else 0
        ),
        "validation_iteration": (
            best_validation_metrics["step"]
            if best_validation_metrics is not None else None
        ),
        "max_sh_degree": max_sh_degree,
        "final_sh_degree": (
            int(best_validation_metrics["sh_degree"])
            if best_validation_metrics is not None else last_active_sh_degree
        ),
        "sh_degree_interval": sh_degree_interval,
        "model": str(output_path),
    }
    logger.info(
        "Gaussian Splatting PLY validated: {} splats, {:.2f} MB at {}",
        validated_count,
        output_size_mb,
        output_path,
    )
    logger.info("Gaussian Splatting export completed: {}", output_path)
    return result
