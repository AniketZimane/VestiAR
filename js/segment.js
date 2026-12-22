// Labels every pixel: 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 accessories.
import { FilesetResolver, ImageSegmenter } from '../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs';

const LOCAL = './models/selfie_multiclass_256x256.tflite';
const REMOTE = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';
let loading;

function load() {
  return loading ??= (async () => {
    const files = await FilesetResolver.forVisionTasks('./node_modules/@mediapipe/tasks-vision/wasm');
    const local = await fetch(LOCAL, { method: 'HEAD' }).then(r => r.ok).catch(() => false);
    return ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: local ? LOCAL : REMOTE },
      runningMode: 'VIDEO', outputCategoryMask: true, outputConfidenceMasks: false });
  })().catch(e => { loading = null; throw new Error('Clothing model could not load: ' + e.message); });
}

export async function getSegmenter() {
  const seg = await load();
  return source => {
    const res = seg.segmentForVideo(source, performance.now());
    const m = res.categoryMask;
    const out = { data: Uint8Array.from(m.getAsUint8Array()), width: m.width, height: m.height };
    res.close();
    return out;
  };
}
