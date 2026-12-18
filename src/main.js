import { ChessEngine } from './chess/engine.js';
import { getBestMove } from './chess/ai.js';
import { ChessScene } from './scene/ChessScene.js';
import { chessAudio } from './audio/sound.js';

const UNICODE_PIECES = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const engine = new ChessEngine();

// App state
let gameMode = 'pve'; // 'pve' | 'pvp' | 'online'
let aiDifficulty = 'medium';
let aiThinking = false;
let isAnimatingMove = false;
let selectedSquare = null;
let legalMovesForSelected = [];
let pendingPromotionMoves = null;
let lastRenderedTurnNum = 1;

// Online BroadcastChannel state
let onlineChannel = null;
let onlineSide = 'w'; // 'w' for host, 'b' for guest
let onlineRoomCode = null;

// DOM elements
const container = document.getElementById('canvas-container');
const startMenu = document.getElementById('start-menu');
const gameHuds = document.querySelectorAll('.game-hud');
const modeSubtitle = document.getElementById('mode-subtitle');

const onlineModal = document.getElementById('online-modal');
const btnCreateRoom = document.getElementById('btn-create-room');
const createdRoomBox = document.getElementById('created-room-box');
const roomCodeDisplay = document.getElementById('room-code-display');
const roomWaitText = document.getElementById('room-wait-text');
const inputRoomCode = document.getElementById('input-room-code');
const btnJoinRoom = document.getElementById('btn-join-room');
const btnOnlineCancel = document.getElementById('btn-online-cancel');

const statusPill = document.getElementById('status-pill');
const turnDot = document.getElementById('turn-dot');
const statusText = document.getElementById('status-text');
const difficultySelect = document.getElementById('difficulty-select');
const btnMenu = document.getElementById('btn-menu');
const btnSound = document.getElementById('btn-sound');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');
const capturedByWhiteEl = document.getElementById('captured-by-white');
const capturedByBlackEl = document.getElementById('captured-by-black');
const moveListEl = document.getElementById('move-list');

const deltaTurnNumEl = document.getElementById('delta-turn-num');
const deltaPlyNumEl = document.getElementById('delta-ply-num');
const deltaSideBadgeEl = document.getElementById('delta-side-badge');

const promoModal = document.getElementById('promotion-modal');
const gameoverModal = document.getElementById('gameover-modal');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverDesc = document.getElementById('gameover-desc');
const btnGameoverReview = document.getElementById('btn-gameover-review');
const btnGameoverRestart = document.getElementById('btn-gameover-restart');

const scene = new ChessScene(container, handleSquareClick);

function showGameHUD(visible) {
  gameHuds.forEach((el) => el.classList.toggle('hidden', !visible));
}

function closeOnlineChannel() {
  if (onlineChannel) {
    onlineChannel.close();
    onlineChannel = null;
  }
  onlineRoomCode = null;
}

function enterGame(mode, side = 'w') {
  gameMode = mode;
  onlineSide = side;
  startMenu.classList.add('hidden');
  onlineModal.classList.add('hidden');
  showGameHUD(true);

  difficultySelect.style.display = mode === 'pve' ? 'inline-block' : 'none';
  btnUndo.style.display = mode === 'online' ? 'none' : 'block';

  if (mode === 'pve') {
    modeSubtitle.textContent = '中世纪黑白军团 · 人机对战';
  } else if (mode === 'pvp') {
    modeSubtitle.textContent = '中世纪黑白军团 · 本地双人';
  } else {
    modeSubtitle.textContent = `联机房间 ${onlineRoomCode} · 我方执${onlineSide === 'w' ? '白' : '黑'}`;
  }

  scene.setMenuMode(false);
  resetGame();
  if (mode === 'online' && onlineSide === 'b') {
    scene.setCameraPreset('black');
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === 'black');
    });
  } else {
    scene.setCameraPreset('white');
    document.querySelectorAll('[data-cam]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cam === 'white');
    });
  }
}

function returnToStartMenu() {
  closeOnlineChannel();
  aiThinking = false;
  isAnimatingMove = false;
  pendingPromotionMoves = null;
  promoModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  onlineModal.classList.add('hidden');
  clearSelection();
  showGameHUD(false);
  startMenu.classList.remove('hidden');
  engine.reset();
  scene.syncBoard(engine, false);
  scene.setMenuMode(true);
}

function clearSelection() {
  selectedSquare = null;
  legalMovesForSelected = [];
  scene.setSelection(null, [], null);
}

function handleSquareClick(row, col) {
  if (aiThinking || isAnimatingMove || pendingPromotionMoves) return;
  const status = engine.getGameStatus();
  if (status.over) return;
  if (gameMode === 'pve' && engine.turn === 'b') return;
  if (gameMode === 'online' && engine.turn !== onlineSide) return;

  if (selectedSquare) {
    const matching = legalMovesForSelected.filter(
      (m) => m.to.row === row && m.to.col === col
    );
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
    chessAudio.playSelect();
  } else {
    clearSelection();
  }
}

function executeMove(move, broadcast = true) {
  clearSelection();
  isAnimatingMove = true;

  const record = engine.makeMove(move);

  // Sync move to online opponent if applicable
  if (broadcast && gameMode === 'online' && onlineChannel) {
    onlineChannel.postMessage({
      type: 'move',
      from: move.from,
      to: move.to,
      promotion: move.promotion || null,
    });
  }

  updateUI();

  // Play cinematic walk + sword-pierce kill + dynamic follow-camera sequence!
  scene.playMoveSequence(record, engine, () => {
    isAnimatingMove = false;
    const status = engine.getGameStatus();
    if (status.inCheck) {
      chessAudio.playCheck();
    } else if (record.isCastle) {
      chessAudio.playCastle();
    }

    updateUI();

    if (status.over) {
      showGameOver(status);
      return;
    }

    if (gameMode === 'pve' && engine.turn === 'b') {
      scheduleAIMove();
    }
  });
}

function scheduleAIMove() {
  aiThinking = true;
  statusText.textContent = '黑方 AI 思考中...';
  setTimeout(() => {
    if (gameMode !== 'pve' || engine.turn !== 'b') {
      aiThinking = false;
      updateUI();
      return;
    }
    const best = getBestMove(engine, aiDifficulty);
    aiThinking = false;
    if (best) {
      executeMove(best, false);
    } else {
      updateUI();
    }
  }, 380);
}

function updateUI() {
  const status = engine.getGameStatus();
  turnDot.className = `turn-dot ${engine.turn === 'w' ? 'white' : 'black'}`;
  statusText.textContent = status.message;
  statusPill.classList.toggle('in-check', !!status.inCheck);

  // Delta Force Style Tactical Turn Counter (bottom-right)
  const turnNum = engine.fullmoveNumber;
  const plyNum = engine.history.length;
  deltaTurnNumEl.textContent = String(turnNum).padStart(2, '0');
  deltaPlyNumEl.textContent = String(plyNum).padStart(2, '0');
  deltaSideBadgeEl.textContent = engine.turn === 'w' ? 'WHITE' : 'BLACK';
  deltaSideBadgeEl.classList.toggle('black', engine.turn === 'b');

  if (turnNum !== lastRenderedTurnNum) {
    lastRenderedTurnNum = turnNum;
    deltaTurnNumEl.classList.remove('tick');
    void deltaTurnNumEl.offsetWidth;
    deltaTurnNumEl.classList.add('tick');
    setTimeout(() => deltaTurnNumEl.classList.remove('tick'), 260);
  }

  capturedByWhiteEl.innerHTML = engine.captured.w
    .map((p) => `<span class="cap-piece b">${UNICODE_PIECES[p.type]}</span>`)
    .join('');
  capturedByBlackEl.innerHTML = engine.captured.b
    .map((p) => `<span class="cap-piece w">${UNICODE_PIECES[p.type]}</span>`)
    .join('');

  if (engine.history.length === 0) {
    moveListEl.innerHTML = '<div class="empty-history">尚未走棋</div>';
  } else {
    const rows = [];
    for (let i = 0; i < engine.history.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = engine.history[i]?.notation || '';
      const bMove = engine.history[i + 1]?.notation || '';
      rows.push(
        `<div class="move-row"><span class="num">${num}.</span><span class="white-move">${wMove}</span><span class="black-move">${bMove}</span></div>`
      );
    }
    moveListEl.innerHTML = rows.join('');
    moveListEl.scrollTop = moveListEl.scrollHeight;
  }
}

function showGameOver(status) {
  gameoverTitle.textContent = status.winner === 'w' ? '白方获胜' : status.winner === 'b' ? '黑方获胜' : '和棋';
  gameoverDesc.textContent = status.message;
  gameoverModal.classList.remove('hidden');
}

function resetGame() {
  aiThinking = false;
  isAnimatingMove = false;
  pendingPromotionMoves = null;
  lastRenderedTurnNum = 1;
  promoModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  clearSelection();
  engine.reset();
  scene.syncBoard(engine, false);
  updateUI();
}

// ================= ONLINE ROOM SYNC (BroadcastChannel) =================
function setupOnlineChannel(code, side) {
  closeOnlineChannel();
  onlineRoomCode = code;
  onlineSide = side;
  onlineChannel = new BroadcastChannel(`medieval-chess-room-${code}`);

  onlineChannel.onmessage = (ev) => {
    const msg = ev.data;
    if (!msg) return;
    if (msg.type === 'join' && side === 'w') {
      onlineChannel.postMessage({ type: 'start' });
      enterGame('online', 'w');
    } else if (msg.type === 'start' && side === 'b') {
      enterGame('online', 'b');
    } else if (msg.type === 'move') {
      const legal = engine.getLegalMovesForSquare(msg.from.row, msg.from.col);
      const match = legal.find(
        (m) =>
          m.to.row === msg.to.row &&
          m.to.col === msg.to.col &&
          (m.promotion || null) === (msg.promotion || null)
      );
      if (match) executeMove(match, false);
    } else if (msg.type === 'restart') {
      resetGame();
    }
  };
}

// Start Menu Button Handlers
document.getElementById('menu-pve').addEventListener('click', () => enterGame('pve'));
document.getElementById('menu-pvp').addEventListener('click', () => enterGame('pvp'));
document.getElementById('menu-online').addEventListener('click', () => {
  createdRoomBox.classList.add('hidden');
  inputRoomCode.value = '';
  onlineModal.classList.remove('hidden');
});

btnCreateRoom.addEventListener('click', () => {
  const code = String(Math.floor(1000 + Math.random() * 9000));
  roomCodeDisplay.textContent = code;
  roomWaitText.textContent = '等待黑方在另一标签页输入此房间号加入...';
  createdRoomBox.classList.remove('hidden');
  setupOnlineChannel(code, 'w');
});

btnJoinRoom.addEventListener('click', () => {
  const code = inputRoomCode.value.trim().toUpperCase();
  if (!code) return;
  setupOnlineChannel(code, 'b');
  onlineChannel.postMessage({ type: 'join' });
  // Also allow entering immediately if host is ready
  setTimeout(() => {
    if (gameMode !== 'online' && !onlineModal.classList.contains('hidden')) {
      enterGame('online', 'b');
    }
  }, 500);
});

btnOnlineCancel.addEventListener('click', () => {
  closeOnlineChannel();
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
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene.setCameraPreset(btn.dataset.cam);
  });
});

difficultySelect.addEventListener('change', () => {
  aiDifficulty = difficultySelect.value;
});

btnMenu.addEventListener('click', returnToStartMenu);

btnSound.addEventListener('click', () => {
  chessAudio.enabled = !chessAudio.enabled;
  btnSound.textContent = chessAudio.enabled ? '🔊' : '🔇';
});

btnUndo.addEventListener('click', () => {
  if (aiThinking || isAnimatingMove || engine.history.length === 0) return;
  clearSelection();
  gameoverModal.classList.add('hidden');
  if (gameMode === 'pve' && engine.turn === 'w' && engine.history.length >= 2) {
    engine.undo();
    engine.undo();
  } else {
    engine.undo();
  }
  scene.syncBoard(engine, false);
  chessAudio.playMove();
  updateUI();
});

const handleRestart = () => {
  if (isAnimatingMove) return;
  if (gameMode === 'online' && onlineChannel) {
    onlineChannel.postMessage({ type: 'restart' });
  }
  resetGame();
};

btnRestart.addEventListener('click', handleRestart);
btnGameoverRestart.addEventListener('click', handleRestart);
btnGameoverReview.addEventListener('click', () => gameoverModal.classList.add('hidden'));

// Initial setup — show 3-option start menu over the live orbiting 3D chessboard
scene.syncBoard(engine, false);
scene.setMenuMode(true);
updateUI();
