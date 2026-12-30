import tempfile
import unittest
from pathlib import Path

import numpy as np
import torch

from app.pipelines.sfm.train_gaussians import (
    _active_sh_degree,
    _constrain_gaussian_scales,
    _spatially_balanced_indices,
    _validate_gaussian_ply,
    _write_gaussian_ply,
)


class GaussianSphericalHarmonicsTests(unittest.TestCase):
    def test_progressive_sh_degree_schedule(self):
        expected = {
            0: 0,
            999: 0,
            1000: 1,
            1999: 1,
            2000: 2,
            2999: 2,
            3000: 3,
            7000: 3,
        }
        for step, degree in expected.items():
            with self.subTest(step=step):
                self.assertEqual(_active_sh_degree(step, 3, 1000), degree)

    def test_sh_degree_schedule_rejects_invalid_configuration(self):
        with self.assertRaises(ValueError):
            _active_sh_degree(0, 4, 1000)
        with self.assertRaises(ValueError):
            _active_sh_degree(0, 3, 0)
        with self.assertRaises(ValueError):
            _active_sh_degree(-1, 3, 1000)


    def test_spatial_sampler_preserves_multiple_regions(self):
        points = np.asarray(
            [[x, y, z] for z in (0.0, 1.0) for y in range(10) for x in range(10)],
            dtype=np.float32,
        )
        scores = np.linspace(0.0, 1.0, len(points), dtype=np.float32)
        selected = _spatially_balanced_indices(points, scores, 25)
        self.assertLessEqual(len(selected), 25)
        self.assertEqual(len(np.unique(points[selected], axis=0)), len(selected))
        self.assertGreater(len(np.unique(points[selected, 2])), 1)

    def test_export_scale_constraints_prevent_oversized_stretched_splats(self):
        means = np.asarray(
            [[0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [2.0, 0.0, 0.0]],
            dtype=np.float32,
        )
        scales = np.asarray(
            [
                [0.001, 0.001, 2.0],
                [0.01, 0.01, 1.0],
                [0.02, 0.02, 0.8],
            ],
            dtype=np.float32,
        )

        constrained = _constrain_gaussian_scales(
            means,
            scales,
            global_max_scale=0.16,
            max_anisotropy=50.0,
        )

        self.assertTrue(np.isfinite(constrained).all())
        self.assertTrue(np.all(constrained > 0.0))
        self.assertTrue(np.all(constrained.max(axis=1) <= 0.16 + 1e-6))
        ratios = constrained.max(axis=1) / constrained.min(axis=1)
        self.assertTrue(np.all(ratios <= 50.0 + 1e-4))
        self.assertLess(float(constrained[0, 2]), float(scales[0, 2]))

    def test_export_keeps_anisotropic_surface_gaussians(self):
        params = {
            "means": torch.nn.Parameter(
                torch.tensor([[0.0, 0.0, 0.0], [1.0, 0.0, 0.0]])
            ),
            "scales": torch.nn.Parameter(
                torch.log(torch.tensor([[0.001, 0.001, 0.04], [0.01, 0.01, 0.01]]))
            ),
            "quats": torch.nn.Parameter(
                torch.tensor([[1.0, 0.0, 0.0, 0.0]]).repeat(2, 1)
            ),
            "opacities": torch.nn.Parameter(
                torch.full((2,), float(np.log(0.8 / 0.2)))
            ),
            "sh0": torch.nn.Parameter(torch.zeros((2, 1, 3))),
            "shN": torch.nn.Parameter(torch.zeros((2, 15, 3))),
        }
        with tempfile.TemporaryDirectory() as directory:
            output_path = Path(directory) / "surface.ply"
            exported_count = _write_gaussian_ply(output_path, params, 10)
            self.assertEqual(exported_count, 2)

    def test_export_preserves_all_degree_three_coefficients(self):
        gaussian_count = 2
        sh_coefficients = torch.zeros((gaussian_count, 16, 3), dtype=torch.float32)
        sh_coefficients[:, 0, :] = torch.tensor([0.1, -0.2, 0.3])
        for coefficient in range(1, 16):
            sh_coefficients[:, coefficient, :] = torch.tensor(
                [coefficient, coefficient + 100, coefficient + 200],
                dtype=torch.float32,
            )

        params = {
            "means": torch.nn.Parameter(
                torch.tensor([[0.0, 0.0, 0.0], [1.0, 0.0, 0.0]])
            ),
            "scales": torch.nn.Parameter(
                torch.log(torch.full((gaussian_count, 3), 0.01))
            ),
            "quats": torch.nn.Parameter(
                torch.tensor([[1.0, 0.0, 0.0, 0.0]]).repeat(gaussian_count, 1)
            ),
            "opacities": torch.nn.Parameter(
                torch.full((gaussian_count,), float(np.log(0.8 / 0.2)))
            ),
            "sh0": torch.nn.Parameter(sh_coefficients[:, :1, :].clone()),
            "shN": torch.nn.Parameter(sh_coefficients[:, 1:, :].clone()),
        }

        with tempfile.TemporaryDirectory() as directory:
            output_path = Path(directory) / "point_cloud.ply"
            exported_count = _write_gaussian_ply(output_path, params, 10)
            validated_count = _validate_gaussian_ply(
                output_path,
                expected_count=exported_count,
                expected_sh_degree=3,
            )

            self.assertEqual(validated_count, gaussian_count)

            file_bytes = output_path.read_bytes()
            header_end = file_bytes.index(b"end_header" + bytes([10])) + len(b"end_header") + 1
            header = file_bytes[:header_end].decode("ascii")
            properties = [
                line.split()[-1]
                for line in header.splitlines()
                if line.startswith("property ")
            ]
            self.assertEqual(len(properties), 62)
            self.assertIn("f_rest_44", properties)

            values = np.frombuffer(
                file_bytes[header_end:],
                dtype="<f4",
            ).reshape(gaussian_count, 62)
            expected_rest = np.concatenate(
                [
                    sh_coefficients[0, 1:, 0].numpy(),
                    sh_coefficients[0, 1:, 1].numpy(),
                    sh_coefficients[0, 1:, 2].numpy(),
                ]
            )
            np.testing.assert_allclose(values[0, 9:54], expected_rest)


if __name__ == "__main__":
    unittest.main()
