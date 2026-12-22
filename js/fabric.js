// Procedural fabric textures and material properties.
import * as THREE from 'three';

export const FABRICS = {
  cotton: { label: 'Cotton', roughness: .9, sheen: .15, metalness: 0, extraStretch: 0 },
  denim:  { label: 'Denim', roughness: .95, sheen: 0, metalness: 0, extraStretch: 0 },
  linen:  { label: 'Linen', roughness: 1, sheen: 0, metalness: 0, extraStretch: -.02 },
  jersey: { label: 'Stretch jersey', roughness: .8, sheen: .3, metalness: 0, extraStretch: .1 },
  silk:   { label: 'Silk / satin', roughness: .3, sheen: 1, metalness: .15, extraStretch: -.01 },
  fleece: { label: 'Fleece', roughness: 1, sheen: .8, metalness: 0, extraStretch: .02 },
};
export const PATTERNS = ['solid', 'stripes', 'checks', 'dots', 'twill', 'knit'];

const SIZE = 256; // pixels per 10 cm tile

export function makeTexture(pattern, color, image) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const x = c.getContext('2d');
  if (image) x.drawImage(image, 0, 0, SIZE, SIZE);
  else {
    x.fillStyle = color; x.fillRect(0, 0, SIZE, SIZE);
    const light = 'rgba(255,255,255,.55)', dark = 'rgba(0,0,0,.25)';
    if (pattern === 'stripes') { x.fillStyle = light; for (let i = 0; i < SIZE; i += 64) x.fillRect(i, 0, 18, SIZE); }
    if (pattern === 'checks') { x.fillStyle = dark; for (let i = 0; i < SIZE; i += 64) { x.fillRect(i, 0, 28, SIZE); x.fillRect(0, i, SIZE, 28); } }
    if (pattern === 'dots') { x.fillStyle = light; for (let i = 32; i < SIZE; i += 64) for (let j = 32; j < SIZE; j += 64) { x.beginPath(); x.arc(i, j, 10, 0, 7); x.fill(); } }
    if (pattern === 'twill') { x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 3; for (let i = -SIZE; i < SIZE; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + SIZE, SIZE); x.stroke(); } }
    if (pattern === 'knit') { x.strokeStyle = dark; x.lineWidth = 2; for (let i = 0; i < SIZE; i += 16) for (let j = 0; j < SIZE; j += 12) { x.beginPath(); x.moveTo(i, j); x.lineTo(i + 8, j + 10); x.lineTo(i + 16, j); x.stroke(); } }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function fabricMaterial(fabric, pattern, color, image) {
  const f = FABRICS[fabric];
  return new THREE.MeshPhysicalMaterial({ map: makeTexture(pattern, color, image), roughness: f.roughness,
    metalness: f.metalness, sheen: f.sheen, sheenColor: new THREE.Color(0x888888), sheenRoughness: .5, side: THREE.DoubleSide });
}
