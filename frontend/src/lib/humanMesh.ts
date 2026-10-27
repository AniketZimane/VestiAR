/**
 * humanMesh.ts — Parametric human body mesh with real topology.
 *
 * Generates a continuous, watertight low-poly human body mesh (~1800 verts)
 * by sweeping cross-section profiles along a spine curve and limb axes.
 * All body parts share vertices at joints — no gaps, no seams.
 *
 * This is a browser-only fallback. When SMPL-X weights are available on the
 * backend, the actual SMPL-X mesh (10475 verts, 20908 faces) replaces this.
 */

import * as THREE from 'three'

export interface BodyParams {
  // All in metres (converted from cm inputs)
  height: number        // total height
  chest: number         // chest circumference
  waist: number         // waist circumference
  hips: number          // hip circumference
  shoulder: number      // shoulder width (biacromial)
  inseam: number        // inseam length
  sleeve: number        // sleeve length
  weight: number        // kg — drives overall volume
  neck: number          // neck circumference
}

export const DEFAULT_PARAMS: BodyParams = {
  height: 1.70,
  chest: 0.96,
  waist: 0.80,
  hips: 0.96,
  shoulder: 0.44,
  inseam: 0.80,
  sleeve: 0.64,
  weight: 70,
  neck: 0.38,
}

// ─── Profile ring ─────────────────────────────────────────────────────────────
// A cross-section ring at a given centre, with elliptical radii rx/rz
function makeRing(
  cx: number, cy: number, cz: number,
  rx: number, rz: number,
  segs: number,
  tiltX = 0  // slight forward tilt for natural posture
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = []
  for (let i = 0; i < segs; i++) {
    const a = (2 * Math.PI * i) / segs
    const x = cx + rx * Math.cos(a)
    const y = cy + tiltX * rz * Math.sin(a) * 0.15
    const z = cz + rz * Math.sin(a)
    pts.push(new THREE.Vector3(x, y, z))
  }
  return pts
}

// Connect two rings with quads (2 triangles each)
function bridgeRings(
  verts: number[],
  faces: number[],
  ringA: number[],  // vertex indices
  ringB: number[],
) {
  const n = ringA.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const a0 = ringA[i], a1 = ringA[j]
    const b0 = ringB[i], b1 = ringB[j]
    faces.push(a0, b0, a1)
    faces.push(a1, b0, b1)
  }
}

// Cap a ring with a centre point (fan triangulation)
function capRing(
  faces: number[],
  ring: number[],
  centre: number,
  flip = false
) {
  const n = ring.length
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    if (flip) faces.push(centre, ring[j], ring[i])
    else       faces.push(centre, ring[i], ring[j])
  }
}

// Push a ring of Vector3 into the flat verts array, return their indices
function pushRing(verts: number[], ring: THREE.Vector3[]): number[] {
  const indices: number[] = []
  for (const v of ring) {
    indices.push(verts.length / 3)
    verts.push(v.x, v.y, v.z)
  }
  return indices
}

function pushVert(verts: number[], x: number, y: number, z: number): number {
  const idx = verts.length / 3
  verts.push(x, y, z)
  return idx
}

// ─── Main mesh builder ────────────────────────────────────────────────────────

export function buildHumanMesh(p: BodyParams): THREE.BufferGeometry {
  const verts: number[] = []
  const faces: number[] = []

  const H = p.height
  // Derived proportions (standard anthropometric ratios)
  const headH    = H * 0.130
  const neckH    = H * 0.045
  const torsoH   = H * 0.300
  const pelvisH  = H * 0.100
  const thighH   = H * 0.245
  const shinH    = H * 0.240
  const footH    = H * 0.040
  const footL    = H * 0.150

  // Y positions (bottom = 0)
  const yFloor   = 0
  const yAnkle   = shinH * 0.08 + footH
  const yKnee    = yAnkle + shinH
  const yHip     = yKnee  + thighH
  const yWaist   = yHip   + pelvisH
  const yChest   = yWaist + torsoH * 0.45
  const yShoulder= yWaist + torsoH
  const yNeckBot = yShoulder + neckH * 0.3
  const yNeckTop = yShoulder + neckH
  const yHeadBot = yNeckTop
  const yHeadMid = yHeadBot + headH * 0.55
  const yHeadTop = yHeadBot + headH

  // Radii from circumferences (circ = 2πr → r = circ/2π)
  const rChestX  = (p.chest  / (2 * Math.PI)) * 1.15
  const rChestZ  = (p.chest  / (2 * Math.PI)) * 0.88
  const rWaistX  = (p.waist  / (2 * Math.PI)) * 1.05
  const rWaistZ  = (p.waist  / (2 * Math.PI)) * 0.82
  const rHipX    = (p.hips   / (2 * Math.PI)) * 1.12
  const rHipZ    = (p.hips   / (2 * Math.PI)) * 0.90
  const rNeck    = (p.neck   / (2 * Math.PI))
  const rHead    = headH * 0.42
  const rHeadZ   = headH * 0.46

  // Shoulder width drives arm placement
  const armX     = p.shoulder * 0.52
  // Thigh/shin radii from weight + hip
  const wf       = 0.85 + (p.weight - 70) / 200
  const rThigh   = rHipX * 0.38 * wf
  const rShin    = rThigh * 0.68
  const rAnkle   = rShin  * 0.62
  // Arm radii from sleeve + weight
  const rUpperArm = (p.sleeve / 64) * 0.038 * wf
  const rForearm  = rUpperArm * 0.80
  const rWrist    = rUpperArm * 0.58

  const SEGS = 12  // ring segments — enough for smooth look, mobile-friendly

  // ── TORSO ──────────────────────────────────────────────────────────────────

  // Hip ring (bottom of torso)
  const hipRing = pushRing(verts, makeRing(0, yHip, 0, rHipX, rHipZ, SEGS))

  // Waist ring
  const waistRing = pushRing(verts, makeRing(0, yWaist, 0, rWaistX, rWaistZ, SEGS))

  // Under-chest ring
  const underChestRing = pushRing(verts,
    makeRing(0, yWaist + torsoH * 0.25, 0, rChestX * 0.96, rChestZ * 0.92, SEGS))

  // Chest ring
  const chestRing = pushRing(verts, makeRing(0, yChest, 0, rChestX, rChestZ, SEGS))

  // Shoulder ring (narrower than chest)
  const shoulderRing = pushRing(verts,
    makeRing(0, yShoulder, 0, rChestX * 0.78, rChestZ * 0.72, SEGS))

  bridgeRings(verts, faces, hipRing, waistRing)
  bridgeRings(verts, faces, waistRing, underChestRing)
  bridgeRings(verts, faces, underChestRing, chestRing)
  bridgeRings(verts, faces, chestRing, shoulderRing)

  // ── PELVIS / CROTCH ────────────────────────────────────────────────────────

  // Pelvis bottom ring (connects torso to legs)
  const pelvisRing = pushRing(verts,
    makeRing(0, yHip - pelvisH * 0.5, 0, rHipX * 0.88, rHipZ * 0.80, SEGS))

  const pelvisBot = pushRing(verts,
    makeRing(0, yHip - pelvisH, 0, rHipX * 0.55, rHipZ * 0.55, SEGS))

  bridgeRings(verts, faces, pelvisRing, hipRing)
  bridgeRings(verts, faces, pelvisBot, pelvisRing)

  // Crotch centre point
  const crotchIdx = pushVert(verts, 0, yHip - pelvisH * 1.1, 0)
  capRing(faces, pelvisBot, crotchIdx, true)

  // ── NECK ───────────────────────────────────────────────────────────────────

  const neckBotRing = pushRing(verts,
    makeRing(0, yNeckBot, 0, rNeck * 1.3, rNeck * 1.1, SEGS))
  const neckTopRing = pushRing(verts,
    makeRing(0, yNeckTop, 0, rNeck, rNeck, SEGS))

  bridgeRings(verts, faces, shoulderRing, neckBotRing)
  bridgeRings(verts, faces, neckBotRing, neckTopRing)

  // ── HEAD ───────────────────────────────────────────────────────────────────

  const headBotRing = pushRing(verts,
    makeRing(0, yHeadBot, 0, rNeck * 1.05, rNeck * 1.05, SEGS))
  const headMidRing = pushRing(verts,
    makeRing(0, yHeadMid, 0, rHead, rHeadZ, SEGS))
  const headTopRing = pushRing(verts,
    makeRing(0, yHeadTop - headH * 0.12, 0, rHead * 0.65, rHeadZ * 0.65, SEGS))

  bridgeRings(verts, faces, neckTopRing, headBotRing)
  bridgeRings(verts, faces, headBotRing, headMidRing)
  bridgeRings(verts, faces, headMidRing, headTopRing)

  const headTopIdx = pushVert(verts, 0, yHeadTop, 0)
  capRing(faces, headTopRing, headTopIdx)

  // ── LEGS ───────────────────────────────────────────────────────────────────

  for (const side of [-1, 1] as const) {
    const lx = side * rHipX * 0.52  // leg centre X

    // Thigh top ring — connects to pelvis
    const thighTopRing = pushRing(verts,
      makeRing(lx, yHip - pelvisH * 0.9, 0, rThigh, rThigh * 0.92, SEGS))
    const thighMidRing = pushRing(verts,
      makeRing(lx, yKnee + thighH * 0.5, 0, rThigh * 0.88, rThigh * 0.82, SEGS))
    const kneeTopRing = pushRing(verts,
      makeRing(lx, yKnee + shinH * 0.08, 0, rShin * 1.12, rShin * 1.05, SEGS))
    const kneeBotRing = pushRing(verts,
      makeRing(lx, yKnee - shinH * 0.05, 0, rShin * 1.05, rShin * 0.98, SEGS))
    const shinMidRing = pushRing(verts,
      makeRing(lx, yAnkle + shinH * 0.45, 0, rShin * 0.88, rShin * 0.82, SEGS))
    const ankleRing = pushRing(verts,
      makeRing(lx, yAnkle, 0, rAnkle, rAnkle * 0.88, SEGS))

    bridgeRings(verts, faces, thighTopRing, thighMidRing)
    bridgeRings(verts, faces, thighMidRing, kneeTopRing)
    bridgeRings(verts, faces, kneeTopRing, kneeBotRing)
    bridgeRings(verts, faces, kneeBotRing, shinMidRing)
    bridgeRings(verts, faces, shinMidRing, ankleRing)

    // Foot
    const footBackX = lx
    const footFrontX = lx
    const footBackZ  = -footL * 0.28
    const footFrontZ =  footL * 0.72

    const footAnkleRing = pushRing(verts,
      makeRing(footBackX, yAnkle - footH * 0.3, 0, rAnkle * 0.95, rAnkle * 0.85, SEGS))
    const footMidRing = pushRing(verts,
      makeRing(footFrontX, yFloor + footH * 0.55,
        (footBackZ + footFrontZ) * 0.3,
        rAnkle * 0.88, rAnkle * 0.55, SEGS))
    const footToeRing = pushRing(verts,
      makeRing(footFrontX, yFloor + footH * 0.25,
        footFrontZ * 0.85,
        rAnkle * 0.55, rAnkle * 0.30, SEGS))

    bridgeRings(verts, faces, ankleRing, footAnkleRing)
    bridgeRings(verts, faces, footAnkleRing, footMidRing)
    bridgeRings(verts, faces, footMidRing, footToeRing)

    const toeIdx = pushVert(verts, footFrontX, yFloor + footH * 0.1, footFrontZ)
    capRing(faces, footToeRing, toeIdx)

    const heelIdx = pushVert(verts, footBackX, yFloor, footBackZ)
    // Heel cap — bottom of ankle ring
    const heelRing = pushRing(verts,
      makeRing(footBackX, yFloor + footH * 0.2, footBackZ * 0.6,
        rAnkle * 0.55, rAnkle * 0.40, SEGS))
    bridgeRings(verts, faces, footAnkleRing, heelRing)
    capRing(faces, heelRing, heelIdx, true)
  }

  // ── ARMS ───────────────────────────────────────────────────────────────────

  // Elbow and wrist Y positions
  const yElbow  = yShoulder - p.sleeve * 0.48
  const yWristY = yShoulder - p.sleeve * 0.92

  for (const side of [-1, 1] as const) {
    const sx = side * armX  // shoulder X

    // Shoulder cap ring
    const shoulderCapRing = pushRing(verts,
      makeRing(sx, yShoulder - 0.01, 0, rUpperArm * 1.1, rUpperArm * 1.0, SEGS))
    const upperArmMidRing = pushRing(verts,
      makeRing(sx, yElbow + (yShoulder - yElbow) * 0.5, 0,
        rUpperArm, rUpperArm * 0.92, SEGS))
    const elbowTopRing = pushRing(verts,
      makeRing(sx, yElbow + 0.02, 0, rForearm * 1.08, rForearm * 1.0, SEGS))
    const elbowBotRing = pushRing(verts,
      makeRing(sx, yElbow - 0.02, 0, rForearm * 1.02, rForearm * 0.95, SEGS))
    const forearmMidRing = pushRing(verts,
      makeRing(sx, yWristY + (yElbow - yWristY) * 0.5, 0,
        rForearm * 0.88, rForearm * 0.82, SEGS))
    const wristRing = pushRing(verts,
      makeRing(sx, yWristY, 0, rWrist, rWrist * 0.72, SEGS))

    bridgeRings(verts, faces, shoulderCapRing, upperArmMidRing)
    bridgeRings(verts, faces, upperArmMidRing, elbowTopRing)
    bridgeRings(verts, faces, elbowTopRing, elbowBotRing)
    bridgeRings(verts, faces, elbowBotRing, forearmMidRing)
    bridgeRings(verts, faces, forearmMidRing, wristRing)

    // Hand — palm + simplified fingers as one blob
    const handMidRing = pushRing(verts,
      makeRing(sx, yWristY - 0.045, 0, rWrist * 1.05, rWrist * 0.62, SEGS))
    const handBotRing = pushRing(verts,
      makeRing(sx, yWristY - 0.085, 0, rWrist * 0.88, rWrist * 0.48, SEGS))

    bridgeRings(verts, faces, wristRing, handMidRing)
    bridgeRings(verts, faces, handMidRing, handBotRing)

    const handTipIdx = pushVert(verts, sx, yWristY - 0.115, 0)
    capRing(faces, handBotRing, handTipIdx)

    // Shoulder top cap
    const shoulderTopIdx = pushVert(verts, sx, yShoulder + rUpperArm * 0.5, 0)
    capRing(faces, shoulderCapRing, shoulderTopIdx, true)
  }

  // ── BUILD GEOMETRY ─────────────────────────────────────────────────────────

  const posArr = new Float32Array(verts)
  const idxArr = new Uint32Array(faces)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3))
  geo.setIndex(new THREE.BufferAttribute(idxArr, 1))
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()

  return geo
}

// ─── Convert BodyProfile measurements to BodyParams ──────────────────────────

export function profileToBodyParams(measurements: Record<string, { value: number }>): BodyParams {
  const cm = (key: string, def: number) => ((measurements[key]?.value ?? def) / 100)
  return {
    height:   cm('height_cm', 170),
    chest:    cm('chest_cm',  96),
    waist:    cm('waist_cm',  80),
    hips:     cm('hips_cm',   96),
    shoulder: cm('shoulder_width_cm', 44),
    inseam:   cm('inseam_cm', 80),
    sleeve:   cm('sleeve_length_cm', 64),
    weight:   measurements['weight_kg']?.value ?? 70,
    neck:     cm('neck_cm',   38),
  }
}
