import numpy as np

from app.pipelines.sfm.train_2dgs import (
    _geometry_metrics,
    parse_test_psnr,
)


def test_parse_test_psnr_uses_latest_test_evaluation():
    log = """
    [ITER 7000] Evaluating test: L1 0.031 PSNR 29.45
    [ITER 12000] Evaluating test: L1 0.024 PSNR 31.82
    """
    assert parse_test_psnr(log) == {
        "iteration": 12000,
        "psnr": 31.82,
    }


def test_parse_test_psnr_supports_tensor_output():
    log = "[ITER 8000] Evaluating test: L1 tensor(0.02) PSNR tensor(30.125, device='cuda:0')"
    assert parse_test_psnr(log) == {
        "iteration": 8000,
        "psnr": 30.125,
    }


def test_parse_test_psnr_returns_none_without_test_evaluation():
    assert parse_test_psnr("[ITER 12000] Saving Gaussians") is None


def test_geometry_metrics_are_symmetric_and_report_representation():
    predicted = np.asarray(
        [[0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [2.0, 0.0, 0.0]],
        dtype=np.float64,
    )
    reference = np.asarray(
        [[0.0, 0.0, 0.0], [1.0, 0.1, 0.0], [2.0, 0.0, 0.0]],
        dtype=np.float64,
    )

    result = _geometry_metrics(
        predicted,
        reference,
        "test mesh samples",
    )

    assert result is not None
    assert result["prediction_representation"] == "test mesh samples"
    assert result["symmetric_chamfer_mean_m"] >= 0.0
    assert result["sample_count_prediction"] == 3
    assert result["sample_count_reference"] == 3
    assert result["note"] == "Agreement with COLMAP MVS, not ground-truth accuracy."
