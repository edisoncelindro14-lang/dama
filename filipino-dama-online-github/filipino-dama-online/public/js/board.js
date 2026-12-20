// The board surface, shared by the landing diagrams and the live match.
export const FILES = "abcdefgh";
export const N = 8;

export function playable(i, j) {
  return i >= 0 && i < N && j >= 0 && j < N && (i + j) % 2 === 1;
}

export const DEFS =
  '<defs>' +
    '<radialGradient id="bone" cx="34%" cy="26%" r="82%">' +
      '<stop offset="0" stop-color="#FCFAF3"/><stop offset="52%" stop-color="#E7E1D2"/><stop offset="100%" stop-color="#B3AB99"/>' +
    '</radialGradient>' +
    '<radialGradient id="charcoal" cx="34%" cy="26%" r="84%">' +
      '<stop offset="0" stop-color="#413D38"/><stop offset="58%" stop-color="#1C1B19"/><stop offset="100%" stop-color="#070707"/>' +
    '</radialGradient>' +
    '<filter id="grain" x="-25%" y="-25%" width="150%" height="150%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/>' +
      '<feColorMatrix in="n" type="saturate" values="0"/>' +
      '<feComposite in2="SourceAlpha" operator="in"/>' +
    '</filter>' +
    '<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
      '<path d="M0 0 L10 5 L0 10 z" fill="#D4A373"/>' +
    '</marker>' +
  '</defs>';

// One piece: a bone or charcoal stone, lit from the upper left.
export function pieceSvg(x, y, side, { r = 34, className = "", style = "" } = {}) {
  const edge = side === "bone" ? "rgba(8,8,8,.35)" : "rgba(212,163,115,.30)";
  return '<g class="pc ' + side + (className ? " " + className : "") + '"' + (style ? ' style="' + style + '"' : "") + '>' +
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#' + side + ')" stroke="' + edge + '" stroke-width="1.4"/>' +
    '<circle cx="' + x + '" cy="' + y + '" r="' + (r - 8) + '" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="1"/>' +
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ffffff" opacity=".08" filter="url(#grain)"/>' +
    '<circle cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.32) + '" r="' + (r * 0.34) + '" fill="rgba(255,255,255,.07)"/>' +
  '</g>';
}

// ---- the landing diagrams (hero, macro crop, the compulsory capture) ----
const PAD = 64, STEP = 96;
const X = (i) => PAD + i * STEP;
const Y = (j) => PAD + j * STEP;
const node = (pos) => [X(FILES.indexOf(pos[0])), Y(8 - Number(pos.slice(1)))];

export function diagram(svg, cfg = {}) {
  if (!svg) return;
  const pieces = cfg.pieces || {};
  let grid = "", dots = "", marks = "", pcs = "", labels = "";

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (!playable(i, j)) continue;
    for (const [di, dj] of [[1, 1], [1, -1]]) {
      if (playable(i + di, j + dj)) {
        grid += '<line x1="' + X(i) + '" y1="' + Y(j) + '" x2="' + X(i + di) + '" y2="' + Y(j + dj) + '"/>';
      }
    }
    dots += '<circle class="dot" cx="' + X(i) + '" cy="' + Y(j) + '" r="3"/>';
  }

  (cfg.paths || []).forEach((path) => {
    const a = node(path.from), b = node(path.to);
    marks += '<line class="path" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" marker-end="url(#arrow)"/>';
  });
  (cfg.rings || []).forEach((ring) => {
    const p = node(ring.at);
    marks += '<circle class="ring ' + (ring.kind || "") + '" cx="' + p[0] + '" cy="' + p[1] + '" r="38"/>';
  });

  Object.keys(pieces).forEach((pos, index) => {
    const p = node(pos);
    const lift = cfg.lift && cfg.lift.at === pos;
    pcs += pieceSvg(p[0], p[1] - (lift ? 16 : 0), pieces[pos], {
      className: lift ? "lifted" : "",
      style: "--i:" + index
    });
  });

  if (cfg.coords !== false) {
    for (let i = 0; i < N; i++) labels += '<text class="coord" x="' + X(i) + '" y="782">' + FILES[i] + '</text>';
    for (let j = 0; j < N; j++) labels += '<text class="coord" x="28" y="' + (Y(j) + 6) + '">' + (8 - j) + '</text>';
  }

  const markLayer = '<g class="marks">' + marks + '</g>';
  svg.innerHTML = DEFS +
    '<g class="grid">' + grid + dots + '</g>' +
    (cfg.marksOnTop ? "" : markLayer) +
    '<g class="pieces">' + pcs + '</g>' +
    (cfg.marksOnTop ? markLayer : "") +
    '<g class="labels">' + labels + '</g>';
}

export function opening() {
  const map = {};
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (!playable(i, j)) continue;
    const rank = 8 - j;
    if (rank <= 3) map[FILES[i] + rank] = "bone";
    else if (rank >= 6) map[FILES[i] + rank] = "charcoal";
  }
  return map;
}
