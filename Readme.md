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
