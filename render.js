// SVG board rendering and solution list rendering
// Depends on: engine.js (GRID)

function renderBoardSVG(puzzle) {
  const cellSize = 100;
  let svg = '';

  svg += '<rect x="0" y="0" width="600" height="600" fill="white" stroke="none"/>';

  // Grid lines
  for (let i = 1; i < GRID; i++) {
    svg += `<line x1="${i * cellSize}" y1="0" x2="${i * cellSize}" y2="600" stroke="#000" stroke-width="1"/>`;
    svg += `<line x1="0" y1="${i * cellSize}" x2="600" y2="${i * cellSize}" stroke="#000" stroke-width="1"/>`;
  }

  // Border walls (exit gap at row 2 on the right side)
  svg += '<line x1="0"   y1="0"   x2="600" y2="0"   stroke="#000" stroke-width="8"/>';
  svg += '<line x1="0"   y1="600" x2="600" y2="600" stroke="#000" stroke-width="8"/>';
  svg += '<line x1="0"   y1="0"   x2="0"   y2="600" stroke="#000" stroke-width="8"/>';
  svg += `<line x1="600" y1="0"   x2="600" y2="${2 * cellSize}" stroke="#000" stroke-width="8"/>`;
  svg += `<line x1="600" y1="${3 * cellSize}" x2="600" y2="600" stroke="#000" stroke-width="8"/>`;

  // Exit arrow
  const arrowMid = 2 * cellSize + cellSize / 2;
  svg += `<polygon points="612,${arrowMid - 12} 628,${arrowMid} 612,${arrowMid + 12}" fill="#000"/>`;
  svg += `<line x1="601" y1="${arrowMid}" x2="618" y2="${arrowMid}" stroke="#000" stroke-width="3"/>`;

  // Pieces
  const pad = 6;
  for (const p of puzzle.pieces) {
    const x    = p.col * cellSize + pad;
    const y    = p.row * cellSize + pad;
    const w    = p.horizontal ? p.length * cellSize - 2 * pad : cellSize - 2 * pad;
    const h    = p.horizontal ? cellSize - 2 * pad : p.length * cellSize - 2 * pad;
    const fill = p.id === 'X' ? '#b0b0b0' : '#d0d0d0';
    const cx   = p.horizontal ? p.col * cellSize + (p.length * cellSize) / 2 : p.col * cellSize + cellSize / 2;
    const cy   = p.horizontal ? p.row * cellSize + cellSize / 2 : p.row * cellSize + (p.length * cellSize) / 2;

    svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" ry="8" fill="${fill}" stroke="#000" stroke-width="3.5"/>`;
    svg += `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Inter, sans-serif" font-size="36" font-weight="bold" fill="#000">${p.id}</text>`;
  }

  return svg;
}

function renderBoard(puzzle, svgEl) {
  svgEl.innerHTML = renderBoardSVG(puzzle);
}

function renderSolution(solution) {
  const listEl = document.getElementById('solution-list');
  listEl.innerHTML = solution
    .map((m, i) => `<div style="break-inside:avoid;"><span style="font-weight:600;">${i + 1}.</span> Move ${m.pieceId} ${m.direction} ${m.steps}</div>`)
    .join('');
  const count = solution.length;
  if (count <= 15) {
    listEl.style.columns    = '1';
    listEl.style.fontSize   = '8pt';
    listEl.style.lineHeight = '1.5';
  } else if (count <= 30) {
    listEl.style.columns    = '2';
    listEl.style.fontSize   = '8pt';
    listEl.style.lineHeight = '1.35';
  } else {
    listEl.style.columns    = '2';
    listEl.style.fontSize   = '7pt';
    listEl.style.lineHeight = '1.3';
  }
  document.getElementById('p2-total').textContent = `Total moves: ${solution.length}`;
}

// Build standalone HTML strings for print cards (used by bulk print)

function buildBoardCardHTML(entry) {
  return `<div class="card-125">
    <div style="text-align:center; margin-bottom:3mm;">
      <span style="font-family:Inter,sans-serif; font-size:9pt; font-weight:600; color:#000;">Puzzle #${entry.num}</span>
    </div>
    <div style="display:flex; justify-content:center; align-items:center; flex:1;">
      <svg viewBox="-10 -10 640 620" style="width:105mm; height:105mm;">${renderBoardSVG(entry.puzzle)}</svg>
    </div>
    <div style="text-align:center; margin-top:3mm;">
      <span style="font-family:Inter,sans-serif; font-size:7pt; font-weight:700; letter-spacing:0.15em; text-transform:uppercase; color:#000;">${entry.difficulty.toUpperCase()}</span>
    </div>
  </div>`;
}

function buildSolutionCardHTML(entry) {
  const { solution } = entry;
  const count = solution.length;
  const stepsHTML = solution
    .map((m, i) => `<div style="break-inside:avoid;"><span style="font-weight:600;">${i + 1}.</span> Move ${m.pieceId} ${m.direction} ${m.steps}</div>`)
    .join('');

  let fontSize, lineHeight, cols;
  if (count <= 15) {
    fontSize = '8pt'; lineHeight = '1.5'; cols = '1';
  } else if (count <= 30) {
    fontSize = '8pt'; lineHeight = '1.35'; cols = '2';
  } else {
    fontSize = '7pt'; lineHeight = '1.3'; cols = '2';
  }

  return `<div class="card-125">
    <div style="text-align:center; margin-bottom:3mm;">
      <span style="font-family:Inter,sans-serif; font-size:9pt; font-weight:600; color:#000;">Puzzle #${entry.num} \u2014 Solution</span>
    </div>
    <div style="font-family:Inter,sans-serif; font-size:${fontSize}; color:#000; line-height:${lineHeight}; padding:0 4mm; columns:${cols}; column-gap:6mm; flex:1; overflow:hidden;">
      ${stepsHTML}
    </div>
    <div style="text-align:center; margin-top:3mm;">
      <span style="font-family:Inter,sans-serif; font-size:7pt; font-weight:600; color:#000;">Total moves: ${solution.length}</span>
    </div>
  </div>`;
}
