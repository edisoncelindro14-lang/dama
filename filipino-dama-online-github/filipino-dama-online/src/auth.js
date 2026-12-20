// Player accounts: scrypt-hashed passwords and persistent sessions in one JSON file.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const COOKIE = "dama_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, in seconds
// Vercel only allows writes to /tmp, and that disk is per-instance and temporary.
const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/dama" : path.join(__dirname, "..", "data"));
const STORE = path.join(DATA_DIR, "accounts.json");

let db = null;

function load() {
  if (db) return db;
  let raw = null;
  try { raw = JSON.parse(fs.readFileSync(STORE, "utf8")); } catch (err) { raw = null; }
  db = {
    users: Array.isArray(raw && raw.users) ? raw.users : [],
    sessions: Array.isArray(raw && raw.sessions) ? raw.sessions : []
  };
  const now = Date.now();
  db.sessions = db.sessions.filter(s => s.expiresAt > now);
  return db;
}

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = STORE + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, STORE);
}

function fail(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function text(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

function publicUser(user) {
  return { id: user.id, name: user.name };
}

function passwordMatches(user, password) {
  const expected = Buffer.from(user.hash, "hex");
  const actual = Buffer.from(hashPassword(password, user.salt), "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function register(body) {
  load();
  const name = text(body.name, 18);
  const password = String(body.password || "");
  if (name.length < 2) throw fail("Choose a username with at least 2 characters.");
  if (password.length < 8) throw fail("Use a password with at least 8 characters.");
  if (db.users.some(u => u.name.toLowerCase() === name.toLowerCase())) {
    throw fail("That username is taken. Sign in instead.");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const user = {
    id: crypto.randomUUID(),
    name,
    salt,
    hash: hashPassword(password, salt),
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  save();
  return publicUser(user);
}

function login(body) {
  load();
  const name = text(body.name, 18).toLowerCase();
  const password = String(body.password || "");
  const user = db.users.find(u => u.name.toLowerCase() === name && passwordMatches(u, password));
  if (!user) throw fail("Username or password is incorrect.");
  return publicUser(user);
}

function createSession(userId) {
  load();
  const token = crypto.randomBytes(32).toString("hex");
  db.sessions.push({ token, userId, expiresAt: Date.now() + SESSION_MAX_AGE * 1000 });
  save();
  return token;
}

function sessionUser(token) {
  if (!token) return null;
  load();
  const session = db.sessions.find(s => s.token === token && s.expiresAt > Date.now());
  if (!session) return null;
  const user = db.users.find(u => u.id === session.userId);
  return user ? publicUser(user) : null;
}

function destroySession(token) {
  if (!token) return;
  load();
  const before = db.sessions.length;
  db.sessions = db.sessions.filter(s => s.token !== token);
  if (db.sessions.length !== before) save();
}

module.exports = { COOKIE, SESSION_MAX_AGE, register, login, createSession, sessionUser, destroySession, publicUser };
