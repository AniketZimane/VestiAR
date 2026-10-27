import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { buildHumanMesh, profileToBodyParams, DEFAULT_PARAMS } from '@/lib/humanMesh'
import {
  measurementsToBetas,
  aPose, walkPose, armsRaisedPose,
  computeJointPositions,
} from '@/lib/smplx'
import type { BodyProfile } from '@/types'

export interface SMPLXMeshData {
  vertices: number[][] | Float32Array
  faces: number[][] | number[] | Uint32Array
  colors?: number[] | Float32Array
  uvs?: number[] | Float32Array
}

export interface SMPLXAvatarProps {
  profile?: BodyProfile | null
  garmentColor?: string
  pose?: 'standing' | 'walking' | 'arms_raised'
  showSkeleton?: boolean
  meshData?: SMPLXMeshData | null
  showApproximation?: boolean
  opacity?: number
}

const DEFAULT_SKIN = '#c8956c'

// Build geometry from backend mesh data
function buildBackendGeometry(meshData: SMPLXMeshData): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()

  const positions = meshData.vertices instanceof Float32Array
    ? meshData.vertices
    : new Float32Array((meshData.vertices as number[][]).flat())

  if (positions.length < 9 || positions.length % 3 !== 0)
    throw new Error('Invalid vertices')

  const faceValues = meshData.faces
  let indices: number[]
  if (faceValues instanceof Uint32Array) indices = Array.from(faceValues)
  else if (faceValues.length > 0 && Array.isArray((faceValues as number[][])[0]))
    indices = (faceValues as number[][]).flat()
  else indices = faceValues as number[]

  if (indices.length === 0 || indices.length % 3 !== 0)
    throw new Error('Invalid faces')

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setIndex(indices)

  if (meshData.uvs) {
    const uvs = meshData.uvs instanceof Float32Array
      ? meshData.uvs : new Float32Array(meshData.uvs)
    if (uvs.length === (positions.length / 3) * 2)
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  }

  if (meshData.colors) {
    const colors = meshData.colors instanceof Float32Array
      ? meshData.colors : new Float32Array(meshData.colors)
    if (colors.length === positions.length)
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }

  geo.computeVertexNormals()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

export function SMPLXAvatar({
  profile,
  garmentColor = '#263b54',
  pose = 'standing',
  showSkeleton = false,
  meshData = null,
  showApproximation = true,
  opacity = 1,
}: SMPLXAvatarProps) {
  const timeRef = useRef(0)
  const groupRef = useRef<THREE.Group>(null)

  const skinTone = profile?.skinTone ?? DEFAULT_SKIN
  const measurements = profile?.measurements

  const betas = useMemo(() => measurementsToBetas({
    height_cm:         measurements?.height_cm?.value,
    chest_cm:          measurements?.chest_cm?.value,
    waist_cm:          measurements?.waist_cm?.value,
    hips_cm:           measurements?.hips_cm?.value,
    shoulder_width_cm: measurements?.shoulder_width_cm?.value,
    inseam_cm:         measurements?.inseam_cm?.value,
    sleeve_length_cm:  measurements?.sleeve_length_cm?.value,
    weight_kg:         measurements?.weight_kg?.value,
  }), [measurements])

  const baseThetas = useMemo(() =>
    pose === 'arms_raised' ? armsRaisedPose() : aPose()
  , [pose])

  // Build geometry — backend mesh takes priority, then proper parametric mesh
  const { geometry, joints, isBackend } = useMemo(() => {
    // 1. Backend reconstructed mesh
    if (meshData) {
      try {
        const geo = buildBackendGeometry(meshData)
        const j = computeJointPositions(baseThetas, betas)
        return { geometry: geo, joints: j, isBackend: true }
      } catch (e) {
        console.warn('[SMPLXAvatar] Backend mesh invalid:', e)
      }
    }

    // 2. Proper parametric human mesh (continuous topology)
    if (showApproximation) {
      const params = measurements
        ? profileToBodyParams(measurements as Record<string, { value: number }>)
        : DEFAULT_PARAMS
      const geo = buildHumanMesh(params)
      const j = computeJointPositions(baseThetas, betas)
      return { geometry: geo, joints: j, isBackend: false }
    }

    return {
      geometry: new THREE.BufferGeometry(),
      joints: computeJointPositions(baseThetas, betas),
      isBackend: false,
    }
  }, [meshData, measurements, baseThetas, betas, showApproximation])

  // Walking animation — rotates the whole group for now
  // (full LBS deformation requires skinning weights from SMPL-X model)
  useFrame((_, delta) => {
    if (pose !== 'walking') { timeRef.current = 0; return }
    timeRef.current += Math.min(delta, 0.05)
    if (groupRef.current) {
      // Subtle sway to indicate walking without deforming mesh
      groupRef.current.rotation.y = Math.sin(timeRef.current * 1.5) * 0.04
    }
  })

  const material = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: skinTone,
    roughness: 0.68,
    metalness: 0.0,
    clearcoat: 0.04,
    clearcoatRoughness: 0.7,
    side: THREE.FrontSide,
    transparent: opacity < 1,
    opacity,
  }), [skinTone, opacity])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  const vertCount = geometry.getAttribute('position')?.count ?? 0

  return (
    <group ref={groupRef} dispose={null}>
      {vertCount > 0 && (
        <mesh geometry={geometry} material={material} castShadow receiveShadow />
      )}

      {showSkeleton && (
        <SkeletonOverlay joints={joints} />
      )}
    </group>
  )
}

// ─── Skeleton debug overlay ───────────────────────────────────────────────────

const BONE_PAIRS: [number, number][] = [
  [0,1],[0,2],[0,3],[1,4],[4,7],[7,10],[2,5],[5,8],[8,11],
  [3,6],[6,9],[9,12],[12,13],[12,14],[13,16],[16,18],[18,20],
  [14,17],[17,19],[19,21],[12,15],
]

function SkeletonOverlay({ joints }: { joints: THREE.Vector3[] }) {
  if (joints.length < 22) return null
  return (
    <group>
      {BONE_PAIRS.map(([a, b], i) => {
        const from = joints[a], to = joints[b]
        if (!from || !to) return null
        const dir = to.clone().sub(from)
        const len = dir.length()
        if (len < 0.001) return null
        const mid = from.clone().add(to).multiplyScalar(0.5)
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0), dir.normalize()
        )
        return (
          <mesh key={i} position={mid} quaternion={q}>
            <cylinderGeometry args={[0.005, 0.005, len, 6]} />
            <meshBasicMaterial color="#00d4ff" transparent opacity={0.8} depthTest={false} />
          </mesh>
        )
      })}
      {joints.slice(0, 22).map((j, i) => (
        <mesh key={`j${i}`} position={j}>
          <sphereGeometry args={[0.009, 8, 8]} />
          <meshBasicMaterial color="#00ffcc" depthTest={false} />
        </mesh>
      ))}
    </group>
  )
}
