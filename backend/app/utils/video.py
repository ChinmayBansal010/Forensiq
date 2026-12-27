import os
import shutil
import subprocess
import time
from pathlib import Path

from app.core.logger import get_logger

logger = get_logger()


def _resolve_ffmpeg_executable() -> str:
    configured_path = os.getenv("FFMPEG_EXE")
    if configured_path:
        executable = Path(configured_path).expanduser()
        if executable.is_file():
            return str(executable.resolve())
        raise RuntimeError(f"FFMPEG_EXE does not point to a file: {configured_path}")

    executable = shutil.which("ffmpeg")
    if executable:
        return executable

    raise RuntimeError(
        "FFmpeg executable not found. Install FFmpeg and add it to PATH, "
        "or set FFMPEG_EXE to its executable path."
    )


def normalize_video(
    input_path: Path,
    output_path: Path,
    fps: float = 5.0,
):
    if not input_path.is_file():
        raise FileNotFoundError(f"Input video does not exist: {input_path}")
    if fps <= 0:
        raise ValueError("fps must be greater than zero")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = _resolve_ffmpeg_executable()
    cmd = [
        ffmpeg_exe,
        "-y",
        "-i", str(input_path),
        "-vf", f"fps={fps:g}",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        str(output_path),
    ]

    logger.info("Normalizing video at {} FPS for OpenCV compatibility", fps)
    started_at = time.perf_counter()

    try:
        subprocess.run(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            check=True,
            text=True,
        )
        elapsed = time.perf_counter() - started_at
        logger.info(
            "Normalized video saved to {} in {:.2f} seconds",
            output_path.resolve(),
            elapsed,
        )
    except subprocess.CalledProcessError as error:
        logger.error("FFmpeg process failed: {}", error.stderr)
        raise
