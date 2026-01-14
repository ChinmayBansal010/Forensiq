from pathlib import Path
import pymeshlab
from app.core.logger import get_logger

logger = get_logger()

def convert_ply_to_glb(ply_path: Path, glb_path: Path):
    logger.info("Converting dense PLY (point cloud) to GLB")

    ms = pymeshlab.MeshSet()
    ms.load_new_mesh(str(ply_path))

    # DO NOT compute normals – this is a point cloud
    # DO NOT try to mesh – keep it lightweight

    ms.save_current_mesh(
        str(glb_path),
        save_vertex_color=True
    )

    logger.info(f"Dense point cloud GLB saved at {glb_path}")

    return glb_path
