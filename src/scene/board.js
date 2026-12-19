import * as THREE from 'three';
import {
  createBoardSurfaceTextures,
  createWoodFrameTextures,
  createCoordinateStripTexture,
  createTabletopTextures,
} from './textures.js';

export const SQUARE_SIZE = 1.0;

/**
 * Converts board (row, col) to world (x, z) center coordinates.
 * row 0 = Black back rank (z = -3.5), row 7 = Red back rank (z = +3.5)
 * col 0 = File A (x = -3.5), col 7 = File H (x = +3.5)
 */
export function squareToWorld(row, col) {
  return {
    x: (col - 3.5) * SQUARE_SIZE,
    z: (row - 3.5) * SQUARE_SIZE,
  };
}

/**
 * Creates a single beveled 3D wooden tile whose top UVs map seamlessly into the
 * 2048x2048 board-wide worn texture (albedo, roughness, bump).
 */
function createBeveledTileGeometry(row, col, tileSize = 0.986, depth = 0.055, bevel = 0.011) {
  const half = tileSize / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-half, -half);
  shape.lineTo(half, -half);
  shape.lineTo(half, half);
  shape.lineTo(-half, half);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });

  // Rotate so extrusion faces upward (+Y) and top surface sits at y = 0
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const maxY = geom.boundingBox.max.y;
  geom.translate(0, -maxY, 0);

  // Remap UVs cleanly into the [col/8..(col+1)/8, 1-(row+1)/8..1-row/8] region of the 2048x2048 board map
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const u0 = col / 8;
  const v0 = 1 - (row + 1) / 8;
  const uSpan = 1 / 8;
  const vSpan = 1 / 8;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // local x in [-0.5, 0.5], z in [-0.5, 0.5]
    const lu = THREE.MathUtils.clamp((x + SQUARE_SIZE / 2) / SQUARE_SIZE, 0.002, 0.998);
    const lv = THREE.MathUtils.clamp(1 - (z + SQUARE_SIZE / 2) / SQUARE_SIZE, 0.002, 0.998);
    uv.setXY(i, u0 + lu * uSpan, v0 + lv * vSpan);
  }
  uv.needsUpdate = true;

  return geom;
}

/**
 * Helper to create a chamfered rectangular slab (ExtrudeGeometry) lying horizontally.
 */
function createChamferedSlab(width, depth, height, bevel = 0.03) {
  const hw = width / 2 - bevel;
  const hd = depth / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const centerY = (geom.boundingBox.min.y + geom.boundingBox.max.y) / 2;
  geom.translate(0, -centerY, 0);
  return geom;
}

/**
 * Builds the complete volumetric, multi-tiered 3D chessboard cabinet with:
 * - 64 individual beveled inlaid wooden tiles sharing natural wear & scratch PBR maps
 * - Recessed grout bed & antiqued brass inner trim
 * - Coordinate border deck with inlaid brass A-H / 1-8 markings
 * - Multi-stepped chamfered walnut cabinet with brass waist band & corner brackets
 * - 4 turned brass pedestal feet resting on a dark smoked-oak tabletop
 */
export function buildChessBoard() {
  const boardGroup = new THREE.Group();
  boardGroup.name = 'ChessBoardCabinet';

  const surfaceTex = createBoardSurfaceTextures();
  const frameTex = createWoodFrameTextures();
  const tableTex = createTabletopTextures();

  // Materials
  const tileMat = new THREE.MeshStandardMaterial({
    map: surfaceTex.map,
    roughnessMap: surfaceTex.roughnessMap,
    bumpMap: surfaceTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.85,
    metalness: 0.04,
  });

  const frameWoodMat = new THREE.MeshStandardMaterial({
    map: frameTex.map,
    roughnessMap: frameTex.roughnessMap,
    bumpMap: frameTex.bumpMap,
    bumpScale: 0.018,
    roughness: 0.88,
    metalness: 0.05,
  });

  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x160d09,
    roughness: 0.85,
    metalness: 0.05,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc59d55,
    roughness: 0.34,
    metalness: 0.86,
  });

  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: 0x7c5e2c,
    roughness: 0.42,
    metalness: 0.82,
  });

  const feltMat = new THREE.MeshStandardMaterial({
    color: 0x1e2b22,
    roughness: 0.96,
    metalness: 0.0,
  });

  // 1. 64 Individual 3D Beveled Tiles (interactive targets for raycasting)
  const tileMeshes = [];
  const tilesGroup = new THREE.Group();
  tilesGroup.name = 'BoardTiles';

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const geom = createBeveledTileGeometry(row, col);
      const mesh = new THREE.Mesh(geom, tileMat);
      const { x, z } = squareToWorld(row, col);
      mesh.position.set(x, 0, z);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.userData = { isTile: true, row, col };
      tilesGroup.add(mesh);
      tileMeshes.push(mesh);
    }
  }
  boardGroup.add(tilesGroup);

  // 2. Dark recessed grout bed directly underneath the 64 tiles
  const groutBed = new THREE.Mesh(new THREE.BoxGeometry(8.04, 0.06, 8.04), darkRecessMat);
  groutBed.position.y = -0.042;
  groutBed.receiveShadow = true;
  boardGroup.add(groutBed);

  // 3. Inlaid Antique Brass Pinstripe Trim framing the 8x8 playing field
  const trimThickness = 0.055;
  const trimHeight = 0.032;
  const trimSpan = 8.0 + trimThickness * 2;
  const trimOffsets = [
    { w: trimSpan, d: trimThickness, x: 0, z: -(4.0 + trimThickness / 2) },
    { w: trimSpan, d: trimThickness, x: 0, z: 4.0 + trimThickness / 2 },
    { w: trimThickness, d: 8.0, x: -(4.0 + trimThickness / 2), z: 0 },
    { w: trimThickness, d: 8.0, x: 4.0 + trimThickness / 2, z: 0 },
  ];
  for (const t of trimOffsets) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(t.w, trimHeight, t.d), brassMat);
    bar.position.set(t.x, -0.006, t.z);
    bar.castShadow = true;
    bar.receiveShadow = true;
    boardGroup.add(bar);
  }

  // 4. Raised Beveled Coordinate Border Deck around the brass trim (y = -0.14 to +0.028)
  const borderWidth = 0.62;
  const innerEdge = 4.0 + trimThickness;
  const outerEdge = innerEdge + borderWidth;
  const borderSegments = [
    // South (Red side, A-H)
    { w: outerEdge * 2, d: borderWidth, x: 0, z: innerEdge + borderWidth / 2 },
    // North (Black side, A-H)
    { w: outerEdge * 2, d: borderWidth, x: 0, z: -(innerEdge + borderWidth / 2) },
    // West (1-8)
    { w: borderWidth, d: innerEdge * 2, x: -(innerEdge + borderWidth / 2), z: 0 },
    // East (1-8)
    { w: borderWidth, d: innerEdge * 2, x: innerEdge + borderWidth / 2, z: 0 },
  ];
  for (const seg of borderSegments) {
    const geom = createChamferedSlab(seg.w, seg.d, 0.17, 0.022);
    const mesh = new THREE.Mesh(geom, frameWoodMat);
    mesh.position.set(seg.x, -0.06, seg.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    boardGroup.add(mesh);
  }

  // 4b. Engraved Brass Coordinate Inlays on the border deck
  const filesForward = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const ranksWest = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const southTex = createCoordinateStripTexture(filesForward);
  const northTex = createCoordinateStripTexture([...filesForward].reverse());
  const westTex = createCoordinateStripTexture(ranksWest);
  const eastTex = createCoordinateStripTexture([...ranksWest].reverse());

  const makeCoordPlane = (tex, w, h) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        roughness: 0.35,
        metalness: 0.72,
        depthWrite: false,
      })
    );

  const coordY = 0.027;
  const coordOffset = innerEdge + borderWidth * 0.5;

  const southCoord = makeCoordPlane(southTex, 8.0, 0.44);
  southCoord.rotation.x = -Math.PI / 2;
  southCoord.position.set(0, coordY, coordOffset);
  boardGroup.add(southCoord);

  const northCoord = makeCoordPlane(northTex, 8.0, 0.44);
  northCoord.rotation.x = -Math.PI / 2;
  northCoord.rotation.z = Math.PI;
  northCoord.position.set(0, coordY, -coordOffset);
  boardGroup.add(northCoord);

  const westCoord = makeCoordPlane(westTex, 8.0, 0.44);
  westCoord.rotation.x = -Math.PI / 2;
  westCoord.rotation.z = -Math.PI / 2;
  westCoord.position.set(-coordOffset, coordY, 0);
  boardGroup.add(westCoord);

  const eastCoord = makeCoordPlane(eastTex, 8.0, 0.44);
  eastCoord.rotation.x = -Math.PI / 2;
  eastCoord.rotation.z = Math.PI / 2;
  eastCoord.position.set(coordOffset, coordY, 0);
  boardGroup.add(eastCoord);

  // 5. Multi-Tiered Volumetric Wooden Cabinet Base (立体多层底座)
  // Upper molding collar
  const upperCollar = new THREE.Mesh(createChamferedSlab(9.52, 9.52, 0.22, 0.035), frameWoodMat);
  upperCollar.position.y = -0.21;
  upperCollar.castShadow = true;
  upperCollar.receiveShadow = true;
  boardGroup.add(upperCollar);

  // Recessed dark shadow waist
  const waist = new THREE.Mesh(createChamferedSlab(9.12, 9.12, 0.20, 0.015), darkRecessMat);
  waist.position.y = -0.37;
  waist.castShadow = true;
  waist.receiveShadow = true;
  boardGroup.add(waist);

  // Inlaid antique brass accent band wrapping the recessed waist
  const waistBrass = new THREE.Mesh(new THREE.BoxGeometry(9.20, 0.048, 9.20), brassMat);
  waistBrass.position.y = -0.37;
  waistBrass.castShadow = true;
  waistBrass.receiveShadow = true;
  boardGroup.add(waistBrass);

  // Lower flared architectural plinth
  const lowerPlinth = new THREE.Mesh(createChamferedSlab(9.78, 9.78, 0.24, 0.042), frameWoodMat);
  lowerPlinth.position.y = -0.56;
  lowerPlinth.castShadow = true;
  lowerPlinth.receiveShadow = true;
  boardGroup.add(lowerPlinth);

  // Green baize felt underside
  const feltBase = new THREE.Mesh(new THREE.BoxGeometry(9.35, 0.02, 9.35), feltMat);
  feltBase.position.y = -0.685;
  boardGroup.add(feltBase);

  // 6. Antique Brass Corner Brackets with tiny decorative rivets on the cabinet corners
  const cornerDist = outerEdge - 0.01;
  const cornerSigns = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const cornerGroup = new THREE.Group();
    const armLen = 0.56;
    const armThick = 0.045;
    const armH = 0.15;

    const armX = new THREE.Mesh(new THREE.BoxGeometry(armLen, armH, armThick), darkBrassMat);
    armX.position.set(sx * (cornerDist - armLen / 2 + 0.02), -0.05, sz * (cornerDist + 0.015));
    armX.castShadow = true;
    cornerGroup.add(armX);

    const armZ = new THREE.Mesh(new THREE.BoxGeometry(armThick, armH, armLen), darkBrassMat);
    armZ.position.set(sx * (cornerDist + 0.015), -0.05, sz * (cornerDist - armLen / 2 + 0.02));
    armZ.castShadow = true;
    cornerGroup.add(armZ);

    // Top brass corner cap
    const capX = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.018, 0.14), brassMat);
    capX.position.set(sx * (cornerDist - armLen / 2 + 0.02), 0.028, sz * (cornerDist - 0.05));
    cornerGroup.add(capX);

    const capZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, armLen), brassMat);
    capZ.position.set(sx * (cornerDist - 0.05), 0.028, sz * (cornerDist - armLen / 2 + 0.02));
    cornerGroup.add(capZ);

    boardGroup.add(cornerGroup);
  }

  // 7. Four Turned Brass & Rubber Pedestal Feet raising the cabinet off the table
  const footProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.26, 0.0),
    new THREE.Vector2(0.28, 0.04),
    new THREE.Vector2(0.22, 0.09),
    new THREE.Vector2(0.32, 0.17),
    new THREE.Vector2(0.36, 0.21),
    new THREE.Vector2(0.0, 0.21),
  ];
  const footGeom = new THREE.LatheGeometry(footProfile, 28);
  const footPos = 4.28;
  for (const [sx, sz] of cornerSigns) {
    const foot = new THREE.Mesh(footGeom, darkBrassMat);
    foot.position.set(sx * footPos, -0.88, sz * footPos);
    foot.castShadow = true;
    foot.receiveShadow = true;
    boardGroup.add(foot);
  }

  // 8. Smoked Oak Study Tabletop Surface beneath the elevated chessboard
  const tableMat = new THREE.MeshStandardMaterial({
    map: tableTex.map,
    roughnessMap: tableTex.roughnessMap,
    bumpMap: tableTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.88,
    metalness: 0.06,
  });
  const tabletop = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.3, 64), tableMat);
  tabletop.position.y = -1.03;
  tabletop.receiveShadow = true;
  boardGroup.add(tabletop);

  // 9. Medieval Tabletop Atmosphere Props: Two Flickering Antique Brass Candlesticks + Parchment Scroll
  const candleLights = [];
  const candleFlames = [];
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.78, metalness: 0.02 });
  const flameOuterMat = new THREE.MeshBasicMaterial({ color: 0xffae38 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });

  const holderProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.44, 0.06),
    new THREE.Vector2(0.22, 0.14),
    new THREE.Vector2(0.11, 0.32),
    new THREE.Vector2(0.16, 0.44),
    new THREE.Vector2(0.09, 0.62),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.34, 0.77),
    new THREE.Vector2(0.18, 0.75),
    new THREE.Vector2(0.0, 0.75),
  ];
  const holderGeom = new THREE.LatheGeometry(holderProfile, 24);

  const candlePositions = [
    { x: -6.15, z: -5.65, height: 1.05 },
    { x: 6.15, z: 5.65, height: 0.88 },
  ];

  candlePositions.forEach((cp, idx) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cp.x, -0.88, cp.z);

    const holder = new THREE.Mesh(holderGeom, darkBrassMat);
    holder.castShadow = true;
    holder.receiveShadow = true;
    cGroup.add(holder);

    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, cp.height, 18), waxMat);
    wax.position.y = 0.74 + cp.height / 2;
    wax.castShadow = true;
    wax.receiveShadow = true;
    cGroup.add(wax);

    // Glowing teardrop candle flame (catches UnrealBloom nicely!)
    const flameGroup = new THREE.Group();
    flameGroup.position.y = 0.76 + cp.height + 0.12;

    const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 12), flameOuterMat);
    const coreFlame = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), flameCoreMat);
    coreFlame.position.y = -0.04;
    flameGroup.add(outerFlame, coreFlame);
    flameGroup.userData.phase = idx * 2.7;
    cGroup.add(flameGroup);
    candleFlames.push(flameGroup);

    // Warm flickering candlelight PointLight
    const light = new THREE.PointLight(0xff9d42, 3.2, 13.5, 1.6);
    light.position.set(cp.x, -0.88 + 0.76 + cp.height + 0.26, cp.z);
    light.userData.baseIntensity = 3.2;
    light.userData.phase = idx * 3.1;
    boardGroup.add(light);
    candleLights.push(light);

    boardGroup.add(cGroup);
  });

  // Rolled Medieval Parchment Scroll with Crimson Wax Seal on the tabletop
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(-6.45, -0.80, 4.95);
  scrollGroup.rotation.y = 0.52;
  const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xdec99e, roughness: 0.88, metalness: 0.0 });
  const scrollBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.45, 16), parchmentMat);
  scrollBody.rotation.z = Math.PI / 2;
  scrollBody.castShadow = true;
  scrollBody.receiveShadow = true;
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x8f1d24, roughness: 0.72 });
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.11, 16), ribbonMat);
  ribbon.rotation.z = Math.PI / 2;
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.035, 14), ribbonMat);
  seal.position.set(0, 0.115, 0.03);
  scrollGroup.add(scrollBody, ribbon, seal);
  boardGroup.add(scrollGroup);

  return { boardGroup, tileMeshes, candleLights, candleFlames };
}
