"""
VestiAR SMPL-X Service
======================
Generates body meshes using the SMPL-X parametric model.

Model weights must be obtained separately under the SMPL-X license:
  https://smpl-x.is.tue.mpg.de/download.php

Place the downloaded files at:
  backend/ai_service/models/smplx/
    SMPLX_NEUTRAL.npz
    SMPLX_MALE.npz
    SMPLX_FEMALE.npz

Without weights, the service returns a parametric approximation
using the SMPL-X joint skeleton and a simple capsule mesh.

Dependencies (install when weights are available):
  pip install smplx torch numpy
"""

import os
import json
import numpy as np
from pathlib import Path
from typing import Optional

# ─── Model paths ──────────────────────────────────────────────────────────────
MODEL_DIR = Path(__file__).parent / "models" / "smplx"
NEUTRAL_PATH = MODEL_DIR / "SMPLX_NEUTRAL.npz"
MALE_PATH    = MODEL_DIR / "SMPLX_MALE.npz"
FEMALE_PATH  = MODEL_DIR / "SMPLX_FEMALE.npz"

SMPLX_AVAILABLE = NEUTRAL_PATH.exists()

# ─── SMPL-X joint parent indices (body joints 0–21) ──────────────────────────
SMPLX_PARENTS = [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19]

# ─── Rest-pose joint positions (neutral, ~1.7m) ───────────────────────────────
SMPLX_REST_JOINTS = np.array([
    [ 0.000,  0.950,  0.000],  # 0  pelvis
    [ 0.095,  0.870,  0.000],  # 1  left_hip
    [-0.095,  0.870,  0.000],  # 2  right_hip
    [ 0.000,  1.050,  0.000],  # 3  spine1
    [ 0.100,  0.520,  0.000],  # 4  left_knee
    [-0.100,  0.520,  0.000],  # 5  right_knee
    [ 0.000,  1.150,  0.000],  # 6  spine2
    [ 0.105,  0.100,  0.000],  # 7  left_ankle
    [-0.105,  0.100,  0.000],  # 8  right_ankle
    [ 0.000,  1.280,  0.000],  # 9  spine3
    [ 0.105,  0.000,  0.050],  # 10 left_foot
    [-0.105,  0.000,  0.050],  # 11 right_foot
    [ 0.000,  1.480,  0.000],  # 12 neck
    [ 0.130,  1.400,  0.000],  # 13 left_collar
    [-0.130,  1.400,  0.000],  # 14 right_collar
    [ 0.000,  1.620,  0.000],  # 15 head
    [ 0.200,  1.380,  0.000],  # 16 left_shoulder
    [-0.200,  1.380,  0.000],  # 17 right_shoulder
    [ 0.380,  1.380,  0.000],  # 18 left_elbow
    [-0.380,  1.380,  0.000],  # 19 right_elbow
    [ 0.560,  1.380,  0.000],  # 20 left_wrist
    [-0.560,  1.380,  0.000],  # 21 right_wrist
], dtype=np.float32)


def axis_angle_to_matrix(axis_angle: np.ndarray) -> np.ndarray:
    """Convert axis-angle (3,) to rotation matrix (3,3)."""
    angle = np.linalg.norm(axis_angle)
    if angle < 1e-6:
        return np.eye(3, dtype=np.float32)
    axis = axis_angle / angle
    c, s = np.cos(angle), np.sin(angle)
    t = 1 - c
    x, y, z = axis
    return np.array([
        [t*x*x + c,   t*x*y - s*z, t*x*z + s*y],
        [t*x*y + s*z, t*y*y + c,   t*y*z - s*x],
        [t*x*z - s*y, t*y*z + s*x, t*z*z + c  ],
    ], dtype=np.float32)


def compute_joint_positions(
    betas: np.ndarray,
    thetas: np.ndarray,
    rest_joints: np.ndarray = SMPLX_REST_JOINTS,
) -> np.ndarray:
    """
    Forward kinematics: compute world-space joint positions.
    betas:  (10,)  shape parameters
    thetas: (165,) pose parameters (55 joints × 3 axis-angle)
    Returns: (22, 3) world-space body joint positions
    """
    height_scale = 1.0 + float(betas[0]) * 0.06
    joints = rest_joints[:22].copy() * height_scale

    world_mats = [None] * 22
    world_pos  = np.zeros((22, 3), dtype=np.float32)

    for i in range(22):
        aa = thetas[i*3 : i*3+3]
        R  = axis_angle_to_matrix(aa)
        T  = joints[i]

        local_mat = np.eye(4, dtype=np.float32)
        local_mat[:3, :3] = R
        local_mat[:3,  3] = T

        p = SMPLX_PARENTS[i]
        if p < 0:
            world_mats[i] = local_mat
        else:
            parent_T = np.eye(4, dtype=np.float32)
            parent_T[:3, 3] = joints[p]
            rel = np.eye(4, dtype=np.float32)
            rel[:3, :3] = R
            rel[:3,  3] = T - joints[p]
            world_mats[i] = world_mats[p] @ rel

        world_pos[i] = world_mats[i][:3, 3]

    return world_pos


def measurements_to_betas(
    height_cm: float = 170,
    chest_cm:  float = 96,
    waist_cm:  float = 80,
    hips_cm:   float = 96,
    shoulder_width_cm: float = 44,
    inseam_cm: float = 80,
    sleeve_length_cm:  float = 64,
    weight_kg: float = 70,
) -> np.ndarray:
    """
    Estimate SMPL-X shape betas from anthropometric measurements.
    Returns (10,) float32 array clamped to [-3, 3].
    """
    betas = np.zeros(10, dtype=np.float32)
    betas[0] = (height_cm - 170) / 10
    betas[1] = (weight_kg - 70)  / 15
    betas[2] = (height_cm - inseam_cm * 2.1 - 170) / 8
    betas[3] = (shoulder_width_cm - 44) / 4
    betas[4] = (hips_cm - 96) / 8
    betas[5] = (inseam_cm - 80) / 6
    betas[6] = (sleeve_length_cm - 64) / 5
    betas[7] = (waist_cm - 80) / 8
    betas[8] = (chest_cm - 96) / 8
    betas[9] = 0.0
    return np.clip(betas, -3.0, 3.0)


def a_pose_thetas() -> np.ndarray:
    """A-pose: arms slightly lowered."""
    t = np.zeros(55 * 3, dtype=np.float32)
    t[16*3 + 2] = -0.52   # left_shoulder Z
    t[17*3 + 2] =  0.52   # right_shoulder Z
    t[18*3 + 2] = -0.15   # left_elbow
    t[19*3 + 2] =  0.15   # right_elbow
    return t


# ─── Full SMPL-X inference (requires model weights) ──────────────────────────

def run_smplx_full(
    betas: np.ndarray,
    thetas: np.ndarray,
    expression: Optional[np.ndarray] = None,
    gender: str = "neutral",
) -> dict:
    """
    Run full SMPL-X forward pass using official model weights.
    Returns vertices (N,3) and faces (F,3).

    Requires:
      pip install smplx torch
      Model weights in backend/ai_service/models/smplx/
    """
    try:
        import smplx  # type: ignore
        import torch  # type: ignore

        model_path = str(MODEL_DIR)
        model = smplx.create(
            model_path,
            model_type="smplx",
            gender=gender,
            use_face_contour=False,
            num_betas=10,
            num_expression_coeffs=10,
            ext="npz",
        )

        betas_t      = torch.tensor(betas[None], dtype=torch.float32)
        global_orient = torch.tensor(thetas[:3][None], dtype=torch.float32)
        body_pose     = torch.tensor(thetas[3:66][None], dtype=torch.float32)
        left_hand     = torch.tensor(thetas[66:111][None], dtype=torch.float32)
        right_hand    = torch.tensor(thetas[111:156][None], dtype=torch.float32)
        jaw_pose      = torch.tensor(thetas[156:159][None], dtype=torch.float32)
        expr_t        = torch.tensor(
            (expression if expression is not None else np.zeros(10))[None],
            dtype=torch.float32
        )

        with torch.no_grad():
            output = model(
                betas=betas_t,
                global_orient=global_orient,
                body_pose=body_pose,
                left_hand_pose=left_hand,
                right_hand_pose=right_hand,
                jaw_pose=jaw_pose,
                expression=expr_t,
                return_verts=True,
            )

        vertices = output.vertices[0].numpy().astype(np.float32)
        faces    = model.faces.astype(np.int32)

        return {
            "vertices": vertices.flatten().tolist(),
            "faces":    faces.flatten().tolist(),
            "num_vertices": len(vertices),
            "num_faces":    len(faces),
            "source": "smplx_full",
            "gender": gender,
        }

    except ImportError:
        raise RuntimeError("smplx or torch not installed. Run: pip install smplx torch")
    except Exception as e:
        raise RuntimeError(f"SMPL-X inference failed: {e}")


# ─── Approximate mesh (no weights needed) ────────────────────────────────────

def build_approximate_mesh(
    betas: np.ndarray,
    thetas: np.ndarray,
) -> dict:
    """
    Build a capsule-based approximate body mesh from SMPL-X joint positions.
    No model weights required. Clearly labelled as approximate.
    """
    joints = compute_joint_positions(betas, thetas)

    height_scale = 1.0 + float(betas[0]) * 0.06
    chest_scale  = 1.0 + float(betas[8]) * 0.04 + float(betas[3]) * 0.03
    waist_scale  = 1.0 + float(betas[7]) * 0.04
    hip_scale    = 1.0 + float(betas[4]) * 0.04

    vertices_list = []
    faces_list    = []
    offset        = 0

    def add_cylinder(p0, p1, r0, r1, segs=10):
        nonlocal offset
        verts = []
        tris  = []
        for i in range(segs):
            a = 2 * np.pi * i / segs
            c, s = np.cos(a), np.sin(a)
            verts.append([p0[0] + r0*c, p0[1], p0[2] + r0*s])
            verts.append([p1[0] + r1*c, p1[1], p1[2] + r1*s])
        for i in range(segs):
            n = (i + 1) % segs
            b0, b1 = offset + i*2,     offset + n*2
            t0, t1 = offset + i*2 + 1, offset + n*2 + 1
            tris += [[b0, b1, t0], [b1, t1, t0]]
        vertices_list.extend(verts)
        faces_list.extend(tris)
        offset += len(verts)

    j = joints
    add_cylinder(j[0], j[9],  0.14*hip_scale,   0.13*chest_scale, 16)
    add_cylinder(j[9], j[12], 0.13*chest_scale,  0.08,             12)
    add_cylinder(j[12], j[15], 0.06, 0.06, 10)
    add_cylinder(j[16], j[18], 0.045, 0.040, 10)
    add_cylinder(j[17], j[19], 0.045, 0.040, 10)
    add_cylinder(j[18], j[20], 0.038, 0.032, 10)
    add_cylinder(j[19], j[21], 0.038, 0.032, 10)
    add_cylinder(j[1],  j[4],  0.075*hip_scale, 0.065, 12)
    add_cylinder(j[2],  j[5],  0.075*hip_scale, 0.065, 12)
    add_cylinder(j[4],  j[7],  0.060, 0.048, 12)
    add_cylinder(j[5],  j[8],  0.060, 0.048, 12)

    verts_np = np.array(vertices_list, dtype=np.float32)
    faces_np = np.array(faces_list,    dtype=np.int32)

    return {
        "vertices": verts_np.flatten().tolist(),
        "faces":    faces_np.flatten().tolist(),
        "num_vertices": len(verts_np),
        "num_faces":    len(faces_np),
        "joints":   joints.tolist(),
        "source":   "smplx_approx",
        "note":     "Approximate mesh — install SMPL-X weights for full accuracy.",
    }


# ─── Public API ───────────────────────────────────────────────────────────────

def generate_mesh(
    betas: list,
    thetas: Optional[list] = None,
    expression: Optional[list] = None,
    gender: str = "neutral",
) -> dict:
    """
    Main entry point called by the FastAPI endpoint.
    Uses full SMPL-X if weights are available, otherwise approximate.
    """
    betas_np  = np.array(betas,  dtype=np.float32)[:10]
    thetas_np = np.array(thetas, dtype=np.float32)[:165] if thetas else a_pose_thetas()
    expr_np   = np.array(expression, dtype=np.float32)[:10] if expression else None

    if SMPLX_AVAILABLE:
        try:
            return run_smplx_full(betas_np, thetas_np, expr_np, gender)
        except RuntimeError as e:
            print(f"[smplx_service] Full SMPL-X failed ({e}), falling back to approximate.")

    return build_approximate_mesh(betas_np, thetas_np)
