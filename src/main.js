import { ChessEngine } from './chess/engine.js';
import { getBestMove } from './chess/ai.js';
import { ChessScene } from './scene/ChessScene.js';
import { chessAudio } from './audio/sound.js';
import { unitVoices } from './audio/voices.js';
import { OnlineClient } from './net/online.js';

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

// Online WebSocket state
let onlineSide = 'w';
let onlineRoomCode = null;
let opponentOnline = false;
let pendingRemoteMoves = [];

// DOM elements
const container = document.getElementById('canvas-container');
const startMenu = document.getElementById('start-menu');
const gameHuds = document.querySelectorAll('.game-hud');
const modeSubtitle = document.getElementById('mode-subtitle');

const onlineModal = document.getElementById('online-modal');
const onlineErrorEl = document.getElementById('online-error');
const btnCreateRoom = document.getElementById('btn-create-room');
const createdRoomBox = document.getElementById('created-room-box');
const roomCodeDisplay = document.getElementById('room-code-display');
const btnCopyInvite = document.getElementById('btn-copy-invite');
const roomWaitText = document.getElementById('room-wait-text');
const inputRoomCode = document.getElementById('input-room-code');
const btnJoinRoom = document.getElementById('btn-join-room');
const btnOnlineCancel = document.getElementById('btn-online-cancel');

const statusPill = document.getElementById('status-pill');
const turnDot = document.getElementById('turn-dot');
const statusText = document.getElementById('status-text');
const difficultySelect = document.getElementById('difficulty-select');
const btnMenu = document.getElementById('btn-menu');
const btnAmbience = document.getElementById('btn-ambience');
const btnSound = document.getElementById('btn-sound');
const btnCinematic = document.getElementById('btn-cinematic');
const btnUndo = document.getElementById('btn-undo');
const btnRestart = document.getElementById('btn-restart');
const capturedByWhiteEl = document.getElementById('captured-by-white');
const capturedByBlackEl = document.getElementById('captured-by-black');
const moveListEl = document.getElementById('move-list');

const deltaTurnNumEl = document.getElementById('delta-turn-num');
const deltaPlyNumEl = document.getElementById('delta-ply-num');
const deltaSideBadgeEl = document.getElementById('delta-side-badge');
const voiceToastEl = document.getElementById('voice-toast');
const voiceUnitEl = document.getElementById('voice-unit');
const voiceQuoteEl = document.getElementById('voice-quote');

let voiceToastTimer = null;
unitVoices.onSubtitle = (unitLabel, text) => {
  voiceUnitEl.textContent = unitLabel;
  voiceQuoteEl.textContent = `"${text}"`;
  voiceToastEl.classList.remove('hidden');
  if (voiceToastTimer) clearTimeout(voiceToastTimer);
  voiceToastTimer = setTimeout(() => {
    voiceToastEl.classList.add('hidden');
  }, 2600);
};

const promoModal = document.getElementById('promotion-modal');
const gameoverModal = document.getElementById('gameover-modal');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverDesc = document.getElementById('gameover-desc');
const btnGameoverReview = document.getElementById('btn-gameover-review');
const btnGameoverRestart = document.getElementById('btn-gameover-restart');

const scene = new ChessScene(container, handleSquareClick);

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
      modeSubtitle.textContent = `联机已断开 · 房间 ${onlineRoomCode || ''}`;
      statusText.textContent = '与联机服务器断开连接';
    }
  },
});

function showGameHUD(visible) {
  gameHuds.forEach((el) => el.classList.toggle('hidden', !visible));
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

function enterGame(mode, side = 'w', initialMoves = null) {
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
    modeSubtitle.textContent = `跨设备联机 · 房间 ${onlineRoomCode} · 我方执${onlineSide === 'w' ? '白' : '黑'}`;
  }

  scene.setMenuMode(false);
  resetGame();

  if (initialMoves && initialMoves.length > 0) {
    replayMovesOnEngine(initialMoves);
  }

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
  onlineClient.leaveRoom();
  onlineClient.disconnect();
  onlineRoomCode = null;
  opponentOnline = false;
  pendingRemoteMoves = [];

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

  // Clean ?room= from URL when returning to menu
  if (window.location.search.includes('room=')) {
    window.history.replaceState({}, '', window.location.pathname);
  }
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
    unitVoices.speak('select', piece.type, piece.id);
  } else {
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
  if (match) {
    executeMove(match, false);
  }
}

function executeMove(move, broadcast = true) {
  clearSelection();
  isAnimatingMove = true;

  const record = engine.makeMove(move);

  // Separate Player vs AI voice lines: AI only speaks battle cries on capture, not player movement acks
  const isAiMove = gameMode === 'pve' && record.piece.color === 'b';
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

  if (gameMode === 'online' && !status.over) {
    if (!opponentOnline) {
      statusText.textContent = '等待对手重新连入...';
    } else if (status.inCheck) {
      statusText.textContent = status.message;
    } else {
      statusText.textContent =
        engine.turn === onlineSide ? '轮到我方走棋' : '等待对手落子...';
    }
  } else {
    statusText.textContent = status.message;
  }

  statusPill.classList.toggle('in-check', !!status.inCheck);

  // Delta Force Style Tactical Turn Counter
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
  pendingRemoteMoves = [];
  lastRenderedTurnNum = 1;
  promoModal.classList.add('hidden');
  gameoverModal.classList.add('hidden');
  clearSelection();
  engine.reset();
  scene.syncBoard(engine, false);
  updateUI();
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
    if (msg.bothReady) {
      opponentOnline = true;
    }
    return;
  }

  if (msg.type === 'game_start') {
    showOnlineError('');
    onlineRoomCode = msg.code;
    onlineSide = msg.side;
    opponentOnline = true;
    if (gameMode !== 'online' || !startMenu.classList.contains('hidden') || !onlineModal.classList.contains('hidden')) {
      enterGame('online', msg.side, msg.moves || []);
    } else {
      modeSubtitle.textContent = `跨设备联机 · 房间 ${onlineRoomCode} · 我方执${onlineSide === 'w' ? '白' : '黑'}`;
      updateUI();
    }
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
    if (gameMode === 'online') {
      resetGame();
    }
    return;
  }

  if (msg.type === 'opponent_disconnected') {
    opponentOnline = false;
    if (gameMode === 'online') {
      updateUI();
    }
  }
}

// Start Menu Button Handlers
document.getElementById('menu-pve').addEventListener('click', () => enterGame('pve'));
document.getElementById('menu-pvp').addEventListener('click', () => enterGame('pvp'));
document.getElementById('menu-online').addEventListener('click', () => {
  showOnlineError('');
  createdRoomBox.classList.add('hidden');
  inputRoomCode.value = '';
  onlineModal.classList.remove('hidden');
});

btnCreateRoom.addEventListener('click', async () => {
  showOnlineError('');
  btnCreateRoom.disabled = true;
  try {
    await onlineClient.createRoom();
  } catch (err) {
    showOnlineError(err.message || '创建房间失败');
  } finally {
    btnCreateRoom.disabled = false;
  }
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
    await onlineClient.joinRoom(code);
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
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene.setCameraPreset(btn.dataset.cam);
  });
});

difficultySelect.addEventListener('change', () => {
  aiDifficulty = difficultySelect.value;
});

btnMenu.addEventListener('click', returnToStartMenu);

btnAmbience.addEventListener('click', () => {
  const next = !chessAudio.ambienceEnabled;
  chessAudio.setAmbience(next);
  btnAmbience.classList.toggle('active', next);
});

btnSound.addEventListener('click', () => {
  chessAudio.enabled = !chessAudio.enabled;
  unitVoices.enabled = chessAudio.enabled;
  if (!chessAudio.enabled) {
    unitVoices.stop();
    chessAudio.setAmbience(false);
    btnAmbience.classList.remove('active');
  }
  btnSound.textContent = chessAudio.enabled ? '🔊' : '🔇';
});

let cinematicOn = true;
btnCinematic.addEventListener('click', () => {
  cinematicOn = !cinematicOn;
  scene.setCinematicCam(cinematicOn);
  btnCinematic.classList.toggle('active', cinematicOn);
  btnCinematic.textContent = cinematicOn ? '🎬 电影镜头：开' : '🎬 电影镜头：关';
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
  if (gameMode === 'online') {
    onlineClient.sendRestart();
  }
  resetGame();
};

btnRestart.addEventListener('click', handleRestart);
btnGameoverRestart.addEventListener('click', handleRestart);
btnGameoverReview.addEventListener('click', () => gameoverModal.classList.add('hidden'));

// Initial setup
scene.syncBoard(engine, false);
scene.setMenuMode(true);
updateUI();

// Auto-join if opened via invite link (e.g. https://playchess.makeagent.cn/?room=4829)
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
}
