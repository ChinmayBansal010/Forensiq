import subprocess
from pathlib import Path
from app.core.logger import get_logger

logger = get_logger()

def normalize_video(
    input_path: Path,
    output_path: Path,
    fps: int = 30
):
    output_path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_exe = r"C:\tools\ffmpeg\bin\ffmpeg.exe"
    cmd = [
        ffmpeg_exe,
        "-y",
        "-i", str(input_path),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-r", str(fps),
        str(output_path)
    ]

    logger.info("Normalizing video for OpenCV compatibility")
    
    try:
        subprocess.run(
            cmd, 
            stdout=subprocess.DEVNULL, 
            stderr=subprocess.PIPE, 
            check=True,
            text=True
        )
        logger.info(f"Normalized video saved to: {output_path.resolve()}")
    except FileNotFoundError:
        logger.error("FFmpeg executable not found. Please ensure FFmpeg is installed and added to PATH.")
        raise
    except subprocess.CalledProcessError as e:
        logger.error(f"FFmpeg process failed with error: {e.stderr}")
        raise