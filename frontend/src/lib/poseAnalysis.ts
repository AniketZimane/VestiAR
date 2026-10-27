import { useRef, useCallback } from 'react'
import type { PoseQuality, PoseLandmark } from '@/types'

// Landmark indices (MediaPipe Pose)
const NOSE = 0, LEFT_SHOULDER = 11, RIGHT_SHOULDER = 12
const LEFT_HIP = 23, RIGHT_HIP = 24, LEFT_ANKLE = 27, RIGHT_ANKLE = 28
const LEFT_EAR = 7, RIGHT_EAR = 8

function avg(a: PoseLandmark, b: PoseLandmark): PoseLandmark {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }
}

function isVisible(lm: PoseLandmark, threshold = 0.5): boolean {
  return (lm.visibility ?? 1) > threshold
}

export function evaluatePoseQuality(
  landmarks: PoseLandmark[] | null,
  angle: 'front' | 'left' | 'right' | 'back',
  stableFrames: number,
  requiredStableFrames = 15
): PoseQuality {
  if (!landmarks || landmarks.length < 33) {
    return { bodyVisible: false, bodyInFrame: false, poseStable: false, lightingOk: true, sharpnessOk: true, facingCorrect: false, readiness: 'amber', message: 'No pose detected. Step into the frame.' }
  }

  const nose = landmarks[NOSE]
  const lShoulder = landmarks[LEFT_SHOULDER]
  const rShoulder = landmarks[RIGHT_SHOULDER]
  const lHip = landmarks[LEFT_HIP]
  const rHip = landmarks[RIGHT_HIP]
  const lAnkle = landmarks[LEFT_ANKLE]
  const rAnkle = landmarks[RIGHT_ANKLE]

  const keyPoints = [nose, lShoulder, rShoulder, lHip, rHip, lAnkle, rAnkle]
  const bodyVisible = keyPoints.every(lm => isVisible(lm))

  const midAnkle = avg(lAnkle, rAnkle)
  const bodyInFrame = nose.y > 0.02 && nose.y < 0.3 && midAnkle.y > 0.7 && midAnkle.y < 0.98

  // Facing direction: for front/back, shoulders should be roughly symmetric
  const shoulderSymmetry = Math.abs(lShoulder.x - (1 - rShoulder.x))
  const facingCorrect = angle === 'front' || angle === 'back'
    ? shoulderSymmetry < 0.15
    : Math.abs(lShoulder.z - rShoulder.z) > 0.05

  const poseStable = stableFrames >= requiredStableFrames

  let readiness: PoseQuality['readiness'] = 'blue'
  let message = 'Stand naturally inside the blue grid. Keep your arms slightly away from your body and wait for the green capture indicator.'

  if (!bodyVisible) {
    readiness = 'amber'
    message = 'Full body not visible. Ensure head to feet are in frame.'
  } else if (!bodyInFrame) {
    readiness = 'amber'
    message = 'Move closer to the center. Your full body should fit within the frame.'
  } else if (!facingCorrect) {
    readiness = 'amber'
    message = angle === 'front' ? 'Face the camera directly.' : `Turn to show your ${angle} side.`
  } else if (!poseStable) {
    readiness = 'blue'
    message = `Hold still… (${Math.round((stableFrames / requiredStableFrames) * 100)}%)`
  } else {
    readiness = 'green'
    message = 'Perfect! Capturing…'
  }

  return { bodyVisible, bodyInFrame, poseStable, lightingOk: true, sharpnessOk: true, facingCorrect, readiness, message }
}

export function usePoseStability() {
  const stableFramesRef = useRef(0)
  const lastPoseRef = useRef<PoseLandmark[] | null>(null)

  const updateStability = useCallback((landmarks: PoseLandmark[] | null): number => {
    if (!landmarks || !lastPoseRef.current) {
      stableFramesRef.current = 0
      lastPoseRef.current = landmarks
      return 0
    }

    // Compare key landmark positions
    const keyIndices = [LEFT_SHOULDER, RIGHT_SHOULDER, LEFT_HIP, RIGHT_HIP]
    const movement = keyIndices.reduce((sum, i) => {
      const prev = lastPoseRef.current![i]
      const curr = landmarks[i]
      return sum + Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y)
    }, 0) / keyIndices.length

    if (movement < 0.008) {
      stableFramesRef.current++
    } else {
      stableFramesRef.current = Math.max(0, stableFramesRef.current - 2)
    }

    lastPoseRef.current = landmarks
    return stableFramesRef.current
  }, [])

  const reset = useCallback(() => {
    stableFramesRef.current = 0
    lastPoseRef.current = null
  }, [])

  return { updateStability, reset, stableFrames: stableFramesRef }
}
