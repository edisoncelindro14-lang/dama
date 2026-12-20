// Views 01 & 02 — sign in and create account, inside the app shell.
import { signIn } from "../session.js";
import { go } from "../router.js";

const copy = {
  login: {
    index: "01 / Sign in",
    title: "Take<br>your <em>seat</em>.",
    lede: "Your name, your seat, your match. Sign in and the board pairs you with an opponent.",
    facts: ["Twelve pieces a side", "Compulsory captures", "Live multiplayer"],
    action: "/api/auth/login",
    button: "Sign in",
    switchText: "No account?",
    switchLabel: "Create one",
    switchHref: "/register"
  },
  register: {
    index: "02 / Create account",
    title: "Set<br>the <em>board</em>.",
    lede: "One account, twelve pieces, a seat at every match you are paired into.",
    facts: ["Name on the board", "Quick match and private rooms", "Play from any device"],
    action: "/api/auth/register",
    button: "Create account",
    switchText: "Already seated?",
    switchLabel: "Sign in",
    switchHref: "/login"
  }
};

function fields(mode) {
  const name = mode === "register"
    ? '<label><span class="mono">Player name</span><input name="name" type="text" maxlength="18" autocomplete="nickname" required></label>'
    : "";
  return name +
    '<label><span class="mono">Email</span><input name="email" type="email" autocomplete="email" required></label>' +
    '<label><span class="mono">Password</span><input name="password" type="password" autocomplete="' +
      (mode === "register" ? "new-password" : "current-password") + '" minlength="8" required></label>';
}

// The aside motif: the same diagonal-point grid, drawn line by line.
function paintMotif(svg) {
  if (!svg) return;
  const PAD = 40, STEP = 40, FILES = "abcdefgh";
  const px = (i) => PAD + i * STEP;
  const playable = (i, j) => i >= 0 && i < 8 && j >= 0 && j < 8 && (i + j) % 2 === 1;
  let lines = "", nodes = "", l = 0, n = 0;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    if (!playable(i, j)) continue;
    nodes += '<circle class="node" cx="' + px(i) + '" cy="' + px(j) + '" r="2.4" style="--i:' + (n++) + '"/>';
    [[1, 1], [1, -1]].forEach(([di, dj]) => {
      if (!playable(i + di, j + dj)) return;
      lines += '<line x1="' + px(i) + '" y1="' + px(j) + '" x2="' + px(i + di) + '" y2="' + px(j + dj) + '" style="--i:' + (l++) + '"/>';
    });
  }
  svg.innerHTML = lines + nodes + '<circle class="piece" cx="' + px(1) + '" cy="' + px(6) + '" r="9"/>';
}

export function mount(view, mode) {
  const text = copy[mode] || copy.login;
  view.innerHTML =
    '<section class="auth-shell">' +
      '<section class="auth-aside">' +
        '<p class="mono index">' + text.index + '</p>' +
        '<h1>' + text.title + '</h1>' +
        '<p class="lede">' + text.lede + '</p>' +
        '<ul class="facts mono">' + text.facts.map((f) => '<li>' + f + '</li>').join("") + '</ul>' +
        '<svg id="motif" class="motif" viewBox="0 0 360 360" aria-hidden="true"></svg>' +
      '</section>' +
      '<section class="auth-card">' +
        '<form id="auth-form" novalidate>' +
          fields(mode) +
          '<p class="form-msg" id="msg" role="alert"></p>' +
          '<button class="cta" type="submit"><span>' + text.button + '</span><span class="arrow" aria-hidden="true">&#8594;</span></button>' +
          '<p class="switch mono">' + text.switchText + ' <a href="' + text.switchHref + '" data-link>' + text.switchLabel + '</a></p>' +
        '</form>' +
      '</section>' +
    '</section>';

  paintMotif(view.querySelector("#motif"));

  const form = view.querySelector("#auth-form");
  const msg = view.querySelector("#msg");
  const submit = form.querySelector("button[type=submit]");
  const label = submit.querySelector("span");
  const buttonText = label.textContent;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    msg.textContent = "";
    const body = {};
    new FormData(form).forEach((value, key) => { body[key] = value; });
    submit.disabled = true;
    label.textContent = mode === "register" ? "Opening your seat…" : "Signing in…";
    try {
      await signIn(text.action, body);
      go("/play");
    } catch (error) {
      msg.textContent = error.message || "Something went wrong. Try again.";
      submit.disabled = false;
      label.textContent = buttonText;
    }
  });

  return () => {};
}
