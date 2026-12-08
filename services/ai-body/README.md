# AI Body & Face Reconstruction Service (`services/ai-body`)

FastAPI microservice scaffold for GPU-accelerated parametric 3D human body and face mesh reconstruction.

- **Current Browser Flow (Live Today)**: `apps/web` runs on-device MediaPipe Pose (33 body landmarks) + Face (478 facial landmarks) via WebAssembly to estimate real measurements, skin tone, hair tone, and facial proportions privately inside the customer's browser.
- **Future GPU Photogrammetry Upgrade**: Deploy this FastAPI container on a CUDA GPU host with SMPL-X / 4D-Humans (body mesh) and MICA / FLAME (bespoke 3D head mesh + UV face texture projection) behind `POST /v1/reconstruct`.

## Local Run

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```
