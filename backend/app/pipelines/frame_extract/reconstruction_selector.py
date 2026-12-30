import os
import shutil
import time
from pathlib import Path

import cv2

from app.core.logger import get_logger

logger = get_logger()


def select_reconstruction_frames(
    image_dir: Path,
    output_dir: Path,
    source_fps: float = 5.0,
    target_fps: float = 5.0,
    max_frames: int = 1200,
    blur_threshold: float = 60.0,
) -> Path:
    if source_fps <= 0:
        raise ValueError("source_fps must be greater than zero")
    if target_fps <= 0:
        raise ValueError("target_fps must be greater than zero")
    if max_frames < 20:
        raise ValueError("max_frames must be at least 20")

    started_at = time.perf_counter()
    image_paths = sorted(
        path for path in image_dir.glob("*.jpg")
        if path.is_file()
    )
    if len(image_paths) < 20:
        raise RuntimeError(
            f"Too few extracted JPG frames for reconstruction: {len(image_paths)}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    for existing in output_dir.glob("*.jpg"):
        existing.unlink()

    frame_step = max(int(round(source_fps / target_fps)), 1)
    sampled_paths = image_paths[::frame_step][:max_frames]
    diversity_threshold = float(os.getenv("RECON_FRAME_DIVERSITY_THRESHOLD", "4.0"))
    max_skip_frames = max(1, int(os.getenv("RECON_FRAME_MAX_SKIP", "2")))

    records = []
    for index, image_path in enumerate(sampled_paths):
        frame = cv2.imread(str(image_path), cv2.IMREAD_GRAYSCALE)
        if frame is None:
            continue
        sharpness = float(cv2.Laplacian(frame, cv2.CV_64F).var())
        thumbnail = cv2.resize(frame, (64, 64), interpolation=cv2.INTER_AREA)
        records.append((index, image_path, sharpness, thumbnail))

        if (index + 1) % 100 == 0:
            logger.info(
                "Evaluated reconstruction frame quality {}/{}",
                index + 1,
                len(sampled_paths),
            )

    if len(records) < 20:
        raise RuntimeError(
            f"Too few readable reconstruction frames: {len(records)}"
        )

    def select_with_threshold(min_sharpness: float):
        selected = []
        previous_thumbnail = None
        last_selected_index = -max_skip_frames

        for index, image_path, sharpness, thumbnail in records:
            if sharpness < min_sharpness:
                continue

            force_coverage = (
                index - last_selected_index >= max_skip_frames
                or index == records[-1][0]
            )
            novel_view = previous_thumbnail is None
            if previous_thumbnail is not None:
                difference = float(
                    cv2.absdiff(thumbnail, previous_thumbnail).mean()
                )
                novel_view = difference >= diversity_threshold

            if novel_view or force_coverage:
                selected.append(image_path)
                previous_thumbnail = thumbnail
                last_selected_index = index

        return selected

    selected_paths = select_with_threshold(blur_threshold)
    minimum_selected = min(len(records), max(20, int(len(sampled_paths) * 0.35)))

    if len(selected_paths) < minimum_selected:
        logger.warning(
            "Frame novelty/blur filtering retained {} of {} frames; "
            "relaxing the sharpness threshold to preserve camera coverage",
            len(selected_paths),
            len(sampled_paths),
        )
        selected_paths = select_with_threshold(blur_threshold * 0.35)

    if len(selected_paths) < minimum_selected:
        logger.warning(
            "Relaxed frame selection retained only {} frames; "
            "using the sharpest readable frame from temporal bins",
            len(selected_paths),
        )
        fallback_count = min(
            max(minimum_selected, int(len(records) * 0.5)),
            len(records),
        )
        chosen = []
        for bin_index in range(fallback_count):
            start = bin_index * len(records) // fallback_count
            end = max(start + 1, (bin_index + 1) * len(records) // fallback_count)
            best = max(records[start:end], key=lambda item: item[2])
            chosen.append(best)
        selected_paths = [
            item[1] for item in sorted(chosen, key=lambda item: item[0])
        ]

    record_by_index = {record[0]: record for record in records}
    selected_paths_set = set(selected_paths)
    selected_indices = {
        index
        for index, record in record_by_index.items()
        if record[1] in selected_paths_set
    }

    first_index = min(record_by_index)
    last_index = max(record_by_index)
    selected_indices.update((first_index, last_index))

    coverage_added = 0
    cursor = first_index
    while cursor < last_index:
        following = min(
            (index for index in selected_indices if index > cursor),
            default=last_index,
        )
        if following - cursor <= max_skip_frames:
            cursor = following
            continue

        coverage_candidates = [
            record_by_index[index]
            for index in range(cursor + 1, min(last_index, cursor + max_skip_frames) + 1)
            if index in record_by_index
        ]
        if not coverage_candidates:
            next_record = next(
                (record for record in records if record[0] > cursor),
                None,
            )
            if next_record is None:
                break
            selected_indices.add(next_record[0])
            cursor = next_record[0]
            coverage_added += 1
            continue

        best_coverage_record = max(
            coverage_candidates,
            key=lambda record: (record[2], record[0]),
        )
        selected_indices.add(best_coverage_record[0])
        cursor = best_coverage_record[0]
        coverage_added += 1

    selected_paths = [
        record_by_index[index][1]
        for index in sorted(selected_indices)
    ]
    below_relaxed_threshold = sum(
        record_by_index[index][2] < blur_threshold * 0.35
        for index in selected_indices
    )
    logger.info(
        "Temporal coverage enforced across frame indices {}-{}: added {} frames, "
        "including {} below the relaxed sharpness threshold",
        first_index,
        last_index,
        coverage_added,
        below_relaxed_threshold,
    )

    if len(selected_paths) < 20:
        raise RuntimeError(
            f"Too few usable reconstruction frames after selection: {len(selected_paths)}"
        )

    for source_path in selected_paths:
        shutil.copy2(source_path, output_dir / source_path.name)

    elapsed = time.perf_counter() - started_at
    logger.info(
        "Selected {} reconstruction frames from {} extracted frames "
        "({:.2f} FPS target, every {} source frames) in {:.2f} seconds",
        len(selected_paths),
        len(image_paths),
        target_fps,
        frame_step,
        elapsed,
    )
    return output_dir
