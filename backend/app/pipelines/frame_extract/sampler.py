def should_sample(frame_idx: int, fps: float, target_fps: float) -> bool:
    if target_fps <= 0:
        return False
    interval = max(int(round(fps / target_fps)), 1)
    return frame_idx % interval == 0
