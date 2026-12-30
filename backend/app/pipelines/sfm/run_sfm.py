import os
import shutil
import subprocess
from pathlib import Path

from app.core.logger import get_logger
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

    _run_colmap(mapper_command, "mapper")

    logger.info("COLMAP SfM completed successfully")

    best_model = select_best_model(sparse_dir)
    logger.info(f"Selected sparse model: {best_model.name}")

    return best_model


def run_colmap_dense_mvs(
    model_dir: Path,
    image_dir: Path,
    output_dir: Path,
) -> Path:
    images = sorted(image_dir.glob("*.jpg"))
    if len(images) < 20:
        raise RuntimeError(f"Too few frames for dense MVS: {len(images)}")

    colmap = _resolve_colmap_executable()
    dense_dir = output_dir / "dense"
    dense_dir.mkdir(parents=True, exist_ok=True)
    max_image_size = os.getenv("COLMAP_DENSE_MAX_IMAGE_SIZE", "1600")
    use_gpu = os.getenv("COLMAP_DENSE_USE_GPU", os.getenv("COLMAP_USE_GPU", "1")).strip().lower() not in {
        "0", "false", "no", "off"
    }
    gpu_index = os.getenv("COLMAP_GPU_INDEX", "0")

    undistorter_help = _get_command_help(colmap, "image_undistorter")
    undistorter_size_option = _find_option(undistorter_help, ["max_image_size"], required=False)
    undistorter_command = [
        colmap, "image_undistorter",
        "--image_path", str(image_dir.resolve()),
        "--input_path", str(model_dir.resolve()),
        "--output_path", str(dense_dir.resolve()),
        "--output_type", "COLMAP",
    ]
    _append_option(undistorter_command, undistorter_size_option, max_image_size)
    _run_colmap(undistorter_command, "dense image undistortion")

    patch_help = _get_command_help(colmap, "patch_match_stereo")
    patch_gpu_option = _find_option(patch_help, ["PatchMatchStereo.gpu_index"], required=False)
    patch_geom_option = _find_option(patch_help, ["PatchMatchStereo.geom_consistency"], required=False)
    patch_command = [
        colmap, "patch_match_stereo",
        "--workspace_path", str(dense_dir.resolve()),
        "--workspace_format", "COLMAP",
    ]
    if use_gpu:
        _append_option(patch_command, patch_gpu_option, gpu_index)
    _append_option(patch_command, patch_geom_option, "true")
    _run_colmap(patch_command, "PatchMatch stereo")

    fusion_help = _get_command_help(colmap, "stereo_fusion")
    fusion_input_option = _find_option(fusion_help, ["input_type", "StereoFusion.input_type"], required=False)
    fused_path = dense_dir / "fused.ply"
    fusion_command = [
        colmap, "stereo_fusion",
        "--workspace_path", str(dense_dir.resolve()),
        "--workspace_format", "COLMAP",
        "--output_path", str(fused_path.resolve()),
    ]
    _append_option(fusion_command, fusion_input_option, "geometric")
    _run_colmap(fusion_command, "stereo fusion")

    if not fused_path.is_file() or fused_path.stat().st_size == 0:
        raise RuntimeError("COLMAP dense stereo fusion did not produce a valid point cloud.")
    logger.info("COLMAP dense MVS completed: {}", fused_path)
    return fused_path
