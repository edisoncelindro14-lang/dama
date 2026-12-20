// Client-side routing: views swap inside one document, no page loads.
const PATHS = /^\/($|login$|register$|play$)/;
let render = () => {};

export function pathname() {
  const path = location.pathname.replace(/\/+$/, "");
  return path || "/";
}

export function go(path, { replace = false } = {}) {
  if (path === location.pathname + location.search) return;
  history[replace ? "replaceState" : "pushState"]({}, "", path);
  render();
}

export function start(onRender) {
  render = onRender;

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest && event.target.closest("a[href]");
    if (!link) return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;

    const url = new URL(link.href, location.origin);
    if (url.origin !== location.origin) return;
    // In-page anchors scroll; they are not route changes.
    if (url.hash && url.pathname === location.pathname) return;
    if (!PATHS.test(url.pathname)) return;

    event.preventDefault();
    go(url.pathname + url.search);
  });

  window.addEventListener("popstate", () => render());
  render();
}
