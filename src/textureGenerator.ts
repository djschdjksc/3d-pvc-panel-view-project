import * as THREE from 'three';
import catalogueFilenames from './catalogueImages.json';

export interface FinishPreset {
  id: string;
  name: string;
  category: 'procedural' | 'catalogue';
  previewCss: string;
  roughness: number;
  metalness: number;
  imageUrl?: string;
}

export const PROCEDURAL_FINISHES: FinishPreset[] = [
  {
    id: 'walnut',
    name: 'Royal Walnut',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #5c3a21 0%, #3a2212 50%, #6b4428 100%)',
    roughness: 0.48,
    metalness: 0.05,
  },
  {
    id: 'teak',
    name: 'Golden Teak',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #b87a3d 0%, #8f5722 55%, #c98b49 100%)',
    roughness: 0.45,
    metalness: 0.04,
  },
  {
    id: 'charcoal',
    name: 'Charcoal Oak',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #2b2f38 0%, #17191e 55%, #373c47 100%)',
    roughness: 0.52,
    metalness: 0.08,
  },
  {
    id: 'marble',
    name: 'Carrara Marble',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #f3f4f6 0%, #d1d5db 55%, #f9fafb 100%)',
    roughness: 0.18,
    metalness: 0.05,
  },
  {
    id: 'ivory',
    name: 'Matte Ivory',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #ede6d8 0%, #dcd2c0 100%)',
    roughness: 0.65,
    metalness: 0.02,
  },
  {
    id: 'gold',
    name: 'Brushed Gold',
    category: 'procedural',
    previewCss: 'linear-gradient(135deg, #d4af37 0%, #997619 55%, #ecc95b 100%)',
    roughness: 0.28,
    metalness: 0.72,
  },
];

export const CATALOGUE_FILMS: FinishPreset[] = (catalogueFilenames as string[]).map(
  (filename) => {
    const cleanName = filename.replace(/\.(jpg|jpeg|png|webp)$/i, '');
    const url = `/design-images/${encodeURIComponent(filename)}`;
    return {
      id: `film-${cleanName}`,
      name: cleanName,
      category: 'catalogue',
      previewCss: url,
      imageUrl: url,
      roughness: 0.28,
      metalness: 0.0,
    };
  }
);

export const ALL_FINISHES: FinishPreset[] = [
  ...CATALOGUE_FILMS,
  ...PROCEDURAL_FINISHES,
];

const MAX_CACHED_TEXTURES = 40;
const textureCache = new Map<string, { map: THREE.Texture; bumpMap?: THREE.Texture }>();
const loader = new THREE.TextureLoader();

function cacheSet(key: string, value: { map: THREE.Texture; bumpMap?: THREE.Texture }) {
  if (textureCache.size >= MAX_CACHED_TEXTURES) {
    const oldestKey = textureCache.keys().next().value;
    if (oldestKey) {
      const old = textureCache.get(oldestKey);
      old?.map.dispose();
      if (old?.bumpMap && old.bumpMap !== old.map) old.bumpMap.dispose();
      textureCache.delete(oldestKey);
    }
  }
  textureCache.set(key, value);
}

function createProceduralWood(
  baseHex: string,
  grainHex: string,
  accentHex: string
): { map: THREE.Texture; bumpMap: THREE.Texture } {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 240; i++) {
    const x = (i / 240) * w + (Math.random() - 0.5) * 4;
    const width = 1 + Math.random() * 3.5;
    ctx.strokeStyle = i % 3 === 0 ? accentHex : grainHex;
    ctx.globalAlpha = 0.14 + Math.random() * 0.25;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 64) {
      ctx.lineTo(x + Math.sin(y * 0.012 + i) * 4, y);
    }
    ctx.stroke();

    bCtx.strokeStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
    bCtx.globalAlpha = 0.25;
    bCtx.lineWidth = width;
    bCtx.stroke();
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createProceduralMarble(): { map: THREE.Texture; bumpMap: THREE.Texture } {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f3f4f6';
  ctx.fillRect(0, 0, w, h);

  for (let v = 0; v < 28; v++) {
    ctx.strokeStyle = v % 3 === 0 ? '#9ca3af' : '#cbd5e1';
    ctx.globalAlpha = 0.2 + Math.random() * 0.35;
    ctx.lineWidth = 0.8 + Math.random() * 2.8;
    ctx.beginPath();
    let x = Math.random() * w;
    ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 32) {
      x += (Math.random() - 0.48) * 18;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: map };
}

function createSolidOrBrushed(hex: string, brushed: boolean): { map: THREE.Texture; bumpMap: THREE.Texture } {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, w, h);

  if (brushed) {
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * w;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: map };
}

export function getFinishTextures(preset: FinishPreset): { map: THREE.Texture; bumpMap?: THREE.Texture } {
  if (textureCache.has(preset.id)) {
    return textureCache.get(preset.id)!;
  }

  if (preset.imageUrl) {
    const tex = loader.load(preset.imageUrl);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    const entry = { map: tex };
    cacheSet(preset.id, entry);
    return entry;
  }

  let result: { map: THREE.Texture; bumpMap: THREE.Texture };
  switch (preset.id) {
    case 'walnut':
      result = createProceduralWood('#593720', '#331d0f', '#754b2e');
      break;
    case 'teak':
      result = createProceduralWood('#b37438', '#7d4a1b', '#cc8e4d');
      break;
    case 'charcoal':
      result = createProceduralWood('#282c34', '#14171c', '#3d434f');
      break;
    case 'marble':
      result = createProceduralMarble();
      break;
    case 'gold':
      result = createSolidOrBrushed('#cfa93c', true);
      break;
    case 'ivory':
    default:
      result = createSolidOrBrushed('#eae2d3', false);
      break;
  }

  cacheSet(preset.id, result);
  return result;
}
