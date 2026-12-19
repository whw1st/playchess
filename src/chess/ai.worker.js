// Non-blocking Web Worker for Chess AI (keeps 3D Three.js rendering at 60fps!)
import { ChessEngine } from './engine.js';
import { getBestMove } from './ai.js';

self.onmessage = (ev) => {
  const { id, historyMoves, difficulty } = ev.data || {};
  try {
    const engine = new ChessEngine();
    for (const m of historyMoves || []) {
      const legal = engine.getLegalMovesForSquare(m.from.row, m.from.col);
      const match = legal.find(
        (cand) =>
          cand.to.row === m.to.row &&
          cand.to.col === m.to.col &&
          (cand.promotion || null) === (m.promotion || null)
      );
      if (match) engine.makeMove(match, true);
    }

    const best = getBestMove(engine, difficulty);
    self.postMessage({
      id,
      move: best
        ? {
            from: best.from,
            to: best.to,
            promotion: best.promotion || null,
          }
        : null,
    });
  } catch (err) {
    self.postMessage({ id, move: null, error: String(err) });
  }
};
