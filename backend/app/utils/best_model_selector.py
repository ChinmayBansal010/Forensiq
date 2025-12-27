from pathlib import Path
def select_best_model(sparse_dir: Path) -> Path:
    best_model = None
    max_images = 0

    for model_dir in sparse_dir.iterdir():
        if not model_dir.is_dir():
            continue

        images_bin = model_dir / "images.bin"
        if not images_bin.exists():
            continue

        # crude but effective: file size correlates with image count
        size = images_bin.stat().st_size
        if size > max_images:
            max_images = size
            best_model = model_dir

    if best_model is None:
        raise RuntimeError("No valid sparse model produced by COLMAP")

    return best_model
