import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import read_model

logger = get_logger()


def parse_test_psnr(log_text: str) -> dict | None:
    matches = re.findall(
        r"\[ITER\s+(\d+)\]\s+Evaluating\s+test:.*?PSNR\s+(?:tensor\()?"
        r"([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?)",
        log_text,
        flags=re.IGNORECASE,
    )
    if not matches:
        return None

    iteration, psnr = matches[-1]
    return {"iteration": int(iteration), "psnr": float(psnr)}


def _run_logged(
    command: list[str],
    cwd: Path,
    log_path: Path,
    stage: str,
    environment: dict | None = None,
) -> str:
    logger.info("Starting 2DGS {}", stage)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    output_lines = []

    with log_path.open("a", encoding="utf-8") as log_file:
        log_file.write("\n$ " + " ".join(command) + "\n")
        log_file.flush()

        process = subprocess.Popen(
            command,
            cwd=str(cwd),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            env=environment if environment is not None else os.environ.copy(),
        )
        if process.stdout is not None:
            for line in process.stdout:
                output_lines.append(line)
                log_file.write(line)
                log_file.flush()
                logger.info("2DGS {}", line.rstrip())

        return_code = process.wait()

    if return_code != 0:
        raise RuntimeError(
            f"2DGS {stage} failed with exit code {return_code}. "
            f"See the stage log: {log_path}"
        )
    return "".join(output_lines)


def _model_extension(model_dir: Path) -> str:
    if (model_dir / "cameras.bin").is_file():
        return ".bin"
    if (model_dir / "cameras.txt").is_file():
        return ".txt"
    raise RuntimeError(f"No COLMAP cameras.bin or cameras.txt found in {model_dir}")


def _workspace_model_dir(workspace_dir: Path) -> Path:
    candidates = (
        workspace_dir / "sparse" / "0",
        workspace_dir / "sparse",
        workspace_dir,
    )
    for candidate in candidates:
        if (candidate / "cameras.bin").is_file() or (candidate / "cameras.txt").is_file():
            return candidate
    raise RuntimeError(
        f"Undistorted COLMAP sparse model was not found under {workspace_dir}"
    )


def _validate_2dgs_dataset(model_dir: Path, image_dir: Path) -> int:
    extension = _model_extension(model_dir)
    cameras, images, points = read_model(str(model_dir), ext=extension)

    if len(images) < 12:
        raise RuntimeError(
            f"2DGS requires at least 12 registered images for a useful train/test split; found {len(images)}."
        )

    unsupported = sorted({
        camera.model
        for camera in cameras.values()
        if camera.model not in {"PINHOLE", "SIMPLE_PINHOLE"}
    })
    if unsupported:
        raise RuntimeError(
            "The official 2DGS loader only supports undistorted PINHOLE or "
            f"SIMPLE_PINHOLE cameras; found: {', '.join(unsupported)}."
        )

    missing = [
        image.name
        for image in images.values()
        if not (image_dir / image.name).is_file()
    ]
    if missing:
        raise RuntimeError(
            f"Undistorted dataset is missing {len(missing)} COLMAP images; "
            f"first missing image: {missing[0]}"
        )

    off_center = []
    for camera in cameras.values():
        params = np.asarray(camera.params, dtype=np.float64)
        if camera.model == "PINHOLE":
            cx, cy = params[2:4]
        else:
            cx, cy = params[1:3]
        if (
            abs(float(cx) - camera.width * 0.5) > camera.width * 0.05
            or abs(float(cy) - camera.height * 0.5) > camera.height * 0.05
        ):
            off_center.append(camera.id)

    if off_center:
        raise RuntimeError(
            "The official 2DGS COLMAP loader expects approximately centered "
            "principal points; undistorted camera IDs outside the 5% center "
            f"tolerance: {off_center}"
        )

    logger.info(
        "Validated 2DGS COLMAP input: {} images, {} cameras, {} sparse points",
        len(images),
        len(cameras),
        len(points),
    )
    return len(images)


def _create_undistorted_workspace(
    model_dir: Path,
    image_dir: Path,
    workspace_dir: Path,
    max_image_size: int,
) -> Path:
    from app.pipelines.sfm.run_sfm import (
        _append_option,
        _find_option,
        _get_command_help,
        _resolve_colmap_executable,
        _run_colmap,
    )

    if workspace_dir.exists():
        shutil.rmtree(workspace_dir)
    workspace_dir.mkdir(parents=True, exist_ok=True)

    colmap = _resolve_colmap_executable()
    help_text = _get_command_help(colmap, "image_undistorter")
    size_option = _find_option(help_text, ["max_image_size"], required=False)

    command = [
        colmap,
        "image_undistorter",
        "--image_path", str(image_dir.resolve()),
        "--input_path", str(model_dir.resolve()),
        "--output_path", str(workspace_dir.resolve()),
        "--output_type", "COLMAP",
    ]
    _append_option(command, size_option, str(max_image_size))
    _run_colmap(command, "2DGS image undistortion")

    if not (workspace_dir / "images").is_dir():
        raise RuntimeError("COLMAP image_undistorter did not create an images directory.")
    return workspace_dir


def _prepare_dataset(
    model_dir: Path,
    image_dir: Path,
    workspace_dir: Path | None,
    output_dir: Path,
    max_image_size: int,
) -> tuple[Path, int]:
    candidates = []
    if workspace_dir is not None:
        candidates.append(workspace_dir)

    selected_workspace = None
    selected_sparse = None
    for candidate in candidates:
        if not (candidate / "images").is_dir():
            continue
        try:
            sparse_dir = _workspace_model_dir(candidate)
            _validate_2dgs_dataset(sparse_dir, candidate / "images")
            selected_workspace = candidate
            selected_sparse = sparse_dir
            break
        except Exception:
            logger.exception("Existing COLMAP dense workspace is not suitable for 2DGS")

    if selected_workspace is None:
        fallback_workspace = output_dir / "undistorted_workspace"
        selected_workspace = _create_undistorted_workspace(
            model_dir=model_dir,
            image_dir=image_dir,
            workspace_dir=fallback_workspace,
            max_image_size=max_image_size,
        )
        selected_sparse = _workspace_model_dir(selected_workspace)

    image_count = _validate_2dgs_dataset(
        selected_sparse,
        selected_workspace / "images",
    )

    dataset_dir = output_dir / "dataset"
    if dataset_dir.exists() or dataset_dir.is_symlink():
        if dataset_dir.is_symlink() or dataset_dir.is_file():
            dataset_dir.unlink()
        else:
            shutil.rmtree(dataset_dir)

    (dataset_dir / "sparse").mkdir(parents=True, exist_ok=True)
    (dataset_dir / "images").symlink_to(
        (selected_workspace / "images").resolve(),
        target_is_directory=True,
    )
    (dataset_dir / "sparse" / "0").symlink_to(
        selected_sparse.resolve(),
        target_is_directory=True,
    )
    return dataset_dir, image_count


def _subsample(points: np.ndarray, maximum: int = 100000) -> np.ndarray:
    points = np.asarray(points, dtype=np.float64)
    valid = np.isfinite(points).all(axis=1)
    points = points[valid]
    if len(points) > maximum:
        indices = np.random.default_rng(7).choice(
            len(points),
            size=maximum,
            replace=False,
        )
        points = points[indices]
    return points


def _directed_distances(source: np.ndarray, target: np.ndarray) -> np.ndarray:
    if len(source) == 0 or len(target) == 0:
        raise ValueError("Chamfer distance requires two non-empty point sets.")
    tree = cKDTree(target)
    distances, _ = tree.query(source, k=1, workers=-1)
    return np.asarray(distances, dtype=np.float64)


def _point_cloud_geometry(path: Path, maximum: int = 100000) -> np.ndarray | None:
    import open3d as o3d

    cloud = o3d.io.read_point_cloud(str(path))
    if cloud.is_empty():
        return None
    return _subsample(np.asarray(cloud.points), maximum)


def _mesh_geometry(path: Path, maximum: int = 100000) -> np.ndarray | None:
    import open3d as o3d

    mesh = o3d.io.read_triangle_mesh(str(path))
    if mesh.is_empty() or not mesh.has_triangles():
        return None
    sample_count = min(maximum, max(10000, len(mesh.triangles) * 2))
    sampled = mesh.sample_points_uniformly(number_of_points=sample_count)
    return _subsample(np.asarray(sampled.points), maximum)


def _geometry_metrics(
    predicted: np.ndarray | None,
    reference: np.ndarray | None,
    prediction_label: str,
) -> dict | None:
    if predicted is None or reference is None:
        return None
    if len(predicted) < 100 or len(reference) < 100:
        return None

    prediction_to_reference = _directed_distances(predicted, reference)
    reference_to_prediction = _directed_distances(reference, predicted)
    return {
        "prediction_representation": prediction_label,
        "reference": "COLMAP dense MVS fused point cloud",
        "prediction_to_reference_mean_scene_units": float(prediction_to_reference.mean()),
        "prediction_to_reference_p95_scene_units": float(np.percentile(prediction_to_reference, 95)),
        "reference_to_prediction_mean_scene_units": float(reference_to_prediction.mean()),
        "reference_to_prediction_p95_scene_units": float(np.percentile(reference_to_prediction, 95)),
        "symmetric_chamfer_mean_scene_units": float(
            0.5 * (prediction_to_reference.mean() + reference_to_prediction.mean())
        ),
        "sample_count_prediction": int(len(predicted)),
        "sample_count_reference": int(len(reference)),
        "note": "Agreement with COLMAP MVS, not ground-truth accuracy.",
    }


def compare_reconstruction_geometry(
    dense_point_cloud_path: Path | None,
    twodgs_mesh_path: Path,
    three_dgs_ply_path: Path | None,
) -> dict:
    if dense_point_cloud_path is None or not dense_point_cloud_path.is_file():
        return {
            "available": False,
            "reason": "COLMAP dense MVS reference point cloud is unavailable.",
        }

    try:
        reference = _point_cloud_geometry(dense_point_cloud_path)
        twodgs_points = _mesh_geometry(twodgs_mesh_path)
        three_dgs_points = (
            _point_cloud_geometry(three_dgs_ply_path)
            if three_dgs_ply_path is not None and three_dgs_ply_path.is_file()
            else None
        )

        return {
            "available": True,
            "reference": "COLMAP dense MVS fused point cloud",
            "twodgs_mesh_vs_mvs": _geometry_metrics(
                twodgs_points,
                reference,
                "uniform samples from 2DGS extracted mesh",
            ),
            "threedgs_centers_vs_mvs": _geometry_metrics(
                three_dgs_points,
                reference,
                "3DGS Gaussian centers (not a mesh surface)",
            ),
            "interpretation": (
                "These are representation-dependent distances to COLMAP MVS, "
                "not accuracy scores against ground truth. Compare trends and inspect meshes."
            ),
        }
    except Exception as error:
        logger.exception("2DGS geometry comparison failed")
        return {
            "available": False,
            "reason": str(error),
        }


def _validate_2dgs_runtime(
    python_executable: Path,
    repo_dir: Path,
    environment: dict,
) -> dict:
    probe_code = (
        "import json, sys, torch; "
        "capability = torch.cuda.get_device_capability() if torch.cuda.is_available() else None; "
        "print(json.dumps({"
        "'python': sys.version.split()[0], "
        "'torch': torch.__version__, "
        "'cuda': torch.version.cuda, "
        "'cuda_available': torch.cuda.is_available(), "
        "'capability': capability, "
        "'architectures': torch.cuda.get_arch_list() if torch.cuda.is_available() else []"
        "}))"
    )
    probe = subprocess.run(
        [str(python_executable), "-c", probe_code],
        cwd=str(repo_dir),
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    if probe.returncode != 0:
        raise RuntimeError(
            "The isolated 2DGS Python environment could not import PyTorch: "
            + probe.stderr[-2000:]
        )

    try:
        runtime = json.loads(probe.stdout.strip().splitlines()[-1])
    except (IndexError, json.JSONDecodeError) as error:
        raise RuntimeError(
            "The isolated 2DGS Python environment returned invalid CUDA runtime information."
        ) from error

    if not runtime.get("cuda_available"):
        raise RuntimeError(
            "The isolated 2DGS environment cannot access CUDA. "
            "Install a CUDA-enabled PyTorch build and verify the selected GPU."
        )

    capability = runtime.get("capability") or []
    cuda_version = runtime.get("cuda") or "0.0"
    version_match = re.match(r"^(\d+)\.(\d+)", cuda_version)
    cuda_tuple = (
        (int(version_match.group(1)), int(version_match.group(2)))
        if version_match
        else (0, 0)
    )
    architectures = runtime.get("architectures") or []

    if capability and int(capability[0]) >= 12:
        if cuda_tuple < (12, 8) or "sm_120" not in architectures:
            raise RuntimeError(
                "The detected GPU is Blackwell (compute capability 12.x), but the "
                "2DGS environment lacks a PyTorch build with sm_120 support. "
                "Use PyTorch 2.7+ with CUDA 12.8+ (CUDA 13.0 is the current stable "
                "CUDA wheel family), then rebuild the 2DGS CUDA submodules in that "
                "same environment. The upstream PyTorch 2.0 environment.yml is "
                "not suitable for this GPU."
            )

    extension_check = subprocess.run(
        [str(python_executable), "train.py", "-h"],
        cwd=str(repo_dir),
        env=environment,
        capture_output=True,
        text=True,
        check=False,
        timeout=120,
    )
    if extension_check.returncode != 0:
        raise RuntimeError(
            "The 2DGS training entry point could not import its compiled rasterizer "
            "or dependencies. Rebuild the upstream CUDA submodules inside the "
            "configured environment.\n"
            + extension_check.stderr[-2000:]
        )

    logger.info("Validated isolated 2DGS runtime: {}", runtime)
    return runtime


def train_2dgs_backend(
    model_dir: Path,
    image_dir: Path,
    output_dir: Path,
    dense_workspace_dir: Path | None = None,
    dense_point_cloud_path: Path | None = None,
    three_dgs_ply_path: Path | None = None,
) -> dict:
    repo_dir_value = os.getenv("TWODGS_REPO_DIR", "").strip()
    python_value = os.getenv("TWODGS_PYTHON", "").strip()
    if not repo_dir_value or not python_value:
        raise RuntimeError(
            "2DGS is enabled but TWODGS_REPO_DIR or TWODGS_PYTHON is not configured."
        )

    repo_dir = Path(repo_dir_value).expanduser().resolve()
    python_executable = Path(python_value).expanduser()
    if not python_executable.is_file():
        raise RuntimeError(
            "TWODGS_PYTHON must be the absolute path to the Python executable "
            "inside the dedicated surfel_splatting environment."
        )
    if not (repo_dir / "train.py").is_file() or not (repo_dir / "render.py").is_file():
        raise RuntimeError(
            f"TWODGS_REPO_DIR must point to the official 2DGS repository: {repo_dir}"
        )
    rasterizer_dir = repo_dir / "submodules" / "diff-surfel-rasterization"
    if not rasterizer_dir.is_dir():
        raise RuntimeError(
            "2DGS CUDA rasterizer submodule is missing. Clone the official repository "
            "with --recursive and build its submodules in the dedicated environment."
        )

    iterations = int(os.getenv("TWODGS_ITERATIONS", "24000"))
    lambda_normal = float(os.getenv("TWODGS_LAMBDA_NORMAL", "0.05"))
    lambda_dist = float(os.getenv("TWODGS_LAMBDA_DIST", "1000"))
    depth_ratio = float(os.getenv("TWODGS_DEPTH_RATIO", "0"))
    max_image_size = int(os.getenv("TWODGS_MAX_IMAGE_SIZE", "1600"))
    mesh_resolution = int(os.getenv("TWODGS_MESH_RESOLUTION", "1024"))
    gpu_index = os.getenv("TWODGS_GPU_INDEX", "0").strip()

    if iterations < 1:
        raise ValueError("TWODGS_ITERATIONS must be at least one.")
    if lambda_normal < 0 or lambda_dist < 0:
        raise ValueError("2DGS regularization weights cannot be negative.")
    if not 0 <= depth_ratio <= 1:
        raise ValueError("TWODGS_DEPTH_RATIO must be between zero and one.")
    if max_image_size < 64 or mesh_resolution < 128:
        raise ValueError("2DGS image size or mesh resolution is too small.")

    process_environment = os.environ.copy()
    if gpu_index:
        process_environment["CUDA_VISIBLE_DEVICES"] = gpu_index
    _validate_2dgs_runtime(
        python_executable=python_executable,
        repo_dir=repo_dir,
        environment=process_environment,
    )

    output_dir.mkdir(parents=True, exist_ok=True)
    dataset_dir, image_count = _prepare_dataset(
        model_dir=model_dir,
        image_dir=image_dir,
        workspace_dir=dense_workspace_dir,
        output_dir=output_dir,
        max_image_size=max_image_size,
    )

    model_output_dir = output_dir / "model"
    if model_output_dir.exists():
        shutil.rmtree(model_output_dir)
    model_output_dir.mkdir(parents=True, exist_ok=True)

    test_iterations = sorted({min(7000, iterations), iterations})
    train_command = [
        str(python_executable),
        "train.py",
        "-s", str(dataset_dir.resolve()),
        "-m", str(model_output_dir.resolve()),
        "--iterations", str(iterations),
        "--lambda_normal", str(lambda_normal),
        "--lambda_dist", str(lambda_dist),
        "--depth_ratio", str(depth_ratio),
        "--eval",
        "--test_iterations", *[str(value) for value in test_iterations],
        "--save_iterations", str(iterations),
        "--quiet",
    ]

    log_path = output_dir / "training.log"
    if gpu_index:
        env_gpu_index = gpu_index
    else:
        env_gpu_index = None

    training_output = _run_logged(
        train_command,
        cwd=repo_dir,
        log_path=log_path,
        stage="training",
        environment=process_environment,
    )
    evaluation = parse_test_psnr(training_output)

    point_cloud_path = (
        model_output_dir
        / "point_cloud"
        / f"iteration_{iterations}"
        / "point_cloud.ply"
    )
    if not point_cloud_path.is_file() or point_cloud_path.stat().st_size == 0:
        raise RuntimeError(
            f"2DGS training did not produce the expected surfel PLY: {point_cloud_path}"
        )

    render_command = [
        str(python_executable),
        "render.py",
        "-s", str(dataset_dir.resolve()),
        "-m", str(model_output_dir.resolve()),
        "--iteration", "-1",
        "--skip_train",
        "--depth_ratio", str(depth_ratio),
        "--mesh_res", str(mesh_resolution),
    ]
    _run_logged(
        render_command,
        cwd=repo_dir,
        log_path=log_path,
        stage="test rendering and mesh extraction",
        environment=process_environment,
    )

    rendered_iteration = model_output_dir / "train" / f"ours_{iterations}"
    mesh_candidates = [
        rendered_iteration / "fuse_post.ply",
        rendered_iteration / "fuse.ply",
    ]
    mesh_source = next((path for path in mesh_candidates if path.is_file()), None)
    if mesh_source is None:
        raise RuntimeError(
            "2DGS training completed but mesh extraction did not create fuse.ply "
            "or fuse_post.ply. Check the 2DGS training.log."
        )

    surfel_asset = output_dir / "point_cloud.ply"
    mesh_asset = output_dir / "mesh.ply"
    shutil.copy2(point_cloud_path, surfel_asset)
    shutil.copy2(mesh_source, mesh_asset)

    geometry_comparison = compare_reconstruction_geometry(
        dense_point_cloud_path=dense_point_cloud_path,
        twodgs_mesh_path=mesh_asset,
        three_dgs_ply_path=three_dgs_ply_path,
    )

    return {
        "iterations": iterations,
        "training_images": image_count - len(range(0, image_count, 8)),
        "held_out_images": len(range(0, image_count, 8)),
        "evaluation": evaluation,
        "lambda_normal": lambda_normal,
        "lambda_dist": lambda_dist,
        "depth_ratio": depth_ratio,
        "surfel_count": _count_ply_vertices(surfel_asset),
        "surfel_asset": str(surfel_asset),
        "mesh_asset": str(mesh_asset),
        "geometry_comparison": geometry_comparison,
        "model_dir": str(model_output_dir),
        "log_path": str(log_path),
    }


def _count_ply_vertices(path: Path) -> int:
    with path.open("rb") as file:
        if file.readline().strip() != b"ply":
            raise RuntimeError(f"Invalid PLY header: {path}")
        for raw_line in file:
            line = raw_line.decode("ascii").strip()
            if line.startswith("element vertex "):
                return int(line.split()[-1])
            if line == "end_header":
                break
    raise RuntimeError(f"PLY vertex count is missing: {path}")
