import json
import os
import shutil
import subprocess
import time
from pathlib import Path

from app.core.config import DATA_ROOT
from app.pipelines.frame_extract.extract import extract_frames
from app.pipelines.frame_extract.reconstruction_selector import select_reconstruction_frames
from app.core.logger import get_logger
from app.utils.video import normalize_video
from app.pipelines.sfm.run_sfm import run_colmap_sfm
from app.pipelines.sfm.pose_quality import validate_sparse_model
from app.pipelines.sfm.parse_output import build_scene_json
from app.pipelines.detection.run_detection import run_detection_and_projection
from app.pipelines.tracking.trajectories import associate_events_to_trajectories
from app.pipelines.reasoning.timeline import generate_timeline
from app.core.job_state import update_job_state, update_stage

logger = get_logger()

RECONSTRUCTION_FPS = 5.0
MAX_RECONSTRUCTION_FRAMES = 1200


def _convert_gaussian_ply_to_ksplat(input_path: Path, output_path: Path):
    project_root = Path(__file__).resolve().parents[3]
    converter_script = project_root / "web" / "scripts" / "create-ksplat.mjs"
    node_executable = shutil.which("node")

    if node_executable is None:
        raise RuntimeError("Node.js is required to convert Gaussian PLY to KSPLAT.")
    if not converter_script.is_file():
        raise RuntimeError(f"KSPLAT converter script is missing: {converter_script}")

    completed = subprocess.run(
        [
            node_executable,
            str(converter_script),
            str(input_path),
            str(output_path),
            "0",
            "1",
            "2",
        ],
        cwd=project_root,
        check=True,
        capture_output=True,
        text=True,
    )

    if completed.stdout.strip():
        logger.info("{}", completed.stdout.strip())
    if completed.stderr.strip():
        logger.warning("KSPLAT converter: {}", completed.stderr.strip())
    if not output_path.is_file() or output_path.stat().st_size == 0:
        raise RuntimeError("KSPLAT conversion did not create a valid output file.")

    return output_path


def run_pipeline(job_id: str, uid: str):
    try:
        update_job_state(job_id, "RUNNING", uid)
        update_stage(job_id, "UPLOAD", uid)

        job_dir = DATA_ROOT / "jobs" / job_id
        input_video = job_dir / "input" / "video.mp4"
        safe_video = job_dir / "input" / "video_safe.mp4"
        frames_dir = job_dir / "frames"
        reconstruction_frames_dir = job_dir / "recon" / "colmap_images"

        update_stage(job_id, "EXTRACT_FRAMES", uid)
        logger.info("Starting frame processing for job {}", job_id)

        stage_started_at = time.perf_counter()
        normalize_video(input_video, safe_video, fps=RECONSTRUCTION_FPS)
        logger.info(
            "Video normalization stage completed in {:.2f} seconds",
            time.perf_counter() - stage_started_at,
        )

        stage_started_at = time.perf_counter()
        extracted_count = extract_frames(
            video_path=safe_video,
            output_dir=frames_dir,
            max_frames=MAX_RECONSTRUCTION_FRAMES,
        )
        logger.info(
            "Frame extraction stage completed: {} frames in {:.2f} seconds",
            extracted_count,
            time.perf_counter() - stage_started_at,
        )

        logger.info("Preparing optimized COLMAP frame set for job {}", job_id)
        stage_started_at = time.perf_counter()
        select_reconstruction_frames(
            image_dir=frames_dir,
            output_dir=reconstruction_frames_dir,
            source_fps=RECONSTRUCTION_FPS,
            target_fps=RECONSTRUCTION_FPS,
            max_frames=MAX_RECONSTRUCTION_FRAMES,
            blur_threshold=60.0,
        )
        logger.info(
            "Reconstruction frame selection completed in {:.2f} seconds",
            time.perf_counter() - stage_started_at,
        )

        logger.info("Starting SfM for job {}", job_id)
        update_stage(job_id, "SFM", uid)

        best_model_dir = run_colmap_sfm(
            image_dir=reconstruction_frames_dir,
            output_dir=job_dir / "recon",
        )

        if not best_model_dir.exists():
            raise RuntimeError("Selected sparse model does not exist")

        pose_quality = validate_sparse_model(best_model_dir)
        if not pose_quality["accepted"]:
            reasons = "; ".join(pose_quality["rejection_reasons"])
            raise RuntimeError(
                "COLMAP sparse model rejected by camera-pose quality checks: "
                + reasons
            )

        dense_point_cloud_path = None
        dense_pointcloud_asset = None
        dense_enabled = os.getenv("COLMAP_DENSE_MVS_ENABLED", "1").strip().lower() not in {
            "0", "false", "no", "off"
        }
        if dense_enabled:
            try:
                from app.pipelines.sfm.run_sfm import run_colmap_dense_mvs

                dense_point_cloud_path = run_colmap_dense_mvs(
                    model_dir=best_model_dir,
                    image_dir=reconstruction_frames_dir,
                    output_dir=job_dir / "recon",
                )
            except Exception:
                logger.exception(
                    "Dense MVS failed for job {}; continuing with sparse COLMAP initialization",
                    job_id,
                )

        if dense_point_cloud_path is not None:
            try:
                dense_asset_path = job_dir / "results" / "dense" / "fused.ply"
                dense_asset_path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(dense_point_cloud_path, dense_asset_path)
                dense_pointcloud_asset = (
                    f"/jobs/{job_id}/results/dense/fused.ply"
                )
                logger.info(
                    "Published dense point cloud for viewer: {}",
                    dense_asset_path,
                )
            except Exception:
                logger.exception(
                    "Could not publish dense point cloud for viewer; "
                    "Gaussian training will still use the original dense MVS output",
                )

        scene_path = build_scene_json(
            model_dir=best_model_dir,
            output_path=job_dir / "results" / "scene.json",
            dense_pointcloud=dense_pointcloud_asset,
        )

        update_stage(job_id, "GAUSSIAN_SPLATTING", uid)
        gaussian_path = job_dir / "results" / "gaussian" / "point_cloud.ply"
        gaussian_started_at = time.perf_counter()
        gaussian_result = None
        logger.info(
            "Gaussian Splatting training starting for job {} using COLMAP model {}",
            job_id,
            best_model_dir,
        )
        try:
            from app.pipelines.sfm.train_gaussians import train_gaussian_splats

            gaussian_result = train_gaussian_splats(
                model_dir=best_model_dir,
                image_dir=reconstruction_frames_dir,
                output_path=gaussian_path,
                dense_point_cloud_path=dense_point_cloud_path,
            )
            if not gaussian_path.is_file() or gaussian_path.stat().st_size == 0:
                raise RuntimeError(
                    "Gaussian training returned without creating a non-empty PLY file"
                )

            gaussian_asset_path = gaussian_path
            ksplat_path = gaussian_path.with_suffix(".ksplat")
            try:
                gaussian_asset_path = _convert_gaussian_ply_to_ksplat(
                    gaussian_path,
                    ksplat_path,
                )
                gaussian_result["optimized_model"] = str(gaussian_asset_path)
                gaussian_result["optimized_output_size_mb"] = round(
                    gaussian_asset_path.stat().st_size / (1024.0 * 1024.0),
                    2,
                )
            except Exception:
                logger.exception(
                    "KSPLAT conversion failed for job {}; serving validated PLY instead",
                    job_id,
                )

            with open(scene_path, "r", encoding="utf-8") as file:
                scene = json.load(file)
            scene_assets = scene.setdefault("assets", {})
            scene_assets["gaussian_splats"] = (
                f"/jobs/{job_id}/results/gaussian/{gaussian_asset_path.name}"
            )
            scene_assets["gaussian_splats_ply"] = (
                f"/jobs/{job_id}/results/gaussian/{gaussian_path.name}"
            )
            scene_assets["gaussian_splats_sh_degree"] = max(
                0,
                min(int(gaussian_result["final_sh_degree"]), 3),
            )
            with open(scene_path, "w", encoding="utf-8") as file:
                json.dump(scene, file, indent=2)
            logger.info(
                "Gaussian Splatting completed for job {} in {:.2f} seconds: {}",
                job_id,
                time.perf_counter() - gaussian_started_at,
                gaussian_result,
            )
        except Exception:
            logger.exception(
                "Gaussian Splatting failed for job {} after {:.2f} seconds; "
                "continuing with COLMAP results",
                job_id,
                time.perf_counter() - gaussian_started_at,
            )

        twodgs_enabled = os.getenv(
            "TWODGS_ENABLED", "false"
        ).strip().lower() in {"1", "true", "yes", "on"}
        if twodgs_enabled:
            twodgs_started_at = time.perf_counter()
            try:
                from app.pipelines.sfm.train_2dgs import train_2dgs_backend

                dense_workspace_dir = job_dir / "recon" / "dense"
                if not (dense_workspace_dir / "images").is_dir():
                    dense_workspace_dir = None

                twodgs_result = train_2dgs_backend(
                    model_dir=best_model_dir,
                    image_dir=reconstruction_frames_dir,
                    output_dir=job_dir / "results" / "twodgs",
                    dense_workspace_dir=dense_workspace_dir,
                    dense_point_cloud_path=dense_point_cloud_path,
                    three_dgs_ply_path=(
                        gaussian_path if gaussian_path.is_file() else None
                    ),
                )

                with open(scene_path, "r", encoding="utf-8") as file:
                    scene = json.load(file)

                scene_assets = scene.setdefault("assets", {})
                scene_assets["twodgs_surfels"] = (
                    f"/jobs/{job_id}/results/twodgs/point_cloud.ply"
                )
                scene_assets["twodgs_mesh"] = (
                    f"/jobs/{job_id}/results/twodgs/mesh.ply"
                )

                twodgs_evaluation = twodgs_result.get("evaluation") or {}
                threedgs_evaluation = gaussian_result or {}
                scene["reconstruction_comparison"] = {
                    "evaluation_protocol": {
                        "holdout": (
                            "Every 8th lexicographically sorted COLMAP image "
                            "(indices 0, 8, 16, ...)."
                        ),
                        "twodgs_training_images": twodgs_result["training_images"],
                        "twodgs_held_out_images": twodgs_result["held_out_images"],
                        "threedgs_training_images": threedgs_evaluation.get(
                            "training_images"
                        ),
                        "threedgs_held_out_images": threedgs_evaluation.get(
                            "validation_views"
                        ),
                    },
                    "novel_view_rendering": {
                        "metric": "PSNR (dB), higher is better",
                        "twodgs": {
                            "psnr": twodgs_evaluation.get("psnr"),
                            "iteration": twodgs_evaluation.get("iteration"),
                        },
                        "threedgs": {
                            "psnr": threedgs_evaluation.get("validation_psnr"),
                            "ssim": threedgs_evaluation.get("validation_ssim"),
                            "iteration": threedgs_evaluation.get(
                                "validation_iteration"
                            ),
                        },
                    },
                    "surface_geometry": twodgs_result["geometry_comparison"],
                    "interpretation": (
                        "Novel-view scores use the same held-out camera indices. "
                        "Geometry distances measure agreement with COLMAP MVS, "
                        "not ground-truth accuracy."
                    ),
                }
                with open(scene_path, "w", encoding="utf-8") as file:
                    json.dump(scene, file, indent=2)

                logger.info(
                    "2DGS completed for job {} in {:.2f} seconds: {}",
                    job_id,
                    time.perf_counter() - twodgs_started_at,
                    twodgs_result,
                )
            except Exception:
                logger.exception(
                    "2DGS failed for job {} after {:.2f} seconds; "
                    "preserving the COLMAP and 3DGS outputs",
                    job_id,
                    time.perf_counter() - twodgs_started_at,
                )

        update_stage(job_id, "DETECTION", uid)
        events_path = run_detection_and_projection(
            frames_dir=frames_dir,
            scene_json_path=scene_path,
            output_path=job_dir / "results" / "events.json",
        )

        update_stage(job_id, "TRAJECTORIES", uid)
        with open(events_path, "r", encoding="utf-8") as file:
            events = json.load(file)

        trajectories = associate_events_to_trajectories(events)
        traj_path = job_dir / "results" / "trajectories.json"

        with open(traj_path, "w", encoding="utf-8") as file:
            json.dump(trajectories, file, indent=2)

        update_stage(job_id, "TIMELINE", uid)
        with open(traj_path, "r", encoding="utf-8") as file:
            trajectories = json.load(file)

        timeline = generate_timeline(trajectories)
        timeline_path = job_dir / "results" / "timeline.json"

        with open(timeline_path, "w", encoding="utf-8") as file:
            json.dump(timeline, file, indent=2)

        update_stage(job_id, "COMPLETED", uid)
        update_job_state(job_id, "COMPLETED", uid)

    except Exception:
        logger.exception("Pipeline failed for job {}", job_id)
        try:
            update_job_state(
                job_id,
                "FAILED",
                uid,
                error="The reconstruction failed. Check the server logs using the job ID.",
            )
            update_stage(job_id, "FAILED", uid)
        except Exception:
            logger.exception("Could not save failed pipeline state for job {}", job_id)
