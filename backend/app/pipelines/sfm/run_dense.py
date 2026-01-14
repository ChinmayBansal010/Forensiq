import subprocess
from pathlib import Path
import shutil
from app.core.logger import get_logger
from app.utils.best_model_selector import select_best_model

logger = get_logger()

def run_colmap_dense(
    # colmap: str,
    image_dir: Path,
    sparse_model: Path,
    output_dir: Path
):
    colmap = r"C:\tools\colmap\bin\colmap.exe"
    dense_dir = output_dir / "dense"
    dense_dir.mkdir(parents=True, exist_ok=True)

    logger.info("Dense: image undistorter")

    result = subprocess.run([
        colmap, "image_undistorter",
        "--image_path", str(image_dir),
        "--input_path", str(sparse_model),
        "--output_path", str(dense_dir),
        "--output_type", "COLMAP",
        "--max_image_size", "2000",
    ], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)

    if result.returncode != 0:
        logger.error(result.stdout)
        raise RuntimeError("COLMAP image_undistorter failed")

    logger.debug(result.stdout)

    logger.info("Dense: patch match stereo")

    process = subprocess.Popen(
        [
            colmap, "patch_match_stereo",
            "--workspace_path", str(dense_dir),
            "--workspace_format", "COLMAP",
            "--PatchMatchStereo.gpu_index", "0"
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    for line in process.stdout:
        logger.info(line.strip())

    process.wait()

    if process.returncode != 0:
        raise RuntimeError("COLMAP patch_match_stereo failed")

    logger.info("Dense: stereo fusion")

    fused_ply = dense_dir / "fused.ply"

    logger.info("Dense: stereo fusion")

    process = subprocess.Popen(
        [
            colmap, "stereo_fusion",
            "--workspace_path", str(dense_dir),
            "--workspace_format", "COLMAP",
            "--input_type", "geometric",
            "--output_path", str(fused_ply),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    for line in process.stdout:
        logger.info(line.strip())

    process.wait()

    if process.returncode != 0:
        raise RuntimeError("COLMAP stereo_fusion failed")

    logger.info("COLMAP dense reconstruction completed")

    return fused_ply
