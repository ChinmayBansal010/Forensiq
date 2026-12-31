import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from app.pipelines.sfm.pose_quality import analyze_sparse_model, validate_sparse_model


class PoseQualityTests(unittest.TestCase):
    def _image(self, index, x, rotation=None):
        matrix = np.eye(3) if rotation is None else rotation
        return SimpleNamespace(
            name=f"frame_{index:05d}.jpg",
            tvec=np.asarray([-x, 0.0, 0.0], dtype=np.float64),
            point3D_ids=np.arange(1, 51, dtype=np.int64),
            qvec2rotmat=lambda matrix=matrix: matrix,
        )

    def _model(self):
        images = {
            1: self._image(0, 0.0),
            2: self._image(1, 1.0),
            3: self._image(2, 2.0),
        }
        points = {
            index: SimpleNamespace(error=0.5)
            for index in range(1, 101)
        }
        return {1: SimpleNamespace(model="PINHOLE")}, images, points

    def test_analyze_reports_reprojection_and_trajectory_metrics(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch(
                "app.pipelines.sfm.pose_quality.read_model",
                return_value=self._model(),
            ):
                metrics = analyze_sparse_model(Path(directory))

        self.assertEqual(metrics["registered_images"], 3)
        self.assertEqual(metrics["points3d"], 100)
        self.assertAlmostEqual(metrics["reprojection_error_p95"], 0.5)
        self.assertAlmostEqual(metrics["camera_step_median"], 1.0)
        self.assertEqual(metrics["pose_jump_count"], 0)
        self.assertTrue(metrics["loop_closure_candidates"] == [])

    def test_validator_accepts_consistent_sparse_model(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch(
                "app.pipelines.sfm.pose_quality.read_model",
                return_value=self._model(),
            ), patch.dict(
                "os.environ",
                {
                    "POSE_MAX_REPROJECTION_P95": "4.0",
                    "POSE_MIN_POINTS3D": "100",
                    "POSE_MIN_OBSERVATIONS_PER_IMAGE": "30",
                    "POSE_MAX_JUMP_COUNT": "3",
                },
            ):
                metrics = validate_sparse_model(Path(directory))

        self.assertTrue(metrics["accepted"])
        self.assertEqual(metrics["rejection_reasons"], [])

    def test_validator_rejects_high_reprojection_error(self):
        cameras, images, points = self._model()
        points[1] = SimpleNamespace(error=12.0)
        with tempfile.TemporaryDirectory() as directory:
            with patch(
                "app.pipelines.sfm.pose_quality.read_model",
                return_value=(cameras, images, points),
            ), patch.dict(
                "os.environ",
                {
                    "POSE_MAX_REPROJECTION_P95": "4.0",
                    "POSE_MIN_POINTS3D": "100",
                    "POSE_MIN_OBSERVATIONS_PER_IMAGE": "30",
                    "POSE_MAX_JUMP_COUNT": "3",
                },
            ):
                metrics = validate_sparse_model(Path(directory))

        self.assertFalse(metrics["accepted"])
        self.assertTrue(
            any("reprojection error" in reason for reason in metrics["rejection_reasons"])
        )


if __name__ == "__main__":
    unittest.main()
