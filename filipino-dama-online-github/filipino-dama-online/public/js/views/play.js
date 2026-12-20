// View 03 — the match: lobby, live board and moves.
import { DEFS, pieceSvg, FILES } from "../board.js";
import { token, signOut } from "../session.js";
import { go } from "../router.js";

const markup = (name) => `
<section class="play">
  <div class="play-head">
    <p class="mono index">03 / The Match</p>
    <h1>Take a seat,<br><em>${name}</em>.</h1>
    <p class="lede">Quick match pairs you with the next player waiting. A private room needs a six-letter code.</p>
  </div>

  <section id="lobby" class="panel">
    <div class="actions">
      <button id="quick" class="primary">Quick match</button>
      <button id="create">Create private room</button>
    </div>
    <div class="join">
      <input id="roomCode" maxlength="6" placeholder="6-letter room code" autocomplete="off">
      <button id="join">Join room</button>
    </div>
    <p id="lobbyMsg" class="hint">Quick Match pairs you with another player who is waiting.</p>
  </section>

  <section id="game" hidden>
    <div class="gamebar panel">
      <div><strong id="turnText">Waiting for opponent…</strong><small id="roomText"></small></div>
      <div class="gamebuttons">
        <button id="copy" class="ghost">Copy room code</button>
        <button id="resign" class="danger">Resign</button>
      </div>
    </div>
    <div class="board-shell">
      <svg id="board" class="board" viewBox="0 0 800 800" role="img" aria-label="Filipino Dama board"></svg>
    </div>
    <div class="panel play-foot">
      <div id="notice">Select one of your pieces.</div>
      <div class="players"><span id="whitePlayer">Bone</span><span id="blackPlayer">Charcoal</span></div>
    </div>
  </section>

  <details class="panel rulebook">
    <summary>How to play Filipino Dama</summary>
    <ul>
      <li>Each player starts with 12 pieces on the first three rows.</li>
      <li>Regular pieces move one diagonal point forward.</li>
      <li>Regular pieces capture forward or backward.</li>
      <li>Captures are compulsory. You must choose a route that captures the greatest number of pieces.</li>
      <li>If maximum capture routes tie, a route capturing more opposing Dama is preferred.</li>
      <li>Dama can slide along open diagonals and capture at a distance, landing on an empty point beyond the captured piece.</li>
      <li>A piece is promoted when its complete move ends on the opponent's back row.</li>
    </ul>
    <p class="hint">Rules are implemented server-side. See README for the documented rule profile and known regional variations.</p>
  </details>
</section>
`;

const escape = (value) => String(value == null ? "" : value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function mount(view, user) {
  view.innerHTML = markup(escape(user.name));

  const $ = (id) => view.querySelector("#" + id);
  // Vercel Functions pin a connection to one instance, so skip the polling
  // handshake there and go straight to the WebSocket transport.
  const onVercel = location.hostname.endsWith(".vercel.app");
  const socket = io(Object.assign({ auth: { token: token() } }, onVercel ? { transports: ["websocket"] } : {}));

  const X0 = 105, Y0 = 695, STEP = 84;
  const xy = (x, y) => [X0 + x * STEP, Y0 - (y - 1) * STEP];
  const parse = (pos) => [FILES.indexOf(pos[0]), Number(pos.slice(1))];
  // Ranks run 1..8 here, so the board's own 0-based helper does not apply.
  const onBoard = (x, y) => x >= 0 && x < 8 && y >= 1 && y <= 8 && (x + y) % 2 === 1;
  const material = (side) => (side === "white" ? "bone" : "charcoal");

  let mySide = null, room = null, selected = null, state = null, legal = [], intro = true, lastMoveKey = "";

  const say = (text) => { $("notice").textContent = text; };
  const tellLobby = (text) => { $("lobbyMsg").textContent = text; };

  function renderBoard() {
    if (!state) return;
    let grid = "", labels = "", svg = "";

    for (let y = 1; y <= 8; y++) for (let x = 0; x < 8; x++) {
      if (!onBoard(x, y)) continue;
      for (const [dx, dy] of [[1, 1], [-1, 1]]) {
        if (!onBoard(x + dx, y + dy)) continue;
        const [x1, y1] = xy(x, y), [x2, y2] = xy(x + dx, y + dy);
        grid += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
      }
      const [dx, dy] = xy(x, y);
      grid += '<circle class="dot" cx="' + dx + '" cy="' + dy + '" r="3.2"/>';
    }

    for (let x = 0; x < 8; x++) {
      const [px] = xy(x, 1);
      labels += '<text class="coord" x="' + px + '" y="786">' + FILES[x] + '</text>';
    }
    for (let y = 1; y <= 8; y++) {
      const [, py] = xy(0, y);
      labels += '<text class="coord" x="24" y="' + (py + 6) + '">' + y + '</text>';
    }

    const move = state.lastMove;
    const fresh = !!(move && move.from + move.to !== lastMoveKey);
    if (move) lastMoveKey = move.from + move.to;

    const targets = legal.filter((m) => m.from === selected);
    let index = 0;

    for (let y = 1; y <= 8; y++) for (let x = 0; x < 8; x++) {
      if (!onBoard(x, y)) continue;
      const key = FILES[x] + y;
      const [px, py] = xy(x, y);
      const isSelected = key === selected;
      const isTarget = targets.some((m) => m.to === key);
      svg += '<g class="node' + (isSelected ? " selected" : "") + (isTarget ? " target" : "") + '" data-pos="' + key + '">' +
        '<circle class="halo" cx="' + px + '" cy="' + py + '" r="32"/>';

      const piece = state.pieces[key];
      if (piece) {
        const cls = material(piece.side) + (intro ? " in" : "") + (fresh && move.to === key ? " moved" : "");
        svg += pieceSvg(px, py, material(piece.side), { r: 27, className: cls, style: "--i:" + index++ });
        if (piece.king) svg += '<text class="crown" x="' + px + '" y="' + (py + 1) + '">&#9819;</text>';
      }
      svg += '</g>';
    }

    if (fresh) {
      for (const taken of move.captures) {
        const [cx, cy] = xy(...parse(taken));
        svg += '<circle class="capture-fade" cx="' + cx + '" cy="' + cy + '" r="27"/>';
      }
    }
    intro = false;

    const board = $("board");
    board.innerHTML = DEFS +
      '<g class="grid">' + grid + '</g>' +
      svg +
      '<g class="labels">' + labels + '</g>';
    board.querySelectorAll(".node").forEach((node) => {
      node.addEventListener("click", () => tap(node.dataset.pos));
    });

    const turn = state.turn === "white" ? "Bone" : "Charcoal";
    const label = state.result
      ? (state.result === "draw" ? "Game drawn" : (state.result === "white" ? "Bone wins" : "Charcoal wins"))
      : turn + " to move";
    const turnText = $("turnText");
    if (turnText.textContent !== label) {
      turnText.textContent = label;
      turnText.classList.remove("swap");
      void turnText.offsetWidth;
      turnText.classList.add("swap");
    }

    if (state.result) say(state.resultReason || "Game finished.");
    else if (state.turn !== mySide) say("Waiting for your opponent's move.");
    else say(selected ? "Choose a highlighted destination." : "Select one of your pieces.");
  }

  function showRoom(next) {
    room = next;
    state = next.state;
    legal = state.legalMoves || [];
    intro = true;
    lastMoveKey = "";
    const mine = next.players.find((p) => p.id === socket.id);
    if (mine) mySide = mine.side;
    $("lobby").hidden = true;
    const game = $("game");
    game.hidden = false;
    game.classList.remove("enter");
    void game.offsetWidth;
    game.classList.add("enter");
    $("roomText").textContent = "Room " + next.code + " · you play " + (mySide === "white" ? "bone" : mySide === "black" ? "charcoal" : "a spectator seat");
    const white = next.players.find((p) => p.side === "white");
    const black = next.players.find((p) => p.side === "black");
    $("whitePlayer").textContent = "Bone · " + (white ? white.name : "waiting");
    $("blackPlayer").textContent = "Charcoal · " + (black ? black.name : "waiting");
    renderBoard();
  }

  function tap(pos) {
    if (!state || state.result || state.turn !== mySide) return;
    if (selected) {
      const move = legal.find((m) => m.from === selected && m.to === pos);
      if (move) {
        socket.emit("move", { from: move.from, to: move.to }, (result) => {
          if (!result.ok) say(result.error);
        });
        selected = null;
        return;
      }
    }
    if (state.pieces[pos] && state.pieces[pos].side === mySide) {
      selected = pos;
      renderBoard();
      if (!legal.some((m) => m.from === pos)) say("No legal move for this piece. A capture elsewhere may be compulsory.");
    } else {
      selected = null;
      renderBoard();
    }
  }

  function ask(event, payload) {
    socket.emit(event, payload, (result) => {
      if (!result.ok) tellLobby(result.error);
      else if (result.waiting) tellLobby("Searching for another player… Keep this seat open.");
      else if (result.room) showRoom(result.room);
    });
  }

  $("create").onclick = () => ask("room:create", {});
  $("join").onclick = () => ask("room:join", { code: $("roomCode").value });
  $("quick").onclick = () => ask("match:quick", {});
  $("copy").onclick = async () => {
    if (!room) return;
    try { await navigator.clipboard.writeText(room.code); say("Room code copied: " + room.code); }
    catch { say("Room code: " + room.code); }
  };
  $("resign").onclick = () => {
    if (confirm("Resign this game?")) socket.emit("game:resign");
  };

  socket.on("room:update", (next) => {
    if (!room || next.code !== room.code) return;
    room = next;
    state = next.state;
    legal = state.legalMoves || [];
    renderBoard();
  });
  socket.on("match:found", (next) => {
    const mine = next.players.find((p) => p.id === socket.id);
    mySide = (mine && mine.side) || "black";
    showRoom(next);
    tellLobby("Opponent found.");
  });
  socket.on("connect", () => tellLobby("Connected. Choose Quick Match or create a private room."));
  socket.on("disconnect", () => {
    if (!$("game").hidden) say("Connection lost. Create or join a room again.");
  });
  socket.on("connect_error", (error) => {
    if (error && error.message === "AUTH_REQUIRED") {
      signOut();
      go("/login");
    }
  });

  return () => {
    socket.removeAllListeners();
    socket.disconnect();
  };
}
