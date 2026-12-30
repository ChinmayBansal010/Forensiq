import os
import random
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from scipy.spatial import cKDTree
from gsplat import rasterization
from gsplat.strategy import DefaultStrategy

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import qvec2rotmat, read_model

logger = get_logger()

_SH_C0 = 0.28209479177387814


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


def _load_training_image(image_path, camera, max_image_size, device):
    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
    if image is None:
        raise RuntimeError(f"Unable to read COLMAP training image: {image_path}")

    intrinsics, distortion = _camera_parameters(camera)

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

    height, width = image.shape[:2]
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

    image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    target = torch.from_numpy(image).to(device=device, dtype=torch.float32) / 255.0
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
            else:
                dense_rgb = np.full_like(dense_xyz, 0.5)
            dense_xyz = dense_xyz[valid]
            dense_rgb = np.clip(dense_rgb[valid], 0.01, 0.99)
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
                logger.info("Using {} dense COLMAP points for Gaussian initialization", len(xyz))
        except Exception:
            logger.exception("Dense point-cloud initialization failed; falling back to sparse COLMAP points")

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
        rgb = np.asarray([point.rgb for point in valid_points], dtype=np.float32) / 255.0

    distances, _ = cKDTree(xyz).query(xyz, k=min(4, len(xyz)))
    if distances.ndim == 1:
        distances = distances[:, None]
    nearest = np.maximum(
        np.mean(np.square(distances[:, 1:]), axis=1) ** 0.5,
        1e-4,
    )
    log_scales = np.log(nearest * 0.5).astype(np.float32)

    means = torch.from_numpy(xyz).to(device)
    colors = torch.from_numpy(np.clip(rgb, 0.01, 0.99)).to(device)
    scales = torch.from_numpy(
        np.repeat(log_scales[:, None], 3, axis=1)
    ).to(device)

    return means, colors, scales


def _constrain_gaussian_scales(
    means: np.ndarray,
    linear_scales: np.ndarray,
    global_max_scale: float,
    max_anisotropy: float,
) -> np.ndarray:
    means = np.asarray(means, dtype=np.float32)
    constrained = np.asarray(linear_scales, dtype=np.float32).copy()
    if means.ndim != 2 or means.shape[1] != 3:
        raise ValueError("Gaussian means must have shape Nx3.")
    if constrained.shape != means.shape:
        raise ValueError("Gaussian scales must have the same shape as means.")
    if global_max_scale <= 0 or max_anisotropy < 1:
        raise ValueError("Gaussian scale and anisotropy limits must be positive.")

    finite_indices = np.flatnonzero(np.isfinite(means).all(axis=1))
    per_gaussian_max = np.full(
        len(means),
        float(global_max_scale),
        dtype=np.float32,
    )

    if len(finite_indices) >= 2:
        finite_means = means[finite_indices]
        distances = cKDTree(finite_means).query(finite_means, k=2)[0][:, 1]
        valid_distances = distances[
            np.isfinite(distances) & (distances > 1e-8)
        ]
        if len(valid_distances):
            median_spacing = float(np.median(valid_distances))
            robust_spacing = np.clip(
                distances,
                max(median_spacing * 0.25, 1e-6),
                max(median_spacing * 3.0, 1e-6),
            )
            per_gaussian_max[finite_indices] = np.minimum(
                float(global_max_scale),
                robust_spacing * 3.0,
            )

    constrained = np.minimum(
        constrained,
        per_gaussian_max[:, None],
    )
    smallest_scale = np.maximum(constrained.min(axis=1), 1e-8)
    constrained = np.minimum(
        constrained,
        (smallest_scale * float(max_anisotropy))[:, None],
    )
    return np.maximum(constrained, 1e-8)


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
    max_scale = scene_extent * float(os.getenv("GSPLAT_EXPORT_MAX_SCALE_RATIO", "0.08"))
    max_anisotropy = min(
        float(os.getenv("GSPLAT_EXPORT_MAX_ANISOTROPY", "50.0")),
        50.0,
    )
    min_opacity = float(os.getenv("GSPLAT_EXPORT_MIN_OPACITY", "0.002"))
    linear_scales = _constrain_gaussian_scales(
        means,
        linear_scales,
        global_max_scale=max_scale,
        max_anisotropy=max_anisotropy,
    )
    scales = np.log(linear_scales).astype(np.float32)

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
    keep_anisotropy = anisotropy <= max_anisotropy
    keep = keep_finite & keep_opacity & keep_scale & keep_anisotropy

    original_count = len(means)
    logger.info(
        "Gaussian export filter removals: non-finite={}, low-opacity={}, oversized={}, excessive-anisotropy={}",
        int((~keep_finite).sum()),
        int((keep_finite & ~keep_opacity).sum()),
        int((keep_finite & keep_opacity & ~keep_scale).sum()),
        int((keep_finite & keep_opacity & keep_scale & ~keep_anisotropy).sum()),
    )
    means = means[keep]
    scales = scales[keep]
    quats = quats[keep]
    opacities = opacities[keep]
    sh_coefficients = sh_coefficients[keep]
    opacity_values = opacity_values[keep]

    logger.info(
        "Gaussian export filtering: {} → {} splats (opacity ≥ {:.3f}, max scale {:.5f}, anisotropy ≤ {:.1f})",
        original_count,
        len(means),
        min_opacity,
        max_scale,
        max_anisotropy,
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
            mse = float(F.mse_loss(rendered.clamp(0.0, 1.0), target).item())
            psnr_values.append(-10.0 * float(np.log10(max(mse, 1e-10))))
            ssim_values.append(1.0 - float(_ssim_loss(rendered, target).item()))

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

    cameras, images, points = read_model(str(model_dir), ext=".bin")
    if not images:
        raise RuntimeError("COLMAP sparse model contains no registered images.")

    max_points = int(os.getenv("GSPLAT_MAX_INITIAL_GAUSSIANS", "50000"))
    max_gaussians = int(os.getenv("GSPLAT_MAX_GAUSSIANS", "200000"))
    growth_stop_ratio = float(os.getenv("GSPLAT_GROWTH_STOP_RATIO", "0.98"))
    max_steps = int(os.getenv("GSPLAT_MAX_STEPS", "12000"))
    max_image_size = int(os.getenv("GSPLAT_MAX_IMAGE_SIZE", "1280"))
    max_sh_degree = int(os.getenv("GSPLAT_MAX_SH_DEGREE", "3"))
    sh_degree_interval = int(os.getenv("GSPLAT_SH_DEGREE_INTERVAL", "1000"))
    validation_interval = max(100, int(os.getenv("GSPLAT_VALIDATION_INTERVAL", "1000")))
    if max_steps < 1:
        raise ValueError("GSPLAT_MAX_STEPS must be greater than zero.")
    if max_gaussians < 1:
        raise ValueError("GSPLAT_MAX_GAUSSIANS must be greater than zero.")
    if not 0.0 < growth_stop_ratio <= 1.0:
        raise ValueError("GSPLAT_GROWTH_STOP_RATIO must be in the range (0, 1].")
    if max_image_size < 64:
        raise ValueError("GSPLAT_MAX_IMAGE_SIZE must be at least 64.")
    if not 0 <= max_sh_degree <= 3:
        raise ValueError("GSPLAT_MAX_SH_DEGREE must be between 0 and 3.")
    if sh_degree_interval < 1:
        raise ValueError("GSPLAT_SH_DEGREE_INTERVAL must be at least one.")

    means, initial_colors, initial_scales = _initial_gaussians(
        points,
        max_points=max_points,
        device=device,
        dense_point_cloud_path=dense_point_cloud_path,
    )

    training_views = []
    for image in sorted(images.values(), key=lambda item: item.name):
        image_path = image_dir / image.name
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

        training_views.append(
            {
                "path": image_path,
                "camera": camera,
                "viewmat": torch.from_numpy(viewmat).to(device).unsqueeze(0),
                "target": target,
                "intrinsics": intrinsics,
            }
        )

    if len(training_views) < 2:
        raise RuntimeError(
            "At least two registered COLMAP images must be available for training."
        )

    validation_views = []
    if len(training_views) >= 12:
        validation_count = min(8, max(2, len(training_views) // 12))
        validation_indices = set(
            np.linspace(
                1,
                len(training_views) - 2,
                num=validation_count,
                dtype=np.int64,
            ).tolist()
        )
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

    params = torch.nn.ParameterDict(
        {
            "means": torch.nn.Parameter(means),
            "scales": torch.nn.Parameter(initial_scales),
            "quats": torch.nn.Parameter(
                torch.tensor(
                    [1.0, 0.0, 0.0, 0.0],
                    device=device,
                ).repeat(len(means), 1)
            ),
            "opacities": torch.nn.Parameter(
                torch.full(
                    (len(means),),
                    float(np.log(0.1 / 0.9)),
                    device=device,
                )
            ),
            "sh0": torch.nn.Parameter(initial_sh[:, :1, :].contiguous()),
            "shN": torch.nn.Parameter(initial_sh[:, 1:, :].contiguous()),
        }
    )

    learning_rates = {
        "means": 1.6e-4,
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

    scene_extent = float(
        torch.linalg.vector_norm(
            params["means"].amax(dim=0) - params["means"].amin(dim=0)
        ).item()
    )
    scene_extent = max(scene_extent, 1e-3)

    strategy = DefaultStrategy(
        grow_grad2d=0.0002,
        prune_opa=0.005,
        refine_start_iter=min(500, max(10, max_steps // 10)),
        refine_stop_iter=max(1, int(max_steps * 0.85)),
        refine_every=100,
        reset_every=max(100, min(3000, max_steps // 2)),
        pause_refine_after_reset=min(max(100, len(training_views)), 1000),
    )
    strategy.check_sanity(params, optimizers)
    strategy_state = strategy.initialize_state(scene_scale=scene_extent)

    logger.info(
        "Starting gsplat training: {} images, {} initial Gaussians, {} steps, image max {}, max SH degree {}, degree interval {}",
        len(training_views),
        len(means),
        max_steps,
        max_image_size,
        max_sh_degree,
        sh_degree_interval,
    )

    resolution_stages = sorted({min(max_image_size, size) for size in (512, 896, 1280)})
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
        if target.device != device:
            target = target.to(device, non_blocking=True)
            intrinsics = intrinsics.to(device, non_blocking=True)

        stage_index = min(
            len(resolution_stages) - 1,
            step * len(resolution_stages) // max_steps,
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

        rendered, _, info = rasterization(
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
        )

        strategy.step_pre_backward(
            params,
            optimizers,
            strategy_state,
            step,
            info,
        )

        loss = F.l1_loss(rendered, target) + 0.2 * _ssim_loss(rendered, target)
        loss.backward()

        if (
            not growth_stopped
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

        strategy.step_post_backward(
            params,
            optimizers,
            strategy_state,
            step,
            info,
            packed=True,
        )

        means_lr = learning_rates["means"] * (0.1 ** (step / max_steps))
        optimizers["means"].param_groups[0]["lr"] = means_lr

        for optimizer in optimizers.values():
            optimizer.step()
            optimizer.zero_grad(set_to_none=True)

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
                "gsplat step {}/{} | loss {:.6f} | Gaussians {}",
                step + 1,
                max_steps,
                last_loss,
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
