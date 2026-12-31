# Optional 2D Gaussian Splatting backend

ForensiQ keeps its existing gsplat 3DGS trainer. The 2DGS path is an independent research/evaluation backend using the official [2D Gaussian Splatting implementation](https://github.com/hbb1/2d-gaussian-splatting). It is not installed into the FastAPI environment.

## 1. Clone the upstream implementation

Clone the upstream project with its CUDA rasterizer submodules:

```bash
git clone --recursive https://github.com/hbb1/2d-gaussian-splatting.git ~/src/2d-gaussian-splatting
cd ~/src/2d-gaussian-splatting
```

Do not place the 2DGS environment inside ForensiQ's backend virtual environment.

## 2. Create its dedicated environment

The upstream environment file specifies Python 3.8.18 and PyTorch 2.0.0:

```bash
conda env create -f environment.yml
conda activate surfel_splatting
python train.py -h
```

The help command verifies that the repository imports and its custom CUDA rasterizer can be loaded. Resolve any CUDA toolkit, PyTorch, compiler, or submodule build errors in this environment before enabling the backend.

Record the interpreter path:

```bash
which python
```

Use that absolute path for `TWODGS_PYTHON`. Do not point it at ForensiQ's Python 3.11/PyTorch 2.14 environment.

## 3. Configure ForensiQ

Add these values to the backend environment:

```dotenv
TWODGS_ENABLED=true
TWODGS_REPO_DIR=/home/YOUR_USER/src/2d-gaussian-splatting
TWODGS_PYTHON=/home/YOUR_USER/miniconda3/envs/surfel_splatting/bin/python
TWODGS_ITERATIONS=12000
TWODGS_LAMBDA_NORMAL=0.05
TWODGS_LAMBDA_DIST=1000
TWODGS_DEPTH_RATIO=0
TWODGS_MAX_IMAGE_SIZE=1280
TWODGS_MESH_RESOLUTION=1024
TWODGS_GPU_INDEX=0
```

Replace the two paths with the actual paths on the reconstruction host. Restart the backend after changing environment variables.

The default iteration count is aligned with ForensiQ's current 3DGS iteration budget. It is a controlled starting point, not a claim that both optimizers converge equally quickly. The regularization weights remain configurable.

## 4. Outputs and comparison

For each job, the optional backend writes:

- `results/twodgs/point_cloud.ply`: trained oriented 2D surfels.
- `results/twodgs/mesh.ply`: mesh extracted by the upstream 2DGS renderer.
- `results/twodgs/training.log`: upstream training and rendering log.
- `scene.json`: asset URLs and a comparison summary.

The comparison holds out every eighth COLMAP image by sorted image name for both 2DGS and 3DGS. Novel-view PSNR is reported against those held-out frames. The geometry report measures distance to the COLMAP dense MVS cloud; it is not ground-truth accuracy, and 3DGS Gaussian centers are not a mesh surface. Inspect the extracted 2DGS mesh as well as the reported distances.

The 2DGS input is created from COLMAP's undistorted workspace. The upstream COLMAP loader supports `PINHOLE` and `SIMPLE_PINHOLE` camera models and expects approximately centered principal points. Unsupported camera models or off-center intrinsics fail with a clear error instead of silently training with incorrect cameras.

## Licence

The upstream 2DGS repository is distributed under the Inria/MPII research and evaluation licence. It does not grant commercial-use rights. Do not enable or distribute this backend for a commercial service/product without obtaining prior explicit permission from the licensors. This repository does not vendor or relicense the upstream implementation.
