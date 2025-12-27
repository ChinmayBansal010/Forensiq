from pathlib import Path
import os
from dotenv import load_dotenv

load_dotenv()

# Project root = folder containing "backend"
PROJECT_ROOT = Path(__file__).resolve()
while PROJECT_ROOT.name != "backend":
    PROJECT_ROOT = PROJECT_ROOT.parent
PROJECT_ROOT = PROJECT_ROOT.parent  # go one level above backend

DATA_ROOT = Path(os.getenv("DATA_ROOT", PROJECT_ROOT / "data")).resolve()

RAW_VIDEO_DIR = DATA_ROOT / "raw_videos"
FRAME_DIR = DATA_ROOT / "frames"
RECON_DIR = DATA_ROOT / "recon"
RESULTS_DIR = DATA_ROOT / "results"

for d in [DATA_ROOT, RAW_VIDEO_DIR, FRAME_DIR, RECON_DIR, RESULTS_DIR]:
    d.mkdir(parents=True, exist_ok=True)
