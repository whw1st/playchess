import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildChessBoard, squareToWorld } from './board.js';
import { createPieceMaterials, createChessPieceMesh, createGhostPieceMesh } from './pieces.js';
import {
  createPawnPierceVFX,
  createFlyingArrowMesh,
  createSonicWindRingVFX,
  createArrowImpactVFX,
  createHoofTrampleVFX,
  createChariotBlastVFX,
  createQueenArcaneVFX,
  createKingThunderVFX,
  createPromotionVFX,
} from './vfx.js';
import { chessAudio } from '../audio/sound.js';
import { unitVoices } from '../audio/voices.js';

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export class ChessScene {
  constructor(container, onSquareClick, onSquareHover = null) {
    this.container = container;
    this.onSquareClick = onSquareClick;
    this.onSquareHover = onSquareHover;

    this.pieceMeshes = new Map();
    this.activeSequence = null; // cinematic walk + attack sequence
    this.extraWalks = []; // castling rook walk
    this.launchAnims = []; // defeated piece tumbling off the board
    this.vfxEffects = [];
    this.cameraAnim = null;
    this.menuOrbitActive = true;
    this.cinematicMode = 'combat'; // 'combat' (default: kills only) | 'all' | 'off'
    this.skipCamForCurrentMove = false;

    // Hitstop + Slow-Mo for visceral kill impact
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.checkmateAnim = null;

    this.shakeTime = 0;
    this.shakeIntensity = 0;

    this.selectedSquare = null;
    this.selectedPiece = null;
    this.legalTargetSet = new Set();
    this.ghostCache = new Map(); // cached ghost meshes (zero WebGL memory leak!)
    this.ghostLegal = null;
    this.ghostIllegal = null;
    this.hoveredSquare = null;
    this.checkSquare = null;
    this.clock = new THREE.Clock();

    this._initRenderer();
    this._initSceneAndLights();
    this._initPostProcessing();
    this._initBoardAndIndicators();
    this._initDustMotes();
    this._initInteraction();
    this._startLoop();
  }

  _initRenderer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.container.appendChild(this.renderer.domElement);

    const isNarrow = w <= 820;
    this.camera = new THREE.PerspectiveCamera(isNarrow ? 48 : 40, w / h, 0.1, 100);
    this.camera.position.set(6.8, 6.2, isNarrow ? 10.6 : 8.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enableRotate = true;
    this.controls.rotateSpeed = 0.95;
    this.controls.enableZoom = true;
    this.controls.enablePan = false;
    // Allow BOTH left-click drag and right-click drag to freely rotate 360° around the board!
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    this.controls.target.set(0, -0.1, 0);
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.08;

    // Immediately yield camera control whenever the player drags or zooms
    this.controls.addEventListener('start', () => {
      this.cameraAnim = null;
    });

    this._onResize = () => {
      const nw = this.container.clientWidth || window.innerWidth;
      const nh = this.container.clientHeight || window.innerHeight;
      this.camera.fov = nw <= 820 ? 48 : 40;
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
      if (this.composer) {
        this.composer.setSize(nw, nh);
      }
    };
    window.addEventListener('resize', this._onResize);
  }

  _initPostProcessing() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // High-threshold bloom (1.12) & restrained strength (0.28): crisp white armor detail, radiant VFX/flames
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.32, 1.12);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _initDustMotes() {
    const count = 85;
    const positions = new Float32Array(count * 3);
    this.dustBase = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 14;
      const y = 0.25 + Math.random() * 5.0;
      const z = (Math.random() - 0.5) * 14;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.dustBase.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.22 + Math.random() * 0.4 });
    }

    // Soft circular radial glow sprite texture (eliminates harsh WebGL square points!)
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 246, 210, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 222, 148, 0.55)');
    grad.addColorStop(0.75, 'rgba(255, 196, 102, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 180, 80, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const spriteTex = new THREE.CanvasTexture(canvas);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: spriteTex,
      color: 0xffe4a8,
      size: 0.13,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustMotes = new THREE.Points(geom, mat);
    this.scene.add(this.dustMotes);
  }

  _initSceneAndLights() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x141110);
    this.scene.fog = new THREE.FogExp2(0x141110, 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 0.58;
    roomEnv.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xfff1dc, 0x261a14, 0.56);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe9cc, 1.88);
    keyLight.position.set(7.5, 11.2, 6.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 8.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.015;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbcd2f0, 0.78);
    fillLight.position.set(-8.5, 7.5, -5.5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffcf96, 0.68);
    rimLight.position.set(0.5, 5.2, -10.5);
    this.scene.add(rimLight);
  }

  _initBoardAndIndicators() {
    const { boardGroup, tileMeshes, candleLights, candleFlames } = buildChessBoard();
    this.scene.add(boardGroup);
    this.tileMeshes = tileMeshes;
    this.candleLights = candleLights || [];
    this.candleFlames = candleFlames || [];

    this.pieceMaterials = createPieceMaterials();
    this.piecesGroup = new THREE.Group();
    this.scene.add(this.piecesGroup);

    this.ghostGroup = new THREE.Group();
    this.scene.add(this.ghostGroup);

    this.vfxGroup = new THREE.Group();
    this.scene.add(this.vfxGroup);

    this.indicatorsGroup = new THREE.Group();
    this.scene.add(this.indicatorsGroup);

    this.lastMoveGroup = new THREE.Group();
    this.scene.add(this.lastMoveGroup);

    const makeSquareBorder = (outer, inner) => {
      const s = new THREE.Shape();
      s.moveTo(-outer, -outer);
      s.lineTo(outer, -outer);
      s.lineTo(outer, outer);
      s.lineTo(-outer, outer);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-inner, -inner);
      hole.lineTo(inner, -inner);
      hole.lineTo(inner, inner);
      hole.lineTo(-inner, inner);
      hole.closePath();
      s.holes.push(hole);
      return new THREE.ShapeGeometry(s);
    };

    // Selection highlight: glowing golden border + soft golden floor tint + rotating halo ring
    this.selectionHighlight = new THREE.Group();
    const selBorder = new THREE.Mesh(
      makeSquareBorder(0.49, 0.41),
      new THREE.MeshBasicMaterial({
        color: 0xffd564,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    selBorder.rotation.x = -Math.PI / 2;

    const selFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({
        color: 0xffc845,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    selFill.rotation.x = -Math.PI / 2;

    this.selectionHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.39, 6),
      new THREE.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.selectionHalo.rotation.x = -Math.PI / 2;
    this.selectionHalo.position.y = 0.004;

    this.selectionHighlight.add(selFill, selBorder, this.selectionHalo);
    this.selectionHighlight.position.y = 0.009;
    this.selectionHighlight.visible = false;
    this.scene.add(this.selectionHighlight);

    // Check warning: Glowing Red Square under the King
    this.checkHighlight = new THREE.Group();
    const checkFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.97, 0.97),
      new THREE.MeshBasicMaterial({
        color: 0xe61926,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    checkFill.rotation.x = -Math.PI / 2;

    const checkBorder = new THREE.Mesh(
      makeSquareBorder(0.49, 0.40),
      new THREE.MeshBasicMaterial({
        color: 0xff303d,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    checkBorder.rotation.x = -Math.PI / 2;
    checkBorder.position.y = 0.002;

    this.checkFillMat = checkFill.material;
    this.checkBorderMat = checkBorder.material;
    this.checkHighlight.add(checkFill, checkBorder);
    this.checkHighlight.position.y = 0.011;
    this.checkHighlight.visible = false;
    this.scene.add(this.checkHighlight);

    this.hoverHighlight = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.96),
      new THREE.MeshBasicMaterial({
        color: 0xffe4b3,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    this.hoverHighlight.rotation.x = -Math.PI / 2;
    this.hoverHighlight.position.y = 0.005;
    this.hoverHighlight.visible = false;
    this.scene.add(this.hoverHighlight);
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let isPointerDown = false;
    const dom = this.renderer.domElement;

    // Prevent browser context menu on right-click drag so right-drag rotates smoothly
    dom.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
      isPointerDown = true;
      dom.style.cursor = 'grabbing';
    });

    dom.addEventListener('pointermove', (e) => {
      if (isPointerDown) {
        dom.style.cursor = 'grabbing';
        this.hoverHighlight.visible = false;
        this._updateGhostPreview(null);
        return;
      }
      if (this.menuOrbitActive || this.activeSequence) {
        this.hoverHighlight.visible = false;
        this._updateGhostPreview(null);
        return;
      }
      const sq = this._raycastSquare(e);
      const changed =
        (sq?.row ?? -1) !== (this.hoveredSquare?.row ?? -1) ||
        (sq?.col ?? -1) !== (this.hoveredSquare?.col ?? -1);
      this.hoveredSquare = sq;
      if (sq) {
        const { x, z } = squareToWorld(sq.row, sq.col);
        this.hoverHighlight.position.set(x, 0.005, z);
        this.hoverHighlight.visible = true;
        dom.style.cursor = 'pointer';
      } else {
        this.hoverHighlight.visible = false;
        dom.style.cursor = 'grab';
      }
      this._updateGhostPreview(sq);
      if (changed && this.onSquareHover) {
        this.onSquareHover(sq);
      }
    });

    dom.addEventListener('pointerleave', () => {
      isPointerDown = false;
      this.hoveredSquare = null;
      this.hoverHighlight.visible = false;
      this._updateGhostPreview(null);
      if (this.onSquareHover) this.onSquareHover(null);
    });

    dom.addEventListener('pointerup', (e) => {
      isPointerDown = false;
      dom.style.cursor = 'grab';
      if (this.menuOrbitActive || this.activeSequence) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return; // Only left-click / tap selects squares
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 6) return;
      const sq = this._raycastSquare(e);
      if (sq && this.onSquareClick) {
        this.onSquareClick(sq.row, sq.col);
      }
    });
  }

  setMenuMode(active) {
    this.menuOrbitActive = active;
    if (!active) {
      this.checkmateAnim = null;
      this.setCameraPreset('white');
    }
  }

  setCinematicMode(mode) {
    this.cinematicMode = mode; // 'combat' | 'all' | 'off'
  }

  skipActiveCamera() {
    this.skipCamForCurrentMove = true;
    this.cameraAnim = null;
  }

  setQuality(level = 'high') {
    const dpr = window.devicePixelRatio || 1;
    if (level === 'low') {
      this.renderer.setPixelRatio(1);
      if (this.bloomPass) this.bloomPass.enabled = false;
      if (this.dustMotes) this.dustMotes.visible = false;
      this.renderer.shadowMap.enabled = false;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      if (this.bloomPass) this.bloomPass.enabled = true;
      if (this.dustMotes) this.dustMotes.visible = true;
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      if (this.bloomPass) this.bloomPass.enabled = true;
      if (this.dustMotes) this.dustMotes.visible = true;
      this.renderer.shadowMap.enabled = true;
    }
    const nw = this.container.clientWidth || window.innerWidth;
    const nh = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(nw, nh);
    if (this.composer) this.composer.setSize(nw, nh);
  }

  triggerPromotionEffect(square) {
    const { x, z } = squareToWorld(square.row, square.col);
    const fx = createPromotionVFX(this.vfxGroup, new THREE.Vector3(x, 0, z));
    this.vfxEffects.push(fx);
    chessAudio.playArcaneBeam();
  }

  triggerCheckmateFinale(loserKingSquare) {
    if (!loserKingSquare) return;
    let kingMesh = null;
    this.pieceMeshes.forEach((mesh) => {
      if (
        mesh.userData.onBoard &&
        mesh.userData.row === loserKingSquare.row &&
        mesh.userData.col === loserKingSquare.col
      ) {
        kingMesh = mesh;
      }
    });
    if (kingMesh) {
      this.checkmateAnim = {
        kingMesh,
        elapsed: 0,
        duration: 1.1,
      };
    }
  }

  _raycastSquare(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const pieceTargets = [];
    this.pieceMeshes.forEach((mesh) => {
      if (mesh.userData.onBoard) pieceTargets.push(mesh);
    });
    const pieceHits = this.raycaster.intersectObjects(pieceTargets, true);
    if (pieceHits.length > 0) {
      let obj = pieceHits[0].object;
      while (obj && !obj.userData.isPiece) obj = obj.parent;
      if (obj && obj.userData.row !== undefined) {
        return { row: obj.userData.row, col: obj.userData.col };
      }
    }

    const tileHits = this.raycaster.intersectObjects(this.tileMeshes, false);
    if (tileHits.length > 0) {
      const { row, col } = tileHits[0].object.userData;
      return { row, col };
    }
    return null;
  }

  _clearGhostMeshes() {
    if (this.ghostLegal) {
      this.ghostLegal.visible = false;
      this.ghostLegal = null;
    }
    if (this.ghostIllegal) {
      this.ghostIllegal.visible = false;
      this.ghostIllegal = null;
    }
  }

  _getOrCreateGhost(type, color, isLegal) {
    const key = `${type}_${color}_${isLegal ? 'ok' : 'no'}`;
    if (this.ghostCache.has(key)) {
      return this.ghostCache.get(key);
    }
    const mesh = createGhostPieceMesh(type, color, this.pieceMaterials, isLegal);
    mesh.visible = false;
    this.ghostGroup.add(mesh);
    this.ghostCache.set(key, mesh);
    return mesh;
  }

  _updateGhostPreview(sq) {
    if (!this.selectedSquare || !this.selectedPiece || !sq) {
      if (this.ghostLegal) this.ghostLegal.visible = false;
      if (this.ghostIllegal) this.ghostIllegal.visible = false;
      return;
    }
    if (sq.row === this.selectedSquare.row && sq.col === this.selectedSquare.col) {
      if (this.ghostLegal) this.ghostLegal.visible = false;
      if (this.ghostIllegal) this.ghostIllegal.visible = false;
      return;
    }

    const key = `${sq.row},${sq.col}`;
    const isLegal = this.legalTargetSet.has(key);
    const { x, z } = squareToWorld(sq.row, sq.col);

    if (isLegal) {
      if (this.ghostLegal) {
        this.ghostLegal.position.set(x, 0.01, z);
        this.ghostLegal.visible = true;
      }
      if (this.ghostIllegal) this.ghostIllegal.visible = false;
    } else {
      if (this.ghostIllegal) {
        this.ghostIllegal.position.set(x, 0.01, z);
        this.ghostIllegal.visible = true;
      }
      if (this.ghostLegal) this.ghostLegal.visible = false;
    }
  }

  _getCapturedSlotPos(sideColor, index) {
    const sideX = sideColor === 'w' ? 5.85 : -5.85;
    const colIdx = Math.floor(index / 8);
    const rowIdx = index % 8;
    const tx = sideX + (sideX > 0 ? colIdx * 0.9 : -colIdx * 0.9);
    const tz = (rowIdx - 3.5) * 0.86;
    return new THREE.Vector3(tx, -0.88, tz);
  }

  /**
   * Plays the complete cinematic movement sequence:
   * - Smoothly switches camera into piece-movement tracking view
   * - Character turns & slowly walks / marches / gallops / rolls to target
   * - If capture: dramatic sword windup -> FULL BODY PIERCE beam + exit sparks -> victim flies off tumbling!
   * - Restores camera smoothly back to tactical view when finished
   */
  playMoveSequence(record, engine, onComplete) {
    const attackerMesh = this.pieceMeshes.get(record.piece.id);
    if (!attackerMesh) {
      this.syncBoard(engine, false);
      if (onComplete) onComplete();
      return;
    }

    // Cancel any previous camera transition
    this.cameraAnim = null;
    this.skipCamForCurrentMove = false;

    const savedCamPos = this.camera.position.clone();
    const savedCamTarget = this.controls.target.clone();

    const startPos = attackerMesh.position.clone();
    const destWorld = squareToWorld(record.to.row, record.to.col);
    const endPos = new THREE.Vector3(destWorld.x, 0, destWorld.z);

    const dx = endPos.x - startPos.x;
    const dz = endPos.z - startPos.z;
    const totalDist = Math.max(0.01, Math.hypot(dx, dz));
    const dirVec = new THREE.Vector3(dx / totalDist, 0, dz / totalDist);
    // Local forward of every character is -Z -> yaw = atan2(-dx, -dz)
    const travelYaw = Math.atan2(-dx, -dz);

    // Compute cinematic follow-camera offset (angled behind & slightly to the side of travel)
    const sideVec = new THREE.Vector3(-dirVec.z, 0, dirVec.x);
    const isCapture = !!record.captured;
    const pieceType = record.piece.type;
    const isArcherKill = isCapture && pieceType === 'b';
    // Randomly pick between Style A (original horizontal pierce) and Style B (jumping front-camera plunge stab) for Pawn kills
    const pawnKillVariant =
      isCapture && pieceType === 'p'
        ? Math.random() < 0.5
          ? 'leapPlunge'
          : 'pierce'
        : null;

    let victimMesh = null;
    let victimPos = null;
    let victimSlotPos = null;
    if (isCapture) {
      victimMesh = this.pieceMeshes.get(record.captured.id);
      const capSq = record.isEnPassant && record.enPassantCapturePos ? record.enPassantCapturePos : record.to;
      const vw = squareToWorld(capSq.row, capSq.col);
      victimPos = new THREE.Vector3(vw.x, 0, vw.z);
      const capList = engine.captured[record.piece.color];
      victimSlotPos = this._getCapturedSlotPos(record.piece.color, Math.max(0, capList.length - 1));
    }

    // Approach stop point (Archers fire from their starting square first, then march in!)
    const strikeDist = isCapture && !isArcherKill ? Math.min(0.64, totalDist * 0.65) : 0;
    const approachEndPos =
      isCapture && !isArcherKill
        ? victimPos.clone().addScaledVector(dirVec, -strikeDist)
        : endPos.clone();
    const walkDist = startPos.distanceTo(approachEndPos);
    const walkDuration = THREE.MathUtils.clamp(walkDist * 0.48, 0.72, 2.0);

    // Handle Castling Rook simultaneous roll
    if (record.rookMove) {
      const rookMesh = this.pieceMeshes.get(record.rookMove.piece.id);
      if (rookMesh) {
        const rw = squareToWorld(record.rookMove.to.row, record.rookMove.to.col);
        const rEnd = new THREE.Vector3(rw.x, 0, rw.z);
        const rStart = rookMesh.position.clone();
        const rYaw = Math.atan2(-(rEnd.x - rStart.x), -(rEnd.z - rStart.z));
        this.extraWalks.push({
          mesh: rookMesh,
          startPos: rStart,
          endPos: rEnd,
          travelYaw: rYaw,
          elapsed: 0,
          duration: walkDuration,
        });
      }
    }

    // Create glowing sword pierce beam & optional airborne charge orb for Pawn kills
    let pierceBeam = null;
    let leapChargeOrb = null;
    if (isCapture && pieceType === 'p') {
      pierceBeam = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.014, 1.65, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.98 })
      );
      core.rotation.x = Math.PI / 2;
      const aura = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.028, 1.75, 12),
        new THREE.MeshBasicMaterial({
          color: record.piece.color === 'w' ? 0x62d4ff : 0xff3b47,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      aura.rotation.x = Math.PI / 2;
      pierceBeam.add(core, aura);
      pierceBeam.visible = false;
      this.vfxGroup.add(pierceBeam);

      if (pawnKillVariant === 'leapPlunge') {
        leapChargeOrb = new THREE.Group();
        const orbCore = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 12),
          new THREE.MeshBasicMaterial({ color: 0xfff5cc, transparent: true, opacity: 0.95 })
        );
        const orbHalo = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.20, 1),
          new THREE.MeshBasicMaterial({
            color: record.piece.color === 'w' ? 0x52d6ff : 0xff3b47,
            transparent: true,
            opacity: 0.75,
            wireframe: true,
          })
        );
        leapChargeOrb.add(orbCore, orbHalo);
        leapChargeOrb.visible = false;
        this.vfxGroup.add(leapChargeOrb);
      }
    }

    // Create flying arrow & bow charge orb for Archer Bishop kill
    let flyingArrow = null;
    let chargeOrb = null;
    if (isArcherKill) {
      flyingArrow = createFlyingArrowMesh(record.piece.color);
      flyingArrow.visible = false;
      this.vfxGroup.add(flyingArrow);

      chargeOrb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.11, 1),
        new THREE.MeshBasicMaterial({
          color: record.piece.color === 'w' ? 0x52e5ff : 0xff5263,
          transparent: true,
          opacity: 0.85,
          wireframe: true,
        })
      );
      chargeOrb.visible = false;
      this.vfxGroup.add(chargeOrb);
    }

    this.activeSequence = {
      record,
      engine,
      pieceType,
      isArcherKill,
      pawnKillVariant,
      attackerMesh,
      victimMesh,
      victimPos,
      victimSlotPos,
      pierceBeam,
      leapChargeOrb,
      flyingArrow,
      chargeOrb,
      arrowStartPos: startPos.clone().add(new THREE.Vector3(0, 0.68, 0)),
      arrowEndPos: victimPos ? victimPos.clone().add(new THREE.Vector3(0, 0.56, 0)) : null,
      arrowFlightDuration: THREE.MathUtils.clamp(totalDist * 0.095, 0.28, 0.55),
      windRingTimer: 0,
      startPos,
      approachEndPos,
      endPos,
      dirVec,
      sideVec,
      travelYaw,
      isCapture,
      phase: isArcherKill ? 'archerDraw' : 'walk',
      phaseElapsed: 0,
      walkDuration,
      footstepTimer: 0,
      attackTriggered: false,
      savedCamPos,
      savedCamTarget,
      onComplete,
    };
  }

  _launchVictim(seq) {
    if (!seq.victimMesh || !seq.victimSlotPos) return;
    seq.victimMesh.userData.onBoard = false;
    seq.victimMesh.userData.row = undefined;
    seq.victimMesh.userData.col = undefined;
    this.launchAnims.push({
      mesh: seq.victimMesh,
      startPos: seq.victimMesh.position.clone(),
      targetPos: seq.victimSlotPos.clone(),
      elapsed: 0,
      duration: 0.72,
      arcHeight: 2.35,
      spinX: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 3.5,
      spinZ: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 2.0,
    });
    seq.victimMesh = null;
  }

  _triggerPieceAttackVFX(seq) {
    const { pieceType, victimPos, dirVec, record } = seq;
    const color = record.piece.color;
    let fx = null;

    if (pieceType === 'p') {
      chessAudio.playPierceKill();
      fx = createPawnPierceVFX(this.vfxGroup, victimPos, dirVec, color);
      this.shakeTime = 0.28;
      this.shakeIntensity = 0.12;
    } else if (pieceType === 'b') {
      chessAudio.playPierceKill();
      fx = createArrowImpactVFX(this.vfxGroup, victimPos, dirVec, color);
      this.shakeTime = 0.24;
      this.shakeIntensity = 0.10;
    } else if (pieceType === 'n') {
      chessAudio.playHoofSlam();
      fx = createHoofTrampleVFX(this.vfxGroup, victimPos);
      this.shakeTime = 0.34;
      this.shakeIntensity = 0.15;
    } else if (pieceType === 'r') {
      chessAudio.playChariotBlast();
      fx = createChariotBlastVFX(this.vfxGroup, victimPos);
      this.shakeTime = 0.38;
      this.shakeIntensity = 0.17;
    } else if (pieceType === 'q') {
      chessAudio.playArcaneBeam();
      fx = createQueenArcaneVFX(this.vfxGroup, victimPos, color);
      this.shakeTime = 0.30;
      this.shakeIntensity = 0.11;
    } else if (pieceType === 'k') {
      chessAudio.playThunderSmite();
      fx = createKingThunderVFX(this.vfxGroup, victimPos);
      this.shakeTime = 0.38;
      this.shakeIntensity = 0.16;
    }

    if (fx) this.vfxEffects.push(fx);
    // Visceral AAA Hitstop (75ms freeze) + brief Slow-Mo burst on kill impact!
    this.hitstopTimer = 0.075;
    this.slowMoTimer = 0.28;
    // Red Alert style English kill confirmation voice line (or Horse battle neigh)!
    setTimeout(() => unitVoices.speak('kill', pieceType), 180);
  }

  _applyWalkPose(mesh, walkPhase, strideAmt = 1.0) {
    const rig = mesh.userData.rig;
    if (!rig) return;
    const s = Math.sin(walkPhase) * strideAmt;
    const c = Math.cos(walkPhase) * strideAmt;

    if (rig.type === 'p' || rig.type === 'b' || rig.type === 'k') {
      if (rig.legL) rig.legL.rotation.x = s * 0.55;
      if (rig.legR) rig.legR.rotation.x = -s * 0.55;
      if (rig.rightArm) rig.rightArm.rotation.x = -s * 0.35;
      if (rig.leftArm) rig.leftArm.rotation.x = s * 0.32;
      if (rig.body) rig.body.position.y = Math.abs(c) * 0.045;
    } else if (rig.type === 'q') {
      if (rig.body) {
        rig.body.position.y = Math.abs(c) * 0.03;
        rig.body.rotation.z = s * 0.04;
      }
      if (rig.rightArm) rig.rightArm.rotation.x = -s * 0.18;
    } else if (rig.type === 'n') {
      // Realistic horse trot / gallop leg cycle
      if (rig.legFL) rig.legFL.rotation.x = s * 0.55;
      if (rig.legBR) rig.legBR.rotation.x = s * 0.55;
      if (rig.legFR) rig.legFR.rotation.x = -s * 0.55;
      if (rig.legBL) rig.legBL.rotation.x = -s * 0.55;
      if (rig.horseBody) rig.horseBody.position.y = Math.abs(c) * 0.065;
      if (rig.neckHead) rig.neckHead.rotation.x = c * 0.12;
      if (rig.tail) rig.tail.rotation.z = s * 0.22;
    } else if (rig.type === 'r') {
      // Chariot wheels roll + two armored pushers march behind!
      if (rig.wheelL) rig.wheelL.rotation.x -= 0.14 * strideAmt;
      if (rig.wheelR) rig.wheelR.rotation.x -= 0.14 * strideAmt;
      for (const pusher of [rig.pusherL, rig.pusherR]) {
        if (pusher?.userData?.legs) {
          pusher.userData.legs.legL.rotation.x = s * 0.52;
          pusher.userData.legs.legR.rotation.x = -s * 0.52;
        }
      }
    }
  }

  _resetPose(mesh) {
    const rig = mesh.userData.rig;
    if (!rig) return;
    if (rig.body) {
      rig.body.position.y = 0;
      rig.body.rotation.set(0, 0, 0);
    }
    if (rig.horseBody) {
      rig.horseBody.position.y = 0;
      rig.horseBody.rotation.set(0, 0, 0);
    }
    if (rig.legL) rig.legL.rotation.set(0, 0, 0);
    if (rig.legR) rig.legR.rotation.set(0, 0, 0);
    if (rig.legFL) rig.legFL.rotation.set(0, 0, 0);
    if (rig.legFR) rig.legFR.rotation.set(0, 0, 0);
    if (rig.legBL) rig.legBL.rotation.set(0, 0, 0);
    if (rig.legBR) rig.legBR.rotation.set(0, 0, 0);
    if (rig.rightArm) rig.rightArm.rotation.set(0, 0, 0);
    if (rig.leftArm) rig.leftArm.rotation.set(0, 0, 0);
    if (rig.head) rig.head.rotation.set(0, 0, 0);
    if (rig.chariot) rig.chariot.position.z = -0.07;
    if (rig.pusherL?.userData?.legs) {
      rig.pusherL.userData.legs.legL.rotation.set(0, 0, 0);
      rig.pusherL.userData.legs.legR.rotation.set(0, 0, 0);
    }
    if (rig.pusherR?.userData?.legs) {
      rig.pusherR.userData.legs.legL.rotation.set(0, 0, 0);
      rig.pusherR.userData.legs.legR.rotation.set(0, 0, 0);
    }
  }

  _updateActiveSequence(dt) {
    const seq = this.activeSequence;
    if (!seq) return;
    seq.phaseElapsed += dt;

    const { attackerMesh, victimMesh, dirVec, sideVec, pieceType } = seq;
    const rig = attackerMesh.userData.rig;

    const useFollowCam =
      !this.skipCamForCurrentMove &&
      (this.cinematicMode === 'all' || (this.cinematicMode === 'combat' && seq.isCapture));

    if (useFollowCam) {
      // Follow camera tracks moving piece, flying arrow, or swings to FRONT HERO / VICTIM-BACK angle on Leap Plunge!
      let camAnchor = attackerMesh.position;
      if (seq.phase === 'arrowFlight' && seq.flyingArrow) {
        camAnchor = seq.flyingArrow.position;
      } else if (seq.phase === 'arrowHit' && seq.victimPos) {
        camAnchor = seq.victimPos;
      }

      let desiredCamPos;
      let lookFocus;
      let camLerpSpeed = 4.8;

      if ((seq.phase === 'leapWindup' || seq.phase === 'leapPlunge') && seq.victimPos) {
        const sideSign = seq.victimPos.x > 0 ? -1 : 1;
        desiredCamPos = seq.victimPos
          .clone()
          .addScaledVector(dirVec, 2.25)
          .addScaledVector(sideVec, sideSign * 0.45);
        desiredCamPos.y = seq.phase === 'leapWindup' ? 1.62 : 1.38;

        lookFocus = attackerMesh.position.clone().lerp(seq.victimPos, 0.32);
        lookFocus.y = seq.phase === 'leapWindup' ? 1.32 : 0.72;
        camLerpSpeed = 7.8;
      } else {
        const closeCombat =
          seq.phase === 'windup' || seq.phase === 'attack' || seq.phase === 'archerDraw' || seq.phase === 'arrowHit';
        const followDist = closeCombat ? 3.0 : 3.7;
        const followHeight = closeCombat ? 2.15 : 2.65;
        const sideSign = camAnchor.x > 0 ? -1 : 1;
        desiredCamPos = camAnchor
          .clone()
          .addScaledVector(dirVec, -followDist * 0.72)
          .addScaledVector(sideVec, sideSign * followDist * 0.68);
        desiredCamPos.y = followHeight;

        lookFocus =
          seq.isCapture && seq.victimPos && (seq.phase === 'windup' || seq.phase === 'attack')
            ? attackerMesh.position.clone().lerp(seq.victimPos, 0.55)
            : camAnchor.clone();
        lookFocus.y = 0.58;
      }

      this.camera.position.lerp(desiredCamPos, Math.min(1, dt * camLerpSpeed));
      this.controls.target.lerp(lookFocus, Math.min(1, dt * (camLerpSpeed + 1.5)));
    }

    // ===== ARCHER (BISHOP) RANGED ARROW KILL PHASES =====
    if (seq.phase === 'archerDraw') {
      const p = Math.min(seq.phaseElapsed / 0.48, 1);
      attackerMesh.rotation.y = lerpAngle(attackerMesh.rotation.y, seq.travelYaw, Math.min(1, dt * 14));
      // Raise bow & draw bowstring back
      if (rig?.leftArm) rig.leftArm.rotation.x = -p * 0.25;
      if (rig?.rightArm) {
        rig.rightArm.rotation.x = -p * 0.45;
        rig.rightArm.position.z = p * 0.14;
      }
      if (seq.chargeOrb) {
        seq.chargeOrb.visible = true;
        const orbPos = attackerMesh.position.clone().addScaledVector(dirVec, 0.34);
        orbPos.y = 0.68;
        seq.chargeOrb.position.copy(orbPos);
        seq.chargeOrb.rotation.y += dt * 8;
        seq.chargeOrb.scale.setScalar(0.35 + p * 1.15);
      }
      if (p >= 1) {
        if (seq.chargeOrb) {
          this.vfxGroup.remove(seq.chargeOrb);
          seq.chargeOrb = null;
        }
        if (rig?.nockedArrow) rig.nockedArrow.visible = false;
        if (rig?.rightArm) rig.rightArm.position.z = 0;
        if (seq.flyingArrow) {
          seq.flyingArrow.visible = true;
          seq.flyingArrow.position.copy(seq.arrowStartPos);
          seq.flyingArrow.rotation.y = seq.travelYaw;
        }
        chessAudio.playBowShot();
        seq.phaseElapsed = 0;
        seq.phase = 'arrowFlight';
      }
    } else if (seq.phase === 'arrowFlight') {
      const p = Math.min(seq.phaseElapsed / seq.arrowFlightDuration, 1);
      if (seq.flyingArrow && seq.arrowEndPos) {
        seq.flyingArrow.position.lerpVectors(seq.arrowStartPos, seq.arrowEndPos, p);
        // Slight realistic ballistic arc
        seq.flyingArrow.position.y += Math.sin(p * Math.PI) * 0.32;
        seq.windRingTimer += dt;
        if (seq.windRingTimer >= 0.095) {
          seq.windRingTimer = 0;
          const color = seq.record.piece.color === 'w' ? 0x52e5ff : 0xff5263;
          this.vfxEffects.push(createSonicWindRingVFX(this.vfxGroup, seq.flyingArrow.position, seq.travelYaw, color));
        }
      }
      if (p >= 1) {
        this._triggerPieceAttackVFX(seq);
        if (seq.victimMesh) {
          seq.victimMesh.rotation.x = -0.42;
          seq.victimMesh.position.copy(seq.victimPos).addScaledVector(dirVec, 0.14);
        }
        seq.phaseElapsed = 0;
        seq.phase = 'arrowHit';
      }
    } else if (seq.phase === 'arrowHit') {
      // Brief impale beat with arrow stuck through victim, then launch victim & march Archer in!
      const p = Math.min(seq.phaseElapsed / 0.34, 1);
      if (p >= 1) {
        if (seq.flyingArrow) {
          this.vfxGroup.remove(seq.flyingArrow);
          seq.flyingArrow = null;
        }
        if (rig?.nockedArrow) rig.nockedArrow.visible = true;
        this._launchVictim(seq);
        seq.phaseElapsed = 0;
        seq.phase = 'walk'; // Now Archer walks smoothly onto the cleared square!
      }
    } else if (seq.phase === 'walk') {
      const p = Math.min(seq.phaseElapsed / seq.walkDuration, 1);
      attackerMesh.rotation.y = lerpAngle(attackerMesh.rotation.y, seq.travelYaw, Math.min(1, dt * 11));
      attackerMesh.position.lerpVectors(seq.startPos, seq.approachEndPos, p);

      if (pieceType === 'n') {
        // Warhorse graceful vaulting leap over obstacles (no clipping through intervening pieces!)
        const arc = Math.sin(p * Math.PI);
        attackerMesh.position.y = arc * 1.18;
        if (rig?.horseBody) {
          rig.horseBody.rotation.x = Math.cos(p * Math.PI) * 0.30;
        }
        if (rig?.legFL) rig.legFL.rotation.x = -arc * 0.85;
        if (rig?.legFR) rig.legFR.rotation.x = -arc * 0.95;
        if (rig?.legBL) rig.legBL.rotation.x = arc * 0.55;
        if (rig?.legBR) rig.legBR.rotation.x = arc * 0.55;
      } else {
        this._applyWalkPose(attackerMesh, seq.phaseElapsed * 10.5, 1.0);
        seq.footstepTimer += dt;
        if (seq.footstepTimer >= 0.27) {
          seq.footstepTimer = 0;
          chessAudio.playFootstep();
        }
      }

      if (p >= 1) {
        attackerMesh.position.copy(seq.approachEndPos);
        attackerMesh.position.y = 0;
        this._resetPose(attackerMesh);
        seq.phaseElapsed = 0;
        if (seq.isCapture && !seq.isArcherKill) {
          seq.phase = seq.pawnKillVariant === 'leapPlunge' ? 'leapWindup' : 'windup';
        } else {
          seq.phase = 'finish';
        }
        if (!seq.isCapture) {
          chessAudio.playMove();
        }
      }
    } else if (seq.phase === 'leapWindup') {
      // VARIANT B: Soldier leaps high into the air & charges sword overhead while camera swings to front hero view!
      const p = Math.min(seq.phaseElapsed / 0.66, 1);
      const lift = Math.sin(p * Math.PI * 0.5);
      attackerMesh.rotation.y = lerpAngle(attackerMesh.rotation.y, seq.travelYaw, Math.min(1, dt * 16));
      attackerMesh.position.copy(seq.approachEndPos).addScaledVector(dirVec, lift * 0.16);
      attackerMesh.position.y = lift * 1.28;

      if (rig?.body) {
        rig.body.rotation.x = lift * 0.24;
      }
      if (rig?.legL) rig.legL.rotation.x = -lift * 0.75;
      if (rig?.legR) rig.legR.rotation.x = lift * 0.55;
      if (rig?.rightArm) {
        rig.rightArm.rotation.x = -lift * 2.55; // Sword raised high overhead charging!
        rig.rightArm.rotation.z = lift * 0.22;
      }
      if (rig?.leftArm) {
        rig.leftArm.rotation.x = -lift * 0.95;
      }

      if (seq.leapChargeOrb) {
        seq.leapChargeOrb.visible = true;
        const orbPos = attackerMesh.position.clone().addScaledVector(dirVec, -0.05);
        orbPos.y += 1.28;
        seq.leapChargeOrb.position.copy(orbPos);
        seq.leapChargeOrb.rotation.y += dt * 9;
        seq.leapChargeOrb.rotation.x += dt * 6;
        seq.leapChargeOrb.scale.setScalar(0.3 + p * 1.15);
      }

      if (p >= 1) {
        if (seq.leapChargeOrb) {
          this.vfxGroup.remove(seq.leapChargeOrb);
          seq.leapChargeOrb = null;
        }
        seq.phaseElapsed = 0;
        seq.phase = 'leapPlunge';
      }
    } else if (seq.phase === 'leapPlunge') {
      // VARIANT B: Soldier plunges downward from mid-air and drives charged sword deep into victim's body!
      const p = Math.min(seq.phaseElapsed / 0.64, 1);
      const dive = Math.min(1, p / 0.26);
      const easeDive = dive * dive;

      attackerMesh.position.copy(seq.approachEndPos).addScaledVector(dirVec, 0.16 + easeDive * 0.22);
      attackerMesh.position.y = 1.28 * (1 - easeDive);

      if (rig?.body) {
        rig.body.rotation.x = 0.24 - easeDive * 0.52;
      }
      if (rig?.legL) rig.legL.rotation.x = -0.75 * (1 - easeDive);
      if (rig?.legR) rig.legR.rotation.x = 0.55 * (1 - easeDive);
      if (rig?.rightArm) {
        rig.rightArm.rotation.x = -2.55 + easeDive * 3.55; // Fierce downward plunging stab!
        rig.rightArm.rotation.z = 0.22 * (1 - easeDive);
      }

      // Blazing diagonal downward blade beam piercing straight through the victim's body!
      if (seq.pierceBeam && seq.victimPos) {
        seq.pierceBeam.visible = p >= 0.20 && p <= 0.88;
        const beamCenter = seq.victimPos.clone().addScaledVector(dirVec, 0.04);
        beamCenter.y = 0.54;
        seq.pierceBeam.position.copy(beamCenter);
        seq.pierceBeam.rotation.set(0, seq.travelYaw, 0);
        seq.pierceBeam.rotateX(-0.72); // Angled steeply downward from the plunging soldier!
        const scaleZ = Math.min(1, (p - 0.18) * 6.0);
        seq.pierceBeam.scale.set(1.15, 1.15, Math.max(0.05, scaleZ));
      }

      if (victimMesh && p >= 0.22) {
        const hitAmt = Math.min(1, (p - 0.22) * 6.5);
        victimMesh.rotation.x = -hitAmt * 0.52;
        victimMesh.position.copy(seq.victimPos).addScaledVector(dirVec, hitAmt * 0.14);
      }

      if (!seq.attackTriggered && p >= 0.22) {
        seq.attackTriggered = true;
        this._triggerPieceAttackVFX(seq);
      }

      if (p >= 1) {
        if (seq.pierceBeam) {
          this.vfxGroup.remove(seq.pierceBeam);
          seq.pierceBeam = null;
        }
        attackerMesh.position.y = 0;
        this._launchVictim(seq);
        seq.phaseElapsed = 0;
        seq.phase = 'finish';
      }
    } else if (seq.phase === 'windup') {
      // Distinct per-piece windup before unleashing signature attack!
      const dur = 0.30;
      const p = Math.min(seq.phaseElapsed / dur, 1);
      const ease = 1 - Math.pow(1 - p, 2);
      attackerMesh.rotation.y = lerpAngle(attackerMesh.rotation.y, seq.travelYaw, Math.min(1, dt * 14));

      if (pieceType === 'p') {
        if (rig?.rightArm) { rig.rightArm.rotation.x = -ease * 1.75; rig.rightArm.rotation.z = ease * 0.48; }
        if (rig?.body) rig.body.rotation.y = -ease * 0.45;
      } else if (pieceType === 'n') {
        // Warhorse rears high on its hind legs!
        if (rig?.horseBody) rig.horseBody.rotation.x = ease * 0.48;
        if (rig?.legFL) rig.legFL.rotation.x = -ease * 0.8;
        if (rig?.legFR) rig.legFR.rotation.x = -ease * 0.8;
      } else if (pieceType === 'r') {
        // Chariot draws back slightly before explosive ram slam!
        attackerMesh.position.copy(seq.approachEndPos).addScaledVector(dirVec, -ease * 0.22);
      } else if (pieceType === 'q') {
        // Queen raises Sovereign's Orb high to summon sky-beam!
        if (rig?.rightArm) rig.rightArm.rotation.x = -ease * 2.1;
      } else if (pieceType === 'k') {
        // King raises ornate Royal Scepter overhead for Thunder-Smite!
        if (rig?.rightArm) rig.rightArm.rotation.x = -ease * 2.2;
        if (rig?.body) rig.body.rotation.x = ease * 0.14;
      }

      if (p >= 1) {
        seq.phaseElapsed = 0;
        seq.phase = 'attack';
      }
    } else if (seq.phase === 'attack') {
      const dur = 0.58;
      const p = Math.min(seq.phaseElapsed / dur, 1);
      const lunge = p < 0.22 ? p / 0.22 : p < 0.78 ? 1.0 : 1.0 - (p - 0.78) / 0.22;

      if (pieceType === 'p') {
        attackerMesh.position.copy(seq.approachEndPos).addScaledVector(dirVec, lunge * 0.25);
        if (rig?.rightArm) { rig.rightArm.rotation.x = -1.75 + lunge * 2.95; rig.rightArm.rotation.z = 0.48 * (1 - lunge); }
        if (rig?.body) { rig.body.rotation.y = -0.45 + lunge * 0.72; rig.body.rotation.x = -lunge * 0.16; }
        if (seq.pierceBeam && seq.victimPos) {
          seq.pierceBeam.visible = p >= 0.08 && p <= 0.86;
          const beamCenter = seq.victimPos.clone().addScaledVector(dirVec, 0.18 * lunge);
          beamCenter.y = 0.52;
          seq.pierceBeam.position.copy(beamCenter);
          seq.pierceBeam.rotation.y = seq.travelYaw;
          seq.pierceBeam.scale.set(1, 1, Math.max(0.05, Math.min(1, (p - 0.06) * 5.5)));
        }
      } else if (pieceType === 'n') {
        // Warhorse slams front hooves down violently!
        const slam = Math.min(1, p * 4.5);
        if (rig?.horseBody) rig.horseBody.rotation.x = 0.48 * (1 - slam) - 0.12 * lunge;
        if (rig?.legFL) rig.legFL.rotation.x = -0.8 * (1 - slam);
        if (rig?.legFR) rig.legFR.rotation.x = -0.8 * (1 - slam);
      } else if (pieceType === 'r') {
        // Chariot slams full-force forward!
        attackerMesh.position.copy(seq.approachEndPos).addScaledVector(dirVec, -0.22 + lunge * 0.58);
        if (rig?.wheelL) rig.wheelL.rotation.x -= dt * 9;
        if (rig?.wheelR) rig.wheelR.rotation.x -= dt * 9;
      } else if (pieceType === 'q') {
        if (rig?.rightArm) rig.rightArm.rotation.x = -2.1 + lunge * 0.5;
      } else if (pieceType === 'k') {
        if (rig?.rightArm) rig.rightArm.rotation.x = -2.2 + lunge * 2.8;
        if (rig?.body) rig.body.rotation.x = 0.14 - lunge * 0.30;
      }

      // Victim recoils backward on impact
      if (victimMesh && p >= 0.10) {
        const hitAmt = Math.min(1, (p - 0.10) * 6);
        victimMesh.rotation.x = -hitAmt * 0.45;
        victimMesh.position.copy(seq.victimPos).addScaledVector(dirVec, hitAmt * 0.14);
      }

      if (!seq.attackTriggered && p >= 0.12) {
        seq.attackTriggered = true;
        this._triggerPieceAttackVFX(seq);
      }

      if (p >= 1) {
        if (seq.pierceBeam) {
          this.vfxGroup.remove(seq.pierceBeam);
          seq.pierceBeam = null;
        }
        this._launchVictim(seq);
        seq.phaseElapsed = 0;
        seq.phase = 'finish';
      }
    } else if (seq.phase === 'finish') {
      const p = Math.min(seq.phaseElapsed / 0.34, 1);
      const ease = 1 - Math.pow(1 - p, 2);
      attackerMesh.position.lerpVectors(attackerMesh.position, seq.endPos, ease);
      attackerMesh.rotation.y = lerpAngle(attackerMesh.rotation.y, attackerMesh.userData.baseYaw, ease);
      this._resetPose(attackerMesh);

      if (p >= 1) {
        attackerMesh.position.copy(seq.endPos);
        attackerMesh.rotation.y = attackerMesh.userData.baseYaw;

        const useFollowCam =
      !this.skipCamForCurrentMove &&
      (this.cinematicMode === 'all' || (this.cinematicMode === 'combat' && seq.isCapture));

    if (useFollowCam) {
          this.cameraAnim = {
            startPos: this.camera.position.clone(),
            endPos: seq.savedCamPos,
            startTarget: this.controls.target.clone(),
            endTarget: seq.savedCamTarget,
            elapsed: 0,
            duration: 0.65,
          };
        }

        const doneCb = seq.onComplete;
        const eng = seq.engine;
        this.activeSequence = null;
        this.syncBoard(eng, false);
        if (doneCb) doneCb();
      }
    }
  }

  /**
   * Synchronizes all 3D medieval pieces with the current engine state.
   */
  syncBoard(engine, animate = false) {
    const activeIds = new Set();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = engine.board[r][c];
        if (!piece) continue;
        activeIds.add(piece.id);

        let mesh = this.pieceMeshes.get(piece.id);
        const { x, z } = squareToWorld(r, c);

        if (!mesh || mesh.userData.pieceType !== piece.type) {
          if (mesh) this.piecesGroup.remove(mesh);
          mesh = createChessPieceMesh(piece.type, piece.color, this.pieceMaterials);
          mesh.userData.pieceId = piece.id;
          mesh.position.set(x, 0, z);
          this.piecesGroup.add(mesh);
          this.pieceMeshes.set(piece.id, mesh);
        }

        mesh.userData.onBoard = true;
        mesh.userData.row = r;
        mesh.userData.col = c;
        mesh.visible = true;
        mesh.rotation.set(0, mesh.userData.baseYaw, 0);
        this._resetPose(mesh);
        if (!animate) {
          mesh.position.set(x, 0, z);
        }
      }
    }

    const stageCaptured = (list, sideColor) => {
      list.forEach((piece, idx) => {
        activeIds.add(piece.id);
        let mesh = this.pieceMeshes.get(piece.id);
        if (!mesh) {
          mesh = createChessPieceMesh(piece.type, piece.color, this.pieceMaterials);
          mesh.userData.pieceId = piece.id;
          this.piecesGroup.add(mesh);
          this.pieceMeshes.set(piece.id, mesh);
        }
        mesh.userData.onBoard = false;
        mesh.userData.row = undefined;
        mesh.userData.col = undefined;

        // Don't snap if currently mid-air flying off the board!
        const isLaunching = this.launchAnims.some((a) => a.mesh === mesh);
        if (!isLaunching) {
          const slot = this._getCapturedSlotPos(sideColor, idx);
          mesh.position.copy(slot);
          mesh.rotation.set(0, mesh.userData.baseYaw, 0);
          this._resetPose(mesh);
        }
      });
    };

    stageCaptured(engine.captured.w, 'w');
    stageCaptured(engine.captured.b, 'b');

    for (const [id, mesh] of this.pieceMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.piecesGroup.remove(mesh);
        this.pieceMeshes.delete(id);
      }
    }

    this.setLastMove(engine.history.length > 0 ? engine.history[engine.history.length - 1] : null);

    if (engine.isInCheck(engine.turn)) {
      this.setCheckSquare(engine.findKing(engine.turn));
    } else {
      this.setCheckSquare(null);
    }
  }

  setSelection(square, legalMoves = [], piece = null) {
    this.selectedSquare = square;
    this.selectedPiece = piece;
    this.legalTargetSet.clear();
    this._clearGhostMeshes();

    while (this.indicatorsGroup.children.length > 0) {
      const child = this.indicatorsGroup.children.pop();
      child.geometry.dispose();
      child.material.dispose();
    }

    if (!square) {
      this.selectionHighlight.visible = false;
      return;
    }

    const { x, z } = squareToWorld(square.row, square.col);
    this.selectionHighlight.position.set(x, 0.009, z);
    this.selectionHighlight.visible = true;

    if (piece) {
      this.ghostLegal = this._getOrCreateGhost(piece.type, piece.color, true);
      this.ghostIllegal = this._getOrCreateGhost(piece.type, piece.color, false);
    }

    for (const move of legalMoves) {
      const key = `${move.to.row},${move.to.col}`;
      if (this.legalTargetSet.has(key)) continue;
      this.legalTargetSet.add(key);

      const pos = squareToWorld(move.to.row, move.to.col);
      if (move.captured) {
        // Distinct pulsing crimson double-ring capture reticle
        const outerRing = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.47, 32),
          new THREE.MeshBasicMaterial({
            color: 0xff3b47,
            transparent: true,
            opacity: 0.94,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.set(pos.x, 0.011, pos.z);
        this.indicatorsGroup.add(outerRing);

        const innerRing = new THREE.Mesh(
          new THREE.RingGeometry(0.22, 0.27, 24),
          new THREE.MeshBasicMaterial({
            color: 0xff858d,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.set(pos.x, 0.012, pos.z);
        this.indicatorsGroup.add(innerRing);
      } else {
        // Distinct luminous cyan-blue dot + subtle ring for quiet legal moves
        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.13, 24),
          new THREE.MeshBasicMaterial({
            color: 0x3eb4ff,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pos.x, 0.01, pos.z);
        this.indicatorsGroup.add(dot);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.21, 0.26, 24),
          new THREE.MeshBasicMaterial({
            color: 0x70d0ff,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.01, pos.z);
        this.indicatorsGroup.add(ring);
      }
    }

    this._updateGhostPreview(this.hoveredSquare);
  }

  setLastMove(lastMove) {
    while (this.lastMoveGroup.children.length > 0) {
      const child = this.lastMoveGroup.children.pop();
      child.geometry.dispose();
      child.material.dispose();
    }
    if (!lastMove) return;

    for (const sq of [lastMove.from, lastMove.to]) {
      const { x, z } = squareToWorld(sq.row, sq.col);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          color: 0xd9a13b,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, 0.004, z);
      this.lastMoveGroup.add(plane);
    }
  }

  setCheckSquare(sq) {
    this.checkSquare = sq;
    if (!sq) {
      this.checkHighlight.visible = false;
      return;
    }
    const { x, z } = squareToWorld(sq.row, sq.col);
    this.checkHighlight.position.set(x, 0.011, z);
    this.checkHighlight.visible = true;
  }

  setCameraPreset(preset) {
    const isNarrow = (this.container.clientWidth || window.innerWidth) <= 820;
    const distZ = isNarrow ? 11.8 : 9.6;
    const distY = isNarrow ? 11.4 : 9.2;
    const targetY = isNarrow ? -0.45 : -0.15;

    const presets = {
      white: { pos: new THREE.Vector3(0, distY, distZ), target: new THREE.Vector3(0, targetY, 0) },
      black: { pos: new THREE.Vector3(0, distY, -distZ), target: new THREE.Vector3(0, targetY, 0) },
      top: { pos: new THREE.Vector3(0, isNarrow ? 15.8 : 13.8, 0.8), target: new THREE.Vector3(0, targetY * 0.5, 0) },
      showcase: { pos: new THREE.Vector3(7.2, 5.4, 7.6), target: new THREE.Vector3(0, -0.25, 0) },
    };
    const dest = presets[preset];
    if (!dest) return;
    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos: dest.pos,
      startTarget: this.controls.target.clone(),
      endTarget: dest.target,
      elapsed: 0,
      duration: 0.48,
      orbitalArc: true, // Orbit around board instead of cutting straight through the center!
    };
  }

  /**
   * Smoothly rotates the camera around the board center by deltaRad (e.g. ±45°)
   */
  rotateCameraBy(deltaRad) {
    if (this.activeSequence || this.menuOrbitActive) return;
    const target = this.controls.target.clone();
    const offset = this.camera.position.clone().sub(target);
    const cos = Math.cos(deltaRad);
    const sin = Math.sin(deltaRad);
    const nx = offset.x * cos - offset.z * sin;
    const nz = offset.x * sin + offset.z * cos;
    const endPos = new THREE.Vector3(target.x + nx, this.camera.position.y, target.z + nz);

    this.cameraAnim = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: target.clone(),
      endTarget: target.clone(),
      elapsed: 0,
      duration: 0.35,
    };
  }

  _updateIdleAnimations(t) {
    const activeAttacker = this.activeSequence?.attackerMesh;
    const activeVictim = this.activeSequence?.victimMesh;

    this.pieceMeshes.forEach((mesh) => {
      if (!mesh.userData.onBoard || !mesh.userData.rig) return;
      if (mesh === activeAttacker || mesh === activeVictim) return;
      if (this.extraWalks.some((w) => w.mesh === mesh)) return;

      const rig = mesh.userData.rig;
      const phase = mesh.userData.idlePhase || 0;
      const period = mesh.userData.idlePeriod || 6.0;
      const cycle = ((t + phase * 1.3) % period) / period;
      const pulse = cycle < 0.28 ? Math.sin((cycle / 0.28) * Math.PI) : 0;
      const breath = Math.sin(t * 2.1 + phase);

      if (rig.type === 'p' || rig.type === 'b') {
        rig.body.position.y = breath * 0.005;
        rig.head.rotation.y = Math.sin(t * 0.9 + phase) * 0.12 + pulse * 0.22;
        rig.rightArm.rotation.x = -pulse * 0.42;
        rig.rightArm.rotation.z = pulse * 0.14;
        rig.leftArm.rotation.x = -pulse * 0.12;
        if (rig.cape) rig.cape.rotation.x = 0.12 + Math.sin(t * 1.8 + phase) * 0.04;
      } else if (rig.type === 'n') {
        rig.neckHead.rotation.x = Math.sin(t * 1.6 + phase) * 0.06 + pulse * 0.18;
        rig.neckHead.rotation.z = Math.sin(t * 1.1 + phase) * 0.05 + pulse * 0.12 * Math.sin(t * 7.0);
        rig.tail.rotation.z = Math.sin(t * 3.1 + phase) * 0.18;
        rig.legFR.rotation.x = -pulse * 0.38 * Math.abs(Math.sin(t * 5.0));
      } else if (rig.type === 'r') {
        const heave = pulse * 0.018;
        rig.chariot.position.z = -0.07 - heave;
        rig.wheelL.rotation.x = -heave * 4.5;
        rig.wheelR.rotation.x = -heave * 4.5;
        rig.pusherL.rotation.x = pulse * 0.08;
        rig.pusherR.rotation.x = pulse * 0.08;
      } else if (rig.type === 'q') {
        rig.body.position.y = breath * 0.005;
        rig.head.rotation.y = Math.sin(t * 0.7 + phase) * 0.14;
        rig.rightArm.rotation.x = -pulse * 0.22;
      } else if (rig.type === 'k') {
        rig.body.position.y = breath * 0.007;
        rig.head.rotation.y = Math.sin(t * 0.65 + phase) * 0.12;
        rig.head.rotation.x = pulse * 0.07;
        rig.rightArm.rotation.x = -pulse * 0.34;
      }
    });
  }

  _updateVfx(dt) {
    for (let i = this.vfxEffects.length - 1; i >= 0; i--) {
      const fx = this.vfxEffects[i];
      fx.elapsed += dt;
      const p = Math.min(fx.elapsed / fx.duration, 1);

      if (fx.update) {
        fx.update(dt, p);
      }

      if (p >= 1) {
        this.vfxGroup.remove(fx.group);
        fx.group.traverse((c) => {
          if (c.isMesh) {
            c.geometry.dispose();
            c.material.dispose();
          }
        });
        this.vfxEffects.splice(i, 1);
      }
    }
  }

  _startLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const rawDt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;

      // Hitstop freeze-frame + brief slow-motion on kill impact
      let simDt = rawDt;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
        simDt = 0;
      } else if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        simDt = rawDt * 0.26;
      }

      // Live flickering medieval candlelight + drifting golden dust motes
      for (const light of this.candleLights) {
        const ph = light.userData.phase || 0;
        light.intensity =
          light.userData.baseIntensity +
          Math.sin(t * 7.3 + ph) * 0.35 +
          Math.sin(t * 17.1 + ph * 2) * 0.18;
      }
      for (const flame of this.candleFlames) {
        const ph = flame.userData.phase || 0;
        const s = 1 + Math.sin(t * 9.5 + ph) * 0.09;
        flame.scale.set(s, 1 + Math.sin(t * 13.0 + ph) * 0.14, s);
        flame.rotation.z = Math.sin(t * 6.2 + ph) * 0.08;
      }
      if (this.dustMotes) {
        const pos = this.dustMotes.geometry.attributes.position;
        for (let i = 0; i < this.dustBase.length; i++) {
          const b = this.dustBase[i];
          pos.setXYZ(
            i,
            b.x + Math.sin(t * b.speed + b.phase) * 0.35,
            b.y + Math.sin(t * b.speed * 0.7 + b.phase) * 0.22,
            b.z + Math.cos(t * b.speed * 0.8 + b.phase) * 0.35
          );
        }
        pos.needsUpdate = true;
      }

      // Start screen slow atmospheric camera orbit
      if (this.menuOrbitActive) {
        const ang = t * 0.16;
        this.camera.position.set(Math.sin(ang) * 10.6, 6.4, Math.cos(ang) * 10.6);
        this.controls.target.set(0, -0.1, 0);
      }

      // Active cinematic walk / attack sequence (affected by hitstop & slow-mo!)
      if (this.activeSequence && simDt > 0) {
        this._updateActiveSequence(simDt);
      }

      // Checkmate defeated King topple finale
      if (this.checkmateAnim) {
        const ca = this.checkmateAnim;
        ca.elapsed = Math.min(ca.elapsed + rawDt, ca.duration);
        const p = ca.elapsed / ca.duration;
        const ease = 1 - Math.pow(1 - p, 3);
        ca.kingMesh.rotation.z = ease * (Math.PI * 0.44);
        ca.kingMesh.position.y = ease * 0.14;
      }

      // Castling rook simultaneous roll
      for (let i = this.extraWalks.length - 1; i >= 0; i--) {
        const w = this.extraWalks[i];
        w.elapsed += simDt;
        const p = Math.min(w.elapsed / w.duration, 1);
        w.mesh.position.lerpVectors(w.startPos, w.endPos, p);
        w.mesh.rotation.y = lerpAngle(w.mesh.rotation.y, w.travelYaw, Math.min(1, simDt * 10));
        this._applyWalkPose(w.mesh, w.elapsed * 10, 1.0);
        if (p >= 1) {
          w.mesh.position.copy(w.endPos);
          w.mesh.rotation.y = w.mesh.userData.baseYaw;
          this._resetPose(w.mesh);
          this.extraWalks.splice(i, 1);
        }
      }

      // Defeated victims tumbling & flying off the board!
      for (let i = this.launchAnims.length - 1; i >= 0; i--) {
        const a = this.launchAnims[i];
        a.elapsed += simDt;
        const raw = Math.min(a.elapsed / a.duration, 1);
        const ease = 1 - Math.pow(1 - raw, 2.2);
        a.mesh.position.lerpVectors(a.startPos, a.targetPos, ease);
        a.mesh.position.y += Math.sin(raw * Math.PI) * a.arcHeight;
        a.mesh.rotation.x = raw < 0.88 ? a.spinX * raw : 0;
        a.mesh.rotation.z = raw < 0.88 ? a.spinZ * raw : 0;
        if (raw >= 1) {
          a.mesh.position.copy(a.targetPos);
          a.mesh.rotation.set(0, a.mesh.userData.baseYaw, 0);
          this.launchAnims.splice(i, 1);
        }
      }

      this._updateIdleAnimations(t);
      if (simDt > 0) this._updateVfx(simDt);

      if (this.cameraAnim && !this.activeSequence && !this.menuOrbitActive) {
        const c = this.cameraAnim;
        c.elapsed += rawDt;
        const raw = Math.min(c.elapsed / c.duration, 1);
        const ease = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;

        if (c.orbitalArc) {
          // Interpolate in cylindrical/polar coordinates so camera orbits around the board without zooming through it!
          const startAngle = Math.atan2(c.startPos.x, c.startPos.z);
          const endAngle = Math.atan2(c.endPos.x, c.endPos.z);
          const startR = Math.hypot(c.startPos.x, c.startPos.z);
          const endR = Math.hypot(c.endPos.x, c.endPos.z);
          const ang = lerpAngle(startAngle, endAngle, ease);
          const rad = THREE.MathUtils.lerp(startR, endR, ease);
          const y = THREE.MathUtils.lerp(c.startPos.y, c.endPos.y, ease);
          this.camera.position.set(Math.sin(ang) * rad, y, Math.cos(ang) * rad);
        } else {
          this.camera.position.lerpVectors(c.startPos, c.endPos, ease);
        }
        this.controls.target.lerpVectors(c.startTarget, c.endTarget, ease);
        if (raw >= 1) this.cameraAnim = null;
      }

      if (this.selectionHighlight.visible && this.selectionHalo) {
        this.selectionHalo.rotation.z = t * 1.4;
      }

      if (this.checkHighlight.visible) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 6.5);
        this.checkFillMat.opacity = 0.32 + pulse * 0.36;
        this.checkBorderMat.opacity = 0.72 + pulse * 0.28;
      }

      if (this.ghostLegal && this.ghostLegal.visible) {
        this.ghostLegal.position.y = 0.02 + Math.sin(t * 4.5) * 0.02;
      }

      this.controls.update();

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - rawDt);
        const s = (this.shakeTime / 0.28) * this.shakeIntensity;
        this.camera.position.x += (Math.random() - 0.5) * s;
        this.camera.position.y += (Math.random() - 0.5) * s;
      }

      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    };
    tick();
  }
}
