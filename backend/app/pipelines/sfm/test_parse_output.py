import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from app.pipelines.sfm.parse_output import build_scene_json, parse_camera


class SceneMetadataTests(unittest.TestCase):
    def test_simple_radial_camera_intrinsics_use_single_focal_length(self):
        camera = SimpleNamespace(
            width=2704,
            height=1520,
            model="SIMPLE_RADIAL",
            params=np.asarray([1800.0, 1352.0, 760.0, 0.01]),
        )
        with patch(
            "app.pipelines.sfm.parse_output.read_cameras_binary",
            return_value={1: camera},
        ):
            result = parse_camera(Path("."))

        self.assertEqual(result["fx"], 1800.0)
        self.assertEqual(result["fy"], 1800.0)
        self.assertEqual(result["cx"], 1352.0)
        self.assertEqual(result["cy"], 760.0)
        self.assertEqual(result["model"], "SIMPLE_RADIAL")

    def test_pinhole_camera_intrinsics_use_independent_focal_lengths(self):
        camera = SimpleNamespace(
            width=1280,
            height=720,
            model="PINHOLE",
            params=np.asarray([900.0, 910.0, 640.0, 360.0]),
        )
        with patch(
            "app.pipelines.sfm.parse_output.read_cameras_binary",
            return_value={1: camera},
        ):
            result = parse_camera(Path("."))

        self.assertEqual(result["fx"], 900.0)
        self.assertEqual(result["fy"], 910.0)
        self.assertEqual(result["cx"], 640.0)
        self.assertEqual(result["cy"], 360.0)

    def test_unsupported_camera_model_fails_explicitly(self):
        camera = SimpleNamespace(
            width=1280,
            height=720,
            model="UNKNOWN_CAMERA",
            params=np.asarray([900.0, 910.0, 640.0, 360.0]),
        )
        with patch(
            "app.pipelines.sfm.parse_output.read_cameras_binary",
            return_value={1: camera},
        ):
            with self.assertRaisesRegex(ValueError, "UNKNOWN_CAMERA"):
                parse_camera(Path("."))

    def test_build_scene_json_includes_dense_point_cloud_asset(self):
        with tempfile.TemporaryDirectory() as directory:
            output_path = Path(directory) / "results" / "scene.json"
            dense_url = "/jobs/example/results/dense/fused.ply"

            with (
                patch(
                    "app.pipelines.sfm.parse_output.parse_camera",
                    return_value={"width": 1, "height": 1, "fx": 1, "fy": 1,
                                  "cx": 0, "cy": 0, "model": "PINHOLE"},
                ),
                patch(
                    "app.pipelines.sfm.parse_output.parse_frames",
                    return_value=[],
                ),
                patch(
                    "app.pipelines.sfm.parse_output.parse_sparse_points",
                    return_value=[],
                ),
            ):
                build_scene_json(
                    model_dir=Path(directory),
                    output_path=output_path,
                    dense_pointcloud=dense_url,
                )

            scene = json.loads(output_path.read_text())
            self.assertEqual(
                scene["assets"]["dense_pointcloud"],
                dense_url,
            )


if __name__ == "__main__":
    unittest.main()
