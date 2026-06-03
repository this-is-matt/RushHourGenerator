// App state, event handlers, bulk print, and localStorage persistence
// Depends on: engine.js (GRID), render.js

// ===== WORKER =====

const worker = new Worker('./engine.worker.js');

// Only one puzzle generates at a time; store the pending resolver here.
let pendingResolve = null;

worker.onmessage = ({ data }) => {
  const resolve = pendingResolve;
  pendingResolve = null;
  resolve?.(data.result);
};

worker.onerror = () => {
  const resolve = pendingResolve;
  pendingResolve = null;
  resolve?.(null);
};

function generatePuzzleAsync(difficulty) {
  return new Promise(resolve => {
    pendingResolve = resolve;
    worker.postMessage({ difficulty });
  });
}

// ===== PERSISTENCE =====

const STORAGE_KEY = 'rushhour_state';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      puzzles: puzzles.map(({ num, puzzle, solution, difficulty }) => ({
        num, pieces: puzzle.pieces, solution, difficulty,
      })),
      puzzleCounter,
      currentIndex,
    }));
  } catch {
    // Storage unavailable or full — silently ignore.
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const { puzzles: saved, puzzleCounter: savedCounter, currentIndex: savedIdx } = JSON.parse(raw);
    puzzles       = saved.map(p => ({ num: p.num, puzzle: { pieces: p.pieces }, solution: p.solution, difficulty: p.difficulty }));
    puzzleCounter = savedCounter;
    currentIndex  = savedIdx;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

// ===== STATE =====

let puzzles           = [];
let currentIndex      = -1;
let currentDifficulty = 'medium';
let puzzleCounter     = 0;
let bulkDifficulty    = 'medium';
let bulkCancelled     = false;

// ===== DISPLAY =====

function updateDisplay() {
  const emptyState    = document.getElementById('empty-state');
  const puzzleDisplay = document.getElementById('puzzle-display');
  const navSection    = document.getElementById('nav-section');

  if (puzzles.length === 0) {
    emptyState.classList.remove('hidden');
    puzzleDisplay.classList.add('hidden');
    navSection.classList.add('hidden');
    return;
  }

  emptyState.classList.add('hidden');
  puzzleDisplay.classList.remove('hidden');
  navSection.classList.remove('hidden');

  const entry = puzzles[currentIndex];
  document.getElementById('p1-title').textContent      = `Puzzle #${entry.num}`;
  document.getElementById('p1-difficulty').textContent = entry.difficulty.toUpperCase();
  document.getElementById('p2-title').textContent      = `Puzzle #${entry.num} \u2014 Solution`;

  renderBoard(entry.puzzle, document.getElementById('board-svg'));
  renderSolution(entry.solution);

  document.getElementById('puzzle-counter').textContent = `Puzzle ${currentIndex + 1} of ${puzzles.length}`;
  document.getElementById('prev-btn').disabled = currentIndex === 0;
  document.getElementById('next-btn').disabled = currentIndex === puzzles.length - 1;
}

// ===== PRINT CLEANUP =====

function afterPrint() {
  document.body.classList.remove('bulk-print-mode', 'print-board', 'print-solution');
  document.getElementById('bulk-print-container').innerHTML = '';
  window.onafterprint = null;
}

// ===== SINGLE PUZZLE HANDLERS =====

document.querySelectorAll('.difficulty-btn:not(.bulk-diff-btn)').forEach(btn => {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.difficulty-btn:not(.bulk-diff-btn)').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    currentDifficulty = this.dataset.diff;
  });
});

const generateBtn   = document.getElementById('generate-btn');
const statusMsg     = document.getElementById('status-msg');
const generateError = document.getElementById('generate-error');

generateBtn.addEventListener('click', async () => {
  generateError.classList.add('hidden');
  statusMsg.classList.remove('hidden');
  generateBtn.disabled      = true;
  generateBtn.style.opacity = '0.6';

  const result = await generatePuzzleAsync(currentDifficulty);

  statusMsg.classList.add('hidden');
  generateBtn.disabled      = false;
  generateBtn.style.opacity = '1';

  if (result) {
    puzzleCounter++;
    puzzles.push({ num: puzzleCounter, puzzle: result.puzzle, solution: result.solution, difficulty: currentDifficulty });
    currentIndex = puzzles.length - 1;
    updateDisplay();
    saveState();
  } else {
    generateError.textContent = 'Could not generate a puzzle. Please try again.';
    generateError.classList.remove('hidden');
  }
});

document.getElementById('prev-btn').addEventListener('click', () => {
  if (currentIndex > 0) { currentIndex--; updateDisplay(); saveState(); }
});

document.getElementById('next-btn').addEventListener('click', () => {
  if (currentIndex < puzzles.length - 1) { currentIndex++; updateDisplay(); saveState(); }
});

document.getElementById('print-board-btn').addEventListener('click', () => {
  document.body.classList.remove('print-solution', 'bulk-print-mode');
  document.body.classList.add('print-board');
  window.onafterprint = afterPrint;
  window.print();
  setTimeout(afterPrint, 1000);
});

document.getElementById('print-solution-btn').addEventListener('click', () => {
  document.body.classList.remove('print-board', 'bulk-print-mode');
  document.body.classList.add('print-solution');
  window.onafterprint = afterPrint;
  window.print();
  setTimeout(afterPrint, 1000);
});

// ===== BULK PRINT =====

document.querySelectorAll('.bulk-diff-btn').forEach(btn => {
  btn.addEventListener('click', function () {
    document.querySelectorAll('.bulk-diff-btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    bulkDifficulty = this.dataset.diff;
  });
});

document.getElementById('bulk-cancel-btn').addEventListener('click', () => {
  bulkCancelled = true;
});

function setBulkUIGenerating(isGenerating) {
  const actions  = document.getElementById('bulk-actions');
  const progress = document.getElementById('bulk-progress-area');
  const errorEl  = document.getElementById('bulk-error');
  errorEl.classList.add('hidden');
  errorEl.textContent = '';

  actions.style.opacity       = isGenerating ? '0.4' : '1';
  actions.style.pointerEvents = isGenerating ? 'none' : 'auto';
  progress.classList.toggle('hidden', !isGenerating);
}

function updateBulkProgress(current, total) {
  document.getElementById('bulk-progress-text').textContent =
    `Generating puzzle ${current} of ${total}\u2026`;
  document.getElementById('bulk-progress-fill').style.width =
    `${Math.round((current / total) * 100)}%`;
}

async function generateBulkPuzzles(count, difficulty) {
  bulkCancelled = false;
  setBulkUIGenerating(true);
  const results = [];

  for (let i = 0; i < count; i++) {
    if (bulkCancelled) {
      setBulkUIGenerating(false);
      const errorEl = document.getElementById('bulk-error');
      errorEl.textContent = `Generation cancelled. ${results.length} of ${count} puzzles were generated.`;
      errorEl.classList.remove('hidden');
      return null;
    }

    updateBulkProgress(i + 1, count);
    const result = await generatePuzzleAsync(difficulty);
    if (result) {
      results.push({ num: i + 1, puzzle: result.puzzle, solution: result.solution, difficulty });
    }
    // Yield to allow the progress bar to repaint between puzzles.
    await new Promise(r => setTimeout(r, 0));
  }

  setBulkUIGenerating(false);

  if (results.length === 0) {
    const errorEl = document.getElementById('bulk-error');
    errorEl.textContent = 'Failed to generate any puzzles. Please try again.';
    errorEl.classList.remove('hidden');
    return null;
  }

  results.forEach((r, i) => { r.num = i + 1; });
  return results;
}

function doBulkPrint(puzzleEntries, mode) {
  let pagesHTML;
  if (mode === 'front') {
    pagesHTML =
      puzzleEntries.map(e => `<div class="bulk-print-page">${buildBoardCardHTML(e)}</div>`).join('') +
      puzzleEntries.map(e => `<div class="bulk-print-page">${buildSolutionCardHTML(e)}</div>`).join('');
  } else {
    pagesHTML = puzzleEntries
      .flatMap(e => [
        `<div class="bulk-print-page">${buildBoardCardHTML(e)}</div>`,
        `<div class="bulk-print-page">${buildSolutionCardHTML(e)}</div>`,
      ])
      .join('');
  }

  document.getElementById('bulk-print-container').innerHTML = pagesHTML;
  document.body.classList.remove('print-board', 'print-solution');
  document.body.classList.add('bulk-print-mode');
  window.onafterprint = afterPrint;
  window.print();
  setTimeout(afterPrint, 1000);
}

async function startBulkPrint(mode) {
  const count = Math.min(50, Math.max(1, parseInt(document.getElementById('bulk-count').value) || 10));
  document.getElementById('bulk-count').value = count;
  const results = await generateBulkPuzzles(count, bulkDifficulty);
  if (results) doBulkPrint(results, mode);
}

document.getElementById('bulk-front-btn').addEventListener('click',  () => startBulkPrint('front'));
document.getElementById('bulk-double-btn').addEventListener('click', () => startBulkPrint('double'));

// ===== INIT =====

document.addEventListener('DOMContentLoaded', () => {
  if (typeof lucide !== 'undefined') lucide.createIcons();
  loadState();
  updateDisplay();
});
