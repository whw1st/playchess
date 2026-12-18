import * as THREE from 'three';

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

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
 * White ('w') vs Black ('b') Authentic Western Medieval Materials
 */
export function createPieceMaterials() {
  const ermineWhiteTex = createErmineTexture(false);
  const ermineDarkTex = createErmineTexture(true);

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
      color: 0xe8ebf2,
      roughness: 0.24,
      metalness: 0.8,
    }),
    cloth: new THREE.MeshStandardMaterial({
      color: 0xf4efe4,
      roughness: 0.78,
      metalness: 0.04,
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
 * 1. PAWN (小兵): 15世纪中世纪西方板甲步兵（德式萨莱头盔 Sallet + 护颈 Bevor + 纹章罩袍 + 短剑 + 盾牌）
 */
function buildPawn(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const legL = makeArticulatedLeg(-0.078, 0.30, 0.30, 0.052, 0.046, mats.armor, mats.armor);
  const legR = makeArticulatedLeg(0.078, 0.30, 0.30, 0.052, 0.046, mats.armor, mats.armor);
  body.add(legL, legR);

  // Plate Breastplate + Articulated Tassets (裙甲)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.112, 0.32, 14), mats.armor);
  torso.scale.set(1.06, 1.0, 0.80);
  torso.position.y = 0.44;
  body.add(torso);

  // Steel Tasset thigh guards
  for (const sx of [-0.085, 0.085]) {
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.03), mats.armor);
    tasset.position.set(sx, 0.27, -0.105);
    tasset.rotation.x = -0.15;
    body.add(tasset);
  }

  // Short Heraldic Tabard with St. George / Cross Emblem
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 0.19), mats.cloth);
  tabard.position.y = 0.39;
  body.add(tabard);

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.015), mats.clothAccent);
  crossV.position.set(0, 0.44, -0.098);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.024, 0.015), mats.clothAccent);
  crossH.position.set(0, 0.46, -0.098);
  body.add(crossV, crossH);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.132, 0.045, 14), mats.leather);
  belt.position.y = 0.31;
  body.add(belt);

  // Steel Bevor (chin & throat plate)
  const bevor = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.08, 12, 1, false, Math.PI * 0.65, Math.PI * 0.7), mats.armor);
  bevor.position.set(0, 0.62, -0.02);
  body.add(bevor);

  // Asymmetric Shoulder Pauldrons
  const pauldronGeom = new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
  for (const sx of [-0.16, 0.16]) {
    const p = new THREE.Mesh(pauldronGeom, mats.armor);
    p.position.set(sx, 0.56, 0);
    p.scale.setScalar(sx < 0 ? 1.12 : 0.96); // Larger left pauldron on shield side!
    p.rotation.z = sx < 0 ? 0.35 : -0.35;
    body.add(p);
  }

  // Authentic 15th-Century German Sallet Helmet with Rear Neck Tail!
  const head = new THREE.Group();
  head.position.set(0, 0.67, 0);
  body.add(head);

  const salletSkull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), mats.armor);
  salletSkull.scale.set(0.95, 1.05, 1.08);
  salletSkull.position.y = 0.08;
  head.add(salletSkull);

  // Sweeping rear tail flange of the Sallet
  const salletTail = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.16), mats.armor);
  salletTail.position.set(0, 0.02, 0.10);
  salletTail.rotation.x = 0.38;
  head.add(salletTail);

  // Slotted visor brow
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.026, 0.045), mats.darkVisor);
  visor.position.set(0, 0.065, -0.112);
  head.add(visor);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.055, 0.21), mats.trim);
  ridge.position.set(0, 0.17, 0.02);
  head.add(ridge);

  // Right Arm holding Medieval Arming Short Sword (短剑)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.168, 0.54, 0);
  body.add(rightArm);

  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.23, 10), mats.armor);
  rUpper.position.set(0.02, -0.10, -0.04);
  rUpper.rotation.x = 0.45;
  rightArm.add(rUpper);

  const sword = new THREE.Group();
  sword.position.set(0.03, -0.18, -0.12);
  sword.rotation.x = -0.35;
  rightArm.add(sword);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), mats.trim);
  pommel.position.y = -0.05;
  sword.add(pommel);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.095, 8), mats.leather);
  sword.add(grip);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.024, 0.03), mats.trim);
  guard.position.y = 0.052;
  sword.add(guard);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.42, 0.014), mats.steel);
  blade.position.y = 0.265;
  sword.add(blade);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.085, 4), mats.steel);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 0.51;
  sword.add(tip);

  // Left Arm holding Heraldic Heater Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.168, 0.54, 0);
  body.add(leftArm);

  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.22, 10), mats.armor);
  lUpper.position.set(-0.02, -0.10, -0.05);
  lUpper.rotation.x = 0.5;
  leftArm.add(lUpper);

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.11, 0.13);
  shieldShape.lineTo(0.11, 0.13);
  shieldShape.lineTo(0.10, -0.02);
  shieldShape.lineTo(0, -0.16);
  shieldShape.lineTo(-0.10, -0.02);
  shieldShape.closePath();

  const shield = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shieldShape, { depth: 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }),
    mats.cloth
  );
  shield.position.set(-0.055, -0.15, -0.155);
  shield.rotation.y = 0.25;
  leftArm.add(shield);

  const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.038), mats.clothAccent);
  shieldTrim.position.set(-0.052, -0.15, -0.156);
  shieldTrim.rotation.y = 0.25;
  leftArm.add(shieldTrim);

  enableShadows(root);
  root.userData.rig = { type: 'p', body, head, rightArm, leftArm, legL, legR, weapon: sword };
  return root;
}

/**
 * 2. BISHOP (象): 中世纪英格兰长弓手 (English Longbowman Archer)
 * 宽檐铁锅盔 Kettle Hat + 绗缝软甲 Gambeson + 背负箭筒与羽箭 + 紫杉木长弓 + 搭弦箭矢
 */
function buildBishop(mats) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Agile Archer Legs & Leather Boots
  const legL = makeArticulatedLeg(-0.078, 0.36, 0.36, 0.052, 0.044, mats.leather, mats.archerTunic);
  const legR = makeArticulatedLeg(0.078, 0.36, 0.36, 0.052, 0.044, mats.leather, mats.archerTunic);
  body.add(legL, legR);

  // Quilted Medieval Gambeson / Canvas Jack Tunic
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.145, 0.44, 14), mats.archerTunic);
  torso.scale.set(1.02, 1.0, 0.80);
  torso.position.y = 0.52;
  body.add(torso);

  // Crossed Leather Baldric & Waist Belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.146, 0.05, 14), mats.leather);
  belt.position.y = 0.42;
  body.add(belt);

  const baldric = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 0.24), mats.leather);
  baldric.position.set(0, 0.56, 0);
  baldric.rotation.z = 0.52;
  body.add(baldric);

  // Short Archer Shoulder Capelet / Hood Mantle
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, 0.22, 16, 1, false, -1.2, 2.4), mats.clothAccent);
  cape.position.set(0, 0.67, 0.03);
  body.add(cape);

  // Back Quiver packed with Feathered Arrows (背负箭筒与羽箭)
  const quiver = new THREE.Group();
  quiver.position.set(0.08, 0.60, 0.14);
  quiver.rotation.z = -0.35;
  quiver.rotation.x = 0.18;
  body.add(quiver);

  const qTube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.38, 12), mats.leather);
  quiver.add(qTube);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const arrowStick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), mats.wood);
    arrowStick.position.set(Math.cos(a) * 0.022, 0.23, Math.sin(a) * 0.022);
    quiver.add(arrowStick);

    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.055, 0.008), mats.clothAccent);
    fletch.position.set(Math.cos(a) * 0.022, 0.29, Math.sin(a) * 0.022);
    fletch.rotation.y = a;
    quiver.add(fletch);
  }

  // Head + Authentic Medieval Iron Kettle Hat (铁锅盔)
  const head = new THREE.Group();
  head.position.set(0, 0.77, 0);
  body.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.098, 16, 12), mats.skin);
  face.position.y = 0.07;
  head.add(face);

  const coif = new THREE.Mesh(new THREE.SphereGeometry(0.104, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.cloth);
  coif.position.y = 0.08;
  head.add(coif);

  // Kettle hat dome & wide sloped iron brim
  const kettleDome = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.armor);
  kettleDome.position.y = 0.125;
  head.add(kettleDome);

  const kettleBrim = new THREE.Mesh(new THREE.ConeGeometry(0.215, 0.075, 22, 1, true), mats.armor);
  kettleBrim.position.y = 0.125;
  head.add(kettleBrim);

  // Left Arm holding Tall Curved English Yew Longbow (长弓)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.16, 0.68, 0);
  body.add(leftArm);

  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.26, 10), mats.archerTunic);
  lArm.position.set(-0.02, -0.06, -0.10);
  lArm.rotation.x = Math.PI / 2 - 0.35;
  leftArm.add(lArm);

  // Tall Curved English Longbow
  const bowGroup = new THREE.Group();
  bowGroup.position.set(-0.03, -0.02, -0.23);
  leftArm.add(bowGroup);

  const bowCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.46, 0.14),
    new THREE.Vector3(0, 0, -0.08),
    new THREE.Vector3(0, 0.46, 0.14)
  );
  const bowStave = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 20, 0.02, 8, false), mats.bowWood);
  bowGroup.add(bowStave);

  // Bowstring
  const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.90, 6), mats.lace);
  bowString.position.set(0, 0, 0.14);
  bowGroup.add(bowString);

  // Nocked Arrow resting on the bow (hidden momentarily when fired!)
  const nockedArrow = new THREE.Group();
  nockedArrow.position.set(0.025, 0.02, -0.04);
  bowGroup.add(nockedArrow);

  const nShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.56, 6), mats.wood);
  nShaft.rotation.x = Math.PI / 2;
  nockedArrow.add(nShaft);

  const nTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 4), mats.steel);
  nTip.rotation.x = -Math.PI / 2;
  nTip.position.z = -0.30;
  nockedArrow.add(nTip);

  const nFletch = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.08), mats.clothAccent);
  nFletch.position.z = 0.24;
  nockedArrow.add(nFletch);

  // Right Arm (bowstring drawing arm)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.16, 0.68, 0);
  body.add(rightArm);

  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.25, 10), mats.archerTunic);
  rArm.position.set(-0.04, -0.07, -0.08);
  rArm.rotation.x = Math.PI / 2 - 0.55;
  rArm.rotation.z = 0.35;
  rightArm.add(rArm);

  enableShadows(root);
  root.userData.rig = {
    type: 'b',
    body,
    head,
    rightArm,
    leftArm,
    legL,
    legR,
    cape,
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
 * 4. KNIGHT (马): 真实全形态中世纪战马
 */
function buildKnight(mats) {
  const root = new THREE.Group();
  const horseBody = new THREE.Group();
  root.add(horseBody);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.158, 0.44, 16), mats.horseCoat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.50, 0.02);
  horseBody.add(barrel);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 14), mats.horseCoat);
  chest.position.set(0, 0.51, -0.18);
  horseBody.add(chest);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 14), mats.horseCoat);
  haunch.position.set(0, 0.50, 0.22);
  horseBody.add(haunch);

  const saddleCloth = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.22, 0.28), mats.cloth);
  saddleCloth.position.set(0, 0.52, 0.02);
  horseBody.add(saddleCloth);

  const saddleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.30), mats.trim);
  saddleTrim.position.set(0, 0.42, 0.02);
  horseBody.add(saddleTrim);

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.18), mats.leather);
  saddle.position.set(0, 0.65, 0.02);
  horseBody.add(saddle);

  const makeLeg = (x, z) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.42, z);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.24, 10), mats.horseCoat);
    upper.position.y = -0.11;
    legGroup.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.20, 10), mats.horseCoat);
    lower.position.y = -0.30;
    legGroup.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.045, 10), mats.darkVisor);
    hoof.position.y = -0.398;
    legGroup.add(hoof);

    return legGroup;
  };

  const legFL = makeLeg(-0.10, -0.18);
  const legFR = makeLeg(0.10, -0.18);
  const legBL = makeLeg(-0.105, 0.22);
  const legBR = makeLeg(0.105, 0.22);
  horseBody.add(legFL, legFR, legBL, legBR);

  const neckHead = new THREE.Group();
  neckHead.position.set(0, 0.58, -0.21);
  horseBody.add(neckHead);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.125, 0.36, 14), mats.horseCoat);
  neck.position.set(0, 0.16, -0.06);
  neck.rotation.x = -0.42;
  neckHead.add(neck);

  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.09), mats.horseMane);
  mane.position.set(0, 0.20, 0.03);
  mane.rotation.x = -0.42;
  neckHead.add(mane);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.096, 14, 12), mats.horseCoat);
  cranium.scale.set(0.88, 0.95, 1.15);
  cranium.position.set(0, 0.35, -0.15);
  neckHead.add(cranium);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.078, 0.22, 12), mats.horseCoat);
  muzzle.rotation.x = Math.PI / 2 + 0.42;
  muzzle.position.set(0, 0.28, -0.26);
  neckHead.add(muzzle);

  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.01, 8, 16), mats.trim);
  bridle.position.set(0, 0.26, -0.30);
  bridle.rotation.x = 0.42;
  neckHead.add(bridle);

  const earGeom = new THREE.ConeGeometry(0.025, 0.095, 8);
  for (const sx of [-0.045, 0.045]) {
    const ear = new THREE.Mesh(earGeom, mats.horseCoat);
    ear.position.set(sx, 0.46, -0.12);
    ear.rotation.z = sx < 0 ? 0.18 : -0.18;
    ear.rotation.x = -0.15;
    neckHead.add(ear);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.54, 0.34);
  horseBody.add(tail);

  const tailTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 0.26, 10), mats.horseMane);
  tailTop.position.set(0, -0.10, 0.06);
  tailTop.rotation.x = 0.45;
  tail.add(tailTop);

  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 10), mats.horseMane);
  tailTip.rotation.x = Math.PI + 0.15;
  tailTip.position.set(0, -0.26, 0.12);
  tail.add(tailTip);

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
  ghost.traverse((child) => {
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

  for (const { parent, wire } of extraWireframes) {
    if (parent) parent.add(wire);
  }

  ghost.userData = { isGhost: true, isLegal };
  return ghost;
}
