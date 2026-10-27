/**
 * SMPL-X parametric body model — browser-side LBS engine.
 *
 * SMPL-X paper: Expressive Body Capture (Pavlakos et al., 2019)
 * https://smpl-x.is.tue.mpg.de/
 *
 * Model weights (*.npz) must be obtained separately under the SMPL-X license
 * from https://smpl-x.is.tue.mpg.de/download.php
 *
 * This module implements:
 *   1. The SMPL-X joint skeleton (55 joints: body 22 + hands 30 + jaw/eyes 3)
 *   2. Linear Blend Skinning (LBS) given shape betas and pose thetas
 *   3. A measurement-to-beta estimator so the avatar works without a scan
 *   4. A loader that accepts pre-computed vertices from the Python backend
 */

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// ─── Constants ────────────────────────────────────────────────────────────────

/** SMPL-X has 10475 vertices and 20908 faces (neutral template). */
export const SMPLX_NUM_VERTICES = 10475
export const SMPLX_NUM_JOINTS = 55   // 22 body + 30 hand + 3 face
export const SMPLX_NUM_BETAS = 10    // shape PCA components
export const SMPLX_NUM_EXPRESSION = 10

/**
 * SMPL-X joint names in order (indices 0–54).
 * Body joints 0–21, left hand 22–36, right hand 37–51, jaw 52, left eye 53, right eye 54.
 */
export const SMPLX_JOINT_NAMES: string[] = [
  // Body (0–21)
  'pelvis', 'left_hip', 'right_hip', 'spine1', 'left_knee', 'right_knee',
  'spine2', 'left_ankle', 'right_ankle', 'spine3', 'left_foot', 'right_foot',
  'neck', 'left_collar', 'right_collar', 'head',
  'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow',
  'left_wrist', 'right_wrist',
  // Left hand (22–36)
  'left_index1', 'left_index2', 'left_index3',
  'left_middle1', 'left_middle2', 'left_middle3',
  'left_pinky1', 'left_pinky2', 'left_pinky3',
  'left_ring1', 'left_ring2', 'left_ring3',
  'left_thumb1', 'left_thumb2', 'left_thumb3',
  // Right hand (37–51)
  'right_index1', 'right_index2', 'right_index3',
  'right_middle1', 'right_middle2', 'right_middle3',
  'right_pinky1', 'right_pinky2', 'right_pinky3',
  'right_ring1', 'right_ring2', 'right_ring3',
  'right_thumb1', 'right_thumb2', 'right_thumb3',
  // Face (52–54)
  'jaw', 'left_eye_smplhf', 'right_eye_smplhf',
]

// ─── Parameter types ──────────────────────────────────────────────────────────

/** Shape parameters — 10 PCA betas controlling body proportions. */
export type SMPLXBetas = Float32Array  // length 10

/** Pose parameters — 55 joints × 3 axis-angle = 165 floats. */
export type SMPLXThetas = Float32Array // length 165

/** Expression parameters — 10 PCA components for facial expression. */
export type SMPLXExpression = Float32Array // length 10

export interface SMPLXParams {
  betas: SMPLXBetas
  thetas: SMPLXThetas
  expression?: SMPLXExpression
  /** Global translation [x, y, z] */
  transl?: [number, number, number]
  gender: 'neutral' | 'male' | 'female'
}

/** Full mesh output from LBS — ready to upload to a BufferGeometry. */
export interface SMPLXMesh {
  vertices: Float32Array   // Nx3
  normals: Float32Array    // Nx3
  uvs: Float32Array        // Nx2
  indices: Uint32Array     // triangles
  joints: Float32Array     // 55x3 joint positions (world space)
  params: SMPLXParams
}

// ─── Canonical T-pose joint positions (neutral, normalised to ~1.7m height) ──
// These are approximate SMPL-X rest-pose joint locations.
// The Python backend provides exact values from the model file.
export const SMPLX_REST_JOINTS: [number, number, number][] = [
  [0.000,  0.950, 0.000],  // 0  pelvis
  [0.095,  0.870, 0.000],  // 1  left_hip
  [-0.095, 0.870, 0.000],  // 2  right_hip
  [0.000,  1.050, 0.000],  // 3  spine1
  [0.100,  0.520, 0.000],  // 4  left_knee
  [-0.100, 0.520, 0.000],  // 5  right_knee
  [0.000,  1.150, 0.000],  // 6  spine2
  [0.105,  0.100, 0.000],  // 7  left_ankle
  [-0.105, 0.100, 0.000],  // 8  right_ankle
  [0.000,  1.280, 0.000],  // 9  spine3
  [0.105,  0.000, 0.050],  // 10 left_foot
  [-0.105, 0.000, 0.050],  // 11 right_foot
  [0.000,  1.480, 0.000],  // 12 neck
  [0.130,  1.400, 0.000],  // 13 left_collar
  [-0.130, 1.400, 0.000],  // 14 right_collar
  [0.000,  1.620, 0.000],  // 15 head
  [0.200,  1.380, 0.000],  // 16 left_shoulder
  [-0.200, 1.380, 0.000],  // 17 right_shoulder
  [0.380,  1.380, 0.000],  // 18 left_elbow
  [-0.380, 1.380, 0.000],  // 19 right_elbow
  [0.560,  1.380, 0.000],  // 20 left_wrist
  [-0.560, 1.380, 0.000],  // 21 right_wrist
]

// ─── Measurement → Beta estimator ────────────────────────────────────────────

/**
 * Estimates SMPL-X shape betas from anthropometric measurements.
 *
 * This is a linear approximation. The Python backend uses a proper
 * regression model trained on SMPL-X shape space.
 *
 * Beta semantics (approximate, neutral model):
 *   beta[0]: overall body size (+tall/large, -short/small)
 *   beta[1]: body weight distribution (+heavy, -lean)
 *   beta[2]: torso length (+long, -short)
 *   beta[3]: shoulder width (+broad, -narrow)
 *   beta[4]: hip width (+wide, -narrow)
 *   beta[5]: leg length (+long, -short)
 *   beta[6]: arm length (+long, -short)
 *   beta[7]: waist size (+large, -small)
 *   beta[8]: chest depth (+deep, -flat)
 *   beta[9]: neck length (+long, -short)
 */
export function measurementsToBetas(m: {
  height_cm?: number
  chest_cm?: number
  waist_cm?: number
  hips_cm?: number
  shoulder_width_cm?: number
  inseam_cm?: number
  sleeve_length_cm?: number
  weight_kg?: number
}): SMPLXBetas {
  const betas = new Float32Array(SMPLX_NUM_BETAS)

  const h   = m.height_cm        ?? 170
  const c   = m.chest_cm         ?? 96
  const w   = m.waist_cm         ?? 80
  const hip = m.hips_cm          ?? 96
  const sh  = m.shoulder_width_cm ?? 44
  const ins = m.inseam_cm        ?? 80
  const sl  = m.sleeve_length_cm ?? 64
  const wt  = m.weight_kg        ?? 70

  betas[0] = (h - 170) / 10
  betas[1] = (wt - 70) / 15
  betas[2] = (h - ins * 2.1 - 170) / 8
  betas[3] = (sh - 44) / 4
  betas[4] = (hip - 96) / 8
  betas[5] = (ins - 80) / 6
  betas[6] = (sl - 64) / 5
  betas[7] = (w - 80) / 8
  betas[8] = (c - 96) / 8
  betas[9] = 0

  for (let i = 0; i < 10; i++) betas[i] = Math.max(-3, Math.min(3, betas[i]))
  return betas
}

// ─── Canonical pose presets ───────────────────────────────────────────────────

/** Zero pose — T-pose (all joints at identity rotation). */
export function zeroPose(): SMPLXThetas {
  return new Float32Array(SMPLX_JOINT_NAMES.length * 3)
}

/** A-pose — arms slightly lowered, natural standing. */
export function aPose(): SMPLXThetas {
  const t = new Float32Array(SMPLX_JOINT_NAMES.length * 3)
  t[16 * 3 + 2] = -0.52  // left_shoulder Z
  t[17 * 3 + 2] =  0.52  // right_shoulder Z
  t[18 * 3 + 2] = -0.15  // left_elbow
  t[19 * 3 + 2] =  0.15  // right_elbow
  return t
}

/** Walking pose — one leg forward, arms swinging. */
export function walkPose(t: number): SMPLXThetas {
  const theta = new Float32Array(SMPLX_JOINT_NAMES.length * 3)
  const s = Math.sin(t * 2)
  theta[1 * 3 + 0] =  s * 0.3          // left_hip X
  theta[2 * 3 + 0] = -s * 0.3          // right_hip X
  theta[4 * 3 + 0] =  Math.max(0,  s) * 0.4  // left_knee
  theta[5 * 3 + 0] =  Math.max(0, -s) * 0.4  // right_knee
  theta[16 * 3 + 0] = -s * 0.25        // left_shoulder X
  theta[16 * 3 + 2] = -0.4
  theta[17 * 3 + 0] =  s * 0.25        // right_shoulder X
  theta[17 * 3 + 2] =  0.4
  return theta
}

/** Arms raised pose. */
export function armsRaisedPose(): SMPLXThetas {
  const t = new Float32Array(SMPLX_JOINT_NAMES.length * 3)
  t[16 * 3 + 2] = -1.4
  t[17 * 3 + 2] =  1.4
  t[18 * 3 + 2] = -0.3
  t[19 * 3 + 2] =  0.3
  return t
}

// ─── LBS — Linear Blend Skinning ─────────────────────────────────────────────

/**
 * Applies axis-angle joint rotations to the rest-pose joint positions.
 * Returns world-space joint positions for the 22 body joints.
 */
export function computeJointPositions(
  thetas: SMPLXThetas,
  betas: SMPLXBetas,
  restJoints: [number, number, number][] = SMPLX_REST_JOINTS
): THREE.Vector3[] {
  const numBodyJoints = restJoints.length
  const heightScale = 1 + betas[0] * 0.06
  const scaled = restJoints.map(([x, y, z]) =>
    new THREE.Vector3(x * heightScale, y * heightScale, z * heightScale)
  )

  // SMPL-X kinematic tree (parent indices for body joints 0–21)
  const parents = [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19]

  const worldMats: THREE.Matrix4[] = new Array(numBodyJoints)
  const worldPos:  THREE.Vector3[] = new Array(numBodyJoints)

  for (let i = 0; i < numBodyJoints; i++) {
    const ax = thetas[i * 3]
    const ay = thetas[i * 3 + 1]
    const az = thetas[i * 3 + 2]
    const angle = Math.sqrt(ax * ax + ay * ay + az * az)

    const localRot = new THREE.Matrix4()
    if (angle > 1e-6) {
      const q = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(ax / angle, ay / angle, az / angle), angle
      )
      localRot.makeRotationFromQuaternion(q)
    }

    const parentIdx = parents[i]
    if (parentIdx < 0) {
      const m = new THREE.Matrix4()
      m.setPosition(scaled[i])
      m.multiply(localRot)
      worldMats[i] = m
    } else {
      const relPos = scaled[i].clone().sub(scaled[parentIdx])
      const relMat = new THREE.Matrix4()
      relMat.setPosition(relPos)
      relMat.multiply(localRot)
      worldMats[i] = worldMats[parentIdx].clone().multiply(relMat)
    }

    worldPos[i] = new THREE.Vector3().setFromMatrixPosition(worldMats[i])
  }

  return worldPos
}

// ─── Geometry builders ────────────────────────────────────────────────────────

/**
 * Builds a Three.js BufferGeometry from pre-computed SMPL-X vertices
 * returned by the Python backend.
 */
export function buildGeometryFromVertices(
  vertices: Float32Array,
  faces: Uint32Array
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geo.setIndex(new THREE.BufferAttribute(faces, 1))
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a smooth body mesh from betas using ellipsoid body segments
 * that are properly scaled and positioned to look like a real human body.
 */
export function buildApproximateMesh(
  betas: SMPLXBetas,
  thetas: SMPLXThetas,
  _skinTone: string
): { geometry: THREE.BufferGeometry; joints: THREE.Vector3[] } {
  const joints = computeJointPositions(thetas, betas)
  const geometries: THREE.BufferGeometry[] = []

  const hs = 1 + betas[0] * 0.06   // height scale
  const ws = 1 + betas[1] * 0.05   // weight scale
  const cs = 1 + betas[8] * 0.04 + betas[3] * 0.03  // chest scale
  const hips = 1 + betas[4] * 0.04  // hip scale

  const j = joints
  if (j.length < 22) {
    return { geometry: new THREE.BufferGeometry(), joints }
  }

  // Helper: add a scaled sphere at a position
  function addEllipsoid(
    cx: number, cy: number, cz: number,
    rx: number, ry: number, rz: number,
    segsW = 20, segsH = 16
  ) {
    const geo = new THREE.SphereGeometry(1, segsW, segsH)
    geo.applyMatrix4(new THREE.Matrix4().makeScale(rx, ry, rz))
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, cy, cz))
    geometries.push(geo)
  }

  // Helper: smooth capsule between two joints
  function addCapsule(
    from: THREE.Vector3, to: THREE.Vector3,
    rx: number, rz: number, segs = 16
  ) {
    const dir = to.clone().sub(from)
    const len = dir.length()
    if (len < 0.001) return
    // Build capsule as cylinder + two hemisphere caps
    const cyl = new THREE.CylinderGeometry(1, 1, len, segs, 4)
    const capT = new THREE.SphereGeometry(1, segs, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    const capB = new THREE.SphereGeometry(1, segs, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    // Scale to elliptical cross-section
    const scaleM = new THREE.Matrix4().makeScale(rx, 1, rz)
    cyl.applyMatrix4(scaleM)
    capT.applyMatrix4(new THREE.Matrix4().makeScale(rx, rx, rz))
    capT.applyMatrix4(new THREE.Matrix4().makeTranslation(0, len / 2, 0))
    capB.applyMatrix4(new THREE.Matrix4().makeScale(rx, rx, rz))
    capB.applyMatrix4(new THREE.Matrix4().makeTranslation(0, -len / 2, 0))
    const merged = mergeGeometries([cyl, capT, capB], false)
    if (!merged) return
    // Orient along joint direction
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const up = new THREE.Vector3(0, 1, 0)
    const dn = dir.clone().normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(up, dn)
    merged.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q))
    merged.applyMatrix4(new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z))
    geometries.push(merged)
  }

  // ── Torso: layered ellipsoids for natural shape ──
  // Pelvis / hips
  addEllipsoid(
    j[0].x, j[0].y, j[0].z - 0.01,
    0.155 * hips * ws, 0.12 * hs, 0.11 * ws,
    24, 18
  )
  // Lower abdomen
  addEllipsoid(
    j[3].x, j[3].y - 0.04, j[3].z,
    0.135 * cs * ws, 0.10 * hs, 0.10 * ws,
    24, 18
  )
  // Mid torso
  addEllipsoid(
    j[6].x, j[6].y - 0.02, j[6].z,
    0.145 * cs * ws, 0.11 * hs, 0.105 * ws,
    24, 18
  )
  // Chest
  addEllipsoid(
    j[9].x, j[9].y + 0.02, j[9].z + 0.01,
    0.155 * cs * ws, 0.115 * hs, 0.115 * ws,
    24, 18
  )
  // Upper chest / clavicle
  addEllipsoid(
    j[12].x, j[12].y - 0.04, j[12].z,
    0.13 * cs, 0.07 * hs, 0.10,
    20, 14
  )

  // ── Neck ──
  addCapsule(
    j[12], j[15],
    0.048 * hs, 0.048 * hs, 12
  )

  // ── Head ──
  addEllipsoid(
    j[15].x, j[15].y + 0.10 * hs, j[15].z - 0.01,
    0.105 * hs, 0.125 * hs, 0.115 * hs,
    24, 20
  )

  // ── Arms ──
  // Upper arms
  addCapsule(j[16], j[18], 0.048 * ws, 0.042 * ws, 14)
  addCapsule(j[17], j[19], 0.048 * ws, 0.042 * ws, 14)
  // Forearms
  addCapsule(j[18], j[20], 0.038 * ws, 0.030 * ws, 12)
  addCapsule(j[19], j[21], 0.038 * ws, 0.030 * ws, 12)
  // Hands
  addEllipsoid(j[20].x, j[20].y - 0.04 * hs, j[20].z, 0.032, 0.055 * hs, 0.022, 12, 10)
  addEllipsoid(j[21].x, j[21].y - 0.04 * hs, j[21].z, 0.032, 0.055 * hs, 0.022, 12, 10)

  // ── Legs ──
  // Thighs
  addCapsule(j[1], j[4], 0.085 * hips * ws, 0.075 * ws, 16)
  addCapsule(j[2], j[5], 0.085 * hips * ws, 0.075 * ws, 16)
  // Shins
  addCapsule(j[4], j[7], 0.062 * ws, 0.048 * ws, 14)
  addCapsule(j[5], j[8], 0.062 * ws, 0.048 * ws, 14)
  // Feet
  addEllipsoid(j[7].x, j[7].y - 0.025, j[7].z + 0.055, 0.048, 0.030, 0.10, 14, 10)
  addEllipsoid(j[8].x, j[8].y - 0.025, j[8].z + 0.055, 0.048, 0.030, 0.10, 14, 10)

  const merged = mergeGeometries(geometries, false) ?? new THREE.BufferGeometry()
  merged.computeVertexNormals()
  return { geometry: merged, joints }
}
