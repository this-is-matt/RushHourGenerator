// Web Worker — runs puzzle generation off the main thread.
// importScripts loads engine.js as a classic script (globals available here).
importScripts('./engine.js');

self.onmessage = ({ data }) => {
  const result = generateRandomPuzzle(data.difficulty);
  // Transfer only plain data — prototype methods are not needed outside the engine.
  self.postMessage({
    result: result
      ? { puzzle: { pieces: result.puzzle.pieces }, solution: result.solution }
      : null,
  });
};
