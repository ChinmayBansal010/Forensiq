import os
import shutil
import subprocess

import numpy as np
from pathlib import Path

from app.core.logger import get_logger
from app.pipelines.sfm.colmap_io import read_model, write_model
from app.utils.best_model_selector import select_best_model

logger = get_logger()


def _resolve_colmap_executable() -> str:
    configured_path = os.getenv("COLMAP_EXE")
    if configured_path:
        executable = Path(configured_path).expanduser()
        if executable.is_file():
            return str(executable.resolve())
        raise RuntimeError(f"COLMAP_EXE does not point to a file: {configured_path}")

    executable = shutil.which("colmap")
    if executable:
        return executable

    windows_default = Path(r"C:\tools\colmap\bin\colmap.exe")
    if windows_default.is_file():
        return str(windows_default)

    raise RuntimeError(
        "COLMAP executable not found. Add colmap to PATH or set COLMAP_EXE."
    )


def _get_command_help(colmap: str, command: str) -> str:
    result = subprocess.run(
        [colmap, command, "-h"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
    )
    help_text = result.stdout or ""
    if not help_text:
        raise RuntimeError(f"Unable to read COLMAP help for command: {command}")
    return help_text


def _find_option(help_text: str, candidates: list[str], required: bool = True) -> str | None:
    for option in candidates:
        if f"--{option}" in help_text:
            return option
    if required:
        raise RuntimeError(
            "Installed COLMAP does not expose any of these options: "
            + ", ".join(f"--{option}" for option in candidates)
        )
    return None


def _append_option(command: list[str], option: str | None, value: str) -> None:
    if option is not None:
        command.extend([f"--{option}", value])


def _run_colmap(command: list[str], stage: str) -> None:
    logger.info(f"Starting COLMAP {stage}")
    process = subprocess.Popen(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
    )

    if process.stdout is not None:
        for line in process.stdout:
            logger.info(line.rstrip())

    return_code = process.wait()
    if return_code != 0:
        raise RuntimeError(
            f"COLMAP {stage} failed with exit code {return_code}"
        )


def run_colmap_sfm(
    image_dir: Path,
    output_dir: Path,
) -> Path:
    images = sorted(image_dir.glob("*.jpg"))
    if len(images) < 20:
        raise RuntimeError(
            f"Too few frames for SfM: {len(images)}. "
            "Need at least 20 well-overlapping frames."
        )

    colmap = _resolve_colmap_executable()
    output_dir.mkdir(parents=True, exist_ok=True)

    database_path = output_dir / "database.db"
    sparse_dir = output_dir / "sparse"
    sparse_dir.mkdir(parents=True, exist_ok=True)

    if database_path.exists():
        database_path.unlink()

    for suffix in ("-wal", "-shm"):
        sidecar = Path(f"{database_path}{suffix}")
        if sidecar.exists():
            sidecar.unlink()

    image_dir = image_dir.resolve()
    output_dir = output_dir.resolve()
    database_path = output_dir / "database.db"
    sparse_dir = output_dir / "sparse"

    use_gpu = os.getenv("COLMAP_USE_GPU", "1").strip().lower() not in {
        "0", "false", "no", "off"
    }
    gpu_index = os.getenv("COLMAP_GPU_INDEX", "0")
    max_image_size = os.getenv("COLMAP_MAX_IMAGE_SIZE", "2400")
    max_features = os.getenv("COLMAP_MAX_FEATURES", "8192")
    sequential_overlap = os.getenv("COLMAP_SEQUENTIAL_OVERLAP", "10")
    num_threads = os.getenv("COLMAP_NUM_THREADS", "-1")

    extraction_help = _get_command_help(colmap, "feature_extractor")
    matching_help = _get_command_help(colmap, "sequential_matcher")
    mapper_help = _get_command_help(colmap, "mapper")

    extraction_gpu_option = _find_option(
        extraction_help,
        ["FeatureExtraction.use_gpu", "SiftExtraction.use_gpu"],
    )
    extraction_gpu_index_option = _find_option(
        extraction_help,
        ["FeatureExtraction.gpu_index", "SiftExtraction.gpu_index"],
        required=False,
    )
    extraction_size_option = _find_option(
        extraction_help,
        [
            "FeatureExtraction.max_image_size",
            "SiftExtraction.max_image_size",
            "ImageReader.max_image_size",
        ],
        required=False,
    )
    extraction_features_option = _find_option(
        extraction_help,
        ["SiftExtraction.max_num_features", "FeatureExtraction.max_num_features"],
    )
    extraction_threads_option = _find_option(
        extraction_help,
        ["FeatureExtraction.num_threads", "SiftExtraction.num_threads"],
        required=False,
    )

    matching_gpu_option = _find_option(
        matching_help,
        ["FeatureMatching.use_gpu", "SiftMatching.use_gpu"],
    )
    matching_gpu_index_option = _find_option(
        matching_help,
        ["FeatureMatching.gpu_index", "SiftMatching.gpu_index"],
        required=False,
    )
    matching_limit_option = _find_option(
        matching_help,
        ["SiftMatching.max_num_matches", "FeatureMatching.max_num_matches"],
        required=False,
    )
    guided_matching_option = _find_option(
        matching_help,
        ["SiftMatching.guided_matching", "FeatureMatching.guided_matching"],
        required=False,
    )
    mapper_threads_option = _find_option(
        mapper_help,
        ["Mapper.num_threads"],
        required=False,
    )

    mapper_refine_focal_option = _find_option(
        mapper_help, ["Mapper.ba_refine_focal_length"], required=False
    )
    mapper_refine_principal_option = _find_option(
        mapper_help, ["Mapper.ba_refine_principal_point"], required=False
    )
    mapper_refine_extra_option = _find_option(
        mapper_help, ["Mapper.ba_refine_extra_params"], required=False
    )
    mapper_global_iterations_option = _find_option(
        mapper_help, ["Mapper.ba_global_max_num_iterations"], required=False
    )
    mapper_local_iterations_option = _find_option(
        mapper_help, ["Mapper.ba_local_max_num_iterations"], required=False
    )

    feature_command = [
        colmap,
        "feature_extractor",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--ImageReader.single_camera", "1",
        f"--{extraction_gpu_option}", "1" if use_gpu else "0",
    ]
    _append_option(feature_command, extraction_size_option, max_image_size)
    _append_option(feature_command, extraction_features_option, max_features)
    _append_option(feature_command, extraction_threads_option, num_threads)
    if use_gpu:
        _append_option(feature_command, extraction_gpu_index_option, gpu_index)

    _run_colmap(feature_command, "feature extraction")

    matching_command = [
        colmap,
        "sequential_matcher",
        "--database_path", str(database_path),
        "--SequentialMatching.overlap", sequential_overlap,
        f"--{matching_gpu_option}", "1" if use_gpu else "0",
    ]
    _append_option(matching_command, matching_limit_option, "32768")
    if use_gpu:
        _append_option(matching_command, matching_gpu_index_option, gpu_index)
    _append_option(matching_command, guided_matching_option, "1")

    _run_colmap(matching_command, "sequential matching")

    mapper_command = [
        colmap,
        "mapper",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--output_path", str(sparse_dir),
    ]
    _append_option(mapper_command, mapper_threads_option, num_threads)

    _append_option(mapper_command, mapper_refine_focal_option, "1")
    _append_option(mapper_command, mapper_refine_principal_option, "0")
    _append_option(mapper_command, mapper_refine_extra_option, "1")
    _append_option(mapper_command, mapper_global_iterations_option, "100")
    _append_option(mapper_command, mapper_local_iterations_option, "50")

    _run_colmap(mapper_command, "mapper")

    logger.info("COLMAP SfM completed successfully")

    best_model = select_best_model(sparse_dir)
    logger.info(f"Selected sparse model: {best_model.name}")

    return best_model


def _select_dense_images(images, max_images: int):
    ordered = sorted(images.values(), key=lambda image: image.name)
    if max_images < 20:
        raise ValueError("COLMAP_DENSE_MAX_IMAGES must be at least 20")
    if len(ordered) <= max_images:
        return ordered

    indices = [
        round(index * (len(ordered) - 1) / (max_images - 1))
        for index in range(max_images)
    ]
    return [ordered[index] for index in indices]


def _write_dense_submodel(model_dir: Path, selected_images, output_dir: Path) -> Path:
    cameras, images, points3d = read_model(str(model_dir), ext=".bin")
    selected_ids = {image.id for image in selected_images}
    selected_points = {}

    for point_id, point in points3d.items():
        tracks = [
            (int(image_id), int(point2d_index))
            for image_id, point2d_index in zip(point.image_ids, point.point2D_idxs)
            if int(image_id) in selected_ids
        ]
        if len(tracks) >= 2:
            selected_points[point_id] = point._replace(
                image_ids=np.asarray([item[0] for item in tracks], dtype=np.int32),
                point2D_idxs=np.asarray([item[1] for item in tracks], dtype=np.int32),
            )

    if len(selected_points) < 32:
        raise RuntimeError(
            "Dense MVS subset has fewer than 32 shared sparse points; "
            "the selected views do not provide sufficient overlap."
        )

    selected_image_records = {}
    valid_point_ids = set(selected_points)
    valid_point_ids_array = np.fromiter(valid_point_ids, dtype=np.int64)
    for selected in selected_images:
        image = images[selected.id]
        point_ids = image.point3D_ids.copy()
        point_ids[~np.isin(point_ids, valid_point_ids_array)] = -1
        selected_image_records[image.id] = image._replace(point3D_ids=point_ids)

    camera_ids = {image.camera_id for image in selected_image_records.values()}
    selected_cameras = {
        camera_id: cameras[camera_id]
        for camera_id in camera_ids
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    write_model(
        selected_cameras,
        selected_image_records,
        selected_points,
        str(output_dir),
        ext=".bin",
    )
    logger.info(
        "Prepared COLMAP dense subset: {} registered images, {} shared sparse points",
        len(selected_image_records),
        len(selected_points),
    )
    return output_dir


def run_colmap_dense_mvs(
    model_dir: Path,
    image_dir: Path,
    output_dir: Path,
) -> Path:
    _, registered_images, _ = read_model(str(model_dir), ext=".bin")
    available_images = {
        image_id: image
        for image_id, image in registered_images.items()
        if (image_dir / image.name).is_file()
    }
    max_images = int(os.getenv("COLMAP_DENSE_MAX_IMAGES", "240"))
    selected_images = _select_dense_images(available_images, max_images)
    if len(selected_images) < 20:
        raise RuntimeError(
            f"Too few registered images for dense MVS: {len(selected_images)}"
        )

    use_gpu = os.getenv(
        "COLMAP_DENSE_USE_GPU",
        os.getenv("COLMAP_USE_GPU", "1"),
    ).strip().lower() not in {"0", "false", "no", "off"}
    if not use_gpu:
        raise RuntimeError(
            "COLMAP PatchMatch Stereo requires CUDA; skipping dense MVS because "
            "COLMAP_DENSE_USE_GPU is disabled."
        )

    colmap = _resolve_colmap_executable()
    output_dir.mkdir(parents=True, exist_ok=True)
    dense_dir = output_dir / "dense"
    sparse_subset_dir = output_dir / "dense_sparse"
    if dense_dir.exists():
        shutil.rmtree(dense_dir)
    if sparse_subset_dir.exists():
        shutil.rmtree(sparse_subset_dir)
    dense_dir.mkdir(parents=True, exist_ok=True)
    _write_dense_submodel(model_dir, selected_images, sparse_subset_dir)

    max_image_size = os.getenv("COLMAP_DENSE_MAX_IMAGE_SIZE", "1280")
    gpu_index = os.getenv("COLMAP_GPU_INDEX", "0")
    image_undistorter_help = _get_command_help(colmap, "image_undistorter")
    undistorter_size_option = _find_option(
        image_undistorter_help, ["max_image_size"], required=False
    )
    undistorter_command = [
        colmap,
        "image_undistorter",
        "--image_path", str(image_dir.resolve()),
        "--input_path", str(sparse_subset_dir.resolve()),
        "--output_path", str(dense_dir.resolve()),
        "--output_type", "COLMAP",
    ]
    _append_option(undistorter_command, undistorter_size_option, max_image_size)
    _run_colmap(undistorter_command, "dense image undistortion")

    patch_help = _get_command_help(colmap, "patch_match_stereo")
    patch_options = {
        "gpu": _find_option(patch_help, ["PatchMatchStereo.gpu_index"], required=False),
        "size": _find_option(patch_help, ["PatchMatchStereo.max_image_size"], required=False),
        "geometry": _find_option(patch_help, ["PatchMatchStereo.geom_consistency"], required=False),
        "iterations": _find_option(patch_help, ["PatchMatchStereo.num_iterations"], required=False),
        "window_step": _find_option(patch_help, ["PatchMatchStereo.window_step"], required=False),
        "window_radius": _find_option(patch_help, ["PatchMatchStereo.window_radius"], required=False),
        "samples": _find_option(patch_help, ["PatchMatchStereo.num_samples"], required=False),
    }
    patch_command = [
        colmap,
        "patch_match_stereo",
        "--workspace_path", str(dense_dir.resolve()),
        "--workspace_format", "COLMAP",
    ]
    _append_option(patch_command, patch_options["gpu"], gpu_index)
    _append_option(patch_command, patch_options["size"], max_image_size)
    _append_option(patch_command, patch_options["geometry"], "true")
    _append_option(
        patch_command,
        patch_options["iterations"],
        os.getenv("COLMAP_DENSE_ITERATIONS", "3"),
    )
    _append_option(patch_command, patch_options["window_step"], "2")
    _append_option(patch_command, patch_options["window_radius"], "5")
    _append_option(patch_command, patch_options["samples"], "15")
    _run_colmap(patch_command, "PatchMatch stereo")

    fusion_help = _get_command_help(colmap, "stereo_fusion")
    fusion_options = {
        "input_type": _find_option(
            fusion_help, ["input_type", "StereoFusion.input_type"], required=False
        ),
        "max_image_size": _find_option(
            fusion_help, ["StereoFusion.max_image_size"], required=False
        ),
        "min_pixels": _find_option(
            fusion_help, ["StereoFusion.min_num_pixels"], required=False
        ),
    }
    fused_path = dense_dir / "fused.ply"
    fusion_command = [
        colmap,
        "stereo_fusion",
        "--workspace_path", str(dense_dir.resolve()),
        "--workspace_format", "COLMAP",
        "--output_path", str(fused_path.resolve()),
    ]
    _append_option(fusion_command, fusion_options["input_type"], "geometric")
    _append_option(fusion_command, fusion_options["max_image_size"], max_image_size)
    _append_option(
        fusion_command,
        fusion_options["min_pixels"],
        os.getenv("COLMAP_DENSE_MIN_NUM_PIXELS", "2"),
    )
    _run_colmap(fusion_command, "stereo fusion")

    if not fused_path.is_file() or fused_path.stat().st_size == 0:
        raise RuntimeError(
            "COLMAP dense stereo fusion did not produce a valid point cloud."
        )

    logger.info(
        "COLMAP dense MVS completed using {} of {} registered images: {}",
        len(selected_images),
        len(registered_images),
        fused_path,
    )
    return fused_path
