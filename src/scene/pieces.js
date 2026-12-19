import * as THREE from 'three';

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

let _contactShadowMat = null;
function getContactShadowMaterial() {
  if (_contactShadowMat) return _contactShadowMat;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  _contactShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  return _contactShadowMat;
}

const CONTACT_SHADOW_GEOM = new THREE.PlaneGeometry(0.76, 0.76);

/**
 * Procedural historical European Ermine Fur texture (white winter fur with black stoat tail spots)
 */
function createErmineTexture(isDark = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isDark ? '#d8d4cc' : '#f7f4ec';
  ctx.fillRect(0, 0, size, size);

  // Subtle fur grain
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let i = 0; i < 400; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 7);
  }

  // Classic heraldic ermine spots (black teardrop + 3 dots)
  ctx.fillStyle = '#14151a';
  const rows = 5;
  const cols = 5;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + (r % 2) * 0.5) * (size / cols) + 12;
      const y = r * (size / rows) + 22;
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 4, y + 6);
      ctx.lineTo(x, y + 3);
      ctx.lineTo(x - 4, y + 6);
      ctx.closePath();
      ctx.fill();
      // 3 tiny dots above
      ctx.fillRect(x - 1, y - 13, 2, 2);
      ctx.fillRect(x - 5, y - 10, 2, 2);
      ctx.fillRect(x + 3, y - 10, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Procedural Chainmail Ring Texture (for Pawn long skirt/sleeves & Bishop sleeves/aventail)
 */
function createChainmailTexture(isDark = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isDark ? '#1a1c22' : '#4a4e57';
  ctx.fillRect(0, 0, size, size);

  const step = 12;
  ctx.lineWidth = 2.2;
  for (let y = 0; y < size + step; y += step * 0.72) {
    const rowIdx = Math.round(y / (step * 0.72));
    const offset = (rowIdx % 2) * (step * 0.5);
    for (let x = -step; x < size + step; x += step) {
      ctx.strokeStyle = isDark ? '#3a3e49' : '#9aa0ad';
      ctx.beginPath();
      ctx.arc(x + offset, y, 4.4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isDark ? '#585d6b' : '#d0d5e0';
      ctx.beginPath();
      ctx.arc(x + offset - 0.8, y - 0.8, 3.8, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Procedural Templar Steel Breastplate Texture with Bold Crimson Cross (Image 1 - Pawn)
 */
function createTemplarBreastplateTexture(isDark = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Brushed weathered steel gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isDark) {
    grad.addColorStop(0, '#3a3f4a');
    grad.addColorStop(0.5, '#252830');
    grad.addColorStop(1, '#1b1d24');
  } else {
    grad.addColorStop(0, '#dfe4ec');
    grad.addColorStop(0.5, '#b8bec8');
    grad.addColorStop(1, '#8c929e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle battle wear scratches
  ctx.strokeStyle = isDark ? 'rgba(180,190,210,0.12)' : 'rgba(40,44,52,0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 45; i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 40, sy + (Math.random() - 0.5) * 40);
    ctx.stroke();
  }

  // Bold Flared Crimson Templar Cross in the center (exact match to Image 1)
  const cx = size * 0.5;
  const cy = size * 0.48;
  ctx.fillStyle = isDark ? '#9e1c24' : '#b51e26';
  ctx.beginPath();
  // Top arm
  ctx.moveTo(cx - 18, cy - 62);
  ctx.lineTo(cx + 18, cy - 62);
  ctx.lineTo(cx + 9, cy - 12);
  // Right arm
  ctx.lineTo(cx + 58, cy - 18);
  ctx.lineTo(cx + 58, cy + 18);
  ctx.lineTo(cx + 9, cy + 12);
  // Bottom arm
  ctx.lineTo(cx + 18, cy + 68);
  ctx.lineTo(cx - 18, cy + 68);
  ctx.lineTo(cx - 9, cy + 12);
  // Left arm
  ctx.lineTo(cx - 58, cy + 18);
  ctx.lineTo(cx - 58, cy - 18);
  ctx.lineTo(cx - 9, cy - 12);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Parchment Heraldic Chest Banner Texture (Image 2 - Bishop)
 */
function createGothicBannerTexture(isDark = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Weathered parchment background
  ctx.fillStyle = isDark ? '#bfb6a2' : '#ebe2ce';
  ctx.fillRect(0, 0, size, size);

  // Grungy aged border shading
  const rad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, 165);
  rad.addColorStop(0, 'rgba(0,0,0,0)');
  rad.addColorStop(1, 'rgba(38,26,18,0.42)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Ornate Crimson Branching Heraldic Cross/Tree Emblem (matching Image 2)
  ctx.strokeStyle = '#8f1b1f';
  ctx.fillStyle = '#8f1b1f';
  ctx.lineCap = 'round';
  ctx.lineWidth = 11;

  // Central vertical trunk
  ctx.beginPath();
  ctx.moveTo(128, 32);
  ctx.lineTo(128, 224);
  ctx.stroke();

  // Upper & lower crossbars
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(74, 148);
  ctx.lineTo(182, 148);
  ctx.moveTo(100, 62);
  ctx.lineTo(156, 62);
  ctx.stroke();

  // Ornate branching heraldic twigs/scrolls
  ctx.lineWidth = 6;
  const branches = [
    [[128, 102], [86, 76], [70, 96]],
    [[128, 102], [170, 78], [186, 98]],
    [[86, 148], [68, 124], [82, 112]],
    [[170, 148], [188, 170], [172, 186]],
    [[128, 190], [92, 178], [84, 200]],
  ];
  for (const pts of branches) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Perforated Visor Helmet Faceplate Texture (Images 1 & 2)
 */
function createVisorTexture(isDark = false) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = isDark ? '#2c303a' : '#bcc2cc';
  ctx.fillRect(0, 0, size, size);

  // Central vertical steel ridge highlight
  ctx.fillStyle = isDark ? '#585f70' : '#eef2f8';
  ctx.fillRect(size / 2 - 3, 0, 6, size);

  // Narrow horizontal eye-slit
  ctx.fillStyle = '#070709';
  ctx.fillRect(14, 26, size - 28, 12);

  // Symmetric perforated breather holes below eye-slit
  for (let row = 0; row < 4; row++) {
    const y = 56 + row * 15;
    for (let col = 0; col < 3; col++) {
      const dx = 18 + col * 14;
      ctx.beginPath();
      ctx.arc(size / 2 - dx, y, 3.6, 0, Math.PI * 2);
      ctx.arc(size / 2 + dx, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * White ('w') vs Black ('b') Authentic Western Medieval Materials
 */
export function createPieceMaterials() {
  const ermineWhiteTex = createErmineTexture(false);
  const ermineDarkTex = createErmineTexture(true);
  const chainW = createChainmailTexture(false);
  const chainB = createChainmailTexture(true);
  const templarW = createTemplarBreastplateTexture(false);
  const templarB = createTemplarBreastplateTexture(true);
  const bannerW = createGothicBannerTexture(false);
  const bannerB = createGothicBannerTexture(true);
  const visorW = createVisorTexture(false);
  const visorB = createVisorTexture(true);

  const steel = new THREE.MeshStandardMaterial({
    color: 0xe4e9f2,
    roughness: 0.22,
    metalness: 0.9,
  });

  const gold = new THREE.MeshStandardMaterial({
    color: 0xe6bc56,
    roughness: 0.26,
    metalness: 0.88,
  });

  const darkVisor = new THREE.MeshStandardMaterial({
    color: 0x0b0b0e,
    roughness: 0.7,
    metalness: 0.2,
  });

  const laceWhite = new THREE.MeshStandardMaterial({
    color: 0xf7f4ec,
    roughness: 0.82,
    metalness: 0.02,
  });

  const leather = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.76,
    metalness: 0.05,
  });

  const whiteMats = {
    armor: new THREE.MeshStandardMaterial({
      color: 0xd4dae4,
      roughness: 0.30,
      metalness: 0.78,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      roughness: 0.82,
      metalness: 0.03,
    }),
    clothAccent: new THREE.MeshStandardMaterial({
      color: 0xb02832, // St. George / Royal Tudor Crimson accent on White army
      roughness: 0.68,
      metalness: 0.12,
    }),
    archerTunic: new THREE.MeshStandardMaterial({
      color: 0xeae2d0, // Ivory-cream quilted gambeson
      roughness: 0.84,
      metalness: 0.02,
    }),
    ermine: new THREE.MeshStandardMaterial({
      map: ermineWhiteTex,
      roughness: 0.88,
      metalness: 0.0,
    }),
    chainmail: new THREE.MeshStandardMaterial({
      map: chainW,
      roughness: 0.42,
      metalness: 0.78,
    }),
    templarChest: new THREE.MeshStandardMaterial({
      map: templarW,
      roughness: 0.28,
      metalness: 0.78,
    }),
    gothicBanner: new THREE.MeshStandardMaterial({
      map: bannerW,
      roughness: 0.82,
      metalness: 0.04,
    }),
    visorPlate: new THREE.MeshStandardMaterial({
      map: visorW,
      roughness: 0.26,
      metalness: 0.84,
    }),
    horseBarding: new THREE.MeshStandardMaterial({
      color: 0xe2e7f0,
      roughness: 0.20,
      metalness: 0.90,
    }),
    horseSaddleBlanket: new THREE.MeshStandardMaterial({
      color: 0x9c222a,
      roughness: 0.78,
      metalness: 0.08,
    }),
    trim: gold,
    steel,
    gold,
    leather,
    darkVisor,
    lace: laceWhite,
    skin: new THREE.MeshStandardMaterial({
      color: 0xe6c1a0,
      roughness: 0.68,
      metalness: 0.02,
    }),
    horseCoat: new THREE.MeshStandardMaterial({
      color: 0xf0ebe2,
      roughness: 0.52,
      metalness: 0.05,
    }),
    horseMane: new THREE.MeshStandardMaterial({
      color: 0xd6cab4,
      roughness: 0.72,
      metalness: 0.02,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xb68d5c,
      roughness: 0.72,
      metalness: 0.05,
    }),
    bowWood: new THREE.MeshStandardMaterial({
      color: 0x9b6b36, // English Yew longbow
      roughness: 0.62,
      metalness: 0.06,
    }),
    beard: new THREE.MeshStandardMaterial({
      color: 0xd2ae6a,
      roughness: 0.78,
      metalness: 0.04,
    }),
    crownVelvet: new THREE.MeshStandardMaterial({
      color: 0x9e1f2b,
      roughness: 0.85,
      metalness: 0.02,
    }),
  };

  const blackMats = {
    armor: new THREE.MeshStandardMaterial({
      color: 0x242832,
      roughness: 0.26,
      metalness: 0.84,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0x181a22,
      roughness: 0.82,
      metalness: 0.05,
    }),
    clothAccent: new THREE.MeshStandardMaterial({
      color: 0x5c2030, // Deep royal burgundy-iron accent on Black army
      roughness: 0.72,
      metalness: 0.14,
    }),
    archerTunic: new THREE.MeshStandardMaterial({
      color: 0x22262e, // Dark slate-black quilted gambeson
      roughness: 0.86,
      metalness: 0.04,
    }),
    ermine: new THREE.MeshStandardMaterial({
      map: ermineDarkTex,
      roughness: 0.9,
      metalness: 0.0,
    }),
    chainmail: new THREE.MeshStandardMaterial({
      map: chainB,
      roughness: 0.44,
      metalness: 0.80,
    }),
    templarChest: new THREE.MeshStandardMaterial({
      map: templarB,
      roughness: 0.30,
      metalness: 0.82,
    }),
    gothicBanner: new THREE.MeshStandardMaterial({
      map: bannerB,
      roughness: 0.84,
      metalness: 0.05,
    }),
    visorPlate: new THREE.MeshStandardMaterial({
      map: visorB,
      roughness: 0.28,
      metalness: 0.86,
    }),
    horseBarding: new THREE.MeshStandardMaterial({
      color: 0x383d4a,
      roughness: 0.24,
      metalness: 0.88,
    }),
    horseSaddleBlanket: new THREE.MeshStandardMaterial({
      color: 0x4c1722,
      roughness: 0.82,
      metalness: 0.08,
    }),
    trim: new THREE.MeshStandardMaterial({
      color: 0xa2aab8,
      roughness: 0.30,
      metalness: 0.85,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0xc5ccd9,
      roughness: 0.24,
      metalness: 0.9,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xc29b48,
      roughness: 0.32,
      metalness: 0.85,
    }),
    leather: new THREE.MeshStandardMaterial({
      color: 0x2b1e16,
      roughness: 0.8,
      metalness: 0.06,
    }),
    darkVisor,
    lace: new THREE.MeshStandardMaterial({
      color: 0xc8ccd6,
      roughness: 0.78,
      metalness: 0.05,
    }),
    skin: new THREE.MeshStandardMaterial({
      color: 0xd8b08e,
      roughness: 0.7,
      metalness: 0.02,
    }),
    horseCoat: new THREE.MeshStandardMaterial({
      color: 0x1b1d24,
      roughness: 0.44,
      metalness: 0.12,
    }),
    horseMane: new THREE.MeshStandardMaterial({
      color: 0x0d0e13,
      roughness: 0.65,
      metalness: 0.08,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x382820,
      roughness: 0.76,
      metalness: 0.06,
    }),
    bowWood: new THREE.MeshStandardMaterial({
      color: 0x4c3420,
      roughness: 0.65,
      metalness: 0.08,
    }),
    beard: new THREE.MeshStandardMaterial({
      color: 0x383b45,
      roughness: 0.78,
      metalness: 0.04,
    }),
    crownVelvet: new THREE.MeshStandardMaterial({
      color: 0x3d1424,
      roughness: 0.85,
      metalness: 0.02,
    }),
  };

  return { w: whiteMats, b: blackMats };
}

function makeArticulatedLeg(x, hipY, legLen, radiusTop, radiusBot, bootMat, legMat) {
  const hip = new THREE.Group();
  hip.position.set(x, hipY, 0);

  const leg = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBot, legLen, 12), legMat);
  leg.position.y = -legLen * 0.5;
  hip.add(leg);

  // Knee poleyn cop
  const knee = new THREE.Mesh(new THREE.SphereGeometry(radiusTop * 1.05, 10, 8), legMat);
  knee.position.set(0, -legLen * 0.44, -radiusTop * 0.35);
  hip.add(knee);

  const boot = new THREE.Mesh(new THREE.BoxGeometry(radiusTop * 1.9, 0.065, 0.145), bootMat);
  boot.position.set(0, -legLen + 0.032, -0.024);
  hip.add(boot);

  return hip;
}

/**
 * 1. PAWN (小兵): 严格还原参考图1 —— 圣殿板甲长剑骑士
 * 尖顶脊线透气孔面罩头盔 + 锁子甲披肩 + 红十字胸甲 + 双层皮腰带 + 长款锁子甲裙摆 + 钢制护腿战靴 + 直刃圣殿长剑（无盾）
 */
function buildPawn(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Armored Greaves & Sabaton Boots
  const legL = makeArticulatedLeg(-0.082, 0.34, 0.34, 0.056, 0.048, mats.armor, mats.armor);
  const legR = makeArticulatedLeg(0.082, 0.34, 0.34, 0.056, 0.048, mats.armor, mats.armor);
  body.add(legL, legR);

  // Long Knee-Length Chainmail Skirt (长款锁子甲下摆，匹配图1)
  const mailSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.175, 0.32, 18),
    mats.chainmail
  );
  mailSkirt.scale.set(1.02, 1.0, 0.84);
  mailSkirt.position.y = 0.28;
  body.add(mailSkirt);

  // Vertical riveted steel reinforcement strips at lower skirt hem (图1裙摆双钢条)
  for (const sx of [-0.068, 0.068]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.018), mats.armor);
    strip.position.set(sx, 0.19, -0.142);
    body.add(strip);
  }

  // Side Hip Tasset Plates
  for (const sx of [-0.14, 0.14]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.15), mats.armor);
    tasset.position.set(sx, 0.37, 0);
    tasset.rotation.z = sx < 0 ? 0.18 : -0.18;
    body.add(tasset);
  }

  // Polished Steel Breastplate with Bold Crimson Templar Cross (图1红十字胸甲)
  const torsoBack = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.125, 0.32, 16), mats.armor);
  torsoBack.scale.set(1.06, 1.0, 0.80);
  torsoBack.position.y = 0.56;
  body.add(torsoBack);

  const chestPlastron = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.27),
    mats.templarChest
  );
  chestPlastron.position.set(0, 0.57, -0.128);
  chestPlastron.rotation.y = Math.PI;
  body.add(chestPlastron);

  // Double Crossed Brown Leather Waist Belts with Buckles
  const belt1 = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.142, 0.036, 16), mats.leather);
  belt1.position.y = 0.43;
  const belt2 = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.146, 0.032, 16), mats.leather);
  belt2.position.y = 0.39;
  belt2.rotation.z = 0.12;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.022), mats.trim);
  buckle.position.set(0, 0.42, -0.142);
  body.add(belt1, belt2, buckle);

  // Hanging Crimson Scabbard on Left Hip (图1红剑鞘)
  const scabbard = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.36, 0.022), mats.clothAccent);
  scabbard.position.set(-0.155, 0.26, 0.02);
  scabbard.rotation.z = 0.12;
  body.add(scabbard);

  // Chainmail Mantle / Coif around Neck & Upper Shoulders
  const mailMantle = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.195, 0.12, 18), mats.chainmail);
  mailMantle.position.y = 0.73;
  body.add(mailMantle);

  // Broad Flared Layered Steel Pauldrons (图1宽大肩甲)
  const pauldronGeom = new THREE.CylinderGeometry(0.08, 0.115, 0.13, 14, 1, false, 0, Math.PI * 1.4);
  for (const sx of [-0.18, 0.18]) {
    const p = new THREE.Mesh(pauldronGeom, mats.armor);
    p.position.set(sx, 0.67, 0);
    p.rotation.z = sx < 0 ? 0.52 : -0.52;
    p.rotation.y = sx < 0 ? -Math.PI * 0.2 : Math.PI * 0.8;
    body.add(p);
  }

  // Pointed Ridged Templar Helmet with Perforated Visor Faceplate (图1尖顶面罩盔)
  const head = new THREE.Group();
  head.position.set(0, 0.77, 0);
  body.add(head);

  const helmDome = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.118, 0.14, 16), mats.armor);
  helmDome.position.y = 0.16;
  head.add(helmDome);

  const helmPeak = new THREE.Mesh(new THREE.ConeGeometry(0.074, 0.085, 16), mats.armor);
  helmPeak.position.y = 0.27;
  head.add(helmPeak);

  const helmFace = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.124, 0.14, 16), mats.armor);
  helmFace.position.y = 0.05;
  head.add(helmFace);

  // Perforated breather faceplate on front (-Z)
  const visorMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.15), mats.visorPlate);
  visorMesh.position.set(0, 0.075, -0.124);
  visorMesh.rotation.y = Math.PI;
  head.add(visorMesh);

  // Prominent vertical central steel ridge
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.045), mats.steel);
  ridge.position.set(0, 0.15, -0.115);
  head.add(ridge);

  // Right Arm (Chainmail + Segmented Plate + Vambrace) holding Long Templar Broadsword (图1直刃长剑)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.195, 0.65, 0);
  body.add(rightArm);

  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.16, 10), mats.chainmail);
  rUpper.position.set(0.015, -0.07, -0.02);
  const rVambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 10), mats.armor);
  rVambrace.position.set(0.02, -0.21, -0.07);
  rVambrace.rotation.x = 0.42;
  const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.leather);
  rGlove.position.set(0.025, -0.29, -0.11);
  rightArm.add(rUpper, rVambrace, rGlove);

  // Long Straight Templar Broadsword with Curved Bronze/Gold Crossguard
  const sword = new THREE.Group();
  sword.position.set(0.03, -0.29, -0.13);
  sword.rotation.x = -0.32;
  rightArm.add(sword);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), mats.trim);
  pommel.position.y = -0.06;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 8), mats.leather);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.024, 0.028), mats.trim);
  guard.position.y = 0.055;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.56, 0.014), mats.steel);
  blade.position.y = 0.34;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 4), mats.steel);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 0.665;
  sword.add(pommel, grip, guard, blade, tip);

  // Left Arm (Armored Vambrace + Leather Gauntlet, NO shield per Image 1)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.195, 0.65, 0);
  body.add(leftArm);

  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.044, 0.16, 10), mats.chainmail);
  lUpper.position.set(-0.015, -0.07, -0.01);
  const lVambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 10), mats.armor);
  lVambrace.position.set(-0.02, -0.21, -0.04);
  lVambrace.rotation.x = 0.22;
  const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.leather);
  lGlove.position.set(-0.025, -0.29, -0.06);
  leftArm.add(lUpper, lVambrace, lGlove);

  enableShadows(root);
  root.userData.rig = { type: 'p', body, head, rightArm, leftArm, legL, legR, weapon: sword };
  return root;
}

/**
 * 2. BISHOP (象): 严格还原参考图2铠甲形象（多层级金边重肩甲 + 羊皮纸红色分枝纹章胸布 + 金纹暗色裙甲 + 尖顶中脊孔洞头盔）
 * 并按要求装备中世纪长弓与羽箭（保留远程射箭击杀特效）
 */
function buildBishop(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Heavy Armored Legs & Greaves
  const legL = makeArticulatedLeg(-0.088, 0.36, 0.36, 0.058, 0.05, mats.armor, mats.armor);
  const legR = makeArticulatedLeg(0.088, 0.36, 0.36, 0.058, 0.05, mats.armor, mats.armor);
  body.add(legL, legR);

  // Dark Armored Split War-Skirt / Tassets with Gold Trim (图2金边暗色战裙)
  const warSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.215, 0.34, 16), mats.cloth);
  warSkirt.scale.set(1.05, 1.0, 0.85);
  warSkirt.position.y = 0.31;
  body.add(warSkirt);

  // Gold-trimmed armored tasset plates wrapping hips & front
  for (const sx of [-0.155, 0.155]) {
    const hipPlate = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.18), mats.armor);
    hipPlate.position.set(sx, 0.36, 0);
    hipPlate.rotation.z = sx < 0 ? 0.18 : -0.18;
    body.add(hipPlate);

    const goldEdge = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.188), mats.gold);
    goldEdge.position.set(sx, 0.25, 0);
    body.add(goldEdge);
  }

  // Broad Armored Torso + Off-White Parchment Heraldic Banner on Chest (图2羊皮纸红纹章胸布)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.145, 0.36, 16), mats.armor);
  torso.scale.set(1.08, 1.0, 0.82);
  torso.position.y = 0.61;
  body.add(torso);

  const chestBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.28), mats.gothicBanner);
  chestBanner.position.set(0, 0.61, -0.146);
  chestBanner.rotation.y = Math.PI;
  body.add(chestBanner);

  // Crossed Brown Leather Belts
  const belt1 = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.162, 0.04, 16), mats.leather);
  belt1.position.y = 0.45;
  const belt2 = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.166, 0.036, 16), mats.leather);
  belt2.position.y = 0.41;
  belt2.rotation.z = -0.1;
  body.add(belt1, belt2);

  // Thick Chainmail Aventail around Neck
  const aventail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.11, 16), mats.chainmail);
  aventail.position.y = 0.80;
  body.add(aventail);

  // Heavy Multi-Tiered Curved Gothic Pauldrons with Gold Trim (图2多层金边重肩甲)
  for (const sx of [-0.205, 0.205]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(sx, 0.74, 0);
    pGroup.rotation.z = sx < 0 ? 0.38 : -0.38;

    const upperTier = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.armor);
    const upperGold = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.012, 8, 18), mats.gold);
    upperGold.rotation.x = Math.PI / 2;
    upperGold.position.y = 0.01;

    const lowerTier = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.09, 14), mats.armor);
    lowerTier.position.y = -0.055;
    const lowerGold = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.011, 8, 18), mats.gold);
    lowerGold.rotation.x = Math.PI / 2;
    lowerGold.position.y = -0.095;

    pGroup.add(upperTier, upperGold, lowerTier, lowerGold);
    body.add(pGroup);
  }

  // Back Quiver packed with Feathered Arrows (弓箭手箭筒)
  const quiver = new THREE.Group();
  quiver.position.set(0.09, 0.64, 0.16);
  quiver.rotation.z = -0.35;
  quiver.rotation.x = 0.18;
  body.add(quiver);

  const qTube = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.40, 12), mats.leather);
  quiver.add(qTube);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const arrowStick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), mats.wood);
    arrowStick.position.set(Math.cos(a) * 0.022, 0.24, Math.sin(a) * 0.022);
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.058, 0.008), mats.clothAccent);
    fletch.position.set(Math.cos(a) * 0.022, 0.30, Math.sin(a) * 0.022);
    fletch.rotation.y = a;
    quiver.add(arrowStick, fletch);
  }

  // Tall Split-Crest Pointed Medieval Knight Helm (图2尖顶中脊多孔面罩盔)
  const head = new THREE.Group();
  head.position.set(0, 0.85, 0);
  body.add(head);

  const helmSkull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), mats.armor);
  helmSkull.scale.set(0.92, 1.22, 1.06);
  helmSkull.position.y = 0.13;
  head.add(helmSkull);

  const helmCrest = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.25, 0.16), mats.steel);
  helmCrest.position.set(0, 0.17, -0.02);
  head.add(helmCrest);

  const visorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.165), mats.visorPlate);
  visorFace.position.set(0, 0.08, -0.125);
  visorFace.rotation.y = Math.PI;
  head.add(visorFace);

  // Left Arm (Chainmail + Gold-Trimmed Fluted Vambrace) holding Tall Curved War Longbow (弓箭)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.21, 0.70, 0);
  body.add(leftArm);

  const lMail = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.16, 10), mats.chainmail);
  lMail.position.set(-0.01, -0.05, -0.05);
  lMail.rotation.x = Math.PI / 2 - 0.5;
  const lVam = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 10), mats.armor);
  lVam.position.set(-0.02, -0.08, -0.16);
  lVam.rotation.x = Math.PI / 2 - 0.25;
  leftArm.add(lMail, lVam);

  // Tall Curved War Longbow
  const bowGroup = new THREE.Group();
  bowGroup.position.set(-0.02, -0.04, -0.27);
  leftArm.add(bowGroup);

  const bowCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.50, 0.15),
    new THREE.Vector3(0, 0, -0.09),
    new THREE.Vector3(0, 0.50, 0.15)
  );
  const bowStave = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 20, 0.022, 8, false), mats.bowWood);
  bowGroup.add(bowStave);

  const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.98, 6), mats.lace);
  bowString.position.set(0, 0, 0.15);
  bowGroup.add(bowString);

  // Nocked Arrow on the Bow
  const nockedArrow = new THREE.Group();
  nockedArrow.position.set(0.026, 0.02, -0.04);
  bowGroup.add(nockedArrow);

  const nShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.60, 6), mats.wood);
  nShaft.rotation.x = Math.PI / 2;
  const nTip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 4), mats.steel);
  nTip.rotation.x = -Math.PI / 2;
  nTip.position.z = -0.32;
  const nFletch = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.085), mats.clothAccent);
  nFletch.position.z = 0.26;
  nockedArrow.add(nShaft, nTip, nFletch);

  // Right Arm (Chainmail + Armored Vambrace drawing the bowstring)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.21, 0.70, 0);
  body.add(rightArm);

  const rMail = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.16, 10), mats.chainmail);
  rMail.position.set(-0.02, -0.06, -0.05);
  rMail.rotation.x = Math.PI / 2 - 0.55;
  rMail.rotation.z = 0.35;
  const rVam = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.16, 10), mats.armor);
  rVam.position.set(-0.06, -0.08, -0.14);
  rVam.rotation.x = Math.PI / 2 - 0.35;
  rVam.rotation.z = 0.45;
  rightArm.add(rMail, rVam);

  enableShadows(root);
  root.userData.rig = {
    type: 'b',
    body,
    head,
    rightArm,
    leftArm,
    legL,
    legR,
    cape: null,
    bowGroup,
    nockedArrow,
  };
  return root;
}

/**
 * 3. ROOK (车): 两个人推着古代战车（无底座，车轮与士兵双脚直接着地）
 */
function buildRook(mats) {
  const root = new THREE.Group();

  const chariot = new THREE.Group();
  chariot.position.set(0, 0, -0.07);
  root.add(chariot);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.34), mats.wood);
  deck.position.y = 0.20;
  chariot.add(deck);

  const prow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.055), mats.wood);
  prow.position.set(0, 0.38, -0.16);
  prow.rotation.x = -0.18;
  chariot.add(prow);

  const ironBand = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.05, 0.07), mats.armor);
  ironBand.position.set(0, 0.34, -0.165);
  chariot.add(ironBand);

  for (const mx of [-0.13, 0, 0.13]) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.065), mats.armor);
    merlon.position.set(mx, 0.59, -0.19);
    chariot.add(merlon);
  }

  const ram = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.21, 8), mats.trim);
  ram.rotation.x = -Math.PI / 2;
  ram.position.set(0, 0.24, -0.28);
  chariot.add(ram);

  for (const sx of [-0.18, 0.18]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.26, 0.30), mats.wood);
    sidePanel.position.set(sx, 0.33, -0.01);
    chariot.add(sidePanel);
  }

  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.50, 10), mats.armor);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 0.20, -0.02);
  chariot.add(axle);

  const makeWheel = () => {
    const wGroup = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 10, 20), mats.wood);
    rim.rotation.y = Math.PI / 2;
    wGroup.add(rim);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 8, 20), mats.armor);
    tire.rotation.y = Math.PI / 2;
    wGroup.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10), mats.trim);
    hub.rotation.z = Math.PI / 2;
    wGroup.add(hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.35, 6), mats.wood);
      spoke.rotation.x = (s * Math.PI) / 4;
      wGroup.add(spoke);
    }
    return wGroup;
  };

  const wheelL = makeWheel();
  wheelL.position.set(-0.23, 0.20, -0.02);
  const wheelR = makeWheel();
  wheelR.position.set(0.23, 0.20, -0.02);
  chariot.add(wheelL, wheelR);

  for (const sx of [-0.12, 0.12]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 8), mats.wood);
    handle.rotation.x = Math.PI / 2 + 0.18;
    handle.position.set(sx, 0.32, 0.22);
    chariot.add(handle);
  }

  const buildPusher = (xPos) => {
    const p = new THREE.Group();
    p.position.set(xPos, 0, 0.22);

    const legL = makeArticulatedLeg(-0.036, 0.22, 0.22, 0.032, 0.028, mats.armor, mats.armor);
    const legR = makeArticulatedLeg(0.036, 0.22, 0.22, 0.032, 0.028, mats.armor, mats.armor);
    p.add(legL, legR);

    const pTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.22, 10), mats.armor);
    pTorso.position.set(0, 0.30, -0.02);
    pTorso.rotation.x = -0.32;
    p.add(pTorso);

    const pTunic = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.11), mats.cloth);
    pTunic.position.set(0, 0.26, -0.01);
    pTunic.rotation.x = -0.32;
    p.add(pTunic);

    const pHelm = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mats.armor);
    pHelm.position.set(0, 0.45, -0.07);
    p.add(pHelm);

    for (const ax of [-0.055, 0.055]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.18, 8), mats.armor);
      arm.rotation.x = Math.PI / 2 - 0.15;
      arm.position.set(ax, 0.35, -0.11);
      p.add(arm);
    }

    p.userData.legs = { legL, legR };
    return p;
  };

  const pusherL = buildPusher(-0.125);
  const pusherR = buildPusher(0.125);
  root.add(pusherL, pusherR);

  enableShadows(root);
  root.userData.rig = { type: 'r', chariot, wheelL, wheelR, pusherL, pusherR };
  return root;
}

/**
 * 4. KNIGHT (马): 严格还原参考图3 —— 披银甲战马
 * 金属马面甲 (Chanfron) + 金色额饰 + 铆钉胸甲 (Peytral) 与中央金徽章 + 皮质战鞍/金边红鞍毯/双侧马镫 + 飘逸长鬃毛与跃动奔腾姿态
 */
function buildKnight(mats) {
  const root = new THREE.Group();
  const horseBody = new THREE.Group();
  root.add(horseBody);

  // Muscular Warhorse Barrel, Chest & Haunches
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.162, 0.45, 16), mats.horseCoat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.52, 0.02);
  horseBody.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.166, 16, 14), mats.horseCoat);
  chest.position.set(0, 0.54, -0.18);
  horseBody.add(chest);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.166, 16, 14), mats.horseCoat);
  haunch.position.set(0, 0.51, 0.22);
  horseBody.add(haunch);

  // Armored Steel Peytral (宽弧形银甲马胸甲 + 金色铆钉 + 中央金徽章，匹配图3)
  const peytral = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.048, 12, 24, Math.PI * 1.15),
    mats.horseBarding
  );
  peytral.rotation.x = Math.PI / 2 + 0.35;
  peytral.rotation.z = -Math.PI * 0.075;
  peytral.position.set(0, 0.53, -0.17);
  horseBody.add(peytral);

  // Central Embossed Gold Chest Medallion
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.024, 16), mats.gold);
  medallion.rotation.x = Math.PI / 2 + 0.25;
  medallion.position.set(0, 0.47, -0.355);
  horseBody.add(medallion);

  // Gold decorative rivets along the Peytral
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = i * 0.28;
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), mats.gold);
    rivet.position.set(Math.sin(a) * 0.195, 0.52 + Math.abs(i) * 0.015, -0.17 - Math.cos(a) * 0.195);
    horseBody.add(rivet);
  }

  // Crimson & Gold Saddle Blanket + Leather War Saddle + Hanging Stirrups (图3战鞍与马镫)
  const saddleBlanket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.21, 0.28), mats.horseSaddleBlanket);
  saddleBlanket.position.set(0, 0.54, 0.03);
  horseBody.add(saddleBlanket);

  const blanketGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 0.295), mats.gold);
  blanketGoldTrim.position.set(0, 0.44, 0.03);
  horseBody.add(blanketGoldTrim);

  const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.20), mats.leather);
  saddleSeat.position.set(0, 0.67, 0.03);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.05), mats.leather);
  pommel.position.set(0, 0.72, -0.06);
  const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.11, 0.05), mats.leather);
  cantle.position.set(0, 0.73, 0.12);
  horseBody.add(saddleSeat, pommel, cantle);

  // Hanging Stirrups on both flanks
  for (const sx of [-0.185, 0.185]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.025), mats.leather);
    strap.position.set(sx, 0.46, 0.01);
    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 12), mats.gold);
    stirrup.rotation.y = Math.PI / 2;
    stirrup.position.set(sx, 0.34, 0.01);
    horseBody.add(strap, stirrup);
  }

  // 4 Articulated Legs (Front legs poised in dynamic charging stance like Image 3)
  const makeLeg = (x, z, bentFront = false) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.43, z);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.04, 0.24, 10), mats.horseCoat);
    upper.position.y = -0.11;
    legGroup.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.20, 10), mats.horseCoat);
    lower.position.set(0, -0.29, bentFront ? 0.05 : 0);
    lower.rotation.x = bentFront ? 0.46 : 0;
    legGroup.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.048, 10), mats.darkVisor);
    hoof.position.set(0, bentFront ? -0.365 : -0.405, bentFront ? 0.095 : 0);
    legGroup.add(hoof);

    if (bentFront) {
      legGroup.rotation.x = -0.32;
    }
    return legGroup;
  };

  const legFL = makeLeg(-0.105, -0.18, false);
  const legFR = makeLeg(0.105, -0.18, true);
  const legBL = makeLeg(-0.11, 0.22, false);
  const legBR = makeLeg(0.11, 0.22, false);
  horseBody.add(legFL, legFR, legBL, legBR);

  // Articulated Muscular Neck + Armored Chanfron Head + Windswept Flowing Mane (图3面甲与飘逸鬃毛)
  const neckHead = new THREE.Group();
  neckHead.position.set(0, 0.60, -0.21);
  horseBody.add(neckHead);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.132, 0.38, 14), mats.horseCoat);
  neck.position.set(0, 0.17, -0.06);
  neck.rotation.x = -0.40;
  neckHead.add(neck);

  // Wild Windswept Layered Flowing Mane streaming backward (图3飘逸长鬃毛)
  for (let m = 0; m < 4; m++) {
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.048 - m * 0.005, 0.14, 0.16 + m * 0.02), mats.horseMane);
    lock.position.set(0, 0.34 - m * 0.075, 0.06 + m * 0.035);
    lock.rotation.x = -0.35 - m * 0.12;
    neckHead.add(lock);
  }

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), mats.horseCoat);
  cranium.scale.set(0.88, 0.96, 1.16);
  cranium.position.set(0, 0.36, -0.15);
  neckHead.add(cranium);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.08, 0.23, 12), mats.horseCoat);
  muzzle.rotation.x = Math.PI / 2 + 0.42;
  muzzle.position.set(0, 0.29, -0.27);
  neckHead.add(muzzle);

  // Gleaming Silver-Steel Chanfron Faceplate Armor + Gold Forehead Crest (图3马面甲)
  const chanfron = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.25), mats.horseBarding);
  chanfron.position.set(0, 0.39, -0.23);
  chanfron.rotation.x = 0.56;
  neckHead.add(chanfron);

  const foreheadCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), mats.gold);
  foreheadCrest.scale.set(0.9, 0.5, 1.2);
  foreheadCrest.position.set(0, 0.435, -0.185);
  neckHead.add(foreheadCrest);

  // Leather Bridle & Reins
  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.011, 8, 16), mats.leather);
  bridle.position.set(0, 0.27, -0.31);
  bridle.rotation.x = 0.42;
  neckHead.add(bridle);

  const earGeom = new THREE.ConeGeometry(0.026, 0.10, 8);
  for (const sx of [-0.048, 0.048]) {
    const ear = new THREE.Mesh(earGeom, mats.horseCoat);
    ear.position.set(sx, 0.47, -0.12);
    ear.rotation.z = sx < 0 ? 0.18 : -0.18;
    ear.rotation.x = -0.15;
    neckHead.add(ear);
  }

  // Windswept Flowing Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.55, 0.35);
  horseBody.add(tail);

  const tailTop = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.058, 0.28, 10), mats.horseMane);
  tailTop.position.set(0, -0.09, 0.08);
  tailTop.rotation.x = 0.62;
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.056, 0.22, 10), mats.horseMane);
  tailTip.rotation.x = Math.PI + 0.35;
  tailTip.position.set(0, -0.23, 0.18);
  tail.add(tailTop, tailTip);

  enableShadows(root);
  root.userData.rig = { type: 'n', horseBody, neckHead, tail, legFL, legFR, legBL, legBR };
  return root;
}

/**
 * 5. QUEEN (皇后): 中世纪西方/都铎王后形象（金线刺绣宫廷裙、白貂皮皇室披风、蕾丝高领、帝国拱形王冠与王权宝球）
 */
function buildQueen(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Farthingale Royal Gown Skirt
  const skirtPts = [
    [0.0, 0.0],
    [0.32, 0.0],
    [0.295, 0.17],
    [0.24, 0.40],
    [0.16, 0.64],
    [0.11, 0.74],
    [0.0, 0.74],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 28), mats.cloth);
  body.add(skirt);

  // Gold-embroidered Tudor Brocade Forepart & Jeweled Girdle Chain
  const panel = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.155, 0.70, 12, 1, false, -0.45, 0.9), mats.clothAccent);
  panel.rotation.y = Math.PI;
  panel.position.set(0, 0.35, -0.145);
  body.add(panel);

  const girdle = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 8, 20), mats.gold);
  girdle.rotation.x = Math.PI / 2;
  girdle.position.y = 0.73;
  body.add(girdle);

  // Fitted Royal Bodice with Gold Collar
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.098, 0.28, 16), mats.cloth);
  bodice.position.y = 0.86;
  body.add(bodice);

  // Puffed Tudor Hanging Sleeves with Ermine Cuffs
  const puffGeom = new THREE.SphereGeometry(0.086, 14, 12);
  for (const sx of [-0.155, 0.155]) {
    const puff = new THREE.Mesh(puffGeom, mats.clothAccent);
    puff.position.set(sx, 0.93, 0);
    body.add(puff);
  }

  // High Pleated Lace Ruff Collar
  const ruff = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.105, 0.09, 24, 1, true), mats.lace);
  ruff.position.set(0, 1.01, 0.02);
  ruff.rotation.x = 0.18;
  body.add(ruff);

  // Authentic European Spotted Ermine Royal Mantle cascading behind!
  const mantleOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.30, 0.92, 16, 1, false, -1.0, 2.0), mats.clothAccent);
  mantleOuter.position.set(0, 0.49, 0.09);
  body.add(mantleOuter);

  const ermineTrim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.045, 10, 20), mats.ermine);
  ermineTrim.rotation.x = Math.PI / 2;
  ermineTrim.position.set(0, 0.95, 0.03);
  body.add(ermineTrim);

  // Regal Head + Flowing Veil + Closed Imperial State Crown
  const head = new THREE.Group();
  head.position.set(0, 1.07, 0);
  body.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 14), mats.skin);
  face.position.y = 0.07;
  head.add(face);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.106, 16, 12), mats.beard);
  hair.position.set(0, 0.085, 0.025);
  head.add(hair);

  // Royal Veil behind crown
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.36), mats.lace);
  veil.position.set(0, -0.02, 0.125);
  veil.rotation.x = 0.15;
  head.add(veil);

  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.096, 0.068, 20), mats.gold);
  crownBase.position.y = 0.175;
  head.add(crownBase);

  const crownCap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), mats.crownVelvet);
  crownCap.scale.set(1, 0.75, 1);
  crownCap.position.y = 0.21;
  head.add(crownCap);

  const arch1 = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.015, 8, 20, Math.PI), mats.gold);
  arch1.position.y = 0.205;
  const arch2 = arch1.clone();
  arch2.rotation.y = Math.PI / 2;
  head.add(arch1, arch2);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), mats.gold);
  orb.position.y = 0.318;
  head.add(orb);

  const cV = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.075, 0.018), mats.gold);
  cV.position.y = 0.372;
  const cH = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.018), mats.gold);
  cH.position.y = 0.384;
  head.add(cV, cH);

  // Right Arm holding Sovereign's Golden Orb
  const rightArm = new THREE.Group();
  rightArm.position.set(0.165, 0.90, 0);
  body.add(rightArm);

  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.22, 10), mats.cloth);
  rSleeve.position.set(0.02, -0.10, -0.05);
  rSleeve.rotation.x = 0.55;
  rightArm.add(rSleeve);

  const royalOrb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mats.gold);
  royalOrb.position.set(0.03, -0.16, -0.14);
  rightArm.add(royalOrb);

  const orbCross = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.06, 0.015), mats.gold);
  orbCross.position.set(0.03, -0.10, -0.14);
  rightArm.add(orbCross);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.165, 0.90, 0);
  body.add(leftArm);

  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.22, 10), mats.cloth);
  lSleeve.position.set(-0.02, -0.10, -0.04);
  lSleeve.rotation.x = 0.4;
  leftArm.add(lSleeve);

  enableShadows(root);
  root.userData.rig = { type: 'q', body, head, rightArm, leftArm };
  return root;
}

/**
 * 6. KING (国王): 中世纪西方胖国王形象（白貂皮皇室披肩 Ermine Mantle + 黄金权链 Collar of SS + 拱形帝国王冠 + 权杖）
 */
function buildKing(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const legL = makeArticulatedLeg(-0.105, 0.35, 0.35, 0.068, 0.058, mats.leather, mats.armor);
  const legR = makeArticulatedLeg(0.105, 0.35, 0.35, 0.068, 0.058, mats.leather, mats.armor);
  body.add(legL, legR);

  // Portly Western Tudor/Medieval Monarch Doublet & Stout Belly
  const lowerTunic = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.275, 0.35, 18), mats.cloth);
  lowerTunic.position.y = 0.45;
  body.add(lowerTunic);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.252, 20, 16), mats.cloth);
  belly.scale.set(1.08, 0.96, 1.08);
  belly.position.set(0, 0.69, -0.02);
  body.add(belly);

  // Golden Chain of Office (Collar of SS) draped across broad royal chest!
  const chainCollar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.022, 10, 24), mats.gold);
  chainCollar.rotation.x = Math.PI / 2 + 0.42;
  chainCollar.position.set(0, 0.85, -0.06);
  body.add(chainCollar);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.032, 10, 26), mats.leather);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, 0.59, -0.02);
  body.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.082, 0.042), mats.gold);
  buckle.position.set(0, 0.59, -0.272);
  body.add(buckle);

  // Authentic European Spotted Ermine Fur Royal Mantle Collar & Velvet Cloak!
  const ermineCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.082, 12, 24), mats.ermine);
  ermineCollar.rotation.x = Math.PI / 2;
  ermineCollar.scale.set(1.2, 0.96, 1.0);
  ermineCollar.position.set(0, 0.93, 0.01);
  body.add(ermineCollar);

  const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.86, 16, 1, false, -1.0, 2.0), mats.clothAccent);
  cloak.position.set(0, 0.51, 0.08);
  body.add(cloak);

  // Bearded Western Medieval King Head + Closed Imperial Arched Crown
  const head = new THREE.Group();
  head.position.set(0, 1.04, 0);
  body.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 14), mats.skin);
  face.position.y = 0.09;
  head.add(face);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.118, 0.22, 14), mats.beard);
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.02, -0.06);
  head.add(beard);

  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.036, 0.05), mats.beard);
  mustache.position.set(0, 0.055, -0.115);
  head.add(mustache);

  // Closed Western Imperial Arched Crown with Velvet Cap
  const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.126, 0.085, 20), mats.gold);
  crownBand.position.y = 0.20;
  head.add(crownBand);

  const crownVelvet = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), mats.crownVelvet);
  crownVelvet.scale.set(1, 0.72, 1);
  crownVelvet.position.y = 0.24;
  head.add(crownVelvet);

  const kArch1 = new THREE.Mesh(new THREE.TorusGeometry(0.126, 0.018, 8, 20, Math.PI), mats.gold);
  kArch1.position.y = 0.235;
  const kArch2 = kArch1.clone();
  kArch2.rotation.y = Math.PI / 2;
  head.add(kArch1, kArch2);

  const kCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.03), mats.gold);
  kCrossV.position.y = 0.40;
  const kCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.03, 0.03), mats.gold);
  kCrossH.position.y = 0.42;
  head.add(kCrossV, kCrossH);

  // Right Arm holding Ornate Royal Scepter
  const rightArm = new THREE.Group();
  rightArm.position.set(0.245, 0.87, 0);
  body.add(rightArm);

  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.30, 10), mats.cloth);
  rArm.position.set(0.03, -0.13, -0.06);
  rArm.rotation.x = 0.5;
  rightArm.add(rArm);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), mats.skin);
  rHand.position.set(0.04, -0.24, -0.14);
  rightArm.add(rHand);

  const scepter = new THREE.Group();
  scepter.position.set(0.05, -0.16, -0.16);
  rightArm.add(scepter);

  const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.96, 10), mats.gold);
  sShaft.position.y = 0.05;
  scepter.add(sShaft);

  const sOrb = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 12), mats.gold);
  sOrb.position.y = 0.56;
  scepter.add(sOrb);

  const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.014, 8, 16), mats.trim);
  sRing.rotation.x = Math.PI / 2;
  sRing.position.y = 0.56;
  scepter.add(sRing);

  const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), mats.gold);
  sTip.position.y = 0.655;
  scepter.add(sTip);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.245, 0.87, 0);
  body.add(leftArm);

  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.28, 10), mats.cloth);
  lArm.position.set(-0.04, -0.13, -0.02);
  lArm.rotation.z = -0.25;
  leftArm.add(lArm);

  enableShadows(root);
  root.userData.rig = { type: 'k', body, head, rightArm, leftArm, legL, legR, weapon: scepter };
  return root;
}

export function createChessPieceMesh(type, color, materials) {
  const mats = materials[color];
  let group;
  switch (type) {
    case 'p': group = buildPawn(mats); break;
    case 'r': group = buildRook(mats); break;
    case 'n': group = buildKnight(mats); break;
    case 'b': group = buildBishop(mats); break;
    case 'q': group = buildQueen(mats); break;
    case 'k': group = buildKing(mats); break;
    default: group = buildPawn(mats);
  }

  const baseYaw = color === 'b' ? Math.PI : 0;
  group.rotation.y = baseYaw;

  // Soft grounded contact AO shadow directly under each pedestal-free character
  const aoDisc = new THREE.Mesh(CONTACT_SHADOW_GEOM, getContactShadowMaterial());
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.003;
  aoDisc.userData.isContactShadow = true;
  group.add(aoDisc);

  group.userData = {
    ...group.userData,
    isPiece: true,
    pieceType: type,
    pieceColor: color,
    baseYaw,
    idlePhase: Math.random() * Math.PI * 2,
    idlePeriod: 4.5 + Math.random() * 4.5,
  };
  return group;
}

/**
 * Translucent Blue (legal) or Red wireframe outline (illegal/out of range) ghost preview
 */
export function createGhostPieceMesh(type, color, materials, isLegal) {
  const ghost = createChessPieceMesh(type, color, materials);

  const blueHoloMat = new THREE.MeshStandardMaterial({
    color: 0x38b6ff,
    emissive: 0x1a78e8,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.46,
    roughness: 0.25,
    metalness: 0.1,
    depthWrite: false,
  });

  const redWireMat = new THREE.MeshBasicMaterial({
    color: 0xff3b47,
    wireframe: true,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });

  const redInnerMat = new THREE.MeshBasicMaterial({
    color: 0xff1f2d,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const extraWireframes = [];
  const toRemove = [];
  ghost.traverse((child) => {
    if (child.userData?.isContactShadow) {
      toRemove.push(child);
      return;
    }
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      if (isLegal) {
        child.material = blueHoloMat;
      } else {
        child.material = redInnerMat;
        const wire = new THREE.Mesh(child.geometry, redWireMat);
        wire.position.copy(child.position);
        wire.rotation.copy(child.rotation);
        wire.scale.copy(child.scale).multiplyScalar(1.015);
        extraWireframes.push({ parent: child.parent, wire });
      }
    }
  });

  for (const r of toRemove) {
    if (r.parent) r.parent.remove(r);
  }
  for (const { parent, wire } of extraWireframes) {
    if (parent) parent.add(wire);
  }

  ghost.userData = { isGhost: true, isLegal };
  return ghost;
}
