# Optional 2D Gaussian Splatting backend

ForensiQ keeps its existing gsplat 3DGS trainer. The 2DGS path is an independent research/evaluation backend using the official [2D Gaussian Splatting implementation](https://github.com/hbb1/2d-gaussian-splatting). It is not installed into the FastAPI environment.

## 1. Clone the upstream implementation

Clone the upstream project with its CUDA rasterizer submodules:

```bash
git clone --recursive https://github.com/hbb1/2d-gaussian-splatting.git ~/src/2d-gaussian-splatting
cd ~/src/2d-gaussian-splatting
```

Do not place the 2DGS environment inside ForensiQ's backend virtual environment.

## 2. Create a dedicated Blackwell-compatible environment

The upstream `environment.yml` pins Python 3.8.18 and PyTorch 2.0.0. Do **not** use that pinned PyTorch build on an RTX 5060 Ti: Blackwell GPUs require a PyTorch build with `sm_120` support. PyTorch documents Blackwell support from 2.7 with CUDA 12.8+, and current stable CUDA wheels use CUDA 13.0.

Create a separate Python 3.10+ environment and install the current CUDA 13.0 PyTorch wheel:

```bash
conda create -n surfel_splatting python=3.10 pip -y
conda activate surfel_splatting

python -m pip install --upgrade pip setuptools wheel ninja
python -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu130

python -m pip install open3d==0.18.0 mediapy==1.1.2 lpips==0.1.4 scikit-image==0.21.0 tqdm==4.66.2 trimesh==4.3.2 plyfile opencv-python
```

Before building the custom CUDA extensions, target the RTX 5060 Ti architecture:

```bash
export TORCH_CUDA_ARCH_LIST="12.0"
python -m pip install --no-build-isolation submodules/diff-surfel-rasterization
python -m pip install --no-build-isolation submodules/simple-knn
```

Verify the GPU runtime and compile/import path:

```bash
python -c "import torch; print('torch:', torch.__version__); print('CUDA:', torch.version.cuda); print('architectures:', torch.cuda.get_arch_list()); assert torch.cuda.is_available(); assert 'sm_120' in torch.cuda.get_arch_list()"
python train.py -h
```

The CUDA toolkit used to compile the extensions must be compatible with the installed PyTorch CUDA runtime. The 2DGS CUDA rasterizer is an upstream custom extension, so the PyTorch wheel's `sm_120` support alone does not prove that the rasterizer itself compiled correctly. The backend performs a runtime preflight and refuses to start training when the Blackwell architecture support or extension imports are missing.

Record the interpreter path:

```bash
which python
```

Use that absolute path for `TWODGS_PYTHON`. Do not point it at ForensiQ's backend Python environment.

## 3. Configure ForensiQ

Add these values to the backend environment:

```dotenv
TWODGS_ENABLED=true
TWODGS_REPO_DIR=/home/YOUR_USER/src/2d-gaussian-splatting
TWODGS_PYTHON=/home/YOUR_USER/miniconda3/envs/surfel_splatting/bin/python
TWODGS_ITERATIONS=24000
TWODGS_LAMBDA_NORMAL=0.05
TWODGS_LAMBDA_DIST=1000
TWODGS_DEPTH_RATIO=0
TWODGS_MAX_IMAGE_SIZE=1600
TWODGS_MESH_RESOLUTION=1024
TWODGS_GPU_INDEX=0
```

Replace the two paths with the actual paths on the reconstruction host. Restart the backend after changing environment variables.

The default iteration count and image resolution match ForensiQ's current 3DGS run settings. This is a controlled comparison budget, not a claim that both optimizers converge equally quickly. 2DGS and 3DGS PSNR are evaluated in sRGB against the same held-out images; the regularization weights remain configurable.

## 4. Outputs and comparison

For each job, the optional backend writes:

- `results/twodgs/point_cloud.ply`: trained oriented 2D surfels.
- `results/twodgs/mesh.ply`: mesh extracted by the upstream 2DGS renderer.
- `results/twodgs/training.log`: upstream training and rendering log.
- `scene.json`: asset URLs and a comparison summary.

The comparison holds out every eighth COLMAP image by sorted image name for both 2DGS and 3DGS. Novel-view PSNR is reported against those held-out frames. The geometry report measures distance in COLMAP scene units to the dense MVS cloud; it is not ground-truth accuracy, and 3DGS Gaussian centers are not a mesh surface. Inspect the extracted 2DGS mesh as well as the reported distances.

The 2DGS input is created from COLMAP's undistorted workspace. The upstream COLMAP loader supports `PINHOLE` and `SIMPLE_PINHOLE` camera models and expects approximately centered principal points. Unsupported camera models or off-center intrinsics fail with a clear error instead of silently training with incorrect cameras.

## Licence

The upstream 2DGS repository is distributed under the Inria/MPII research and evaluation licence. It does not grant commercial-use rights. Do not enable or distribute this backend for a commercial service/product without obtaining prior explicit permission from the licensors. This repository does not vendor or relicense the upstream implementation.
