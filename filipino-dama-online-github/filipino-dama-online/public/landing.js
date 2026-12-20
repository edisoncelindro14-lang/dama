// DAMA landing page: draws the diagonal-point board and adds the parallax + crosshair cursor.
(function () {
  "use strict";

  var FILES = "abcdefgh", PAD = 64, STEP = 96;
  var X = function (i) { return PAD + i * STEP; };
  var Y = function (j) { return PAD + j * STEP; };
  function playable(i, j) { return i >= 0 && i < 8 && j >= 0 && j < 8 && (i + j) % 2 === 1; }
  function node(pos) { return [X(FILES.indexOf(pos[0])), Y(8 - Number(pos.slice(1)))]; }

  var DEFS =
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

  function piece(x, y, side, lifted, index) {
    var r = 34;
    var edge = side === "bone" ? "rgba(8,8,8,.35)" : "rgba(212,163,115,.30)";
    return '<g class="pc ' + side + (lifted ? " lifted" : "") + '" style="--i:' + (index || 0) + '">' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#' + side + ')" stroke="' + edge + '" stroke-width="1.4"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + (r - 8) + '" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="1"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#ffffff" opacity=".08" filter="url(#grain)"/>' +
      '<circle cx="' + (x - r * 0.3) + '" cy="' + (y - r * 0.32) + '" r="' + (r * 0.34) + '" fill="rgba(255,255,255,.07)"/>' +
    '</g>';
  }

  function render(svg, cfg) {
    if (!svg) return;
    cfg = cfg || {};
    var pieces = cfg.pieces || {};
    var grid = "", dots = "", marks = "", pcs = "", labels = "";
    var i, j, k, p;

    for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) {
      if (!playable(i, j)) continue;
      var pairs = [[1, 1], [1, -1]];
      for (k = 0; k < 2; k++) {
        var di = pairs[k][0], dj = pairs[k][1];
        if (playable(i + di, j + dj)) {
          grid += '<line x1="' + X(i) + '" y1="' + Y(j) + '" x2="' + X(i + di) + '" y2="' + Y(j + dj) + '"/>';
        }
      }
      dots += '<circle class="dot" cx="' + X(i) + '" cy="' + Y(j) + '" r="3"/>';
    }

    (cfg.paths || []).forEach(function (path) {
      var a = node(path.from), b = node(path.to);
      marks += '<line class="path" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" marker-end="url(#arrow)"/>';
    });
    (cfg.rings || []).forEach(function (ring) {
      p = node(ring.at);
      marks += '<circle class="ring ' + (ring.kind || "") + '" cx="' + p[0] + '" cy="' + p[1] + '" r="38"/>';
    });

    Object.keys(pieces).forEach(function (pos, index) {
      p = node(pos);
      var lift = cfg.lift && cfg.lift.at === pos;
      pcs += piece(p[0], p[1] - (lift ? 16 : 0), pieces[pos], lift, index);
    });

    if (cfg.coords !== false) {
      for (i = 0; i < 8; i++) labels += '<text class="coord" x="' + X(i) + '" y="782">' + FILES[i] + '</text>';
      for (j = 0; j < 8; j++) labels += '<text class="coord" x="28" y="' + (Y(j) + 6) + '">' + (8 - j) + '</text>';
    }

    var markLayer = '<g class="marks">' + marks + '</g>';
    svg.innerHTML = DEFS +
      '<g class="grid">' + grid + dots + '</g>' +
      (cfg.marksOnTop ? "" : markLayer) +
      '<g class="pieces">' + pcs + '</g>' +
      (cfg.marksOnTop ? markLayer : "") +
      '<g class="labels">' + labels + '</g>';
  }

  function opening() {
    var map = {};
    for (var i = 0; i < 8; i++) for (var j = 0; j < 8; j++) {
      if (!playable(i, j)) continue;
      var rank = 8 - j;
      if (rank <= 3) map[FILES[i] + rank] = "bone";
      else if (rank >= 6) map[FILES[i] + rank] = "charcoal";
    }
    return map;
  }

  // 01 — the opening position, with C3 lifting toward D4.
  var heroPieces = opening();
  delete heroPieces.c3;
  render(document.getElementById("hero-board"), {
    pieces: heroPieces,
    paths: [{ from: "c3", to: "d4" }],
    rings: [{ at: "d4" }],
    lift: { at: "c3" }
  });

  // 02 — a macro crop of the surface.
  render(document.getElementById("detail-board"), { pieces: opening(), coords: false });

  // 03 — a compulsory double capture: C3 takes D4, lands E5, takes F6, lands G7.
  render(document.getElementById("move-board"), {
    pieces: { c3: "bone", d4: "charcoal", f6: "charcoal" },
    paths: [{ from: "c3", to: "e5" }, { from: "e5", to: "g7" }],
    rings: [{ at: "g7", kind: "ghost" }],
    coords: false,
    marksOnTop: true
  });

  // The camera shifts with the pointer: pieces travel further than the grid.
  var hero = document.querySelector(".hero");
  var heroBoard = document.getElementById("hero-board");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (hero && heroBoard && !still) {
    var gridLayer = heroBoard.querySelector(".grid");
    var pieceLayer = heroBoard.querySelector(".pieces");
    var raf = 0, tx = 0, ty = 0;
    var apply = function () {
      raf = 0;
      if (gridLayer) gridLayer.style.transform = "translate(" + (tx * 9).toFixed(2) + "px," + (ty * 9).toFixed(2) + "px)";
      if (pieceLayer) pieceLayer.style.transform = "translate(" + (tx * 20).toFixed(2) + "px," + (ty * 20).toFixed(2) + "px)";
    };
    hero.addEventListener("pointermove", function (e) {
      var box = hero.getBoundingClientRect();
      tx = (e.clientX - box.left) / box.width - 0.5;
      ty = (e.clientY - box.top) / box.height - 0.5;
      if (!raf) raf = window.requestAnimationFrame(apply);
    });
    hero.addEventListener("pointerleave", function () { tx = 0; ty = 0; apply(); });
  }

  // Sections rise into place as they enter the viewport.
  if (!still && "IntersectionObserver" in window) {
    var reveals = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        reveals.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    document.querySelectorAll(".section-head, .detail, .specs, .move-figure, .move-copy, .foot-mark, .foot-row").forEach(function (el) {
      el.classList.add("reveal");
      reveals.observe(el);
    });
  }

  // Crosshair cursor, fine pointers only.
  var cursor = document.querySelector(".cursor");
  if (cursor && window.matchMedia("(pointer: fine)").matches) {
    document.body.classList.add("has-cursor");
    cursor.style.transform = "translate(" + (window.innerWidth / 2) + "px," + (window.innerHeight / 2) + "px)";
    window.addEventListener("pointermove", function (e) {
      cursor.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
    }, { passive: true });
    document.addEventListener("pointerover", function (e) {
      var hot = !!(e.target.closest && e.target.closest("a,button"));
      document.body.classList.toggle("cursor-hot", hot);
    });
  }
})();
