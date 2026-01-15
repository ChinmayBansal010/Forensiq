import subprocess
from pathlib import Path
import shutil
from app.core.logger import get_logger
from app.utils.best_model_selector import select_best_model

logger = get_logger()

def run_colmap_sfm(
    image_dir: Path,
    output_dir: Path
) -> Path:
    """
    Runs COLMAP sparse reconstruction (SfM) on images.
    """
    
    images = list(image_dir.glob("*.jpg"))
    if len(images) < 20:
        raise RuntimeError(
            f"Too few frames for SfM: {len(images)}. "
            "Need at least 20 well-overlapping frames."
        )

    # colmap = shutil.which("colmap")
    # if colmap is None:
    #     raise RuntimeError("COLMAP not found in PATH")
    colmap = r"C:\tools\colmap\bin\colmap.exe"
    database_path = output_dir / "database.db"
    sparse_dir = output_dir / "sparse"

    output_dir.mkdir(parents=True, exist_ok=True)
    sparse_dir.mkdir(exist_ok=True)

    image_dir = image_dir.resolve()
    output_dir = output_dir.resolve()

    logger.info("Running COLMAP feature extraction")

    result = subprocess.run([
        colmap, "feature_extractor",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--ImageReader.single_camera", "1",
        "--SiftExtraction.use_gpu", "1"
    ], stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True
    )
    
    if result.returncode != 0:
        logger.error(result.stdout)
        raise RuntimeError("COLMAP mapper failed")

    logger.info(result.stdout)

    logger.info("Running COLMAP sequential matcher")

    process =subprocess.Popen([
        colmap, "sequential_matcher",
        "--database_path", str(database_path),
        "--SequentialMatching.overlap", "5"
    ], stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True
    )
    
    for line in process.stdout:
        logger.info(line.strip())

    process.wait()
    
    if process.returncode != 0:
        raise RuntimeError("COLMAP sequential matcher failed")

    logger.info("Running COLMAP mapper")

    process = subprocess.Popen([
        colmap, "mapper",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--output_path", str(sparse_dir)
    ], stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True
    )
    
    for line in process.stdout:
        logger.info(line.strip())

    process.wait()
    
    if process.returncode != 0:
        raise RuntimeError("COLMAP mapper failed")

    logger.info("COLMAP SfM completed successfully")
    
    best_model = select_best_model(sparse_dir)
    logger.info(f"Selected sparse model: {best_model.name}")
    
    return best_model
