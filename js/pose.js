// MediaPipe Pose wrapper. All processing happens in the browser.
import { FilesetResolver, PoseLandmarker } from '../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs';

const LOCAL_MODEL = './models/pose_landmarker_full.task';
const REMOTE_MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task';
const cache = {};

async function create(mode) {
  const files = await FilesetResolver.forVisionTasks('./node_modules/@mediapipe/tasks-vision/wasm');
  const local = await fetch(LOCAL_MODEL, { method: 'HEAD' }).then(r => r.ok).catch(() => false);
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: local ? LOCAL_MODEL : REMOTE_MODEL },
    runningMode: mode, numPoses: 1, outputSegmentationMasks: mode === 'IMAGE',
  });
}
export function getDetector(mode) {
  return cache[mode] ??= create(mode).catch(e => { delete cache[mode]; throw new Error('Pose model could not load: ' + e.message); });
}

// Returns { landmarks, mask } for an image or canvas, or null if nobody is found.
export async function detectImage(source) {
  const det = await getDetector('IMAGE');
  const res = det.detect(source);
  const m = res.segmentationMasks?.[0];
  const out = res.landmarks?.length && m
    ? { landmarks: res.landmarks[0], mask: { data: Float32Array.from(m.getAsFloat32Array()), width: m.width, height: m.height } }
    : null;
  res.close?.();
  return out;
}
