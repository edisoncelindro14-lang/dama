// The app keeps its own session token, so signing in never depends on a page reload.
const KEY = "dama_token";

export function token() {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}

export function setToken(value) {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
}

export async function api(path, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const current = token();
  if (current) headers.Authorization = "Bearer " + current;

  const res = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) setToken("");
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data;
}

export async function me() {
  // Always ask the server: it also accepts the httpOnly session cookie, so a
  // session created by registering survives even when the stored token is gone.
  try {
    const data = await api("/api/auth/me");
    return data.user || null;
  } catch {
    return null;
  }
}

export async function signIn(path, body) {
  const data = await api(path, { method: "POST", body });
  setToken(data.token);
  return data.user;
}

export function signOut() {
  const current = token();
  setToken("");
  if (!current) return;
  fetch("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: "Bearer " + current }
  }).catch(() => {});
}
