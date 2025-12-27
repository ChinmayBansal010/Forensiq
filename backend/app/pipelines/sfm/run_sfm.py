import subprocess
from pathlib import Path
import shutil
from app.core.logger import get_logger

logger = get_logger()

def run_colmap_sfm(
    image_dir: Path,
    output_dir: Path
):
    """
    Runs COLMAP sparse reconstruction (SfM) on images.
    """

    colmap = shutil.which("colmap")
    if colmap is None:
        raise RuntimeError("COLMAP not found in PATH")

    database_path = output_dir / "database.db"
    sparse_dir = output_dir / "sparse"

    output_dir.mkdir(parents=True, exist_ok=True)
    sparse_dir.mkdir(exist_ok=True)

    image_dir = image_dir.resolve()
    output_dir = output_dir.resolve()

    logger.info("Running COLMAP feature extraction")

    subprocess.run([
        colmap, "feature_extractor",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--ImageReader.single_camera", "1"
    ], check=True)

    logger.info("Running COLMAP exhaustive matcher")

    subprocess.run([
        colmap, "exhaustive_matcher",
        "--database_path", str(database_path)
    ], check=True)

    logger.info("Running COLMAP mapper")

    subprocess.run([
        colmap, "mapper",
        "--database_path", str(database_path),
        "--image_path", str(image_dir),
        "--output_path", str(sparse_dir)
    ], check=True)

    logger.info("COLMAP SfM completed successfully")
