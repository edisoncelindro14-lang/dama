// View 01 — the opening position: hero board, the grid, the compulsory capture.
import { diagram, opening } from "../board.js";

const markup = `
<section class="hero" id="top">
  <p class="eyebrow mono">Filipino Dama <span aria-hidden="true">/</span> Eight by eight</p>

  <div class="hero-stage">
    <svg id="hero-board" class="board" viewBox="0 0 800 800" role="img" aria-label="Top-down view of a Dama board: twelve bone and twelve charcoal pieces resting on the diagonal points."></svg>
    <h1 class="title"><span class="da">DA</span><span class="ma">MA</span></h1>
  </div>

  <div class="hero-foot">
    <p class="lede">Sixty-four points. Twelve pieces a side. One rule that cannot be broken — every capture must be taken.</p>
    <a class="cta" href="/play" data-link><span>Enter the board</span><span class="arrow" aria-hidden="true">&#8594;</span></a>
  </div>
</section>

<section class="anatomy" id="grid">
  <div class="section-head">
    <p class="mono index">02 / The Grid</p>
    <h2>Anatomy of<br>the <em>diagonal</em><br>point</h2>
  </div>

  <figure class="detail">
    <svg id="detail-board" class="board" viewBox="304 500 336 336" role="img" aria-label="Macro crop of the board surface: bone pieces resting on polished diagonal grid lines."></svg>
    <figcaption class="mono">Macro &middot; 1:1 surface</figcaption>
  </figure>

  <dl class="specs">
    <div><dt>Grid</dt><dd>Eight by eight intersection points — thirty-two of them playable.</dd></div>
    <div><dt>Set</dt><dd>Twenty-four pieces, twelve a side, on the three nearest ranks.</dd></div>
    <div><dt>Opening</dt><dd>Light moves first.</dd></div>
    <div><dt>March</dt><dd>A man steps one point diagonally forward.</dd></div>
    <div><dt>Capture</dt><dd>Compulsory, in all four directions, and always the longest route.</dd></div>
    <div><dt>Dama</dt><dd>The crowned king flies any distance along an open diagonal and captures at range.</dd></div>
    <div><dt>Promotion</dt><dd>A piece crowns only when its whole turn ends on the far rank.</dd></div>
    <div><dt>Ending</dt><dd>No pieces left, or no legal move.</dd></div>
  </dl>
</section>

<section class="move" id="move">
  <figure class="move-figure">
    <svg id="move-board" class="board" viewBox="176 80 544 544" role="img" aria-label="Diagram of a double capture: a bone man on C3 jumps a charcoal piece on D4 to land on E5, then jumps the piece on F6 to land on G7."></svg>
    <figcaption class="mono">C3 &#8594; G7 &middot; two captures, one turn</figcaption>
  </figure>

  <div class="move-copy">
    <p class="mono index">03 / The Move</p>
    <h2><em>Compulsory.</em></h2>
    <p class="lede">You cannot decline a capture, and you cannot take the shorter one. The board decides how far a turn travels.</p>
    <ol class="steps">
      <li><span class="mono">01</span>A man on C3 sees a charcoal piece on D4.</li>
      <li><span class="mono">02</span>It lands on E5, and D4 leaves the board.</li>
      <li><span class="mono">03</span>From E5 a second jump is open: F6 falls, G7 is the landing.</li>
      <li><span class="mono">04</span>The turn ends only when no further capture exists.</li>
    </ol>
    <a class="cta" href="/play" data-link><span>Play a game</span><span class="arrow" aria-hidden="true">&#8594;</span></a>
  </div>
</section>

<footer class="foot">
  <p class="foot-mark" aria-hidden="true">DAMA</p>
  <div class="foot-row">
    <p class="mono">&copy; 2026 Pinoy Dama Online</p>
    <nav class="mono" aria-label="Footer">
      <a href="/play" data-link>Play</a>
      <a href="#grid">The Grid</a>
      <a href="#move">The Move</a>
      <a href="#top">Top</a>
    </nav>
    <p class="mono">Manila &middot; the diagonal point</p>
  </div>
</footer>
`;

export function mount(view) {
  view.innerHTML = markup;

  // 01 — the opening position, with C3 lifting toward D4.
  const heroPieces = opening();
  delete heroPieces.c3;
  diagram(view.querySelector("#hero-board"), {
    pieces: heroPieces,
    paths: [{ from: "c3", to: "d4" }],
    rings: [{ at: "d4" }],
    lift: { at: "c3" }
  });

  // 02 — a macro crop of the surface.
  diagram(view.querySelector("#detail-board"), { pieces: opening(), coords: false });

  // 03 — a compulsory double capture: C3 takes D4, lands E5, takes F6, lands G7.
  diagram(view.querySelector("#move-board"), {
    pieces: { c3: "bone", d4: "charcoal", f6: "charcoal" },
    paths: [{ from: "c3", to: "e5" }, { from: "e5", to: "g7" }],
    rings: [{ at: "g7", kind: "ghost" }],
    coords: false,
    marksOnTop: true
  });

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const off = [];

  // The camera shifts with the pointer: pieces travel further than the grid.
  const hero = view.querySelector(".hero");
  const heroBoard = view.querySelector("#hero-board");
  if (hero && heroBoard && !still) {
    const gridLayer = heroBoard.querySelector(".grid");
    const pieceLayer = heroBoard.querySelector(".pieces");
    let raf = 0, tx = 0, ty = 0;
    const apply = () => {
      raf = 0;
      if (gridLayer) gridLayer.style.transform = "translate(" + (tx * 9).toFixed(2) + "px," + (ty * 9).toFixed(2) + "px)";
      if (pieceLayer) pieceLayer.style.transform = "translate(" + (tx * 20).toFixed(2) + "px," + (ty * 20).toFixed(2) + "px)";
    };
    const move = (event) => {
      const box = hero.getBoundingClientRect();
      tx = (event.clientX - box.left) / box.width - 0.5;
      ty = (event.clientY - box.top) / box.height - 0.5;
      if (!raf) raf = window.requestAnimationFrame(apply);
    };
    const leave = () => { tx = 0; ty = 0; apply(); };
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", leave);
    off.push(() => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
    });
  }

  // Sections rise into place as they enter the viewport.
  if (!still && "IntersectionObserver" in window) {
    const reveals = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        reveals.unobserve(entry.target);
      });
    }, { threshold: 0.15 });
    view.querySelectorAll(".section-head, .detail, .specs, .move-figure, .move-copy, .foot-mark, .foot-row").forEach((el) => {
      el.classList.add("reveal");
      reveals.observe(el);
    });
    off.push(() => reveals.disconnect());
  }

  // Crosshair cursor, fine pointers only.
  const cursor = document.querySelector(".cursor");
  if (cursor && window.matchMedia("(pointer: fine)").matches) {
    document.body.classList.add("has-cursor");
    cursor.style.transform = "translate(" + (window.innerWidth / 2) + "px," + (window.innerHeight / 2) + "px)";
    const track = (event) => {
      cursor.style.transform = "translate(" + event.clientX + "px," + event.clientY + "px)";
    };
    const hot = (event) => {
      const onControl = !!(event.target.closest && event.target.closest("a,button"));
      document.body.classList.toggle("cursor-hot", onControl);
    };
    window.addEventListener("pointermove", track, { passive: true });
    document.addEventListener("pointerover", hot);
    off.push(() => {
      window.removeEventListener("pointermove", track);
      document.removeEventListener("pointerover", hot);
      document.body.classList.remove("has-cursor", "cursor-hot");
    });
  }

  return () => off.forEach((fn) => fn());
}
