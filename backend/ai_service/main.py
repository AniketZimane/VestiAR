from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import uuid, os, time
from smplx_service import (
    generate_mesh, measurements_to_betas, a_pose_thetas,
    SMPLX_AVAILABLE, compute_joint_positions,
)

app = FastAPI(title="VestiAR AI Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3001"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory job store (replace with Redis in production)
jobs: dict = {}

# ─── Health ───────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok", "service": "vestiar-ai", "models": {
        "reconstruction": os.getenv("RECONSTRUCTION_MODEL", "parametric"),
        "tryon": os.getenv("TRYON_MODEL", "demo"),
    }}

# ─── Body Reconstruction ──────────────────────────────────────────────────────
class ReconstructionJob(BaseModel):
    session_id: str
    user_id: str

@app.post("/reconstruct")
async def start_reconstruction(job: ReconstructionJob, background_tasks: BackgroundTasks):
    job_id = str(uuid.uuid4())
    jobs[job_id] = {"status": "processing", "progress": 0, "session_id": job.session_id}
    background_tasks.add_task(run_reconstruction, job_id, job.session_id)
    return {"job_id": job_id}

@app.get("/reconstruct/jobs/{job_id}")
def get_reconstruction_job(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    return jobs[job_id]

async def run_reconstruction(job_id: str, session_id: str):
    """
    Placeholder reconstruction pipeline.
    Replace with actual model (SMPLx, PIFuHD, etc.) when available.
    """
    for progress in [20, 40, 60, 80, 100]:
        time.sleep(1)
        jobs[job_id]["progress"] = progress
    jobs[job_id]["status"] = "completed"
    jobs[job_id]["result"] = {
        "avatar_url": None,
        "measurements": {
            "height_cm": {"value": 170, "confidence": "low", "source": "parametric"},
            "chest_cm": {"value": 96, "confidence": "low", "source": "parametric"},
            "waist_cm": {"value": 80, "confidence": "low", "source": "parametric"},
        },
        "note": "Parametric placeholder — connect a reconstruction model for accurate results."
    }

# ─── Virtual Try-On ───────────────────────────────────────────────────────────
@app.post("/tryon/{session_id}/generate")
async def generate_tryon(session_id: str, background_tasks: BackgroundTasks):
    """
    Placeholder try-on generation.
    Replace with OOTDiffusion, LaDI-VTON, or similar when available.
    """
    job_id = str(uuid.uuid4())
    jobs[job_id] = {"status": "processing", "progress": 0, "session_id": session_id}
    background_tasks.add_task(run_tryon, job_id)
    return {"job_id": job_id}

@app.get("/tryon/jobs/{job_id}")
def get_tryon_job(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404, "Job not found")
    return jobs[job_id]

async def run_tryon(job_id: str):
    for progress in [25, 50, 75, 100]:
        time.sleep(1.5)
        jobs[job_id]["progress"] = progress
    jobs[job_id]["status"] = "completed"
    jobs[job_id]["image_url"] = None
    jobs[job_id]["note"] = "AI try-on requires a compatible model (OOTDiffusion, LaDI-VTON). Connect via TRYON_MODEL env var."

# ─── SMPL-X Mesh ─────────────────────────────────────────────────────────────

class SMPLXMeshRequest(BaseModel):
    betas: List[float]
    thetas: Optional[List[float]] = None
    expression: Optional[List[float]] = None
    gender: str = "neutral"

class MeasurementsRequest(BaseModel):
    height_cm: float = 170
    chest_cm: float = 96
    waist_cm: float = 80
    hips_cm: float = 96
    shoulder_width_cm: float = 44
    inseam_cm: float = 80
    sleeve_length_cm: float = 64
    weight_kg: float = 70
    gender: str = "neutral"
    thetas: Optional[List[float]] = None

@app.post("/smplx/mesh")
def smplx_mesh(req: SMPLXMeshRequest):
    """
    Generate SMPL-X body mesh from shape betas and pose thetas.
    Returns vertices (flat float array) and faces (flat int array).
    Uses full SMPL-X if weights are present, otherwise approximate.
    """
    try:
        result = generate_mesh(
            betas=req.betas,
            thetas=req.thetas,
            expression=req.expression,
            gender=req.gender,
        )
        return result
    except Exception as e:
        raise HTTPException(500, str(e))

@app.post("/smplx/from-measurements")
def smplx_from_measurements(req: MeasurementsRequest):
    """
    Estimate betas from anthropometric measurements, then generate mesh.
    Convenience endpoint for the body scan wizard.
    """
    betas = measurements_to_betas(
        height_cm=req.height_cm,
        chest_cm=req.chest_cm,
        waist_cm=req.waist_cm,
        hips_cm=req.hips_cm,
        shoulder_width_cm=req.shoulder_width_cm,
        inseam_cm=req.inseam_cm,
        sleeve_length_cm=req.sleeve_length_cm,
        weight_kg=req.weight_kg,
    )
    result = generate_mesh(
        betas=betas.tolist(),
        thetas=req.thetas,
        gender=req.gender,
    )
    result["betas"] = betas.tolist()
    return result

@app.get("/smplx/status")
def smplx_status():
    """Report whether full SMPL-X weights are loaded."""
    return {
        "smplx_weights_available": SMPLX_AVAILABLE,
        "mode": "full" if SMPLX_AVAILABLE else "approximate",
        "note": (
            "Full SMPL-X active."
            if SMPLX_AVAILABLE else
            "Model weights not found. Download from https://smpl-x.is.tue.mpg.de/ "
            "and place in backend/ai_service/models/smplx/. "
            "Using capsule approximation until then."
        ),
    }

# ─── Scan Quality ─────────────────────────────────────────────────────────────
@app.post("/scan/quality")
async def evaluate_scan_quality(image: UploadFile = File(...)):
    """
    Placeholder scan quality evaluation.
    Replace with MediaPipe or OpenPose integration.
    """
    contents = await image.read()
    size_kb = len(contents) / 1024
    return {
        "quality_score": 0.75,
        "body_detected": size_kb > 10,
        "lighting_ok": True,
        "sharpness_ok": size_kb > 5,
        "note": "Demo quality check — connect MediaPipe for real pose detection."
    }
