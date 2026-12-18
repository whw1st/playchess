// Complete International Chess Rules Engine (White vs. Black)
// White ('w') moves first (starts on rows 6-7, moves up toward row 0)
// Black ('b') moves second (starts on rows 0-1, moves down toward row 7)

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const PIECE_NAMES_ZH = {
  k: '王',
  q: '后',
  r: '车',
  b: '象',
  n: '马',
  p: '兵',
};

const BACK_RANK = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

export class ChessEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
    this.turn = 'w'; // 'w' = White (first), 'b' = Black
    this.castling = { wK: true, wQ: true, bK: true, bQ: true };
    this.enPassant = null; // { row, col } or null
    this.halfmoveClock = 0;
    this.fullmoveNumber = 1;
    this.history = [];
    this.captured = { w: [], b: [] }; // pieces captured BY each side
    this.positionCounts = new Map();

    // Place Black pieces (rows 0, 1)
    for (let c = 0; c < 8; c++) {
      this.board[0][c] = { id: `b_${BACK_RANK[c]}_${c}`, color: 'b', type: BACK_RANK[c] };
      this.board[1][c] = { id: `b_p_${c}`, color: 'b', type: 'p' };
    }
    // Place White pieces (rows 6, 7)
    for (let c = 0; c < 8; c++) {
      this.board[6][c] = { id: `w_p_${c}`, color: 'w', type: 'p' };
      this.board[7][c] = { id: `w_${BACK_RANK[c]}_${c}`, color: 'w', type: BACK_RANK[c] };
    }

    this._recordPosition();
  }

  inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  opponent(color) {
    return color === 'w' ? 'b' : 'w';
  }

  getPiece(row, col) {
    if (!this.inBounds(row, col)) return null;
    return this.board[row][col];
  }

  findKing(color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.color === color && p.type === 'k') {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  isSquareAttacked(row, col, byColor) {
    // Pawn attacks
    const pawnDir = byColor === 'w' ? 1 : -1; // where an attacking pawn would be located relative to target
    const pr = row + pawnDir;
    if (this.inBounds(pr, col - 1)) {
      const p = this.board[pr][col - 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }
    if (this.inBounds(pr, col + 1)) {
      const p = this.board[pr][col + 1];
      if (p && p.color === byColor && p.type === 'p') return true;
    }

    // Knight attacks
    const knightOffsets = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of knightOffsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (this.inBounds(nr, nc)) {
        const p = this.board[nr][nc];
        if (p && p.color === byColor && p.type === 'n') return true;
      }
    }

    // King attacks
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (this.inBounds(nr, nc)) {
          const p = this.board[nr][nc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }
    }

    // Orthogonal sliders (Rook / Queen)
    const orthoDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of orthoDirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (this.inBounds(nr, nc)) {
        const p = this.board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    // Diagonal sliders (Bishop / Queen)
    const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diagDirs) {
      let nr = row + dr;
      let nc = col + dc;
      while (this.inBounds(nr, nc)) {
        const p = this.board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }

    return false;
  }

  isInCheck(color) {
    const king = this.findKing(color);
    if (!king) return false;
    return this.isSquareAttacked(king.row, king.col, this.opponent(color));
  }

  getPseudoLegalMovesForSquare(row, col) {
    const piece = this.board[row][col];
    if (!piece) return [];
    const moves = [];
    const color = piece.color;
    const opp = this.opponent(color);

    const addMove = (toRow, toCol, extra = {}) => {
      moves.push({
        from: { row, col },
        to: { row: toRow, col: toCol },
        piece,
        captured: extra.captured !== undefined ? extra.captured : this.board[toRow][toCol],
        isEnPassant: !!extra.isEnPassant,
        enPassantCapturePos: extra.enPassantCapturePos || null,
        isCastle: extra.isCastle || null,
        rookMove: extra.rookMove || null,
        promotion: extra.promotion || null,
      });
    };

    if (piece.type === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const promoRow = color === 'w' ? 0 : 7;

      const oneStep = row + dir;
      if (this.inBounds(oneStep, col) && !this.board[oneStep][col]) {
        if (oneStep === promoRow) {
          for (const promo of ['q', 'r', 'b', 'n']) {
            addMove(oneStep, col, { promotion: promo });
          }
        } else {
          addMove(oneStep, col);
          // Double step
          const twoStep = row + dir * 2;
          if (row === startRow && !this.board[twoStep][col]) {
            addMove(twoStep, col);
          }
        }
      }

      // Captures & En Passant
      for (const dc of [-1, 1]) {
        const nc = col + dc;
        if (!this.inBounds(oneStep, nc)) continue;
        const target = this.board[oneStep][nc];
        if (target && target.color === opp) {
          if (oneStep === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              addMove(oneStep, nc, { promotion: promo });
            }
          } else {
            addMove(oneStep, nc);
          }
        } else if (
          this.enPassant &&
          this.enPassant.row === oneStep &&
          this.enPassant.col === nc
        ) {
          const epPawn = this.board[row][nc];
          if (epPawn && epPawn.color === opp && epPawn.type === 'p') {
            addMove(oneStep, nc, {
              captured: epPawn,
              isEnPassant: true,
              enPassantCapturePos: { row, col: nc },
            });
          }
        }
      }
    } else if (piece.type === 'n') {
      const offsets = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [dr, dc] of offsets) {
        const nr = row + dr;
        const nc = col + dc;
        if (!this.inBounds(nr, nc)) continue;
        const target = this.board[nr][nc];
        if (!target || target.color === opp) addMove(nr, nc);
      }
    } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const dirs = [];
      if (piece.type === 'b' || piece.type === 'q') {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      }
      if (piece.type === 'r' || piece.type === 'q') {
        dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      }
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (this.inBounds(nr, nc)) {
          const target = this.board[nr][nc];
          if (!target) {
            addMove(nr, nc);
          } else {
            if (target.color === opp) addMove(nr, nc);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (!this.inBounds(nr, nc)) continue;
          const target = this.board[nr][nc];
          if (!target || target.color === opp) addMove(nr, nc);
        }
      }

      // Castling
      const homeRow = color === 'w' ? 7 : 0;
      if (row === homeRow && col === 4 && !this.isSquareAttacked(homeRow, 4, opp)) {
        const canK = color === 'w' ? this.castling.wK : this.castling.bK;
        const canQ = color === 'w' ? this.castling.wQ : this.castling.bQ;

        if (
          canK &&
          !this.board[homeRow][5] &&
          !this.board[homeRow][6] &&
          this.board[homeRow][7]?.type === 'r' &&
          this.board[homeRow][7]?.color === color &&
          !this.isSquareAttacked(homeRow, 5, opp) &&
          !this.isSquareAttacked(homeRow, 6, opp)
        ) {
          addMove(homeRow, 6, {
            captured: null,
            isCastle: 'K',
            rookMove: {
              from: { row: homeRow, col: 7 },
              to: { row: homeRow, col: 5 },
              piece: this.board[homeRow][7],
            },
          });
        }

        if (
          canQ &&
          !this.board[homeRow][3] &&
          !this.board[homeRow][2] &&
          !this.board[homeRow][1] &&
          this.board[homeRow][0]?.type === 'r' &&
          this.board[homeRow][0]?.color === color &&
          !this.isSquareAttacked(homeRow, 3, opp) &&
          !this.isSquareAttacked(homeRow, 2, opp)
        ) {
          addMove(homeRow, 2, {
            captured: null,
            isCastle: 'Q',
            rookMove: {
              from: { row: homeRow, col: 0 },
              to: { row: homeRow, col: 3 },
              piece: this.board[homeRow][0],
            },
          });
        }
      }
    }

    return moves;
  }

  getLegalMovesForSquare(row, col) {
    const piece = this.board[row][col];
    if (!piece || piece.color !== this.turn) return [];
    const pseudo = this.getPseudoLegalMovesForSquare(row, col);
    return pseudo.filter((move) => this._isMoveLegal(move));
  }

  getAllLegalMoves(color = this.turn) {
    const all = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.color === color) {
          const pseudo = this.getPseudoLegalMovesForSquare(r, c);
          for (const m of pseudo) {
            if (this._isMoveLegal(m)) all.push(m);
          }
        }
      }
    }
    return all;
  }

  _isMoveLegal(move) {
    // Temporarily apply on board
    const { from, to, piece, captured, isEnPassant, enPassantCapturePos, rookMove } = move;
    this.board[from.row][from.col] = null;
    if (isEnPassant && enPassantCapturePos) {
      this.board[enPassantCapturePos.row][enPassantCapturePos.col] = null;
    }
    this.board[to.row][to.col] = piece;
    if (rookMove) {
      this.board[rookMove.from.row][rookMove.from.col] = null;
      this.board[rookMove.to.row][rookMove.to.col] = rookMove.piece;
    }

    const legal = !this.isInCheck(piece.color);

    // Revert
    if (rookMove) {
      this.board[rookMove.to.row][rookMove.to.col] = null;
      this.board[rookMove.from.row][rookMove.from.col] = rookMove.piece;
    }
    this.board[from.row][from.col] = piece;
    if (isEnPassant && enPassantCapturePos) {
      this.board[to.row][to.col] = null;
      this.board[enPassantCapturePos.row][enPassantCapturePos.col] = captured;
    } else {
      this.board[to.row][to.col] = captured;
    }

    return legal;
  }

  _buildNotation(move, allMovesBefore) {
    if (move.isCastle === 'K') return 'O-O';
    if (move.isCastle === 'Q') return 'O-O-O';

    const dest = `${FILES[move.to.col]}${8 - move.to.row}`;
    let san = '';

    if (move.piece.type === 'p') {
      if (move.captured) {
        san += `${FILES[move.from.col]}x${dest}`;
      } else {
        san += dest;
      }
      if (move.promotion) {
        san += `=${move.promotion.toUpperCase()}`;
      }
    } else {
      san += move.piece.type.toUpperCase();
      // Disambiguation
      const others = allMovesBefore.filter(
        (m) =>
          m.piece.type === move.piece.type &&
          (m.from.row !== move.from.row || m.from.col !== move.from.col) &&
          m.to.row === move.to.row &&
          m.to.col === move.to.col
      );
      if (others.length > 0) {
        const sameFile = others.some((m) => m.from.col === move.from.col);
        const sameRank = others.some((m) => m.from.row === move.from.row);
        if (!sameFile) {
          san += FILES[move.from.col];
        } else if (!sameRank) {
          san += `${8 - move.from.row}`;
        } else {
          san += `${FILES[move.from.col]}${8 - move.from.row}`;
        }
      }
      if (move.captured) san += 'x';
      san += dest;
    }

    return san;
  }

  makeMove(move, skipNotation = false) {
    const allMovesBefore = skipNotation ? [] : this.getAllLegalMoves(this.turn);
    const sanBase = skipNotation ? '' : this._buildNotation(move, allMovesBefore);

    const prevState = {
      castling: { ...this.castling },
      enPassant: this.enPassant ? { ...this.enPassant } : null,
      halfmoveClock: this.halfmoveClock,
      fullmoveNumber: this.fullmoveNumber,
      turn: this.turn,
      originalPieceType: move.piece.type,
      positionKey: this._positionKey(),
    };

    const { from, to, piece, captured, isEnPassant, enPassantCapturePos, rookMove, promotion } = move;

    // Apply board move
    this.board[from.row][from.col] = null;
    if (isEnPassant && enPassantCapturePos) {
      this.board[enPassantCapturePos.row][enPassantCapturePos.col] = null;
    }
    this.board[to.row][to.col] = piece;
    if (rookMove) {
      this.board[rookMove.from.row][rookMove.from.col] = null;
      this.board[rookMove.to.row][rookMove.to.col] = rookMove.piece;
    }
    if (promotion) {
      piece.type = promotion;
    }
    if (captured) {
      this.captured[piece.color].push(captured);
    }

    // Update castling rights
    if (piece.type === 'k') {
      if (piece.color === 'w') {
        this.castling.wK = false;
        this.castling.wQ = false;
      } else {
        this.castling.bK = false;
        this.castling.bQ = false;
      }
    }
    if (from.row === 7 && from.col === 0) this.castling.wQ = false;
    if (from.row === 7 && from.col === 7) this.castling.wK = false;
    if (from.row === 0 && from.col === 0) this.castling.bQ = false;
    if (from.row === 0 && from.col === 7) this.castling.bK = false;
    if (to.row === 7 && to.col === 0) this.castling.wQ = false;
    if (to.row === 7 && to.col === 7) this.castling.wK = false;
    if (to.row === 0 && to.col === 0) this.castling.bQ = false;
    if (to.row === 0 && to.col === 7) this.castling.bK = false;

    // Update en passant target
    if (prevState.originalPieceType === 'p' && Math.abs(to.row - from.row) === 2) {
      this.enPassant = { row: (from.row + to.row) / 2, col: from.col };
    } else {
      this.enPassant = null;
    }

    // Clocks
    if (prevState.originalPieceType === 'p' || captured) {
      this.halfmoveClock = 0;
    } else {
      this.halfmoveClock++;
    }
    if (this.turn === 'b') {
      this.fullmoveNumber++;
    }

    this.turn = this.opponent(this.turn);
    this._recordPosition();

    let notation = sanBase;
    if (!skipNotation) {
      const inCheck = this.isInCheck(this.turn);
      const nextMoves = this.getAllLegalMoves(this.turn);
      if (inCheck) {
        notation += nextMoves.length === 0 ? '#' : '+';
      }
    }

    const record = {
      ...move,
      notation,
      prevState,
    };
    this.history.push(record);
    return record;
  }

  undo() {
    if (this.history.length === 0) return null;
    const last = this.history.pop();

    // Decrement current position count
    const currKey = this._positionKey();
    const cnt = this.positionCounts.get(currKey) || 0;
    if (cnt <= 1) this.positionCounts.delete(currKey);
    else this.positionCounts.set(currKey, cnt - 1);

    const { from, to, piece, captured, isEnPassant, enPassantCapturePos, rookMove, prevState } = last;

    // Restore piece type if promoted
    piece.type = prevState.originalPieceType;

    // Revert board
    if (rookMove) {
      this.board[rookMove.to.row][rookMove.to.col] = null;
      this.board[rookMove.from.row][rookMove.from.col] = rookMove.piece;
    }
    this.board[from.row][from.col] = piece;
    if (isEnPassant && enPassantCapturePos) {
      this.board[to.row][to.col] = null;
      this.board[enPassantCapturePos.row][enPassantCapturePos.col] = captured;
    } else {
      this.board[to.row][to.col] = captured;
    }

    if (captured) {
      this.captured[piece.color].pop();
    }

    this.castling = { ...prevState.castling };
    this.enPassant = prevState.enPassant ? { ...prevState.enPassant } : null;
    this.halfmoveClock = prevState.halfmoveClock;
    this.fullmoveNumber = prevState.fullmoveNumber;
    this.turn = prevState.turn;

    return last;
  }

  _positionKey() {
    let s = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        s += p ? `${p.color}${p.type}` : '..';
      }
    }
    const cStr = `${this.castling.wK ? 'K' : ''}${this.castling.wQ ? 'Q' : ''}${this.castling.bK ? 'k' : ''}${this.castling.bQ ? 'q' : ''}`;
    const epStr = this.enPassant ? `${this.enPassant.row},${this.enPassant.col}` : '-';
    return `${s}|${this.turn}|${cStr}|${epStr}`;
  }

  _recordPosition() {
    const key = this._positionKey();
    this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
  }

  isInsufficientMaterial() {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.board[r][c];
        if (p && p.type !== 'k') {
          pieces.push({ ...p, squareColor: (r + c) % 2 });
        }
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
    if (
      pieces.length === 2 &&
      pieces[0].type === 'b' &&
      pieces[1].type === 'b' &&
      pieces[0].squareColor === pieces[1].squareColor
    ) {
      return true;
    }
    return false;
  }

  getGameStatus() {
    const legalMoves = this.getAllLegalMoves(this.turn);
    const inCheck = this.isInCheck(this.turn);

    if (legalMoves.length === 0) {
      if (inCheck) {
        return {
          over: true,
          result: 'checkmate',
          winner: this.opponent(this.turn),
          inCheck: true,
          message: this.turn === 'w' ? '黑方将杀获胜！' : '白方将杀获胜！',
        };
      }
      return {
        over: true,
        result: 'stalemate',
        winner: null,
        inCheck: false,
        message: '逼和 — 和棋！',
      };
    }

    if (this.halfmoveClock >= 100) {
      return { over: true, result: 'draw', winner: null, inCheck, message: '五十步规则 — 和棋！' };
    }
    if ((this.positionCounts.get(this._positionKey()) || 0) >= 3) {
      return { over: true, result: 'draw', winner: null, inCheck, message: '三次重复局面 — 和棋！' };
    }
    if (this.isInsufficientMaterial()) {
      return { over: true, result: 'draw', winner: null, inCheck, message: '子力不足 — 和棋！' };
    }

    return {
      over: false,
      result: null,
      winner: null,
      inCheck,
      message: inCheck
        ? (this.turn === 'w' ? '白方被将军！' : '黑方被将军！')
        : (this.turn === 'w' ? '白方走棋' : '黑方走棋'),
    };
  }
}
