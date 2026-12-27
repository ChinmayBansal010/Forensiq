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


def _get_option_namespace(colmap: str, command: str, candidates: list[str]) -> tuple[str, str]:
    result = subprocess.run(
        [colmap, command, "-h"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        check=False,
    )
    help_text = result.stdout or ""

    for namespace in candidates:
        if f"--{namespace}.use_gpu" in help_text:
            return namespace, help_text

    raise RuntimeError(
        f"Unable to identify supported GPU option namespace for COLMAP {command}. "
        f"Run '{colmap} {command} -h' and check the installed COLMAP version."
    )


def _run_colmap(command: list[str], stage: str) -> None:
    logger.info("Starting COLMAP %s", stage)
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

    extraction_namespace, _ = _get_option_namespace(
        colmap,
        "feature_extractor",
        ["FeatureExtraction", "SiftExtraction"],
    )
    matching_namespace, matching_help = _get_option_namespace(
        colmap,
        "sequential_matcher",
        ["FeatureMatching", "SiftMatching"],
    )

    feature_command = [
        colmap,
        "feature_extractor",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--ImageReader.single_camera", "1",
        f"--{extraction_namespace}.max_image_size", max_image_size,
        "--SiftExtraction.max_num_features", max_features,
        f"--{extraction_namespace}.num_threads", num_threads,
        f"--{extraction_namespace}.use_gpu", "1" if use_gpu else "0",
    ]

    if use_gpu:
        feature_command.extend([
            f"--{extraction_namespace}.gpu_index", gpu_index,
        ])

    _run_colmap(feature_command, "feature extraction")

    matching_command = [
        colmap,
        "sequential_matcher",
        "--database_path", str(database_path),
        "--SequentialMatching.overlap", sequential_overlap,
        f"--{matching_namespace}.use_gpu", "1" if use_gpu else "0",
        f"--{matching_namespace}.max_num_matches", "32768",
    ]

    if use_gpu:
        matching_command.extend([
            f"--{matching_namespace}.gpu_index", gpu_index,
        ])

    if "--SiftMatching.guided_matching" in matching_help:
        matching_command.extend([
            "--SiftMatching.guided_matching", "1",
        ])

    _run_colmap(matching_command, "sequential matching")

    mapper_command = [
        colmap,
        "mapper",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--output_path", str(sparse_dir),
        "--Mapper.num_threads", num_threads,
    ]

    _run_colmap(mapper_command, "mapper")

    logger.info("COLMAP SfM completed successfully")

    best_model = select_best_model(sparse_dir)
    logger.info("Selected sparse model: %s", best_model.name)

    return best_model
