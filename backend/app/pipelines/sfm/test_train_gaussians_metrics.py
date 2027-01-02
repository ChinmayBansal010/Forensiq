import torch

from app.pipelines.sfm.train_gaussians import _linear_to_srgb_tensor


def test_linear_to_srgb_tensor_matches_srgb_transfer_function():
    linear = torch.tensor([0.0, 0.0031308, 0.18, 1.0], dtype=torch.float32)
    srgb = _linear_to_srgb_tensor(linear)

    expected = torch.tensor(
        [0.0, 0.040449936, 0.46135613, 1.0],
        dtype=torch.float32,
    )
    assert torch.allclose(srgb, expected, atol=1e-5, rtol=1e-5)


def test_linear_to_srgb_tensor_clamps_invalid_display_range():
    linear = torch.tensor([-0.5, 1.5], dtype=torch.float32)
    srgb = _linear_to_srgb_tensor(linear)

    assert torch.equal(srgb, torch.tensor([0.0, 1.0]))
