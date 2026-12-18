import * as THREE from 'three';

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 1D value noise for organic wood grain
function makeNoise1D(rand, size = 256) {
  const vals = new Float32Array(size);
  for (let i = 0; i < size; i++) vals[i] = rand();
  return (x) => {
    const xi = Math.floor(x) % size;
    const x0 = (xi + size) % size;
    const x1 = (x0 + 1) % size;
    const f = x - Math.floor(x);
    const u = f * f * (3 - 2 * f);
    return vals[x0] * (1 - u) + vals[x1] * u;
  };
}

function drawWoodGrainRect(ctx, rCtx, bCtx, x, y, w, h, baseRGB, grainRGB, rand, horizontal = true) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  rCtx.save();
  rCtx.beginPath();
  rCtx.rect(x, y, w, h);
  rCtx.clip();

  bCtx.save();
  bCtx.beginPath();
  bCtx.rect(x, y, w, h);
  bCtx.clip();

  // Base fill
  ctx.fillStyle = `rgb(${baseRGB[0]}, ${baseRGB[1]}, ${baseRGB[2]})`;
  ctx.fillRect(x, y, w, h);

  // Base roughness (satin varnished wood ~ 0.36 - 0.44)
  const baseRough = Math.round(92 + rand() * 20);
  rCtx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
  rCtx.fillRect(x, y, w, h);

  // Neutral bump
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(x, y, w, h);

  const n1 = makeNoise1D(rand, 128);
  const n2 = makeNoise1D(rand, 128);
  const phase = rand() * 50;
  const freq = 0.045 + rand() * 0.04;
  const lines = horizontal ? 62 : 62;

  for (let i = 0; i < lines; i++) {
    const t = i / lines;
    const alpha = 0.06 + rand() * 0.16;
    const width = 1 + rand() * 2.6;
    const offset = (n1(i * 0.45 + phase) - 0.5) * 14;

    ctx.strokeStyle = `rgba(${grainRGB[0]}, ${grainRGB[1]}, ${grainRGB[2]}, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();

    bCtx.strokeStyle = `rgba(${112 + Math.round(rand() * 14)}, ${112 + Math.round(rand() * 14)}, ${112 + Math.round(rand() * 14)}, ${alpha * 0.9})`;
    bCtx.lineWidth = Math.max(1, width * 0.7);
    bCtx.beginPath();

    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const wave = Math.sin(u * Math.PI * 2 * (0.8 + rand() * 0.2) + phase + i * freq) * 4.5
        + (n2(u * 10 + i * 0.3) - 0.5) * 5;
      if (horizontal) {
        const px = x + u * w;
        const py = y + t * h + offset + wave;
        if (s === 0) { ctx.moveTo(px, py); bCtx.moveTo(px, py); }
        else { ctx.lineTo(px, py); bCtx.lineTo(px, py); }
      } else {
        const px = x + t * w + offset + wave;
        const py = y + u * h;
        if (s === 0) { ctx.moveTo(px, py); bCtx.moveTo(px, py); }
        else { ctx.lineTo(px, py); bCtx.lineTo(px, py); }
      }
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Subtle wood pores (fine short dark dashes)
  const poreCount = 45;
  ctx.fillStyle = `rgba(${Math.max(0, grainRGB[0] - 20)}, ${Math.max(0, grainRGB[1] - 20)}, ${Math.max(0, grainRGB[2] - 20)}, 0.14)`;
  bCtx.fillStyle = 'rgba(95,95,95,0.22)';
  for (let p = 0; p < poreCount; p++) {
    const px = x + rand() * w;
    const py = y + rand() * h;
    const len = 4 + rand() * 14;
    if (horizontal) {
      ctx.fillRect(px, py, len, 1);
      bCtx.fillRect(px, py, len, 1);
    } else {
      ctx.fillRect(px, py, 1, len);
      bCtx.fillRect(px, py, 1, len);
    }
  }

  // Subtle darkening patina near tile borders (edge aging)
  const grad = ctx.createRadialGradient(
    x + w * 0.5, y + h * 0.5, w * 0.22,
    x + w * 0.5, y + h * 0.5, w * 0.72
  );
  grad.addColorStop(0, 'rgba(255, 245, 228, 0.04)');
  grad.addColorStop(1, 'rgba(18, 10, 5, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
  rCtx.restore();
  bCtx.restore();
}

/**
 * Generates high-resolution synced Albedo, Roughness, and Bump maps for the 8x8 playing surface
 * with rich wood grain, natural scratches, piece drag scuffs, micro-dings, and polish patina.
 */
export function createBoardSurfaceTextures() {
  const size = 2048;
  const tile = size / 8;
  const rand = mulberry32(20261217);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // 1. Draw each of the 64 wooden squares with unique grain & subtle tone variation
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const isLight = (row + col) % 2 === 0;
      const jitter = Math.round((rand() - 0.5) * 14);
      const horizontal = (row + col) % 3 !== 0;

      if (isLight) {
        // Warm aged maple / birch
        const base = [214 + jitter, 184 + jitter, 142 + jitter];
        const grain = [174 + jitter, 138 + jitter, 96 + jitter];
        drawWoodGrainRect(ctx, rCtx, bCtx, col * tile, row * tile, tile, tile, base, grain, rand, horizontal);
      } else {
        // Deep espresso walnut / rosewood
        const base = [74 + Math.round(jitter * 0.6), 46 + Math.round(jitter * 0.5), 34 + Math.round(jitter * 0.5)];
        const grain = [42 + Math.round(jitter * 0.4), 24 + Math.round(jitter * 0.3), 17 + Math.round(jitter * 0.3)];
        drawWoodGrainRect(ctx, rCtx, bCtx, col * tile, row * tile, tile, tile, base, grain, rand, horizontal);
      }
    }
  }

  // 2. Natural Center-Weighted Polish Wear & Patina (years of hand & piece contact in the center)
  const centerWear = rCtx.createRadialGradient(
    size * 0.5, size * 0.5, size * 0.06,
    size * 0.5, size * 0.5, size * 0.48
  );
  centerWear.addColorStop(0, 'rgba(165, 165, 165, 0.28)'); // slightly duller/matte from micro-abrasion
  centerWear.addColorStop(0.55, 'rgba(130, 130, 130, 0.14)');
  centerWear.addColorStop(1, 'rgba(85, 85, 85, 0.0)');
  rCtx.fillStyle = centerWear;
  rCtx.fillRect(0, 0, size, size);

  // Subtle warm patina / slight sheen wear in the middle squares
  const warmPatina = ctx.createRadialGradient(
    size * 0.5, size * 0.5, size * 0.05,
    size * 0.5, size * 0.5, size * 0.45
  );
  warmPatina.addColorStop(0, 'rgba(235, 210, 175, 0.07)');
  warmPatina.addColorStop(0.6, 'rgba(190, 155, 115, 0.03)');
  warmPatina.addColorStop(1, 'rgba(30, 18, 10, 0.05)');
  ctx.fillStyle = warmPatina;
  ctx.fillRect(0, 0, size, size);

  // 3. Natural Scratches & Drag Scuffs (自然的磨损擦痕)
  // Helper to bias positions slightly toward center squares where most play occurs
  const pickWearPoint = (centerBias = 0.65) => {
    if (rand() < centerBias) {
      const u = (rand() + rand() + rand()) / 3;
      const v = (rand() + rand() + rand()) / 3;
      return [u * size, v * size];
    }
    return [rand() * size, rand() * size];
  };

  // 3a. Fine hairline scratches (light-catching varnish scratches across tiles)
  const hairlineCount = 210;
  for (let i = 0; i < hairlineCount; i++) {
    const [sx, sy] = pickWearPoint(0.72);
    const angle = rand() * Math.PI * 2;
    const len = 28 + rand() * 145;
    const curve = (rand() - 0.5) * 34;
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;
    const cx = (sx + ex) * 0.5 - Math.sin(angle) * curve;
    const cy = (sy + ey) * 0.5 + Math.cos(angle) * curve;

    const intensity = 0.09 + rand() * 0.22;
    const w = 0.7 + rand() * 1.3;

    // Albedo: varnish scratch looks slightly pale/chalky with a tiny dark core
    ctx.strokeStyle = `rgba(240, 224, 198, ${intensity * 0.75})`;
    ctx.lineWidth = w + 0.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();

    ctx.strokeStyle = `rgba(38, 24, 16, ${intensity * 0.45})`;
    ctx.lineWidth = w * 0.55;
    ctx.beginPath();
    ctx.moveTo(sx + 0.8, sy + 0.8);
    ctx.quadraticCurveTo(cx + 0.8, cy + 0.8, ex + 0.8, ey + 0.8);
    ctx.stroke();

    // Roughness: scratches are significantly rougher (matte)
    rCtx.strokeStyle = `rgba(220, 220, 220, ${0.35 + intensity})`;
    rCtx.lineWidth = w + 1.4;
    rCtx.lineCap = 'round';
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.quadraticCurveTo(cx, cy, ex, ey);
    rCtx.stroke();

    // Bump: carved groove (darker = indented)
    bCtx.strokeStyle = `rgba(52, 52, 52, ${0.42 + intensity * 0.9})`;
    bCtx.lineWidth = w + 0.5;
    bCtx.lineCap = 'round';
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.quadraticCurveTo(cx, cy, ex, ey);
    bCtx.stroke();
  }

  // 3b. Deeper character gouges / historical scratches (a few notable authentic marks)
  const deepCount = 26;
  for (let i = 0; i < deepCount; i++) {
    const [sx, sy] = pickWearPoint(0.6);
    const angle = rand() * Math.PI * 2;
    const len = 45 + rand() * 190;
    const cx = sx + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 28;
    const cy = sy + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 28;
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;

    // Pale scratched varnish edge
    ctx.strokeStyle = 'rgba(232, 210, 178, 0.28)';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();

    // Dark recessed groove
    ctx.strokeStyle = 'rgba(26, 15, 10, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx + 1, sy + 1);
    ctx.quadraticCurveTo(cx + 1, cy + 1, ex + 1, ey + 1);
    ctx.stroke();

    rCtx.strokeStyle = 'rgba(238, 238, 238, 0.65)';
    rCtx.lineWidth = 3.2;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.quadraticCurveTo(cx, cy, ex, ey);
    rCtx.stroke();

    bCtx.strokeStyle = 'rgba(25, 25, 25, 0.78)';
    bCtx.lineWidth = 2.2;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.quadraticCurveTo(cx, cy, ex, ey);
    bCtx.stroke();
  }

  // 3c. Circular / arc scuff marks from sliding weighted chess pieces
  const scuffCount = 75;
  for (let i = 0; i < scuffCount; i++) {
    const [cx, cy] = pickWearPoint(0.8);
    const radius = 38 + rand() * 55;
    const startA = rand() * Math.PI * 2;
    const arcLen = 0.5 + rand() * 1.8;

    ctx.strokeStyle = `rgba(228, 208, 178, ${0.06 + rand() * 0.08})`;
    ctx.lineWidth = 2 + rand() * 4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startA, startA + arcLen);
    ctx.stroke();

    rCtx.strokeStyle = `rgba(195, 195, 195, ${0.18 + rand() * 0.22})`;
    rCtx.lineWidth = 3 + rand() * 5;
    rCtx.beginPath();
    rCtx.arc(cx, cy, radius, startA, startA + arcLen);
    rCtx.stroke();
  }

  // 3d. Tiny impact micro-dings & specks (from pieces set down firmly)
  const dingCount = 180;
  for (let i = 0; i < dingCount; i++) {
    const [dx, dy] = pickWearPoint(0.75);
    const r = 1.0 + rand() * 2.4;

    ctx.fillStyle = `rgba(30, 18, 12, ${0.15 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fill();

    rCtx.fillStyle = 'rgba(210, 210, 210, 0.4)';
    rCtx.beginPath();
    rCtx.arc(dx, dy, r * 1.4, 0, Math.PI * 2);
    rCtx.fill();

    bCtx.fillStyle = 'rgba(40, 40, 40, 0.65)';
    bCtx.beginPath();
    bCtx.arc(dx, dy, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 16;

  return { map, roughnessMap, bumpMap };
}

/**
 * Generates PBR textures for the thick carved walnut cabinet/plinth frame,
 * including subtle edge wear, patina, and hairline scratches along the wood casing.
 */
export function createWoodFrameTextures() {
  const size = 1024;
  const rand = mulberry32(991042);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // Rich dark mahogany-walnut base
  drawWoodGrainRect(ctx, rCtx, bCtx, 0, 0, size, size, [56, 33, 23], [28, 15, 10], rand, true);

  // Add subtle natural scuffs and scratches along the outer wooden cabinet
  for (let i = 0; i < 110; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const angle = (rand() - 0.5) * 0.7;
    const len = 24 + rand() * 110;
    const ex = sx + Math.cos(angle) * len;
    const ey = sy + Math.sin(angle) * len;

    ctx.strokeStyle = `rgba(145, 108, 78, ${0.12 + rand() * 0.16})`;
    ctx.lineWidth = 0.9 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    rCtx.strokeStyle = 'rgba(215, 215, 215, 0.45)';
    rCtx.lineWidth = 1.8;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(ex, ey);
    rCtx.stroke();

    bCtx.strokeStyle = 'rgba(48, 48, 48, 0.6)';
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(ex, ey);
    bCtx.stroke();
  }

  // Slight worn-edge patina highlights near top/bottom borders
  const topWear = ctx.createLinearGradient(0, 0, 0, size * 0.12);
  topWear.addColorStop(0, 'rgba(130, 92, 62, 0.22)');
  topWear.addColorStop(1, 'rgba(130, 92, 62, 0.0)');
  ctx.fillStyle = topWear;
  ctx.fillRect(0, 0, size, size * 0.12);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 16;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 16;

  return { map, roughnessMap, bumpMap };
}

/**
 * Engraved brass coordinate strip texture (A-H or 1-8) on dark walnut border.
 */
export function createCoordinateStripTexture(labels) {
  const width = 1024;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, width, height);

  const cell = width / 8;
  ctx.font = '600 48px "Georgia", "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 8; i++) {
    const cx = cell * (i + 0.5);
    const cy = height * 0.52;

    // Engraved dark shadow
    ctx.fillStyle = 'rgba(12, 6, 3, 0.85)';
    ctx.fillText(labels[i], cx + 2, cy + 2);

    // Antique inlaid brass gold
    ctx.fillStyle = '#d4b06a';
    ctx.fillText(labels[i], cx, cy);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Subtle lacquered wood-grain micro-texture for Red and Black chess pieces.
 */
export function createPieceMicroTextures(seed = 555) {
  const size = 512;
  const rand = mulberry32(seed);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  rCtx.fillStyle = 'rgb(64,64,64)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  // Subtle lathe turning rings & micro-scuffs from handling
  for (let y = 0; y < size; y += 2) {
    const v = 54 + Math.round(rand() * 24);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(0, y, size, 1.5);

    const bv = 123 + Math.round(rand() * 10);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 12 + rand() * 45;
    const ang = rand() * Math.PI * 2;
    rCtx.strokeStyle = 'rgba(150,150,150,0.28)';
    rCtx.lineWidth = 1;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rCtx.stroke();
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { roughnessMap, bumpMap };
}

/**
 * Dark smoked oak tabletop texture beneath the raised 3D chessboard.
 */
export function createTabletopTextures() {
  const size = 1024;
  const rand = mulberry32(77123);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  drawWoodGrainRect(ctx, rCtx, bCtx, 0, 0, size, size, [28, 22, 19], [16, 12, 10], rand, true);

  // Plank seams
  ctx.strokeStyle = 'rgba(8, 6, 5, 0.55)';
  ctx.lineWidth = 3;
  bCtx.strokeStyle = 'rgba(30, 30, 30, 0.8)';
  bCtx.lineWidth = 4;
  for (let i = 1; i < 4; i++) {
    const py = (size / 4) * i;
    ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(size, py); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, py); bCtx.lineTo(size, py); bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  return { map, roughnessMap, bumpMap };
}
