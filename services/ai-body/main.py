"""
ATELIER 3D — Python AI Body & Face Reconstruction Microservice (Scaffold)

Provides the server-side GPU contract for upgrading from browser-local MediaPipe
landmark reconstruction to full parametric SMPL-X / FLAME / MICA 3D mesh recovery.
"""

from datetime import datetime, timezone
from typing import Literal, Optional

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(
    title="Atelier 3D AI Body Reconstruction Service",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class MeasurementsResponse(BaseModel):
    heightCm: float
    weightKg: float
    chestCm: float
    waistCm: float
    hipsCm: float
    shoulderWidthCm: float
    inseamCm: float


class ReconstructionResponse(BaseModel):
    engine: str
    mode: Literal["full-body", "portrait", "baseline"]
    confidence: float
    measurements: MeasurementsResponse
    smplxBetas: list[float]
    customMeshGlbUrl: Optional[str] = None
    processedAt: str
    privacyNote: str


def estimate_anthropometrics(
    height_cm: float, weight_kg: float, gender: Literal["female", "male"]
) -> MeasurementsResponse:
    height_m = height_cm / 100.0
    bmi = weight_kg / (height_m * height_m)
    if gender == "female":
        return MeasurementsResponse(
            heightCm=round(height_cm, 1),
            weightKg=round(weight_kg, 1),
            chestCm=round(max(74.0, min(130.0, 52 + bmi * 1.65 + (height_cm - 165) * 0.16)), 1),
            waistCm=round(max(54.0, min(118.0, 35 + bmi * 1.55 + (height_cm - 165) * 0.10)), 1),
            hipsCm=round(max(80.0, min(138.0, 58 + bmi * 1.70 + (height_cm - 165) * 0.18)), 1),
            shoulderWidthCm=round(max(34.0, min(52.0, 33 + bmi * 0.28 + (height_cm - 165) * 0.12)), 1),
            inseamCm=round(max(65.0, min(96.0, height_cm * 0.46)), 1),
        )
    return MeasurementsResponse(
        heightCm=round(height_cm, 1),
        weightKg=round(weight_kg, 1),
        chestCm=round(max(82.0, min(138.0, 58 + bmi * 1.82 + (height_cm - 178) * 0.18)), 1),
        waistCm=round(max(64.0, min(128.0, 42 + bmi * 1.75 + (height_cm - 178) * 0.12)), 1),
        hipsCm=round(max(82.0, min(134.0, 60 + bmi * 1.58 + (height_cm - 178) * 0.15)), 1),
        shoulderWidthCm=round(max(39.0, min(58.0, 38 + bmi * 0.34 + (height_cm - 178) * 0.15)), 1),
        inseamCm=round(max(68.0, min(98.0, height_cm * 0.458)), 1),
    )


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ai-body-reconstruction"}


@app.post("/v1/reconstruct", response_model=ReconstructionResponse)
async def reconstruct_body(
    photo: UploadFile = File(...),
    height_cm: float = Form(...),
    weight_kg: float = Form(...),
    gender: Literal["female", "male"] = Form("female"),
):
    # Read uploaded bytes strictly in memory and discard immediately after inference
    _image_bytes = await photo.read()
    del _image_bytes

    measurements = estimate_anthropometrics(height_cm, weight_kg, gender)

    # Placeholder zero SMPL-X beta vector; replace with PyTorch SMPL-X/4D-Humans inference on GPU
    return ReconstructionResponse(
        engine="atelier3d-anthropometric-v1 (GPU SMPL-X plug-in ready)",
        mode="baseline",
        confidence=0.75,
        measurements=measurements,
        smplxBetas=[0.0] * 10,
        customMeshGlbUrl=None,
        processedAt=datetime.now(timezone.utc).isoformat(),
        privacyNote="Image processed ephemerally in RAM and discarded immediately.",
    )
