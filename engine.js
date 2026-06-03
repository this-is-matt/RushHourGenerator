// Rush Hour puzzle engine — game logic, BFS solver, and puzzle generator
// Note: intentionally uses no import/export so it can be loaded via both
// <script src> in the page and importScripts() inside a Web Worker.

const GRID = 6;
const LABELS = [...'ABCDEFGHIJKLMNOPQ'];

// ===== PUZZLE MODEL =====

class RushHourPuzzle {
  constructor(pieces) {
    this.pieces = pieces.map(p => ({ ...p }));
  }

  clone() {
    return new RushHourPuzzle(this.pieces);
  }

  encode() {
    return this.pieces.map(p => `${p.id}:${p.row}:${p.col}`).sort().join('|');
  }

  getGrid() {
    const g = Array.from({ length: GRID }, () => Array(GRID).fill(null));
    for (const p of this.pieces) {
      for (let i = 0; i < p.length; i++) {
        const rr = p.horizontal ? p.row : p.row + i;
        const cc = p.horizontal ? p.col + i : p.col;
        if (rr >= 0 && rr < GRID && cc >= 0 && cc < GRID) g[rr][cc] = p.id;
      }
    }
    return g;
  }

  getMoves() {
    const grid  = this.getGrid();
    const moves = [];
    for (const p of this.pieces) {
      if (p.horizontal) {
        for (let s = 1; s <= p.col; s++) {
          if (grid[p.row][p.col - s] !== null) break;
          moves.push({ pieceId: p.id, direction: 'left', steps: s });
        }
        const rightEnd = p.col + p.length;
        for (let s = 1; rightEnd - 1 + s < GRID; s++) {
          if (grid[p.row][rightEnd - 1 + s] !== null) break;
          moves.push({ pieceId: p.id, direction: 'right', steps: s });
        }
      } else {
        for (let s = 1; s <= p.row; s++) {
          if (grid[p.row - s][p.col] !== null) break;
          moves.push({ pieceId: p.id, direction: 'up', steps: s });
        }
        const bottomEnd = p.row + p.length;
        for (let s = 1; bottomEnd - 1 + s < GRID; s++) {
          if (grid[p.row + p.length - 1 + s][p.col] !== null) break;
          moves.push({ pieceId: p.id, direction: 'down', steps: s });
        }
      }
    }
    return moves;
  }

  applyMove(pieceId, direction, steps) {
    const np    = this.clone();
    const piece = np.pieces.find(p => p.id === pieceId);
    if (!piece) return np;
    switch (direction) {
      case 'left':  piece.col -= steps; break;
      case 'right': piece.col += steps; break;
      case 'up':    piece.row -= steps; break;
      case 'down':  piece.row += steps; break;
    }
    return np;
  }

  isSolved() {
    const x = this.pieces.find(p => p.id === 'X');
    return x ? x.col === 4 : false;
  }
}

// ===== BFS SOLVER =====

function solveBFS(puzzle, maxDepth = 35) {
  const visited = new Set([puzzle.encode()]);
  const queue   = [{ puzzle, path: [] }];

  while (queue.length > 0) {
    const { puzzle: cur, path } = queue.shift();
    if (path.length > maxDepth) continue;
    if (cur.isSolved()) return path;

    for (const m of cur.getMoves()) {
      const next = cur.applyMove(m.pieceId, m.direction, m.steps);
      const enc  = next.encode();
      if (!visited.has(enc)) {
        visited.add(enc);
        queue.push({ puzzle: next, path: [...path, m] });
      }
    }
  }
  return null;
}

// ===== PLACEMENT HELPER =====

function canPlace(pieces, newPiece) {
  for (const p of pieces) {
    for (let i = 0; i < p.length; i++) {
      const pr = p.horizontal ? p.row : p.row + i;
      const pc = p.horizontal ? p.col + i : p.col;
      for (let j = 0; j < newPiece.length; j++) {
        const nr = newPiece.horizontal ? newPiece.row : newPiece.row + j;
        const nc = newPiece.horizontal ? newPiece.col + j : newPiece.col;
        if (pr === nr && pc === nc) return false;
      }
    }
  }
  return true;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ===== PUZZLE GENERATOR =====

function generateRandomPuzzle(difficulty) {
  const diffBands  = { easy: [5, 9], medium: [10, 15], hard: [16, 20], expert: [21, 50] };
  const pieceCounts = { easy: [5, 8], medium: [7, 10], hard: [9, 12], expert: [10, 13] };
  const [minMoves, maxMoves]   = diffBands[difficulty];
  const [minPieces, maxPieces] = pieceCounts[difficulty];

  let bestResult = null;
  let bestDiff   = Infinity;

  for (let attempt = 0; attempt < 500; attempt++) {
    const pieces   = [];
    const xCol     = randInt(0, 2);
    pieces.push({ id: 'X', row: 2, col: xCol, length: 2, horizontal: true });

    const numPieces = randInt(minPieces, maxPieces);
    let labelIdx    = 0;
    let hasBlocker  = false;

    for (let ii = 0; ii < numPieces && labelIdx < LABELS.length; ii++) {
      const len = Math.random() < 0.3 ? 3 : 2;

      for (let t = 0; t < 30; t++) {
        let horizontal, row, col;

        if (!hasBlocker && ii === 0) {
          horizontal = false;
          col = randInt(xCol + 2, 5);
          row = randInt(Math.max(0, 2 - len + 1), Math.min(2, GRID - len));
          if (row > 2 || row + len - 1 < 2) continue;
        } else {
          horizontal = Math.random() < 0.5;
          if (horizontal) {
            row = randInt(0, GRID - 1);
            col = randInt(0, GRID - len);
          } else {
            row = randInt(0, GRID - len);
            col = randInt(0, GRID - 1);
          }
        }

        const newPiece = { id: LABELS[labelIdx], row, col, length: len, horizontal };
        if (horizontal && col + len > GRID) continue;
        if (!horizontal && row + len > GRID) continue;

        if (canPlace(pieces, newPiece)) {
          pieces.push(newPiece);
          labelIdx++;
          if (!hasBlocker && !horizontal) {
            for (let rr = row; rr < row + len; rr++) {
              if (rr === 2 && col > xCol + 1) { hasBlocker = true; break; }
            }
          }
          break;
        }
      }
    }

    if (!hasBlocker) continue;

    const puzzle   = new RushHourPuzzle(pieces);
    const solution = solveBFS(puzzle);
    if (!solution) continue;

    const moveCount = solution.length;
    if (moveCount >= minMoves && moveCount <= maxMoves) {
      return { puzzle, solution };
    }

    const diff = moveCount < minMoves ? minMoves - moveCount : moveCount - maxMoves;
    if (diff < bestDiff) {
      bestDiff   = diff;
      bestResult = { puzzle, solution };
    }
  }

  return bestResult;
}
