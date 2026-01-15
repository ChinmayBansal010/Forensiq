import json
import shutil
from app.core.config import DATA_ROOT
from app.core.job_manager import update_status
from app.pipelines.frame_extract.extract import extract_frames
from app.core.logger import get_logger
from app.utils.video import normalize_video
from app.pipelines.sfm.run_sfm import run_colmap_sfm
from app.pipelines.sfm.run_dense import run_colmap_dense
from app.pipelines.sfm.mesh_dense import build_dense_mesh
from app.pipelines.sfm.parse_output import build_scene_json
from app.pipelines.detection.run_detection import run_detection_and_projection
from app.pipelines.tracking.trajectories import associate_events_to_trajectories
from app.pipelines.reasoning.timeline import generate_timeline
from app.core.job_state import update_job_state, update_stage
logger = get_logger()

def run_pipeline(job_id: str, uid : str):
    try:
        update_job_state(job_id, "RUNNING", uid)
        update_stage(job_id, "UPLOAD", uid)

        job_dir = DATA_ROOT / "jobs" / job_id
        
        input_video = job_dir / "input" / "video.mp4"
        safe_video = job_dir / "input" / "video_safe.mp4"
        frames_dir = job_dir / "frames"
        
        update_stage(job_id, "EXTRACT_FRAMES", uid)
        
        logger.info(f"Starting frame extraction for job {job_id}")
        
        normalize_video(input_video, safe_video)
        extract_frames(
            video_path=safe_video,
            output_dir=frames_dir,
            # target_fps=2.0,
            max_frames=None
        )
        
        logger.info(f"Starting SfM for job {job_id}")
        
        update_stage(job_id, "SFM", uid)
        
        best_model_dir = run_colmap_sfm(
            image_dir=frames_dir,
            output_dir=job_dir / "recon"
        )
        
        if not best_model_dir.exists():
            raise RuntimeError("Selected sparse model does not exist")
        
        # dense_ply = run_colmap_dense(
        #     image_dir=frames_dir,
        #     sparse_model=best_model_dir,
        #     output_dir=job_dir / "recon"
        # )

        # dense_mesh = build_dense_mesh(
        #     dense_ply=dense_ply,
        #     output_mesh=job_dir / "results" / "dense_mesh.ply"
        # )

        
        # dense_glb_path = job_dir / "results" / "dense.glb"

        # convert_ply_to_glb(
        #     ply_path=dense_ply,
        #     glb_path=dense_glb_path
        # )
        
        # results_dir = job_dir / "results"
        # results_dir.mkdir(parents=True, exist_ok=True)

        # public_dense_ply = results_dir / "dense.ply"

        # shutil.copyfile(dense_ply, public_dense_ply)
        
        scene_path = build_scene_json(
            model_dir=best_model_dir,
            output_path=job_dir / "results" / "scene.json",
            # dense_pointcloud=f"/jobs/{job_id}/results/dense_mesh.ply"
        )
        
        update_stage(job_id, "DETECTION", uid)
        
        events_path = run_detection_and_projection(
            frames_dir=job_dir / "frames",
            scene_json_path=scene_path,
            output_path=job_dir / "results" / "events.json"
        )
        
        update_stage(job_id, "TRAJECTORIES", uid)
        
        with open(events_path, "r") as f:
            events = json.load(f)

        trajectories = associate_events_to_trajectories(events)

        traj_path = job_dir / "results" / "trajectories.json"
        
        with open(traj_path, "w") as f:
            json.dump(trajectories, f, indent=2)
        
        update_stage(job_id, "TIMELINE", uid)
        
        with open(traj_path, "r") as f:
            trajectories = json.load(f)

        timeline = generate_timeline(trajectories)

        timeline_path = job_dir / "results" / "timeline.json"
        
        with open(timeline_path, "w") as f:
            json.dump(timeline, f, indent=2)
        
        update_stage(job_id, "COMPLETED", uid)
        update_job_state(job_id, "COMPLETED", uid)

    except Exception as e:
        logger.exception("Pipeline failed")
        update_stage(job_id, "FAILED", uid)
        update_status(job_id, "FAILED", error=str(e))
        
