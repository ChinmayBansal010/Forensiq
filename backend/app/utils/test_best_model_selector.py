import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

from app.utils.best_model_selector import _model_metrics


class BestModelSelectorTests(unittest.TestCase):
    def test_observation_count_excludes_untriangulated_keypoints(self):
        images = {
            1: SimpleNamespace(
                name="frame_00001.jpg",
                point3D_ids=np.asarray([1, -1, 2, -1], dtype=np.int64),
            ),
            2: SimpleNamespace(
                name="frame_00002.jpg",
                point3D_ids=np.asarray([3, -1], dtype=np.int64),
            ),
        }
        points3d = {1: object(), 2: object(), 3: object()}

        with patch(
            "app.utils.best_model_selector.read_model",
            return_value=({}, images, points3d),
        ):
            metrics = _model_metrics(Path("."))

        self.assertEqual(metrics["observations"], 3)
        self.assertEqual(metrics["registered_images"], 2)
        self.assertEqual(metrics["points3d"], 3)


if __name__ == "__main__":
    unittest.main()
