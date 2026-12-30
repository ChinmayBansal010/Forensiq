# ForensiQ – Forensic 3D Scene Reconstruction Platform

ForensiQ is an end-to-end forensic analysis system that converts video footage (CCTV, dashcam, bodycam) into a **spatially accurate 3D scene**, tracks object trajectories, and generates a **temporal event timeline** suitable for investigation and courtroom visualization.

The system is designed for **secure, authenticated, multi-user workflows** using Firebase Authentication and Firestore, with a FastAPI backend and a React + Three.js frontend.

---

## ✨ Key Capabilities

- 🎥 Secure video upload (authenticated)
- 🧠 Automated 3D reconstruction using SfM (COLMAP)
- 🧍 Object detection + trajectory tracking
- 🕒 Timeline generation (enter / move / exit events)
- 📊 Stage-based pipeline progress (real-time)
- 🔁 Retry failed jobs
- 📡 Live status updates via Firestore (no polling)
- 🧾 Persistent job history per user
- 🌐 Interactive 3D viewer with timeline playback

---

## 🏗️ System Architecture

Frontend (React + R3F)
|
| Firebase Auth (ID Token)
v
FastAPI Backend
|
| Firestore (job state, progress)
|
Local Disk / Volume (/data/jobs)

### Tech Stack

| Layer        | Technology                                     |
|--------------|------------------------------------------------|
| Frontend     | React, TypeScript, Tailwind, React Three Fiber |
| Backend      | FastAPI, Python                                |
| 3D Recon     | COLMAP (SfM)                                   |
| Vision       | OpenCV, YOLO                                   |
| Auth         | Firebase Authentication                        |
| Realtime DB  | Firestore                                      |
| Deployment   | Docker                                         |

---

## 📁 Repository Structure

```bash
.
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── job_manager.py
│   │   │   ├── firebase_admin.py
│   │   │   └── auth.py
│   │   ├── pipelines/
│   │   │   ├── frame_extract/
│   │   │   ├── sfm/
│   │   │   ├── detection/
│   │   │   ├── tracking/
│   │   │   └── reasoning/
│   │   ├── routers/
│   │   └── main.py
│   ├── requirements.txt
│   └── Dockerfile
│
├── web/
│   ├── components/
│   ├── pages/
│   ├── firebase.ts
│   └── App.tsx
│
├── data/
├── serviceAccountKey.json (ignored)
└── README.md
```

---

## 🔐 Authentication Model

- Users authenticate via **Firebase Authentication**
- Frontend sends **Firebase ID Token**
- Backend verifies token using Firebase Admin SDK
- Each job is **scoped to a user UID**
- Firestore path structure:

users/{uid}/jobs/{jobId}

---

## 🔁 Job Lifecycle

### Job States

PENDING → RUNNING → COMPLETED
↘
FAILED

### Backend Responsibilities

- Create job folder structure
- Persist `job.json`
- Update Firestore status at each stage
- Write outputs to `/data/jobs/{jobId}/results`

### Frontend Responsibilities

- Subscribe to Firestore `onSnapshot`
- Render live progress
- Transition automatically on completion
- Allow retry if FAILED

---

## 📊 Pipeline Stages

Each job progresses through defined stages:

1. Video normalization
2. Frame extraction
3. Structure-from-Motion (COLMAP)
4. Scene reconstruction
5. Object detection
6. Trajectory association
7. Timeline generation

Firestore document fields:

```json
{
  "status": "RUNNING",
  "stage": "SFM",
  "progress": 0.42,
  "updated_at": <timestamp>
}
```

---

## 🧠 Timeline Generation

Timeline events are derived from object trajectories:

- **enter** – first appearance
- **move** – distance threshold crossed
- **exit** – last appearance

Example:

```json
{
  "time": 124,
  "type": "move",
  "trajectory": "person_3",
  "distance": 0.42
}
```

---

## 🌐 Frontend Views

| Page                 | Description            |
| -------------------- | ---------------------- |
| `/`                  | Landing page           |
| `/auth`              | Login / Signup         |
| `/dashboard`         | Upload + job history   |
| `/processing/:jobId` | Live pipeline progress |
| `/viewer/:jobId`     | 3D scene viewer        |

---

## 🚀 Running Locally (Development)

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend

```bash
cd web
npm install
npm run dev
```

---

## ⚠️ Notes & Limitations

- CPU-only COLMAP is slow for large videos
- GPU acceleration requires a CUDA Docker image
- Firestore is used for **state**, not large data
- `/data` must be persisted across restarts

---

## 🔒 Security Considerations

- Firebase ID tokens are verified server-side
- Jobs are scoped per user UID
- No public job access
- Credentials never bundled in frontend

---

### API security configuration

The backend now requires Firebase ID tokens for job upload, retry, deletion, result, depth, asset, and assistant requests. Job access is checked against the authenticated user's UID. Files are served through the authenticated API; the local jobs directory is not exposed as a public static path.

Configure the backend environment before deploying:

```env
DATA_ROOT=/data
MAX_UPLOAD_BYTES=524288000
CORS_ORIGINS=https://forensiq-chinmay-bansals-projects.vercel.app,https://forensiq-git-main-chinmay-bansals-projects.vercel.app
APP_CHECK_REQUIRED=false
ANTHROPIC_API_KEY=YOUR_SERVER_SIDE_ANTHROPIC_API_KEY
ANTHROPIC_MODEL=claude-sonnet-4-20250514
```

Keep `ANTHROPIC_API_KEY` on the backend only. Never add it to a `VITE_*` variable or commit it to the repository.

The web client optionally uses Firebase App Check with reCAPTCHA Enterprise. Register the web app in Firebase Console, configure the matching site key as `VITE_FIREBASE_APPCHECK_SITE_KEY` in the frontend environment, and deploy the frontend. Once valid tokens are being sent, set `APP_CHECK_REQUIRED=true` in the backend environment. Register and enforce App Check for the Firebase services used by the project after checking the Firebase Console metrics.

Set `FIREBASE_PROJECT_ID` to the project ID shown in Firebase Console, then deploy the repository's Firestore rules with:

```bash
firebase deploy --only firestore:rules --project "$FIREBASE_PROJECT_ID"
```

Those rules allow users to read only their own job documents; browser-side create, update, and delete operations are denied. The backend uses the Firebase Admin SDK for those operations.

The in-memory API rate limiter is per backend process. It provides a basic per-user request limit for a single instance; use a shared store such as Redis before running multiple workers or replicas.

### Public pages

- `/privacy` — describes the data flows implemented by the current application.
- `/terms` — describes permitted use and the limitations of reconstruction outputs.

The project repository does not identify a registered business entity, registered address, legal jurisdiction, statutory grievance officer, or fixed response time. Confirm those details with the operator before treating the notices as final legal terms for a commercial deployment. The current application has no checkout, subscription, refund, or cancellation workflow.

### Gaussian Spherical Harmonics

The Gaussian trainer initializes spherical-harmonic (SH) color coefficients and progressively activates degrees 0 through 3. By default, it activates the next degree every 1,000 training iterations and exports the complete degree-three model as `point_cloud.ply`.

Backend environment options:

```env
GSPLAT_MAX_SH_DEGREE=3
GSPLAT_SH_DEGREE_INTERVAL=1000
GSPLAT_MAX_STEPS=7000
```

The interactive viewer uses the native Gaussian Splat renderer and loaders from Three.js r188. It reads the full `gaussian_splats_ply` asset first, detects the stored SH degree from its PLY header, and renders SH degrees 0 through 3. The viewer uses `WebGPURenderer`, which falls back to its WebGL 2 backend when WebGPU is unavailable. The compact degree-two `point_cloud.ksplat` remains available as a compatibility fallback; new scenes prefer the full degree-three PLY.

Run the frontend SH3 loader test and production build with:

```bash
cd web
npm ci
npm run test:gaussian-sh3
npm run build
```

#### Local SH tests

From the repository root:

```bash
cd backend
python -m unittest app.pipelines.sfm.test_train_gaussians_sh -v
```

To run a short GPU training smoke test against a job that already has a successful COLMAP reconstruction:

```bash
cd backend
source .venv/bin/activate
read -r -p "ForensiQ job ID: " JOB_ID
export FORENSIQ_TEST_JOB_ID="$JOB_ID"
export GSPLAT_MAX_SH_DEGREE=3
export GSPLAT_SH_DEGREE_INTERVAL=10
export GSPLAT_MAX_STEPS=40
export GSPLAT_MAX_INITIAL_GAUSSIANS=15000
export GSPLAT_MAX_GAUSSIANS=30000

python - <<'PY'
import os
from app.core.config import DATA_ROOT
from app.pipelines.sfm.train_gaussians import train_gaussian_splats
from app.utils.best_model_selector import select_best_model

job_dir = DATA_ROOT / "jobs" / os.environ["FORENSIQ_TEST_JOB_ID"]
sparse_dir = job_dir / "recon" / "sparse"
image_dir = job_dir / "recon" / "colmap_images"

if not sparse_dir.is_dir():
    raise SystemExit(f"COLMAP sparse directory not found: {sparse_dir}")
if not image_dir.is_dir():
    raise SystemExit(f"COLMAP image directory not found: {image_dir}")

model_dir = select_best_model(sparse_dir)
output_path = job_dir / "results" / "gaussian" / "sh_test.ply"
result = train_gaussian_splats(model_dir, image_dir, output_path)
print(result)
PY

node ../web/scripts/create-ksplat.mjs \
  "../data/jobs/$JOB_ID/results/gaussian/sh_test.ply" \
  "../data/jobs/$JOB_ID/results/gaussian/sh_test.ksplat" 0 1 2
```

The smoke test should log SH activation at degrees 0, 1, 2 and 3 (steps 0, 10, 20 and 30), then report a validated 62-property PLY. Forty iterations are only a pipeline check, not a quality setting. For normal training, use the default 7,000 steps and 1,000-step degree interval.

## 🧩 Future Enhancements

- Multi-camera scene fusion
- Evidence export (PDF / MP4)
- Courtroom-safe replay mode
- Role-based access control
- Audit logs & chain-of-custody

---

## 📄 License

This project is intended for **research, forensic analysis, and educational use**.
Production deployment in legal environments requires compliance review.

---
