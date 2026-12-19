// Chess AI using Minimax with Alpha-Beta Pruning and Piece-Square Tables

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from Red's perspective (row 0 = rank 8, row 7 = rank 1)
const PST = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

function evaluateBoard(engine) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = engine.board[r][c];
      if (!p) continue;
      const base = PIECE_VALUES[p.type];
      const tableRow = p.color === 'w' ? r : 7 - r;
      const posBonus = PST[p.type][tableRow][c];
      if (p.color === 'w') {
        score += base + posBonus;
      } else {
        score -= base + posBonus;
      }
    }
  }
  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const scoreA =
      (a.captured ? PIECE_VALUES[a.captured.type] * 10 - PIECE_VALUES[a.piece.type] : 0) +
      (a.promotion ? 800 : 0);
    const scoreB =
      (b.captured ? PIECE_VALUES[b.captured.type] * 10 - PIECE_VALUES[b.piece.type] : 0) +
      (b.promotion ? 800 : 0);
    return scoreB - scoreA;
  });
}

function minimax(engine, depth, alpha, beta, maximizingRed) {
  if (depth === 0) {
    return evaluateBoard(engine);
  }

  const moves = engine.getAllLegalMoves(engine.turn);
  if (moves.length === 0) {
    if (engine.isInCheck(engine.turn)) {
      return maximizingRed ? -100000 - depth : 100000 + depth;
    }
    return 0; // Stalemate
  }

  orderMoves(moves);

  if (maximizingRed) {
    let maxEval = -Infinity;
    for (const move of moves) {
      engine.makeMove(move, true);
      const ev = minimax(engine, depth - 1, alpha, beta, false);
      engine.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      engine.makeMove(move, true);
      const ev = minimax(engine, depth - 1, alpha, beta, true);
      engine.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

// Compact Opening Book (classic strong openings for first 2 plies)
const OPENING_BOOK = {
  // Initial position (White's 1st move)
  0: [
    { from: [6, 4], to: [4, 4] }, // e4
    { from: [6, 3], to: [4, 3] }, // d4
    { from: [7, 6], to: [5, 5] }, // Nf3
    { from: [6, 2], to: [4, 2] }, // c4
  ],
  // Black's reply to 1.e4
  '6,4-4,4': [
    { from: [1, 4], to: [3, 4] }, // e5
    { from: [1, 2], to: [3, 2] }, // c5 (Sicilian)
    { from: [1, 4], to: [2, 4] }, // e6 (French)
  ],
  // Black's reply to 1.d4
  '6,3-4,3': [
    { from: [1, 3], to: [3, 3] }, // d5
    { from: [0, 6], to: [2, 5] }, // Nf6
  ],
};

function tryOpeningBook(engine, moves) {
  let bookCandidates = null;
  if (engine.history.length === 0) {
    bookCandidates = OPENING_BOOK[0];
  } else if (engine.history.length === 1) {
    const first = engine.history[0];
    const key = `${first.from.row},${first.from.col}-${first.to.row},${first.to.col}`;
    bookCandidates = OPENING_BOOK[key];
  }
  if (!bookCandidates) return null;
  const pick = bookCandidates[Math.floor(Math.random() * bookCandidates.length)];
  return (
    moves.find(
      (m) =>
        m.from.row === pick.from[0] &&
        m.from.col === pick.from[1] &&
        m.to.row === pick.to[0] &&
        m.to.col === pick.to[1]
    ) || null
  );
}

export function getBestMove(engine, difficulty = 'medium') {
  const moves = engine.getAllLegalMoves(engine.turn);
  if (moves.length === 0) return null;

  if (difficulty !== 'easy') {
    const bookMove = tryOpeningBook(engine, moves);
    if (bookMove) return bookMove;
  }

  const depthMap = { easy: 1, medium: 2, hard: 3 };
  const depth = depthMap[difficulty] ?? 2;
  const maximizingWhite = engine.turn === 'w';

  orderMoves(moves);

  let bestMoves = [];
  let bestScore = maximizingWhite ? -Infinity : Infinity;

  for (const move of moves) {
    engine.makeMove(move, true);
    const score = minimax(engine, depth - 1, -Infinity, Infinity, !maximizingWhite);
    engine.undo();

    const jitter = difficulty === 'easy' ? (Math.random() - 0.5) * 60 : (Math.random() - 0.5) * 6;
    const adjusted = score + jitter;

    if (maximizingWhite) {
      if (adjusted > bestScore) {
        bestScore = adjusted;
        bestMoves = [move];
      } else if (Math.abs(adjusted - bestScore) < 1) {
        bestMoves.push(move);
      }
    } else {
      if (adjusted < bestScore) {
        bestScore = adjusted;
        bestMoves = [move];
      } else if (Math.abs(adjusted - bestScore) < 1) {
        bestMoves.push(move);
      }
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
