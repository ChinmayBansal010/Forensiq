import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import cv2
import numpy as np

from app.pipelines.frame_extract.reconstruction_selector import (
    select_reconstruction_frames,
)
from app.pipelines.sfm.colmap_io import Camera, Image, Point3D
from app.pipelines.sfm.run_sfm import (
    _select_dense_images,
    _write_dense_submodel,
)


class ReconstructionQualityTests(unittest.TestCase):
    def test_dense_view_selection_is_temporally_distributed(self):
        images = {
            index: SimpleNamespace(
                id=index,
                name=f"frame_{index:05d}.jpg",
            )
            for index in range(300)
        }

        selected = _select_dense_images(images, 40)

        self.assertEqual(len(selected), 40)
        self.assertEqual(selected[0].id, 0)
        self.assertEqual(selected[-1].id, 299)
        self.assertEqual(len({image.id for image in selected}), 40)

    def test_dense_submodel_keeps_only_valid_shared_tracks(self):
        camera = Camera(
            id=1,
            model="PINHOLE",
            width=640,
            height=480,
            params=np.asarray([500.0, 500.0, 320.0, 240.0]),
        )
        point_ids = np.arange(1, 42, dtype=np.int64)
        images = {}
        for image_id in (1, 2, 3):
            visible_ids = point_ids if image_id == 1 else point_ids[:-1]
            point2d_count = len(visible_ids)
            images[image_id] = Image(
                id=image_id,
                qvec=np.asarray([1.0, 0.0, 0.0, 0.0]),
                tvec=np.asarray([float(image_id), 0.0, 0.0]),
                camera_id=1,
                name=f"frame_{image_id:05d}.jpg",
                xys=np.zeros((point2d_count, 2), dtype=np.float64),
                point3D_ids=visible_ids.copy(),
            )

        points3d = {}
        for point_id in range(1, 41):
            point2d_index = point_id - 1
            points3d[point_id] = Point3D(
                id=point_id,
                xyz=np.asarray([float(point_id), 0.0, 0.0]),
                rgb=np.asarray([120, 130, 140]),
                error=0.5,
                image_ids=np.asarray([1, 2, 3], dtype=np.int32),
                point2D_idxs=np.asarray(
                    [point2d_index, point2d_index, point2d_index],
                    dtype=np.int32,
                ),
            )
        points3d[41] = Point3D(
            id=41,
            xyz=np.asarray([41.0, 0.0, 0.0]),
            rgb=np.asarray([120, 130, 140]),
            error=0.5,
            image_ids=np.asarray([1], dtype=np.int32),
            point2D_idxs=np.asarray([40], dtype=np.int32),
        )

        selected_images = [images[1], images[3]]
        with tempfile.TemporaryDirectory() as directory:
            output_dir = Path(directory) / "dense_sparse"
            with patch(
                "app.pipelines.sfm.run_sfm.read_model",
                return_value=({1: camera}, images, points3d),
            ), patch("app.pipelines.sfm.run_sfm.write_model") as write_model:
                result = _write_dense_submodel(
                    Path(directory) / "sparse",
                    selected_images,
                    output_dir,
                )

            self.assertEqual(result, output_dir)
            self.assertTrue(write_model.called)
            written_images = write_model.call_args.args[1]
            written_points = write_model.call_args.args[2]
            self.assertEqual(set(written_images), {1, 3})
            self.assertEqual(len(written_points), 40)
            self.assertEqual(int(written_images[1].point3D_ids[-1]), -1)
            self.assertEqual(
                set(written_points[1].image_ids.tolist()),
                {1, 3},
            )

    def test_frame_selection_preserves_minimum_temporal_coverage(self):
        with tempfile.TemporaryDirectory() as directory:
            source_dir = Path(directory) / "source"
            output_dir = Path(directory) / "selected"
            source_dir.mkdir()
            frame = np.zeros((96, 96), dtype=np.uint8)
            cv2.rectangle(frame, (12, 12), (80, 80), 220, 3)
            cv2.line(frame, (0, 48), (95, 48), 120, 2)

            for index in range(40):
                image_path = source_dir / f"frame_{index:05d}.jpg"
                self.assertTrue(cv2.imwrite(str(image_path), frame))

            with patch.dict(
                os.environ,
                {
                    "RECON_FRAME_DIVERSITY_THRESHOLD": "4.0",
                    "RECON_FRAME_MAX_SKIP": "2",
                },
            ):
                select_reconstruction_frames(
                    image_dir=source_dir,
                    output_dir=output_dir,
                    source_fps=5.0,
                    target_fps=5.0,
                    max_frames=1200,
                    blur_threshold=0.0,
                )

            selected = sorted(output_dir.glob("*.jpg"))
            self.assertGreaterEqual(len(selected), 20)
            self.assertLessEqual(len(selected), 40)
            self.assertEqual(selected[0].name, "frame_00000.jpg")
            self.assertEqual(selected[-1].name, "frame_00039.jpg")


if __name__ == "__main__":
    unittest.main()
