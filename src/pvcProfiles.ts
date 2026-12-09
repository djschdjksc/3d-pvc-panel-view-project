import * as THREE from 'three';

export type PanelProfileId =
  | 'fluted'
  | 'charcoal-10'
  | 'heavy-4rib'
  | 'super-heavy'
  | 'v-groove'
  | 'wpc-louver'
  | 'uv-marble'
  | 'ceiling-3ch';

export interface PanelProfileSpec {
  id: PanelProfileId;
  name: string;
  subtitle: string;
  widthMm: number;
  thicknessMm: number;
  defaultLengthMm: number;
  coreType: string;
  weightPerSqm: string;
  lockingSystem: string;
  description: string;
}

export const PANEL_PROFILES: Record<PanelProfileId, PanelProfileSpec> = {
  fluted: {
    id: 'fluted',
    name: 'Fluted WPC (6-Rib)',
    subtitle: 'Architectural Louver',
    widthMm: 160,
    thicknessMm: 24,
    defaultLengthMm: 220,
    coreType: 'Hollow Cellular WPC',
    weightPerSqm: '4.8 kg/m²',
    lockingSystem: 'Click Tongue & Groove',
    description: 'Deep 6-rib vertical flutes with hollow acoustic chambers and concealed clip flange.',
  },
  'charcoal-10': {
    id: 'charcoal-10',
    name: '10-Groove Louver',
    subtitle: 'Sleek Charcoal PVC',
    widthMm: 150,
    thicknessMm: 12,
    defaultLengthMm: 220,
    coreType: 'High-Density Charcoal',
    weightPerSqm: '3.9 kg/m²',
    lockingSystem: 'Micro Tongue & Groove',
    description: 'Fine 10-groove high-density charcoal louver mould for modern TV walls & wardrobes.',
  },
  'heavy-4rib': {
    id: 'heavy-4rib',
    name: '4-Rib Heavy WPC',
    subtitle: '28mm Bold Extrusion',
    widthMm: 195,
    thicknessMm: 28,
    defaultLengthMm: 220,
    coreType: 'Heavy-Duty WPC Truss',
    weightPerSqm: '5.6 kg/m²',
    lockingSystem: 'Deep Interlock Clip',
    description: 'Extra-deep 28mm bold 4-rib WPC mould for dramatic architectural shadow lines.',
  },
  'super-heavy': {
    id: 'super-heavy',
    name: 'Super Heavy PVC',
    subtitle: '8mm Truss-Core',
    widthMm: 250,
    thicknessMm: 8,
    defaultLengthMm: 220,
    coreType: 'Double-Wall High-Density',
    weightPerSqm: '3.6 kg/m²',
    lockingSystem: 'Male-Female Interlock',
    description: 'Extra-thick outer skin with 12 internal vertical truss ribs for high impact resistance.',
  },
  'v-groove': {
    id: 'v-groove',
    name: 'V-Groove PVC',
    subtitle: 'Twin Seamless Groove',
    widthMm: 250,
    thicknessMm: 8,
    defaultLengthMm: 220,
    coreType: 'Multi-Cell Hollow PVC',
    weightPerSqm: '2.9 kg/m²',
    lockingSystem: 'Flush Overlap Joint',
    description: 'Precision V-groove channels along the decorative face for clean plank-style wall lines.',
  },
  'wpc-louver': {
    id: 'wpc-louver',
    name: '3D Wave Louver',
    subtitle: 'Sculpted Chamfer',
    widthMm: 180,
    thicknessMm: 20,
    defaultLengthMm: 220,
    coreType: 'Reinforced WPC Ribbed',
    weightPerSqm: '4.4 kg/m²',
    lockingSystem: 'Stepped Tongue & Groove',
    description: 'Angled architectural louver profile that catches directional studio light with crisp shadows.',
  },
  'uv-marble': {
    id: 'uv-marble',
    name: 'UV Marble Sheet',
    subtitle: '4mm Solid Polygranite',
    widthMm: 300,
    thicknessMm: 4,
    defaultLengthMm: 220,
    coreType: 'Solid High-Density PVC',
    weightPerSqm: '5.2 kg/m²',
    lockingSystem: 'H-Profile / Butt Joint',
    description: 'High-gloss solid polygranite UV sheet sample (full sheet 8×4 ft) for seamless marble walls.',
  },
  'ceiling-3ch': {
    id: 'ceiling-3ch',
    name: 'Ceiling 3-Channel',
    subtitle: '9mm Triple Step',
    widthMm: 250,
    thicknessMm: 9,
    defaultLengthMm: 220,
    coreType: 'Lightweight Hollow PVC',
    weightPerSqm: '2.6 kg/m²',
    lockingSystem: 'Snap-Lock Flange',
    description: 'Classic 3-channel stepped false-ceiling & wall mould with lightweight hollow cells.',
  },
};

function addRibbedProfile(
  shape: THREE.Shape,
  holes: THREE.Path[],
  W: number,
  T: number,
  ribCount: number,
  fluteRatio: number,
  baseRatio: number,
  chamferRatio: number,
  withHoles: boolean
) {
  const baseT = T * baseRatio;
  const lipW = 0.085;
  const lipT = baseT * 0.65;
  const pitch = W / ribCount;
  const fluteW = pitch * fluteRatio;
  const gapW = pitch - fluteW;

  shape.moveTo(0, 0);
  shape.lineTo(W + lipW, 0);
  shape.lineTo(W + lipW, lipT);
  shape.lineTo(W, lipT);
  shape.lineTo(W, baseT);

  for (let i = ribCount - 1; i >= 0; i--) {
    const xRight = i * pitch + gapW * 0.5 + fluteW;
    const xLeft = i * pitch + gapW * 0.5;
    const chamfer = fluteW * chamferRatio;

    shape.lineTo(xRight, baseT);
    shape.lineTo(xRight - chamfer, T);
    shape.lineTo(xLeft + chamfer, T);
    shape.lineTo(xLeft, baseT);
  }

  shape.lineTo(0, baseT);
  shape.lineTo(0, lipT + 0.01);
  shape.lineTo(lipW * 0.85, lipT + 0.01);
  shape.lineTo(lipW * 0.85, 0.015);
  shape.lineTo(0, 0.015);
  shape.closePath();

  if (withHoles) {
    for (let i = 0; i < ribCount; i++) {
      const cx = i * pitch + gapW * 0.5 + fluteW * 0.5;
      const hw = fluteW * 0.3;
      const hole = new THREE.Path();
      hole.moveTo(cx - hw, baseT * 0.45);
      hole.lineTo(cx + hw, baseT * 0.45);
      hole.lineTo(cx + hw * 0.85, T * 0.8);
      hole.lineTo(cx - hw * 0.85, T * 0.8);
      hole.closePath();
      holes.push(hole);
    }
  }
  return baseT - 0.005;
}

/**
 * Builds a realistic 3D extruded PVC/WPC panel geometry in world units (1 unit = 100mm).
 * Material 0 = Outer top hot-stamped film face ONLY.
 * Material 1 = Solid PVC/WPC core (back, sides, interlocking flanges, hollow ribs).
 */
export function createPanelGeometry(
  profileId: PanelProfileId,
  lengthMm: number
): { geometry: THREE.BufferGeometry; effectiveWidth: number } {
  const scale = 0.01;
  const spec = PANEL_PROFILES[profileId];
  const W = spec.widthMm * scale;
  const T = spec.thicknessMm * scale;
  const L = lengthMm * scale;

  const shape = new THREE.Shape();
  const holes: THREE.Path[] = [];
  let minFrontZ = T - 0.005;

  if (profileId === 'fluted') {
    minFrontZ = addRibbedProfile(shape, holes, W, T, 6, 0.62, 0.36, 0.1, true);
  } else if (profileId === 'charcoal-10') {
    minFrontZ = addRibbedProfile(shape, holes, W, T, 10, 0.58, 0.45, 0.12, false);
  } else if (profileId === 'heavy-4rib') {
    minFrontZ = addRibbedProfile(shape, holes, W, T, 4, 0.66, 0.32, 0.08, true);
  } else if (profileId === 'super-heavy') {
    const tongueW = 0.08;
    const wall = T * 0.2;
    minFrontZ = T - 0.005;

    shape.moveTo(0, 0);
    shape.lineTo(W + tongueW, 0);
    shape.lineTo(W + tongueW, T * 0.42);
    shape.lineTo(W, T * 0.42);
    shape.lineTo(W, T);
    shape.lineTo(0, T);
    shape.lineTo(0, T * 0.62);
    shape.lineTo(tongueW * 0.85, T * 0.62);
    shape.lineTo(tongueW * 0.85, T * 0.22);
    shape.lineTo(0, T * 0.22);
    shape.closePath();

    const cells = 12;
    const margin = 0.11;
    const usableW = W - margin * 2;
    const cellPitch = usableW / cells;
    const cellW = cellPitch * 0.72;

    for (let i = 0; i < cells; i++) {
      const x0 = margin + i * cellPitch;
      const hole = new THREE.Path();
      hole.moveTo(x0, wall);
      hole.lineTo(x0 + cellW, wall);
      hole.lineTo(x0 + cellW, T - wall);
      hole.lineTo(x0, T - wall);
      hole.closePath();
      holes.push(hole);
    }
  } else if (profileId === 'v-groove') {
    const tongueW = 0.075;
    const wall = T * 0.22;
    const grooveDepth = T * 0.28;
    minFrontZ = T - grooveDepth - 0.005;
    const grooveHalfW = 0.035;
    const g1 = W * 0.33;
    const g2 = W * 0.67;

    shape.moveTo(0, 0);
    shape.lineTo(W + tongueW, 0);
    shape.lineTo(W + tongueW, T * 0.45);
    shape.lineTo(W, T * 0.45);
    shape.lineTo(W, T);

    shape.lineTo(g2 + grooveHalfW, T);
    shape.lineTo(g2, T - grooveDepth);
    shape.lineTo(g2 - grooveHalfW, T);

    shape.lineTo(g1 + grooveHalfW, T);
    shape.lineTo(g1, T - grooveDepth);
    shape.lineTo(g1 - grooveHalfW, T);

    shape.lineTo(0, T);
    shape.lineTo(0, T * 0.6);
    shape.lineTo(tongueW * 0.8, T * 0.6);
    shape.lineTo(tongueW * 0.8, T * 0.22);
    shape.lineTo(0, T * 0.22);
    shape.closePath();

    const cells = 9;
    const margin = 0.1;
    const usableW = W - margin * 2;
    const cellPitch = usableW / cells;
    const cellW = cellPitch * 0.74;

    for (let i = 0; i < cells; i++) {
      const x0 = margin + i * cellPitch;
      const hole = new THREE.Path();
      hole.moveTo(x0, wall);
      hole.lineTo(x0 + cellW, wall);
      hole.lineTo(x0 + cellW, T - wall - grooveDepth * 0.55);
      hole.lineTo(x0, T - wall - grooveDepth * 0.55);
      hole.closePath();
      holes.push(hole);
    }
  } else if (profileId === 'uv-marble') {
    // Solid 4mm UV Polygranite Sheet with crisp micro-chamfered edges
    minFrontZ = T - 0.005;
    shape.moveTo(0, 0);
    shape.lineTo(W, 0);
    shape.lineTo(W, T);
    shape.lineTo(0, T);
    shape.closePath();
  } else if (profileId === 'ceiling-3ch') {
    // 3-channel stepped ceiling panel
    const tongueW = 0.075;
    const stepDepth = T * 0.26;
    const wall = T * 0.2;
    minFrontZ = T - stepDepth - 0.005;

    shape.moveTo(0, 0);
    shape.lineTo(W + tongueW, 0);
    shape.lineTo(W + tongueW, T * 0.42);
    shape.lineTo(W, T * 0.42);
    shape.lineTo(W, T);

    // 3 recessed channels across the face
    const ch1 = W * 0.25;
    const ch2 = W * 0.5;
    const ch3 = W * 0.75;
    const hw = 0.07;
    for (const c of [ch3, ch2, ch1]) {
      shape.lineTo(c + hw, T);
      shape.lineTo(c + hw * 0.75, T - stepDepth);
      shape.lineTo(c - hw * 0.75, T - stepDepth);
      shape.lineTo(c - hw, T);
    }

    shape.lineTo(0, T);
    shape.lineTo(0, T * 0.6);
    shape.lineTo(tongueW * 0.8, T * 0.6);
    shape.lineTo(tongueW * 0.8, T * 0.22);
    shape.lineTo(0, T * 0.22);
    shape.closePath();

    const cells = 8;
    const margin = 0.1;
    const usableW = W - margin * 2;
    const cellPitch = usableW / cells;
    const cellW = cellPitch * 0.72;
    for (let i = 0; i < cells; i++) {
      const x0 = margin + i * cellPitch;
      const hole = new THREE.Path();
      hole.moveTo(x0, wall);
      hole.lineTo(x0 + cellW, wall);
      hole.lineTo(x0 + cellW, T - wall - stepDepth * 0.55);
      hole.lineTo(x0, T - wall - stepDepth * 0.55);
      hole.closePath();
      holes.push(hole);
    }
  } else {
    // wpc-louver: 4 sculpted angled wave/louver ribs
    const ribs = 4;
    const baseT = T * 0.35;
    minFrontZ = baseT - 0.005;
    const lipW = 0.085;
    const pitch = W / ribs;

    shape.moveTo(0, 0);
    shape.lineTo(W + lipW, 0);
    shape.lineTo(W + lipW, baseT * 0.7);
    shape.lineTo(W, baseT * 0.7);
    shape.lineTo(W, baseT);

    for (let i = ribs - 1; i >= 0; i--) {
      const xEnd = (i + 1) * pitch;
      const xStart = i * pitch;
      shape.lineTo(xEnd - pitch * 0.12, baseT);
      shape.lineTo(xEnd - pitch * 0.28, T);
      shape.lineTo(xStart + pitch * 0.18, T * 0.78);
      shape.lineTo(xStart + pitch * 0.08, baseT);
    }

    shape.lineTo(0, baseT);
    shape.lineTo(0, baseT * 0.75);
    shape.lineTo(lipW * 0.8, baseT * 0.75);
    shape.lineTo(lipW * 0.8, 0.02);
    shape.lineTo(0, 0.02);
    shape.closePath();

    for (let i = 0; i < ribs; i++) {
      const xStart = i * pitch + pitch * 0.22;
      const xEnd = (i + 1) * pitch - pitch * 0.28;
      const hole = new THREE.Path();
      hole.moveTo(xStart, baseT * 0.45);
      hole.lineTo(xEnd, baseT * 0.45);
      hole.lineTo(xEnd - 0.02, T * 0.72);
      hole.lineTo(xStart + 0.02, T * 0.62);
      hole.closePath();
      holes.push(hole);
    }
  }

  shape.holes = holes;

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: L,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
    steps: 1,
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateX(Math.PI / 2);

  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const centerY = (box.min.y + box.max.y) / 2;
  const centerZ = (box.min.z + box.max.z) / 2;
  geometry.translate(-W / 2, -centerY, -centerZ);
  const shiftedMinFrontZ = minFrontZ - centerZ;

  geometry.computeVertexNormals();

  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const posAttr = nonIndexed.attributes.position;
  const normAttr = nonIndexed.attributes.normal;
  const vertCount = posAttr.count;

  const frontPositions: number[] = [];
  const frontNormals: number[] = [];
  const frontUvs: number[] = [];

  const bodyPositions: number[] = [];
  const bodyNormals: number[] = [];
  const bodyUvs: number[] = [];

  for (let i = 0; i < vertCount; i += 3) {
    const nz =
      (normAttr.getZ(i) + normAttr.getZ(i + 1) + normAttr.getZ(i + 2)) / 3;
    const minTriZ = Math.min(
      posAttr.getZ(i),
      posAttr.getZ(i + 1),
      posAttr.getZ(i + 2)
    );
    const maxTriX = Math.max(
      posAttr.getX(i),
      posAttr.getX(i + 1),
      posAttr.getX(i + 2)
    );

    const isOuterTopFilm =
      nz > 0.01 &&
      minTriZ >= shiftedMinFrontZ - 0.005 &&
      maxTriX <= W / 2 + 0.008;

    const targetPos = isOuterTopFilm ? frontPositions : bodyPositions;
    const targetNorm = isOuterTopFilm ? frontNormals : bodyNormals;
    const targetUv = isOuterTopFilm ? frontUvs : bodyUvs;

    for (let k = 0; k < 3; k++) {
      const idx = i + k;
      const x = posAttr.getX(idx);
      const y = posAttr.getY(idx);
      const z = posAttr.getZ(idx);

      targetPos.push(x, y, z);
      targetNorm.push(
        normAttr.getX(idx),
        normAttr.getY(idx),
        normAttr.getZ(idx)
      );

      const u = Math.min(1, Math.max(0, 0.5 + x / W / 1.06));
      const v = Math.min(1, Math.max(0, 0.5 + y / L / 1.06));
      targetUv.push(u, v);
    }
  }

  const finalGeo = new THREE.BufferGeometry();
  const mergedPos = new Float32Array([...frontPositions, ...bodyPositions]);
  const mergedNorm = new Float32Array([...frontNormals, ...bodyNormals]);
  const mergedUv = new Float32Array([...frontUvs, ...bodyUvs]);

  finalGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  finalGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
  finalGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));

  const frontVertCount = frontPositions.length / 3;
  const bodyVertCount = bodyPositions.length / 3;
  finalGeo.clearGroups();
  finalGeo.addGroup(0, frontVertCount, 0);
  finalGeo.addGroup(frontVertCount, bodyVertCount, 1);

  if (nonIndexed !== geometry) nonIndexed.dispose();
  geometry.dispose();

  return { geometry: finalGeo, effectiveWidth: W };
}
