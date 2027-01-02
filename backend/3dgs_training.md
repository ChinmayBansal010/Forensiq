# ForensiQ 3DGS training

ForensiQ trains its 3D Gaussian model with `gsplat==1.5.3`. Dense COLMAP MVS points seed the Gaussians. Local PCA estimates each seed's tangent frame and anisotropic initial covariance; COLMAP geometric depth maps supervise rendered depth and normals.

## Default strategy

The default remains the gsplat `DefaultStrategy` with AbsGrad densification:

```dotenv
GSPLAT_DENSIFICATION_STRATEGY=default
GSPLAT_ABSGRAD_GROW_GRAD2D=0.0008
```

The training loop follows the gsplat update order: render, retain screen-space gradients, backpropagate, step Adam and the learning-rate schedules, then run densification/pruning.

## MCMC comparison

To compare the MCMC densification method on the same COLMAP input:

```dotenv
GSPLAT_DENSIFICATION_STRATEGY=mcmc
GSPLAT_MCMC_NOISE_LR=500000
```

In MCMC mode, the default opacity and scale regularization weights are both 0.01. They can be changed with `GSPLAT_OPACITY_REG` and `GSPLAT_SCALE_REG`. MCMC replaces heuristic split/duplicate densification with relocation, opacity-weighted Gaussian addition, and position-noise updates. It is an alternative run mode, not a guaranteed quality improvement for every capture.

## Optimization changes

- The Gaussian means learning rate is scaled by the radius of the COLMAP camera trajectory, rather than using the same absolute rate for differently scaled reconstructions.
- The means learning rate decays exponentially to 1% of its initial value. Other parameter learning rates use cosine decay.
- Densification is executed after the optimizer update, following the gsplat 1.5.3 reference trainer.
- The 3DGS default and MCMC modes share the same PCA initialization, training images, image-resolution schedule, geometric depth/normal supervision, and held-out camera split.
- Validation PSNR/SSIM is computed after converting linear RGB renders back to sRGB.

## Evaluation

Compare both runs on the same reconstruction and preserve the validation metrics in the job logs. Inspect the PLY from several camera angles and compare against the COLMAP MVS cloud. A higher image PSNR alone does not establish more accurate surface geometry. The 3DGS and 2DGS representations should also be compared using the 2DGS extracted mesh and independent geometry measurements.

The default configuration is retained until capture-specific results show that MCMC is more reliable. There is no claim of a measured improvement until both modes have been trained and evaluated on the same input capture.
