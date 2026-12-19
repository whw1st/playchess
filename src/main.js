import { ChessEngine, FILES, PIECE_NAMES_ZH } from './chess/engine.js';
import { getBestMove } from './chess/ai.js';
import { ChessScene } from './scene/ChessScene.js';
import { chessAudio } from './audio/sound.js';
import { unitVoices } from './audio/voices.js';
import { OnlineClient } from './net/online.js';
import { profileStore } from './store/profile.js';

const UNICODE_PIECES = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const MATERIAL_VAL = { q: 9, r: 5, b: 3, n: 3, p: 1, k: 0 };

const engine = new ChessEngine();

// Non-blocking Web Worker AI
let aiWorker = null;
let aiReqSeq = 0;
try {
  aiWorker = new Worker(new URL('./chess/ai.worker.js', import.meta.url), { type: 'module' });
} catch {
  aiWorker = null;
}

// App state
let gameMode = 'pve'; // 'pve' | 'pvp' | 'online'
let pvePlayerSide = 'w'; // 'w' | 'b'
let aiDifficulty = 'medium';
let aiThinking = false;
let isAnimatingMove = false;
let inActiveMatch = false;
let matchForceOver = false;
let selectedSquare = null;
let legalMovesForSelected = [];
let pendingPromotionMoves = null;
let lastRenderedTurnNum = 1;

// Online WebSocket state
let onlineSide = 'w'; // 'w' | 'b' | 's' (spectator)
let onlineRoomCode = null;
let opponentOnline = false;
let spectatorCount = 0;
let pendingRemoteMoves = [];

// Dual 10-minute chess clock
let clockSec = { w: 600, b: 600 };
let clockTimer = null;
let matchStartMs = Date.now();
let matchRecorded = false;

// DOM elements
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const webglError = document.getElementById('webgl-error');
const container = document.getElementById('canvas-container');
const startMenu = document.getElementById('start-menu');
const gameHuds = document.querySelectorAll('.game-hud');
const modeSubtitle = document.getElementById('mode-subtitle');

// Guest profile, ops dashboard, tutorial, legal & pause modals
const startOpsBtn = document.getElementById('start-ops-btn');
const startOpsDot = document.getElementById('start-ops-dot');
const startOpsMini = document.getElementById('start-ops-mini');
const btnOpenOps = document.getElementById('btn-open-ops');
const opsModal = document.getElementById('ops-modal');
const opsLiveDot = document.getElementById('ops-live-dot');
const opsLiveStatus = document.getElementById('ops-live-status');
const opsOnlineEl = document.getElementById('ops-online');
const opsPeakEl = document.getElementById('ops-peak');
const opsRoomsEl = document.getElementById('ops-rooms');
const opsStartedEl = document.getElementById('ops-started');
const opsCompletedEl = document.getElementById('ops-completed');
const opsUptimeEl = document.getElementById('ops-uptime');
const tabRankWins = document.getElementById('tab-rank-wins');
const tabRankStreak = document.getElementById('tab-rank-streak');
const opsLeaderboardList = document.getElementById('ops-leaderboard-list');
const btnOpsRefresh = document.getElementById('btn-ops-refresh');
const btnOpsClose = document.getElementById('btn-ops-close');

const startProfileBtn = document.getElementById('start-profile-btn');
const startNicknameEl = document.getElementById('start-nickname');
const startStatsMiniEl = document.getElementById('start-stats-mini');
const profileModal = document.getElementById('profile-modal');
const inputNickname = document.getElementById('input-nickname');
const btnSaveNick = document.getElementById('btn-save-nick');
const statTotalEl = document.getElementById('stat-total');
const statWinrateEl = document.getElementById('stat-winrate');
const statStreakEl = document.getElementById('stat-streak');
const statBestEl = document.getElementById('stat-best');
const recentMatchesListEl = document.getElementById('recent-matches-list');
const btnProfileClose = document.getElementById('btn-profile-close');

const btnOpenTutorial = document.getElementById('btn-open-tutorial');
const tutorialModal = document.getElementById('tutorial-modal');
const btnTutorialClose = document.getElementById('btn-tutorial-close');
const btnOpenLegal = document.getElementById('btn-open-legal');
const legalModal = document.getElementById('legal-modal');
const btnLegalClose = document.getElementById('btn-legal-close');

const pauseModal = document.getElementById('pause-modal');
const pauseDesc = document.getElementById('pause-desc');
const btnPauseResume = document.getElementById('btn-pause-resume');
const btnPauseCopy = document.getElementById('btn-pause-copy');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseExit = document.getElementById('btn-pause-exit');

const onlineModal = document.getElementById('online-modal');
const onlineConnDot = document.getElementById('online-conn-dot');
const onlineConnText = document.getElementById('online-conn-text');
const btnOnlineRetry = document.getElementById('btn-online-retry');
const btnOnlineFallbackPve = document.getElementById('btn-online-fallback-pve');
const onlineErrorEl = document.getElementById('online-error');
const inputCreatePassword = document.getElementById('input-create-password');
const btnCreateRoom = document.getElementById('btn-create-room');
const createdRoomBox = document.getElementById('created-room-box');
const roomCodeDisplay = document.getElementById('room-code-display');
const btnCopyCode = document.getElementById('btn-copy-code');
const btnCopyInvite = document.getElementById('btn-copy-invite');
const btnCancelWait = document.getElementById('btn-cancel-wait');
const roomWaitText = document.getElementById('room-wait-text');
const inputRoomCode = document.getElementById('input-room-code');
const inputJoinPassword = document.getElementById('input-join-password');
const btnJoinRoom = document.getElementById('btn-join-room');
const btnOnlineCancel = document.getElementById('btn-online-cancel');

const camCurrentLabel = document.getElementById('cam-current-label');
const btnRotLeft = document.getElementById('btn-rot-left');
const btnRotRight = document.getElementById('btn-rot-right');
const btnCamReset = document.getElementById('btn-cam-reset');
const btnCopyPgn = document.getElementById('btn-copy-pgn');
const btnExportPgn = document.getElementById('btn-export-pgn');
const mobCopyPgn = document.getElementById('mob-copy-pgn');
const btnClockInfo = document.getElementById('btn-clock-info');
const selectionReadoutEl = document.getElementById('selection-readout');
const restartModal = document.getElementById('restart-modal');
const btnRestartCopy = document.getElementById('btn-restart-copy');
const btnRestartCancel = document.getElementById('btn-restart-cancel');
const btnRestartConfirm = document.getElementById('btn-restart-confirm');
const btnGameoverCopy = document.getElementById('btn-gameover-copy');
const ariaAnnouncer = document.getElementById('aria-announcer');

const statusPill = document.getElementById('status-pill');
const turnDot = document.getElementById('turn-dot');
const statusText = document.getElementById('status-text');
const clockWEl = document.getElementById('clock-w');
const clockBEl = document.getElementById('clock-b');

const pveCtrlRow = document.getElementById('pve-ctrl-row');
const pveSideSelect = document.getElementById('pve-side-select');
const difficultySelect = document.getElementById('difficulty-select');
const qualitySelect = document.getElementById('quality-select');

function closeAllCustomSelects(exceptEl = null) {
  document.querySelectorAll('.custom-select').forEach((sel) => {
    if (sel !== exceptEl) {
      sel.classList.remove('open');
      sel.querySelector('.cselect-menu')?.classList.add('hidden');
    }
  });
}

function setCustomSelectValue(el, val) {
  el.dataset.value = val;
  const triggerSpan = el.querySelector('.cselect-trigger span');
  el.querySelectorAll('.cselect-opt').forEach((opt) => {
    const isMatch = opt.dataset.val === val;
    opt.classList.toggle('active', isMatch);
    if (isMatch && triggerSpan) triggerSpan.textContent = opt.textContent;
  });
}

function bindCustomSelect(el, onChange) {
  const trigger = el.querySelector('.cselect-trigger');
  const menu = el.querySelector('.cselect-menu');
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !menu.classList.contains('hidden');
    closeAllCustomSelects(el);
    menu.classList.toggle('hidden', isOpen);
    el.classList.toggle('open', !isOpen);
  });
  el.querySelectorAll('.cselect-opt').forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = opt.dataset.val;
      setCustomSelectValue(el, val);
      menu.classList.add('hidden');
      el.classList.remove('open');
      onChange(val);
    });
  });
}

document.addEventListener('click', () => closeAllCustomSelects(null));
const btnMenu = document.getElementById('btn-menu');
const btnAmbience = document.getElementById('btn-ambience');
const btnSound = document.getElementById('btn-sound');
const btnCinematic = document.getElementById('btn-cinematic');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');

const onlineControlsEl = document.getElementById('online-controls');
const emotePanelEl = document.getElementById('emote-panel');
const btnDrawOffer = document.getElementById('btn-draw-offer');
const btnResign = document.getElementById('btn-resign');
const drawOfferBar = document.getElementById('draw-offer-bar');
const btnDrawAccept = document.getElementById('btn-draw-accept');
const btnDrawDecline = document.getElementById('btn-draw-decline');

const capturedByWhiteEl = document.getElementById('captured-by-white');
const capturedByBlackEl = document.getElementById('captured-by-black');
const matWhiteEl = document.getElementById('mat-white');
const matBlackEl = document.getElementById('mat-black');
const moveListEl = document.getElementById('move-list');

// Mobile dock & drawer elements
const mobMenuBtn = document.getElementById('mob-menu');
const mobCamBtn = document.getElementById('mob-cam');
const mobCinematicBtn = document.getElementById('mob-cinematic');
const mobHistoryBtn = document.getElementById('mob-history');
const mobUndoBtn = document.getElementById('mob-undo');
const mobRestartBtn = document.getElementById('mob-restart');
const mobDrawer = document.getElementById('mobile-drawer');
const mobDrawerClose = document.getElementById('mob-drawer-close');
const mobCapWhiteEl = document.getElementById('mob-cap-white');
const mobCapBlackEl = document.getElementById('mob-cap-black');
const mobMatWhiteEl = document.getElementById('mob-mat-white');
const mobMatBlackEl = document.getElementById('mob-mat-black');
const mobMoveListEl = document.getElementById('mob-move-list');

const deltaTurnNumEl = document.getElementById('delta-turn-num');
const deltaPlyNumEl = document.getElementById('delta-ply-num');
const deltaSideBadgeEl = document.getElementById('delta-side-badge');
const voiceToastEl = document.getElementById('voice-toast');
const voiceUnitEl = document.getElementById('voice-unit');
const voiceQuoteEl = document.getElementById('voice-quote');

const promoModal = document.getElementById('promotion-modal');
const gameoverModal = document.getElementById('gameover-modal');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverDesc = document.getElementById('gameover-desc');
const gameoverMeta = document.getElementById('gameover-meta');
const btnGameoverShare = document.getElementById('btn-gameover-share');
const btnGameoverReview = document.getElementById('btn-gameover-review');
const btnGameoverRestart = document.getElementById('btn-gameover-restart');
const btnGameoverMenu = document.getElementById('btn-gameover-menu');

function checkWebGLSupport() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

if (loadingBarFill) loadingBarFill.style.width = '45%';

if (!checkWebGLSupport()) {
  if (loadingOverlay) loadingOverlay.classList.add('hidden');
  if (webglError) webglError.classList.remove('hidden');
  throw new Error('WebGL not supported');
}

let scene;
try {
  scene = new ChessScene(container, handleSquareClick, handleSquareHover);
} catch (err) {
  if (loadingOverlay) loadingOverlay.classList.add('hidden');
  if (webglError) webglError.classList.remove('hidden');
  throw err;
}
if (loadingBarFill) loadingBarFill.style.width = '80%';

function squareCoordLabel(sq) {
  return `${FILES[sq.col].toUpperCase()}${8 - sq.row}`;
}

function updateSelectionReadout(hoveredSq = null) {
  if (!selectedSquare) {
    if (hoveredSq) {
      const p = engine.getPiece(hoveredSq.row, hoveredSq.col);
      if (p) {
        const side = p.color === 'w' ? '白方' : '黑方';
        selectionReadoutEl.textContent = `${side}${PIECE_NAMES_ZH[p.type]} (${squareCoordLabel(hoveredSq)})`;
        selectionReadoutEl.classList.remove('hidden');
        return;
      }
    }
    selectionReadoutEl.classList.add('hidden');
    return;
  }

  const selPiece = engine.getPiece(selectedSquare.row, selectedSquare.col);
  if (!selPiece) {
    selectionReadoutEl.classList.add('hidden');
    return;
  }
  const sideName = selPiece.color === 'w' ? '白方' : '黑方';
  const base = `已选：${sideName}${PIECE_NAMES_ZH[selPiece.type]} (${squareCoordLabel(selectedSquare)})`;

  if (hoveredSq && (hoveredSq.row !== selectedSquare.row || hoveredSq.col !== selectedSquare.col)) {
    const destCoord = squareCoordLabel(hoveredSq);
    const match = legalMovesForSelected.find((m) => m.to.row === hoveredSq.row && m.to.col === hoveredSq.col);
    if (match) {
      if (match.captured) {
        const capSide = match.captured.color === 'w' ? '白方' : '黑方';
        selectionReadoutEl.textContent = `${base} → ${destCoord}（可吃${capSide}${PIECE_NAMES_ZH[match.captured.type]}）`;
      } else {
        selectionReadoutEl.textContent = `${base} → ${destCoord}（可走）`;
      }
    } else {
      selectionReadoutEl.textContent = `${base} → ${destCoord}（超出范围）`;
    }
  } else {
    const uniqueTargets = new Set(legalMovesForSelected.map((m) => `${m.to.row},${m.to.col}`)).size;
    selectionReadoutEl.textContent = `${base} · 可走 ${uniqueTargets} 格`;
  }
  selectionReadoutEl.classList.remove('hidden');
}

function handleSquareHover(sq) {
  if (!inActiveMatch || isAnimatingMove) {
    selectionReadoutEl.classList.add('hidden');
    return;
  }
  updateSelectionReadout(sq);
}

// Auto-select balanced quality on mobile devices for smooth 60fps
if (window.innerWidth <= 820) {
  setCustomSelectValue(qualitySelect, 'medium');
  scene.setQuality('medium');
}

let voiceToastTimer = null;
function showBannerToast(label, text) {
  voiceUnitEl.textContent = label;
  voiceQuoteEl.textContent = text;
  voiceToastEl.classList.remove('hidden');
  if (voiceToastTimer) clearTimeout(voiceToastTimer);
  voiceToastTimer = setTimeout(() => {
    voiceToastEl.classList.add('hidden');
  }, 2600);
}

unitVoices.onSubtitle = (unitLabel, text) => {
  showBannerToast(unitLabel, `"${text}"`);
};

function showOnlineError(msg) {
  if (!msg) {
    onlineErrorEl.classList.add('hidden');
    onlineErrorEl.textContent = '';
  } else {
    onlineErrorEl.textContent = msg;
    onlineErrorEl.classList.remove('hidden');
  }
}

const onlineClient = new OnlineClient({
  onMessage: (msg) => handleOnlineMessage(msg),
  onClose: () => {
    if (gameMode === 'online') {
      opponentOnline = false;
      if (modeSubtitle) modeSubtitle.textContent = `联机已断开 · 房间 ${onlineRoomCode || ''}`;
      statusText.textContent = '与联机服务器断开连接';
    }
  },
});

function showGameHUD(visible) {
  gameHuds.forEach((el) => el.classList.toggle('hidden', !visible));
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function updateClockUI() {
  clockWEl.textContent = `白 ${formatClock(clockSec.w)}`;
  clockBEl.textContent = `黑 ${formatClock(clockSec.b)}`;
  clockWEl.classList.toggle('active', inActiveMatch && !matchForceOver && engine.turn === 'w');
  clockBEl.classList.toggle('active', inActiveMatch && !matchForceOver && engine.turn === 'b');
  clockWEl.classList.toggle('low', clockSec.w < 60);
  clockBEl.classList.toggle('low', clockSec.b < 60);
}

function startClock() {
  stopClock();
  let lastTickMs = Date.now();
  clockTimer = setInterval(() => {
    const now = Date.now();
    const dtSec = Math.min((now - lastTickMs) / 1000, 1.5);
    lastTickMs = now;

    // Pause clock cleanly during piece/kill animations, tab hidden, or online disconnect
    if (!inActiveMatch || matchForceOver || isAnimatingMove || document.hidden) return;
    if (engine.getGameStatus().over) return;
    if (gameMode === 'online' && !opponentOnline && onlineSide !== 's') return;

    clockSec[engine.turn] = Math.max(0, clockSec[engine.turn] - dtSec);
    updateClockUI();

    if (clockSec[engine.turn] <= 0) {
      matchForceOver = true;
      const winner = engine.turn === 'w' ? 'b' : 'w';
      showGameOver({
        winner,
        message: engine.turn === 'w' ? '白方超时，黑方获胜！' : '黑方超时，白方获胜！',
      });
    }
  }, 250);
}

function stopClock() {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
}

function updateOnlineSubtitle() {
  const roleLabel = onlineSide === 'w' ? '我方执白' : onlineSide === 'b' ? '我方执黑' : '👁 观战模式';
  const specStr = spectatorCount > 0 ? ` · 观众 ${spectatorCount}` : '';
  if (modeSubtitle) modeSubtitle.textContent = `联机房间 ${onlineRoomCode} · ${roleLabel}${specStr}`;
}

function replayMovesOnEngine(moves = []) {
  engine.reset();
  for (const m of moves) {
    const legal = engine.getLegalMovesForSquare(m.from.row, m.from.col);
    const match = legal.find(
      (cand) =>
        cand.to.row === m.to.row &&
        cand.to.col === m.to.col &&
        (cand.promotion || null) === (m.promotion || null)
    );
    if (match) engine.makeMove(match);
  }
  scene.syncBoard(engine, false);
  updateUI();
}

const CAM_LABELS = {
  white: { full: '白方视角', short: '白方' },
  black: { full: '黑方视角', short: '黑方' },
  showcase: { full: '立体斜视', short: '斜视' },
  top: { full: '俯视视角', short: '俯视' },
};

function setActiveCamButton(cam, announce = false) {
  document.querySelectorAll('[data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === cam);
  });
  const info = CAM_LABELS[cam] || CAM_LABELS.white;
  if (camCurrentLabel) camCurrentLabel.textContent = info.short;
  if (mobCamBtn) mobCamBtn.textContent = info.full;
  if (announce) {
    showBannerToast('视角切换', `已切换至${info.full}`);
  }
}

function getDefaultCameraPreset() {
  if (gameMode === 'online' && onlineSide === 'b') return 'black';
  if (gameMode === 'pve' && pvePlayerSide === 'b') return 'black';
  return 'white';
}

function buildPgnText() {
  if (engine.history.length === 0) return '';
  const parts = [];
  for (let i = 0; i < engine.history.length; i += 2) {
    const num = Math.floor(i / 2) + 1;
    const wMove = engine.history[i]?.notation || '';
    const bMove = engine.history[i + 1]?.notation || '';
    parts.push(`${num}. ${wMove}${bMove ? ' ' + bMove : ''}`);
  }
  return parts.join(' ');
}

async function copyMoveHistory() {
  const pgn = buildPgnText();
  if (!pgn) {
    showBannerToast('棋谱', '当前尚未走棋，暂无可复制棋谱');
    return;
  }
  try {
    await navigator.clipboard.writeText(pgn);
    showBannerToast('棋谱已复制', pgn.length > 44 ? pgn.slice(0, 44) + '...' : pgn);
  } catch {
    window.prompt('复制以下标准棋谱：', pgn);
  }
}

async function checkOnlineServerStatus() {
  onlineConnDot.className = 'conn-dot';
  onlineConnText.textContent = '正在检测联机服务...';
  btnCreateRoom.disabled = true;
  btnJoinRoom.disabled = true;
  showOnlineError('');
  try {
    await onlineClient.connect();
    onlineConnDot.className = 'conn-dot online';
    onlineConnText.textContent = '联机服务在线，可创建或加入房间';
    btnCreateRoom.disabled = false;
    btnJoinRoom.disabled = false;
  } catch {
    onlineConnDot.className = 'conn-dot offline';
    onlineConnText.textContent = '未连接到联机服务（本地开发请运行 npm run server）';
    btnCreateRoom.disabled = false;
    btnJoinRoom.disabled = false;
  }
}

function enterGame(mode, side = 'w', initialMoves = null) {
  gameMode = mode;
  onlineSide = side;
  inActiveMatch = true;
  startMenu.classList.add('hidden');
  onlineModal.classList.add('hidden');
  drawOfferBar.classList.add('hidden');
  showGameHUD(true);

  const isPve = mode === 'pve';
  const isOnlinePlayer = mode === 'online' && (side === 'w' || side === 'b');
  if (pveCtrlRow) pveCtrlRow.style.display = isPve ? 'grid' : 'none';
  btnUndo.style.display = mode === 'online' ? 'none' : 'block';
  mobUndoBtn.style.display = mode === 'online' ? 'none' : 'block';
  onlineControlsEl.classList.toggle('hidden', !isOnlinePlayer);
  emotePanelEl.classList.toggle('hidden', mode !== 'online');

  if (modeSubtitle) {
    if (mode === 'pve') {
      modeSubtitle.textContent = `中世纪黑白军团 · 人机对战（${pvePlayerSide === 'w' ? '执白' : '执黑'}）`;
    } else if (mode === 'pvp') {
      modeSubtitle.textContent = '中世纪黑白军团 · 本地双人';
    } else {
      updateOnlineSubtitle();
    }
  }

  scene.setMenuMode(false);
  resetGame();

  if (initialMoves && initialMoves.length > 0) {
    replayMovesOnEngine(initialMoves);
  }

  const targetCam =
    (mode === 'online' && side === 'b') || (mode === 'pve' && pvePlayerSide === 'b')
      ? 'black'
      : 'white';
  scene.setCameraPreset(targetCam);
  setActiveCamButton(targetCam);
}

function returnToStartMenu() {
  inActiveMatch = false;
  stopClock();
  onlineClient.leaveRoom();
  onlineClient.disconnect();
  onlineRoomCode = null;
  opponentOnline = false;
  spectatorCount = 0;
  pendingRemoteMoves = [];

  aiThinking = false;
  isAnimatingMove = false;
  pendingPromotionMoves = null;
  promoModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  onlineModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  restartModal.classList.add('hidden');
  drawOfferBar.classList.add('hidden');
  mobDrawer.classList.add('hidden');
  clearSelection();
  showGameHUD(false);
  startMenu.classList.remove('hidden');
  refreshProfileUI();
  fetchOpsStats();
  engine.reset();
  scene.syncBoard(engine, false);
  scene.setMenuMode(true);

  if (window.location.search.includes('room=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
}

function exportPgnFile() {
  const pgn = buildPgnText();
  if (!pgn) {
    showBannerToast('棋谱', '当前尚未走棋，暂无可导出棋谱');
    return;
  }
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const fullPgn = `[Event "PlayChess 3D"]\n[Site "https://playchess.makeagent.cn"]\n[Date "${dateStr}"]\n[White "White"]\n[Black "Black"]\n\n${pgn}\n`;
  const blob = new Blob([fullPgn], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `playchess-${Date.now()}.pgn`;
  a.click();
  URL.revokeObjectURL(url);
  showBannerToast('导出成功', '已下载标准 .pgn 棋谱文件');
}

function clearSelection() {
  selectedSquare = null;
  legalMovesForSelected = [];
  scene.setSelection(null, [], null);
  updateSelectionReadout(null);
}

function handleSquareClick(row, col) {
  if (aiThinking || isAnimatingMove || pendingPromotionMoves || matchForceOver) return;
  const status = engine.getGameStatus();
  if (status.over) return;
  if (gameMode === 'pve' && engine.turn !== pvePlayerSide) return;
  if (gameMode === 'online' && engine.turn !== onlineSide) return; // Spectators & waiting side cannot move

  if (selectedSquare) {
    const matching = legalMovesForSelected.filter((m) => m.to.row === row && m.to.col === col);
    if (matching.length > 0) {
      if (matching.some((m) => m.promotion)) {
        pendingPromotionMoves = matching;
        promoModal.classList.remove('hidden');
        return;
      }
      executeMove(matching[0], true);
      return;
    }
  }

  const piece = engine.getPiece(row, col);
  if (piece && piece.color === engine.turn) {
    if (selectedSquare && selectedSquare.row === row && selectedSquare.col === col) {
      clearSelection();
      return;
    }
    selectedSquare = { row, col };
    legalMovesForSelected = engine.getLegalMovesForSquare(row, col);
    scene.setSelection(selectedSquare, legalMovesForSelected, piece);
    updateSelectionReadout(null);
    chessAudio.playSelect();
    unitVoices.speak('select', piece.type, piece.id);
  } else {
    if (selectedSquare) {
      showBannerToast('提示', `${squareCoordLabel({ row, col })} 超出该棋子移动范围`);
    }
    clearSelection();
  }
}

function drainPendingRemoteMoves() {
  if (isAnimatingMove || pendingRemoteMoves.length === 0) return;
  const next = pendingRemoteMoves.shift();
  const legal = engine.getLegalMovesForSquare(next.from.row, next.from.col);
  const match = legal.find(
    (m) =>
      m.to.row === next.to.row &&
      m.to.col === next.to.col &&
      (m.promotion || null) === (next.promotion || null)
  );
  if (match) executeMove(match, false);
}

function executeMove(move, broadcast = true) {
  clearSelection();
  isAnimatingMove = true;

  const record = engine.makeMove(move);

  const isAiMove = gameMode === 'pve' && record.piece.color !== pvePlayerSide;
  if (record.captured) {
    unitVoices.speak('attack', record.piece.type);
  } else if (!isAiMove) {
    unitVoices.speak('move', record.piece.type);
  }

  if (broadcast && gameMode === 'online') {
    onlineClient.sendMove(move);
  }

  updateUI();

  scene.playMoveSequence(record, engine, () => {
    isAnimatingMove = false;
    if (record.promotion) {
      scene.triggerPromotionEffect(record.to);
    }

    const status = engine.getGameStatus();
    if (status.inCheck) {
      chessAudio.playCheck();
      unitVoices.speak('check', 'k');
    } else if (record.isCastle) {
      chessAudio.playCastle();
    }

    updateUI();

    if (status.over) {
      matchForceOver = true;
      if (status.result === 'checkmate') {
        scene.triggerCheckmateFinale(engine.findKing(engine.turn));
      }
      setTimeout(() => showGameOver(status), status.result === 'checkmate' ? 950 : 120);
      return;
    }

    if (gameMode === 'online' && pendingRemoteMoves.length > 0) {
      drainPendingRemoteMoves();
      return;
    }

    if (gameMode === 'pve' && engine.turn !== pvePlayerSide) {
      scheduleAIMove();
    }
  });
}

function scheduleAIMove() {
  aiThinking = true;
  statusText.textContent = engine.turn === 'b' ? '黑方 AI 思考中...' : '白方 AI 思考中...';

  const reqId = ++aiReqSeq;
  const finishAi = (bestRaw) => {
    if (reqId !== aiReqSeq || gameMode !== 'pve' || engine.turn === pvePlayerSide || matchForceOver) {
      aiThinking = false;
      updateUI();
      return;
    }
    aiThinking = false;
    if (bestRaw) {
      const legal = engine.getLegalMovesForSquare(bestRaw.from.row, bestRaw.from.col);
      const match = legal.find(
        (m) =>
          m.to.row === bestRaw.to.row &&
          m.to.col === bestRaw.to.col &&
          (m.promotion || null) === (bestRaw.promotion || null)
      );
      if (match) {
        executeMove(match, false);
        return;
      }
    }
    updateUI();
  };

  if (aiWorker) {
    const historyMoves = engine.history.map((h) => ({
      from: h.from,
      to: h.to,
      promotion: h.promotion || null,
    }));
    const onMsg = (ev) => {
      if (ev.data?.id !== reqId) return;
      aiWorker.removeEventListener('message', onMsg);
      setTimeout(() => finishAi(ev.data.move), 220);
    };
    aiWorker.addEventListener('message', onMsg);
    aiWorker.postMessage({ id: reqId, historyMoves, difficulty: aiDifficulty });
  } else {
    setTimeout(() => finishAi(getBestMove(engine, aiDifficulty)), 350);
  }
}

function computeMaterialDiff() {
  let wSum = 0;
  let bSum = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = engine.board[r][c];
      if (!p) continue;
      if (p.color === 'w') wSum += MATERIAL_VAL[p.type] || 0;
      else bSum += MATERIAL_VAL[p.type] || 0;
    }
  }
  return wSum - bSum;
}

function updateUI() {
  const status = engine.getGameStatus();
  turnDot.className = `turn-dot ${engine.turn === 'w' ? 'white' : 'black'}`;

  if (gameMode === 'online' && !status.over && !matchForceOver) {
    if (onlineSide === 's') {
      statusText.textContent = engine.turn === 'w' ? '👁 观战中 · 白方回合' : '👁 观战中 · 黑方回合';
    } else if (!opponentOnline) {
      statusText.textContent = '等待对手重新连入...';
    } else if (status.inCheck) {
      statusText.textContent = status.message;
    } else {
      statusText.textContent = engine.turn === onlineSide ? '轮到我方走棋' : '等待对手落子...';
    }
  } else {
    statusText.textContent = status.message;
  }

  statusPill.classList.toggle('in-check', !!status.inCheck);
  if (ariaAnnouncer) ariaAnnouncer.textContent = statusText.textContent;
  updateClockUI();

  // Undo button disabled state when no moves exist or busy
  const canUndo =
    gameMode !== 'online' &&
    engine.history.length > 0 &&
    !aiThinking &&
    !isAnimatingMove;
  btnUndo.disabled = !canUndo;
  mobUndoBtn.disabled = !canUndo;

  // Delta Force Style Tactical Turn Counter (clear Chinese labels + tactical digits)
  const turnNum = engine.fullmoveNumber;
  const plyNum = engine.history.length;
  deltaTurnNumEl.textContent = String(turnNum).padStart(2, '0');
  deltaPlyNumEl.textContent = String(plyNum).padStart(2, '0');
  deltaSideBadgeEl.textContent = engine.turn === 'w' ? '白方行动' : '黑方行动';
  deltaSideBadgeEl.classList.toggle('black', engine.turn === 'b');

  if (turnNum !== lastRenderedTurnNum) {
    lastRenderedTurnNum = turnNum;
    deltaTurnNumEl.classList.remove('tick');
    void deltaTurnNumEl.offsetWidth;
    deltaTurnNumEl.classList.add('tick');
    setTimeout(() => deltaTurnNumEl.classList.remove('tick'), 260);
  }

  // Material advantage & captured pieces (synced to desktop + mobile drawer)
  const diff = computeMaterialDiff();
  const wAdv = diff > 0 ? `+${diff}` : '';
  const bAdv = diff < 0 ? `+${-diff}` : '';
  matWhiteEl.textContent = wAdv;
  matBlackEl.textContent = bAdv;
  mobMatWhiteEl.textContent = wAdv;
  mobMatBlackEl.textContent = bAdv;

  const capWHtml = engine.captured.w
    .map((p) => `<span class="cap-piece b">${UNICODE_PIECES[p.type]}</span>`)
    .join('');
  const capBHtml = engine.captured.b
    .map((p) => `<span class="cap-piece w">${UNICODE_PIECES[p.type]}</span>`)
    .join('');
  capturedByWhiteEl.innerHTML = capWHtml;
  capturedByBlackEl.innerHTML = capBHtml;
  mobCapWhiteEl.innerHTML = capWHtml;
  mobCapBlackEl.innerHTML = capBHtml;

  let historyHtml;
  if (engine.history.length === 0) {
    historyHtml = '<div class="empty-history">尚未走棋，点击白方棋子开始对局</div>';
  } else {
    const lastIdx = engine.history.length - 1;
    const rows = [];
    for (let i = 0; i < engine.history.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = engine.history[i]?.notation || '';
      const bMove = engine.history[i + 1]?.notation || '';
      const wCls = i === lastIdx ? 'white-move move-latest' : 'white-move';
      const bCls = i + 1 === lastIdx ? 'black-move move-latest' : 'black-move';
      rows.push(
        `<div class="move-row"><span class="num">${num}.</span><span class="${wCls}">${wMove}</span><span class="${bCls}">${bMove}</span></div>`
      );
    }
    historyHtml = rows.join('');
  }
  moveListEl.innerHTML = historyHtml;
  moveListEl.scrollTop = moveListEl.scrollHeight;
  mobMoveListEl.innerHTML = historyHtml;
  mobMoveListEl.scrollTop = mobMoveListEl.scrollHeight;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function refreshProfileUI() {
  const nick = profileStore.getNickname();
  const s = profileStore.getStats();
  if (startNicknameEl) startNicknameEl.textContent = nick;
  if (startStatsMiniEl) startStatsMiniEl.textContent = `${s.total} 场 · 胜率 ${s.winRate}%`;
  if (inputNickname) inputNickname.value = nick;
  if (statTotalEl) statTotalEl.textContent = String(s.total);
  if (statWinrateEl) statWinrateEl.textContent = `${s.winRate}%`;
  if (statStreakEl) statStreakEl.textContent = String(s.streak);
  if (statBestEl) statBestEl.textContent = String(s.bestStreak);

  if (recentMatchesListEl) {
    const list = profileStore.getRecentMatches();
    if (list.length === 0) {
      recentMatchesListEl.innerHTML = '<div class="empty-history">暂无已完成对局</div>';
    } else {
      recentMatchesListEl.innerHTML = list
        .map((m, idx) => {
          const tagCls = m.outcome === 'win' ? 'win' : m.outcome === 'loss' ? 'loss' : 'draw';
          const tagText = m.outcome === 'win' ? '胜' : m.outcome === 'loss' ? '负' : '和';
          const copyBtn = m.pgn
            ? `<button type="button" class="mini-link-btn recent-copy-btn" data-idx="${idx}">复制棋谱</button>`
            : '';
          return `<div class="recent-item"><span class="recent-tag ${tagCls}">${tagText}</span><div class="recent-info"><b>${escapeHtml(m.mode)} · ${m.movesCount}步</b><span>${escapeHtml(m.time)} · ${escapeHtml(m.reason)}</span></div>${copyBtn}</div>`;
        })
        .join('');
    }
  }
}

function showGameOver(status) {
  const durationSec = Math.max(1, Math.round((Date.now() - matchStartMs) / 1000));
  const movesCount = engine.history.length;

  gameoverTitle.textContent = status.winner === 'w' ? '白方获胜' : status.winner === 'b' ? '黑方获胜' : '和棋';
  gameoverDesc.textContent = status.message;

  if (!matchRecorded && !(gameMode === 'online' && onlineSide === 's')) {
    matchRecorded = true;
    let outcome = 'draw';
    if (status.winner) {
      if (gameMode === 'pve') outcome = status.winner === pvePlayerSide ? 'win' : 'loss';
      else if (gameMode === 'online') outcome = status.winner === onlineSide ? 'win' : 'loss';
      else outcome = 'win';
    }
    profileStore.recordMatch({
      mode: gameMode,
      outcome,
      reason: status.message,
      movesCount,
      durationSec,
      pgn: buildPgnText(),
    });
    refreshProfileUI();

    // Report finished match to server leaderboard (best-effort)
    const updatedStats = profileStore.getStats();
    fetch('/api/report-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: profileStore.getNickname(),
        outcome,
        mode: gameMode,
        bestStreak: updatedStats.bestStreak,
      }),
    }).catch(() => {});
  }

  const stats = profileStore.getStats();
  if (gameoverMeta) {
    gameoverMeta.textContent = `共 ${movesCount} 步 · 用时 ${formatClock(durationSec)} · 当前连胜 ${stats.streak}`;
  }
  gameoverModal.classList.remove('hidden');
}

function resetGame() {
  aiReqSeq++;
  aiThinking = false;
  isAnimatingMove = false;
  matchForceOver = false;
  matchRecorded = false;
  matchStartMs = Date.now();
  pendingPromotionMoves = null;
  pendingRemoteMoves = [];
  lastRenderedTurnNum = 1;
  clockSec = { w: 600, b: 600 };
  promoModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  pauseModal.classList.add('hidden');
  drawOfferBar.classList.add('hidden');
  clearSelection();
  engine.reset();
  scene.checkmateAnim = null;
  scene.syncBoard(engine, false);
  updateUI();
  if (inActiveMatch) startClock();

  // If playing Black in PvE mode, White AI opens immediately!
  if (inActiveMatch && gameMode === 'pve' && pvePlayerSide === 'b') {
    scheduleAIMove();
  }
}

// ================= WEBSOCKET ONLINE MESSAGE HANDLER =================
function handleOnlineMessage(msg) {
  if (msg.type === 'error') {
    showOnlineError(msg.message);
    return;
  }

  if (msg.type === 'room_created') {
    showOnlineError('');
    onlineRoomCode = msg.code;
    onlineSide = 'w';
    roomCodeDisplay.textContent = msg.code;
    roomWaitText.textContent = '已连接服务器，等待黑方好友加入...';
    createdRoomBox.classList.remove('hidden');
    return;
  }

  if (msg.type === 'room_joined') {
    showOnlineError('');
    onlineRoomCode = msg.code;
    onlineSide = msg.side;
    spectatorCount = msg.spectators || 0;
    if (msg.bothReady) opponentOnline = true;
    return;
  }

  if (msg.type === 'game_start') {
    showOnlineError('');
    onlineRoomCode = msg.code;
    onlineSide = msg.side;
    spectatorCount = msg.spectators || 0;
    opponentOnline = true;
    if (gameMode !== 'online' || !startMenu.classList.contains('hidden') || !onlineModal.classList.contains('hidden')) {
      enterGame('online', msg.side, msg.moves || []);
    } else {
      updateOnlineSubtitle();
      updateUI();
    }
    return;
  }

  if (msg.type === 'spectator_count') {
    spectatorCount = msg.count || 0;
    if (gameMode === 'online') updateOnlineSubtitle();
    return;
  }

  if (msg.type === 'move') {
    if (gameMode !== 'online') return;
    if (isAnimatingMove) {
      pendingRemoteMoves.push(msg);
      return;
    }
    const legal = engine.getLegalMovesForSquare(msg.from.row, msg.from.col);
    const match = legal.find(
      (m) =>
        m.to.row === msg.to.row &&
        m.to.col === msg.to.col &&
        (m.promotion || null) === (msg.promotion || null)
    );
    if (match) executeMove(match, false);
    return;
  }

  if (msg.type === 'restart') {
    if (gameMode === 'online') resetGame();
    return;
  }

  if (msg.type === 'resign') {
    if (gameMode === 'online') {
      matchForceOver = true;
      const winner = msg.by === 'w' ? 'b' : 'w';
      showGameOver({ winner, message: msg.by === 'w' ? '白方认输，黑方获胜！' : '黑方认输，白方获胜！' });
    }
    return;
  }

  if (msg.type === 'draw_offer') {
    if (gameMode === 'online' && onlineSide !== 's') {
      drawOfferBar.classList.remove('hidden');
    }
    return;
  }

  if (msg.type === 'draw_accept') {
    if (gameMode === 'online') {
      matchForceOver = true;
      drawOfferBar.classList.add('hidden');
      showGameOver({ winner: null, message: '双方协议和棋！' });
    }
    return;
  }

  if (msg.type === 'draw_decline') {
    showBannerToast('ONLINE', '对手拒绝了和棋请求，继续战斗！');
    return;
  }

  if (msg.type === 'emote') {
    const who = msg.by === 'w' ? 'WHITE' : msg.by === 'b' ? 'BLACK' : 'SPECTATOR';
    showBannerToast(who, msg.text);
    return;
  }

  if (msg.type === 'opponent_disconnected') {
    opponentOnline = false;
    if (gameMode === 'online') updateUI();
  }
}

// Start Menu Button Handlers (with distinct hover tick & click confirm SFX)
document.querySelectorAll('#start-menu .menu-option').forEach((btn) => {
  btn.addEventListener('mouseenter', () => chessAudio.playMenuHover());
  btn.addEventListener('click', () => chessAudio.playMenuClick());
});

document.getElementById('menu-pve').addEventListener('click', () => enterGame('pve'));
document.getElementById('menu-pvp').addEventListener('click', () => enterGame('pvp'));
document.getElementById('menu-online').addEventListener('click', () => {
  showOnlineError('');
  createdRoomBox.classList.add('hidden');
  inputRoomCode.value = '';
  if (inputCreatePassword) inputCreatePassword.value = '';
  if (inputJoinPassword) inputJoinPassword.value = '';
  onlineModal.classList.remove('hidden');
  checkOnlineServerStatus();
});

btnOnlineRetry.addEventListener('click', checkOnlineServerStatus);
btnOnlineFallbackPve.addEventListener('click', () => {
  onlineClient.disconnect();
  enterGame('pve');
});

btnCreateRoom.addEventListener('click', async () => {
  showOnlineError('');
  btnCreateRoom.disabled = true;
  try {
    const pw = inputCreatePassword ? inputCreatePassword.value.trim() : '';
    await onlineClient.createRoom(pw);
  } catch (err) {
    showOnlineError(err.message || '创建房间失败');
  } finally {
    btnCreateRoom.disabled = false;
  }
});

btnCopyCode.addEventListener('click', async () => {
  if (!onlineRoomCode) return;
  try {
    await navigator.clipboard.writeText(onlineRoomCode);
    btnCopyCode.textContent = '✓ 已复制';
    setTimeout(() => { btnCopyCode.textContent = '复制房间号'; }, 1800);
  } catch {
    window.prompt('复制以下房间号：', onlineRoomCode);
  }
});

btnCancelWait.addEventListener('click', () => {
  onlineClient.leaveRoom();
  createdRoomBox.classList.add('hidden');
  onlineRoomCode = null;
});

inputRoomCode.addEventListener('input', () => {
  inputRoomCode.value = inputRoomCode.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
});

btnClockInfo.addEventListener('click', () => {
  showBannerToast('棋钟规则', '10分钟快棋 · 时间归零判负 · 联机断线自动暂停计时');
});

btnCopyInvite.addEventListener('click', async () => {
  if (!onlineRoomCode) return;
  const inviteUrl = `${window.location.origin}/?room=${onlineRoomCode}`;
  try {
    await navigator.clipboard.writeText(inviteUrl);
    btnCopyInvite.textContent = '✓ 已复制邀请链接！';
    setTimeout(() => {
      btnCopyInvite.textContent = '📋 复制邀请链接';
    }, 2000);
  } catch {
    window.prompt('复制以下链接发送给好友：', inviteUrl);
  }
});

btnJoinRoom.addEventListener('click', async () => {
  const code = inputRoomCode.value.trim().toUpperCase();
  if (!code) {
    showOnlineError('请输入好友的房间号');
    return;
  }
  showOnlineError('');
  btnJoinRoom.disabled = true;
  try {
    const pw = inputJoinPassword ? inputJoinPassword.value.trim() : '';
    await onlineClient.joinRoom(code, pw);
  } catch (err) {
    showOnlineError(err.message || '加入房间失败');
  } finally {
    btnJoinRoom.disabled = false;
  }
});

btnOnlineCancel.addEventListener('click', () => {
  onlineClient.leaveRoom();
  onlineClient.disconnect();
  onlineModal.classList.add('hidden');
});

// In-Game Controls
document.querySelectorAll('.promo-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!pendingPromotionMoves) return;
    const choice = btn.dataset.promo;
    const move = pendingPromotionMoves.find((m) => m.promotion === choice) || pendingPromotionMoves[0];
    pendingPromotionMoves = null;
    promoModal.classList.add('hidden');
    executeMove(move, true);
  });
});

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setActiveCamButton(btn.dataset.cam, true);
    scene.setCameraPreset(btn.dataset.cam);
  });
});

btnRotLeft.addEventListener('click', () => {
  scene.rotateCameraBy(Math.PI / 4);
  if (camCurrentLabel) camCurrentLabel.textContent = '自由';
});
btnRotRight.addEventListener('click', () => {
  scene.rotateCameraBy(-Math.PI / 4);
  if (camCurrentLabel) camCurrentLabel.textContent = '自由';
});

btnCamReset.addEventListener('click', () => {
  const def = getDefaultCameraPreset();
  setActiveCamButton(def, true);
  scene.setCameraPreset(def);
});

bindCustomSelect(pveSideSelect, (val) => {
  pvePlayerSide = val;
  if (gameMode === 'pve') {
    if (modeSubtitle) modeSubtitle.textContent = `中世纪黑白军团 · 人机对战（${pvePlayerSide === 'w' ? '执白' : '执黑'}）`;
    const cam = pvePlayerSide === 'b' ? 'black' : 'white';
    scene.setCameraPreset(cam);
    setActiveCamButton(cam);
    resetGame();
  }
});

bindCustomSelect(difficultySelect, (val) => {
  aiDifficulty = val;
});

bindCustomSelect(qualitySelect, (val) => {
  scene.setQuality(val);
});

const openPauseMenu = () => {
  if (pauseDesc) {
    if (engine.history.length > 0 && !matchForceOver && !engine.getGameStatus().over) {
      pauseDesc.textContent = '当前对局正在进行中，离开后进度将不会保留，建议先复制棋谱。';
    } else {
      pauseDesc.textContent = '你可以随时继续当前对局，或返回主菜单切换游戏模式。';
    }
  }
  pauseModal.classList.remove('hidden');
};
btnMenu.addEventListener('click', openPauseMenu);
if (mobMenuBtn) mobMenuBtn.addEventListener('click', openPauseMenu);

btnPauseResume?.addEventListener('click', () => pauseModal.classList.add('hidden'));
btnPauseCopy?.addEventListener('click', copyMoveHistory);
btnPauseRestart?.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  handleRestartClick();
});
btnPauseExit?.addEventListener('click', () => {
  pauseModal.classList.add('hidden');
  returnToStartMenu();
});

// Operations Monitoring & Leaderboard Dashboard
const presenceSessionId =
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `s_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

function sendPresenceHeartbeat() {
  fetch('/api/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId: presenceSessionId }),
    keepalive: true,
  }).catch(() => {});
}

let presenceTick = 0;
setInterval(() => {
  if (document.hidden) return;
  presenceTick++;
  if (!inActiveMatch) {
    // Auto-refresh home page live pill every 5s (also keeps presence heartbeat alive via ?sid=)
    if (opsModal.classList.contains('hidden')) fetchOpsStats();
  } else if (presenceTick % 4 === 0) {
    // Keep presence alive every 20s while in an active match
    sendPresenceHeartbeat();
  }
}, 5000);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (!inActiveMatch) fetchOpsStats();
    else sendPresenceHeartbeat();
  }
});

window.addEventListener('pagehide', () => {
  try {
    navigator.sendBeacon('/api/leave', JSON.stringify({ sessionId: presenceSessionId }));
  } catch {}
});

let opsRankTab = 'wins'; // 'wins' | 'streak'
let lastOpsData = null;
let opsPollTimer = null;

function formatUptime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}天${h}时`;
  if (h > 0) return `${h}时${m}分`;
  if (m > 0) return `${m}分${s % 60}秒`;
  return `${s}秒`;
}

function renderOpsLeaderboard() {
  if (!opsLeaderboardList) return;
  const myNick = profileStore.getNickname();
  const list = lastOpsData
    ? (opsRankTab === 'streak' ? lastOpsData.streakLeaderboard : lastOpsData.leaderboard) || []
    : [];

  if (list.length === 0) {
    opsLeaderboardList.innerHTML =
      '<div class="empty-history">暂无上榜记录，完成任意一局对弈即可冲上全服榜单！</div>';
    return;
  }

  const medals = ['🥇', '🥈', '🥉'];
  opsLeaderboardList.innerHTML = list
    .map((p, i) => {
      const medal = medals[i] || `#${i + 1}`;
      const isMe = p.nickname === myNick;
      const rightVal = opsRankTab === 'streak' ? `连胜 ${p.bestStreak}` : `胜率 ${p.winRate}%`;
      return `<div class="ops-rank-row${isMe ? ' is-me' : ''}"><span class="ops-rank-medal">${medal}</span><span class="ops-rank-name">${escapeHtml(p.nickname)}${isMe ? ' (我)' : ''}</span><span class="ops-rank-rec">${p.wins}胜 ${p.losses}负 ${p.draws}和</span><span class="ops-rank-badge">${rightVal}</span></div>`;
    })
    .join('');
}

async function fetchOpsStats() {
  try {
    const res = await fetch(`/api/stats?sid=${encodeURIComponent(presenceSessionId)}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data.status !== 'ok') throw new Error('Invalid stats response');
    lastOpsData = data;

    if (startOpsDot) startOpsDot.className = 'conn-dot online';
    if (startOpsMini) startOpsMini.textContent = `在线 ${data.onlineClients} · 房间 ${data.activeRooms}`;
    if (opsLiveDot) opsLiveDot.className = 'conn-dot online';
    if (opsLiveStatus) opsLiveStatus.textContent = '实时在线 · 正常';

    if (opsOnlineEl) opsOnlineEl.textContent = String(data.onlineClients);
    if (opsPeakEl) opsPeakEl.textContent = String(data.peakOnline ?? data.onlineClients);
    if (opsRoomsEl) opsRoomsEl.textContent = String(data.activeRooms);
    if (opsStartedEl) opsStartedEl.textContent = String(data.totalMatchesStarted);
    if (opsCompletedEl) opsCompletedEl.textContent = String(data.totalMatchesCompleted ?? 0);
    if (opsUptimeEl) opsUptimeEl.textContent = formatUptime(data.uptimeSec);
    renderOpsLeaderboard();
  } catch {
    if (startOpsDot) startOpsDot.className = 'conn-dot offline';
    if (startOpsMini) startOpsMini.textContent = '实时榜单 · 点击查看';
    if (opsLiveDot) opsLiveDot.className = 'conn-dot offline';
    if (opsLiveStatus) opsLiveStatus.textContent = '暂未连接服务';
    if (opsOnlineEl) opsOnlineEl.textContent = '-';
    if (opsPeakEl) opsPeakEl.textContent = '-';
    if (opsRoomsEl) opsRoomsEl.textContent = '-';
    if (opsStartedEl) opsStartedEl.textContent = '-';
    if (opsCompletedEl) opsCompletedEl.textContent = '-';
    if (opsUptimeEl) opsUptimeEl.textContent = '-';
    if (opsLeaderboardList && !lastOpsData) {
      opsLeaderboardList.innerHTML = '<div class="empty-history">暂无榜单数据</div>';
    }
  }
}

function openOpsModal() {
  chessAudio.playMenuClick();
  opsModal.classList.remove('hidden');
  fetchOpsStats();
  if (opsPollTimer) clearInterval(opsPollTimer);
  opsPollTimer = setInterval(() => {
    if (!opsModal.classList.contains('hidden')) fetchOpsStats();
  }, 5000);
}

function closeOpsModal() {
  opsModal.classList.add('hidden');
  if (opsPollTimer) {
    clearInterval(opsPollTimer);
    opsPollTimer = null;
  }
}

startOpsBtn?.addEventListener('click', openOpsModal);
btnOpenOps?.addEventListener('click', openOpsModal);
btnOpsClose?.addEventListener('click', closeOpsModal);
btnOpsRefresh?.addEventListener('click', () => {
  fetchOpsStats();
  showBannerToast('运营监控', '已刷新实时运营数据与榜单');
});
tabRankWins?.addEventListener('click', () => {
  opsRankTab = 'wins';
  tabRankWins.classList.add('active');
  tabRankStreak?.classList.remove('active');
  renderOpsLeaderboard();
});
tabRankStreak?.addEventListener('click', () => {
  opsRankTab = 'streak';
  tabRankStreak.classList.add('active');
  tabRankWins?.classList.remove('active');
  renderOpsLeaderboard();
});

// Guest Profile, Tutorial & Legal Modals
startProfileBtn?.addEventListener('click', () => {
  chessAudio.playMenuClick();
  refreshProfileUI();
  profileModal.classList.remove('hidden');
});
btnSaveNick?.addEventListener('click', () => {
  const val = inputNickname?.value.trim();
  if (!val) return;
  profileStore.setNickname(val);
  refreshProfileUI();
  showBannerToast('档案已更新', `欢迎回来，${profileStore.getNickname()}`);
});
btnProfileClose?.addEventListener('click', () => profileModal.classList.add('hidden'));
recentMatchesListEl?.addEventListener('click', async (e) => {
  const btn = e.target.closest('.recent-copy-btn');
  if (!btn) return;
  const idx = Number(btn.dataset.idx);
  const item = profileStore.getRecentMatches()[idx];
  if (!item?.pgn) return;
  try {
    await navigator.clipboard.writeText(item.pgn);
    btn.textContent = '✓ 已复制';
    setTimeout(() => { btn.textContent = '复制棋谱'; }, 1500);
  } catch {
    window.prompt('复制棋谱：', item.pgn);
  }
});

btnOpenTutorial?.addEventListener('click', () => {
  chessAudio.playMenuClick();
  tutorialModal.classList.remove('hidden');
});
btnTutorialClose?.addEventListener('click', () => {
  profileStore.markTutorialSeen();
  tutorialModal.classList.add('hidden');
});
btnOpenLegal?.addEventListener('click', () => {
  chessAudio.playMenuClick();
  legalModal.classList.remove('hidden');
});
btnLegalClose?.addEventListener('click', () => legalModal.classList.add('hidden'));

btnAmbience.addEventListener('click', () => {
  const next = !chessAudio.ambienceEnabled;
  chessAudio.setAmbience(next);
  btnAmbience.classList.toggle('active', next);
});

const ICON_SOUND_ON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const ICON_SOUND_OFF = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

btnSound.addEventListener('click', () => {
  chessAudio.enabled = !chessAudio.enabled;
  unitVoices.enabled = chessAudio.enabled;
  if (!chessAudio.enabled) {
    unitVoices.stop();
    chessAudio.setAmbience(false);
    btnAmbience.classList.remove('active');
  }
  btnSound.innerHTML = chessAudio.enabled ? ICON_SOUND_ON : ICON_SOUND_OFF;
});

// Smart 3-state cinematic camera mode ('combat' default: kills only | 'all' | 'off'), persisted in localStorage
const CINEMATIC_MODES = [
  { id: 'combat', desktop: '特写镜头：仅吃子', mobile: '特写:吃子', desc: '仅在吃子击杀时触发特写（推荐）' },
  { id: 'all', desktop: '特写镜头：全程', mobile: '特写:全程', desc: '每次走子与击杀均触发追踪镜头' },
  { id: 'off', desktop: '特写镜头：关闭', mobile: '特写:关闭', desc: '已关闭自动镜头切换（稳定全局视角）' },
];
let cinematicIdx = Math.max(
  0,
  CINEMATIC_MODES.findIndex((m) => m.id === (localStorage.getItem('playchess_cinematic_mode') || 'combat'))
);
const applyCinematicMode = (announce = false) => {
  const mode = CINEMATIC_MODES[cinematicIdx];
  scene.setCinematicMode(mode.id);
  try { localStorage.setItem('playchess_cinematic_mode', mode.id); } catch {}
  btnCinematic.classList.toggle('active', mode.id !== 'off');
  btnCinematic.textContent = mode.desktop;
  mobCinematicBtn.classList.toggle('active', mode.id !== 'off');
  mobCinematicBtn.textContent = mode.mobile;
  if (announce) showBannerToast('特写镜头', mode.desc);
};
applyCinematicMode(false);
const cycleCinematic = () => {
  cinematicIdx = (cinematicIdx + 1) % CINEMATIC_MODES.length;
  applyCinematicMode(true);
};
btnCinematic.addEventListener('click', cycleCinematic);
mobCinematicBtn.addEventListener('click', cycleCinematic);

// Online Resign, Draw Offer, and Quick Emotes
btnResign.addEventListener('click', () => {
  if (gameMode !== 'online' || matchForceOver || onlineSide === 's') return;
  if (!window.confirm('确定要认输吗？')) return;
  onlineClient.sendResign();
  matchForceOver = true;
  const winner = onlineSide === 'w' ? 'b' : 'w';
  showGameOver({ winner, message: onlineSide === 'w' ? '白方认输，黑方获胜！' : '黑方认输，白方获胜！' });
});

btnDrawOffer.addEventListener('click', () => {
  if (gameMode !== 'online' || matchForceOver || onlineSide === 's') return;
  onlineClient.sendDrawOffer();
  showBannerToast('ONLINE', '已向对手发送和棋请求...');
});

btnDrawAccept.addEventListener('click', () => {
  drawOfferBar.classList.add('hidden');
  onlineClient.sendDrawResponse(true);
  matchForceOver = true;
  showGameOver({ winner: null, message: '双方协议和棋！' });
});

btnDrawDecline.addEventListener('click', () => {
  drawOfferBar.classList.add('hidden');
  onlineClient.sendDrawResponse(false);
});

document.querySelectorAll('.emote-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const txt = btn.dataset.emote;
    onlineClient.sendEmote(txt);
    showBannerToast('ME', txt);
  });
});

// Undo & Restart (shared by desktop & mobile dock)
const handleUndo = () => {
  if (aiThinking || isAnimatingMove || engine.history.length === 0 || gameMode === 'online') return;
  clearSelection();
  matchForceOver = false;
  gameoverModal.classList.add('hidden');
  let undoneCount = 1;
  if (gameMode === 'pve' && engine.turn === pvePlayerSide && engine.history.length >= 2) {
    engine.undo();
    engine.undo();
    undoneCount = 2;
  } else {
    engine.undo();
  }
  scene.syncBoard(engine, false);
  chessAudio.playMove();
  updateUI();
  showBannerToast('悔棋', undoneCount === 2 ? '已撤销上一轮（玩家 + AI）' : '已撤销上一步');
};
btnUndo.addEventListener('click', handleUndo);
mobUndoBtn.addEventListener('click', handleUndo);

const executeConfirmedRestart = () => {
  restartModal.classList.add('hidden');
  if (gameMode === 'online') {
    if (onlineSide === 's') return;
    onlineClient.sendRestart();
  }
  resetGame();
  showBannerToast('新对局', '棋盘已重置，重新开局！');
};

const handleRestartClick = () => {
  if (isAnimatingMove) return;
  if (gameMode === 'online' && onlineSide === 's') return;
  const status = engine.getGameStatus();
  if (engine.history.length > 0 && !status.over && !matchForceOver) {
    restartModal.classList.remove('hidden');
  } else {
    executeConfirmedRestart();
  }
};
btnRestart.addEventListener('click', handleRestartClick);
mobRestartBtn.addEventListener('click', handleRestartClick);
btnRestartConfirm.addEventListener('click', executeConfirmedRestart);
btnRestartCancel.addEventListener('click', () => restartModal.classList.add('hidden'));
btnGameoverRestart.addEventListener('click', executeConfirmedRestart);
btnGameoverReview.addEventListener('click', () => gameoverModal.classList.add('hidden'));
btnGameoverMenu?.addEventListener('click', () => {
  gameoverModal.classList.add('hidden');
  returnToStartMenu();
});
btnGameoverShare?.addEventListener('click', async () => {
  const s = profileStore.getStats();
  const modeLabel = gameMode === 'pve' ? '人机对战' : gameMode === 'online' ? '联机对战' : '本地双人';
  const dur = Math.max(1, Math.round((Date.now() - matchStartMs) / 1000));
  const shareText = [
    '【PlayChess 3D · 中世纪国际象棋战报】',
    `指挥官：${profileStore.getNickname()}`,
    `模式：${modeLabel}｜结果：${gameoverTitle.textContent}（${gameoverDesc.textContent}）`,
    `对局数据：共 ${engine.history.length} 步 · 用时 ${formatClock(dur)} · 胜率 ${s.winRate}% · 连胜 ${s.streak}`,
    '在线来战：https://playchess.makeagent.cn/',
  ].join('\n');
  try {
    await navigator.clipboard.writeText(shareText);
    btnGameoverShare.textContent = '✓ 已复制战报';
    setTimeout(() => { btnGameoverShare.textContent = '分享战绩'; }, 1800);
    showBannerToast('战绩卡片', '已复制战绩分享文案，快发给好友吧！');
  } catch {
    window.prompt('复制以下战绩卡片：', shareText);
  }
});

// Copy & Export PGN handlers
btnCopyPgn.addEventListener('click', copyMoveHistory);
btnExportPgn.addEventListener('click', exportPgnFile);
mobCopyPgn.addEventListener('click', copyMoveHistory);
btnRestartCopy.addEventListener('click', copyMoveHistory);
btnGameoverCopy.addEventListener('click', copyMoveHistory);

// Mobile Dock Camera Cycle & History Drawer
const camOrder = ['white', 'black', 'showcase', 'top'];
let mobCamIdx = 0;
mobCamBtn.addEventListener('click', () => {
  mobCamIdx = (mobCamIdx + 1) % camOrder.length;
  const preset = camOrder[mobCamIdx];
  scene.setCameraPreset(preset);
  setActiveCamButton(preset, true);
});
mobHistoryBtn.addEventListener('click', () => mobDrawer.classList.toggle('hidden'));
mobDrawerClose.addEventListener('click', () => mobDrawer.classList.add('hidden'));

// Keyboard Shortcuts (Esc: deselect/close modal, R: reset camera, U: undo, Q/E/Arrows: rotate camera)
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
  if (e.key === ' ') {
    if (isAnimatingMove) {
      e.preventDefault();
      scene.skipActiveCamera();
    }
  } else if (e.key === 'Escape') {
    const anyModalOpen =
      !pauseModal.classList.contains('hidden') ||
      !restartModal.classList.contains('hidden') ||
      !profileModal.classList.contains('hidden') ||
      !opsModal.classList.contains('hidden') ||
      !tutorialModal.classList.contains('hidden') ||
      !legalModal.classList.contains('hidden') ||
      !mobDrawer.classList.contains('hidden');
    if (anyModalOpen) {
      pauseModal.classList.add('hidden');
      restartModal.classList.add('hidden');
      profileModal.classList.add('hidden');
      closeOpsModal();
      tutorialModal.classList.add('hidden');
      legalModal.classList.add('hidden');
      mobDrawer.classList.add('hidden');
    } else if (selectedSquare) {
      clearSelection();
    } else if (
      inActiveMatch &&
      promoModal.classList.contains('hidden') &&
      gameoverModal.classList.contains('hidden')
    ) {
      openPauseMenu();
    }
  } else if ((e.key === 'r' || e.key === 'R') && inActiveMatch) {
    const def = getDefaultCameraPreset();
    setActiveCamButton(def, true);
    scene.setCameraPreset(def);
  } else if ((e.key === 'u' || e.key === 'U') && inActiveMatch) {
    handleUndo();
  } else if ((e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') && inActiveMatch) {
    scene.rotateCameraBy(Math.PI / 6);
    if (camCurrentLabel) camCurrentLabel.textContent = '自由';
  } else if ((e.key === 'e' || e.key === 'E' || e.key === 'ArrowRight') && inActiveMatch) {
    scene.rotateCameraBy(-Math.PI / 6);
    if (camCurrentLabel) camCurrentLabel.textContent = '自由';
  }
});

// Initial setup
scene.syncBoard(engine, false);
scene.setMenuMode(true);
updateUI();
refreshProfileUI();
fetchOpsStats();

// Finish loading progress bar smoothly
if (loadingBarFill) loadingBarFill.style.width = '100%';
if (loadingOverlay) {
  setTimeout(() => {
    loadingOverlay.classList.add('fade-out');
    setTimeout(() => loadingOverlay.classList.add('hidden'), 380);
  }, 220);
}

// Auto-join if opened via invite link (?room=XXXX)
const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) {
  const cleanCode = urlRoom.trim().toUpperCase();
  if (cleanCode) {
    inputRoomCode.value = cleanCode;
    onlineModal.classList.remove('hidden');
    onlineClient.joinRoom(cleanCode).catch((err) => {
      showOnlineError(err.message || '自动加入房间失败');
    });
  }
} else if (!profileStore.isTutorialSeen()) {
  // Show 30-second quick start tutorial once on first visit
  setTimeout(() => {
    if (!inActiveMatch && onlineModal.classList.contains('hidden')) {
      tutorialModal.classList.remove('hidden');
    }
  }, 680);
}
