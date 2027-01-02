import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np
import torch
from scipy.spatial.transform import Rotation

from app.pipelines.sfm.train_gaussians import (
    _active_sh_degree,
    _estimate_scene_scale,
    _geometric_regularization_losses,
    _pca_surface_initialization,
    _read_colmap_depth_map,
    _scale_intrinsics_to_image,
    _srgb_to_linear,
    _spatially_balanced_indices,
    _validate_gaussian_ply,
    _write_gaussian_ply,
)


class GaussianSphericalHarmonicsTests(unittest.TestCase):
    def test_camera_intrinsics_scale_to_training_image_dimensions(self):
        intrinsics = np.asarray(
            [[1000.0, 0.0, 1352.0], [0.0, 1000.0, 760.0], [0.0, 0.0, 1.0]],
            dtype=np.float32,
        )
        scaled = _scale_intrinsics_to_image(
            intrinsics,
            camera_width=2704,
            camera_height=1520,
            image_width=1352,
            image_height=760,
        )
        expected = np.asarray(
            [[500.0, 0.0, 676.0], [0.0, 500.0, 380.0], [0.0, 0.0, 1.0]],
            dtype=np.float32,
        )
        np.testing.assert_allclose(scaled, expected)
        np.testing.assert_allclose(
            intrinsics,
            [[1000.0, 0.0, 1352.0], [0.0, 1000.0, 760.0], [0.0, 0.0, 1.0]],
        )

    def test_srgb_to_linear_conversion(self):
        srgb = np.asarray([0.0, 0.04045, 0.5, 1.0], dtype=np.float32)
        linear = _srgb_to_linear(srgb)
        expected = np.asarray(
            [0.0, 0.04045 / 12.92, 0.21404114, 1.0],
            dtype=np.float32,
        )
        self.assertEqual(linear.dtype, np.float32)
        np.testing.assert_allclose(linear, expected, rtol=1e-5, atol=1e-7)

    def test_scene_scale_is_derived_from_colmap_camera_centres(self):
        images = [
            SimpleNamespace(
                qvec=np.asarray([1.0, 0.0, 0.0, 0.0]),
                tvec=np.asarray([0.0, 0.0, 0.0]),
            ),
            SimpleNamespace(
                qvec=np.asarray([1.0, 0.0, 0.0, 0.0]),
                tvec=np.asarray([-2.0, 0.0, 0.0]),
            ),
            SimpleNamespace(
                qvec=np.asarray([1.0, 0.0, 0.0, 0.0]),
                tvec=np.asarray([0.0, -2.0, 0.0]),
            ),
        ]
        scale = _estimate_scene_scale(images)
        centers = np.asarray(
            [[0.0, 0.0, 0.0], [2.0, 0.0, 0.0], [0.0, 2.0, 0.0]],
            dtype=np.float64,
        )
        expected = np.linalg.norm(centers - centers.mean(axis=0), axis=1).max() * 1.1
        self.assertAlmostEqual(scale, expected, places=6)

    def test_scene_scale_rejects_invalid_camera_trajectory(self):
        image = SimpleNamespace(
            qvec=np.asarray([1.0, 0.0, 0.0, 0.0]),
            tvec=np.asarray([0.0, 0.0, 0.0]),
        )
        with self.assertRaises(RuntimeError):
            _estimate_scene_scale([image, image])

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

    def test_export_keeps_anisotropic_surface_gaussians(self):
        params = {
            "means": torch.nn.Parameter(
                torch.tensor([[0.0, 0.0, 0.0], [1.0, 0.0, 0.0]])
            ),
            "scales": torch.nn.Parameter(
                torch.log(torch.tensor([[0.001, 0.001, 0.015], [0.01, 0.01, 0.01]]))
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

    def test_export_removes_oversized_and_faint_splats_but_keeps_anisotropic_detail(self):
        means = torch.tensor(
            [[0.0, 0.0, 0.0], [1.0, 0.0, 0.0],
             [2.0, 0.0, 0.0], [3.0, 0.0, 0.0]],
            dtype=torch.float32,
        )
        scales = torch.log(
            torch.tensor(
                [[0.01, 0.01, 0.01],
                 [0.1, 0.1, 0.1],
                 [0.0001, 0.0001, 0.02],
                 [0.01, 0.01, 0.01]],
                dtype=torch.float32,
            )
        )
        opacity_logits = torch.tensor(
            [np.log(0.8 / 0.2), np.log(0.8 / 0.2),
             np.log(0.8 / 0.2), np.log(0.002 / 0.998)],
            dtype=torch.float32,
        )
        params = {
            "means": torch.nn.Parameter(means),
            "scales": torch.nn.Parameter(scales),
            "quats": torch.nn.Parameter(
                torch.tensor([[1.0, 0.0, 0.0, 0.0]]).repeat(4, 1)
            ),
            "opacities": torch.nn.Parameter(opacity_logits),
            "sh0": torch.nn.Parameter(torch.zeros((4, 1, 3))),
            "shN": torch.nn.Parameter(torch.zeros((4, 15, 3))),
        }

        with tempfile.TemporaryDirectory() as directory, patch.dict(
            "os.environ",
            {
                "GSPLAT_EXPORT_MAX_SCALE_RATIO": "0.08",
                "GSPLAT_EXPORT_MAX_ANISOTROPY": "1000.0",
                "GSPLAT_EXPORT_MIN_OPACITY": "0.002",
            },
        ):
            output_path = Path(directory) / "filtered.ply"
            exported_count = _write_gaussian_ply(output_path, params, 10)

        self.assertEqual(exported_count, 2)
        self.assertEqual(_validate_gaussian_ply(output_path, 2, 3), 2)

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


    def test_pca_initialization_aligns_flat_gaussians_to_surface(self):
        coordinates = np.linspace(-0.5, 0.5, 9, dtype=np.float32)
        points = np.asarray(
            [[x, y, 0.0] for y in coordinates for x in coordinates],
            dtype=np.float32,
        )
        log_scales, quaternions = _pca_surface_initialization(points)
        scales = np.exp(log_scales)
        rotations = Rotation.from_quat(quaternions[:, [1, 2, 3, 0]])
        local_normals = rotations.apply(
            np.tile(np.asarray([0.0, 0.0, 1.0]), (len(points), 1))
        )

        self.assertTrue(np.isfinite(log_scales).all())
        self.assertTrue(np.isfinite(quaternions).all())
        np.testing.assert_allclose(
            np.linalg.norm(quaternions, axis=1),
            np.ones(len(points)),
            atol=1e-5,
        )
        self.assertGreater(float(np.mean(np.abs(local_normals[:, 2]))), 0.99)
        self.assertTrue(
            np.all(scales[:, 2] < np.minimum(scales[:, 0], scales[:, 1]))
        )

    def test_colmap_depth_map_reader_uses_colmap_array_layout(self):
        expected = np.arange(1, 13, dtype=np.float32).reshape(3, 4)
        encoded = expected.T[:, :, None].reshape(-1, order="F")
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "frame.jpg.geometric.bin"
            with path.open("wb") as file:
                file.write(b"4&3&1&")
                encoded.tofile(file)
            actual = _read_colmap_depth_map(path)
        np.testing.assert_array_equal(actual, expected)

    def test_depth_and_normal_consistency_losses_match_flat_depth(self):
        height = 24
        width = 32
        depth = torch.full(
            (1, height, width, 1),
            2.0,
            dtype=torch.float32,
            requires_grad=True,
        )
        target_depth = torch.full_like(depth, 2.0)
        target_valid = torch.ones_like(depth, dtype=torch.bool)
        alpha = torch.ones_like(depth)
        intrinsics = torch.tensor(
            [[[30.0, 0.0, 15.5], [0.0, 30.0, 11.5], [0.0, 0.0, 1.0]]],
            dtype=torch.float32,
        )

        depth_loss, normal_loss = _geometric_regularization_losses(
            depth,
            target_depth,
            target_valid,
            alpha,
            intrinsics,
        )
        self.assertAlmostEqual(float(depth_loss.item()), 0.0, places=6)
        self.assertAlmostEqual(float(normal_loss.item()), 0.0, places=6)
        (depth_loss + normal_loss).backward()
        self.assertIsNotNone(depth.grad)


if __name__ == "__main__":
    unittest.main()
