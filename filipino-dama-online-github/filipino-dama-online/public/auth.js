// Sign in / create account: draws the board motif, posts to the auth API, lands on the board.
(function () {
  "use strict";

  // The aside motif: the same diagonal-point grid, drawn line by line.
  (function paintMotif() {
    var svg = document.getElementById("motif");
    if (!svg) return;
    var PAD = 40, STEP = 40, N = 8, FILES = "abcdefgh";
    var px = function (i) { return PAD + i * STEP; };
    var playable = function (i, j) { return i >= 0 && i < N && j >= 0 && j < N && (i + j) % 2 === 1; };
    var lines = "", nodes = "", l = 0, n = 0, i, j;
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) {
      if (!playable(i, j)) continue;
      nodes += '<circle class="node" cx="' + px(i) + '" cy="' + px(j) + '" r="2.4" style="--i:' + (n++) + '"/>';
      [[1, 1], [1, -1]].forEach(function (d) {
        if (!playable(i + d[0], j + d[1])) return;
        lines += '<line x1="' + px(i) + '" y1="' + px(j) + '" x2="' + px(i + d[0]) + '" y2="' + px(j + d[1]) + '" style="--i:' + (l++) + '"/>';
      });
    }
    svg.innerHTML = lines + nodes + '<circle class="piece" cx="' + px(1) + '" cy="' + px(6) + '" r="9"/>';
  })();

  var form = document.getElementById("form");
  if (!form) return;
  var msg = document.getElementById("msg");
  var submit = form.querySelector("button[type=submit]");

  var next = new URLSearchParams(location.search).get("next") || "/play.html";
  if (next.charAt(0) !== "/" || next.charAt(1) === "/") next = "/play.html";

  fetch("/api/auth/me").then(function (res) {
    if (res.ok) location.replace(next);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    msg.textContent = "";
    var body = {};
    new FormData(form).forEach(function (value, key) { body[key] = value; });
    submit.disabled = true;
    fetch(form.getAttribute("action"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, data: data };
      });
    }).then(function (result) {
      if (!result.ok) {
        msg.textContent = result.data.error || "Something went wrong. Try again.";
        submit.disabled = false;
        return;
      }
      location.assign(next);
    }).catch(function () {
      msg.textContent = "Network error. Try again.";
      submit.disabled = false;
    });
  });
})();
