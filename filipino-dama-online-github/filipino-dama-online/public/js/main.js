// The app shell: one document, views swapped by the router.
import { start, go, pathname } from "./router.js";
import { me, signOut } from "./session.js";

const nav = document.getElementById("nav");
const view = document.getElementById("view");

let cleanup = null;

const escape = (value) => String(value == null ? "" : value)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function renderNav(user, path) {
  const parts = [];
  if (path === "/") {
    parts.push('<a href="#grid">The Grid</a>', '<a href="#move">The Move</a>');
  }
  if (user) {
    parts.push('<span class="who">' + escape(user.name) + '</span>');
    parts.push('<a class="btn" href="/play" data-link>Play</a>');
    parts.push('<button class="link" type="button" data-signout>Sign out</button>');
  } else {
    if (path !== "/login") parts.push('<a href="/login" data-link>Log in</a>');
    if (path !== "/register") parts.push('<a href="/register" data-link>Create account</a>');
    parts.push('<a class="btn" href="/play" data-link>Play</a>');
  }
  nav.innerHTML = parts.join("");
  const out = nav.querySelector("[data-signout]");
  if (out) out.addEventListener("click", () => { signOut(); go("/"); });
}

async function render() {
  const path = pathname();
  if (cleanup) {
    try { cleanup(); } catch { /* view already gone */ }
    cleanup = null;
  }

  const user = await me();
  if (path === "/play" && !user) return go("/login", { replace: true });
  if ((path === "/login" || path === "/register") && user) return go("/play", { replace: true });

  renderNav(user, path);
  document.body.dataset.view = path === "/" ? "landing" : path.slice(1);
  view.innerHTML = "";

  let mounted;
  if (path === "/login" || path === "/register") {
    const module = await import("./views/auth.js");
    mounted = module.mount(view, path === "/login" ? "login" : "register");
  } else if (path === "/play") {
    const module = await import("./views/play.js");
    mounted = module.mount(view, user);
  } else {
    const module = await import("./views/landing.js");
    mounted = module.mount(view);
  }

  cleanup = typeof mounted === "function" ? mounted : null;
  window.scrollTo(0, 0);
  view.classList.remove("view-in");
  void view.offsetWidth;
  view.classList.add("view-in");
}

start(render);
