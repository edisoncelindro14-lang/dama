const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");
const auth = require("./src/auth");
const { initialState, legalMoves, applyMove, winner, publicState } = require("./src/game");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });

app.use(express.json());

function readCookie(header, name) {
  for (const part of String(header || "").split(";")) {
    const cut = part.indexOf("=");
    if (cut < 0) continue;
    if (part.slice(0, cut).trim() !== name) continue;
    return decodeURIComponent(part.slice(cut + 1).trim());
  }
  return null;
}
function cookieHeader(value, maxAge) {
  return `${auth.COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}
// Sessions travel as a bearer token the app keeps itself, with the cookie as a fallback.
function bearer(req) {
  const header = String(req.headers.authorization || "");
  return header.slice(0, 7).toLowerCase() === "bearer " ? header.slice(7).trim() : null;
}
function sessionToken(req) {
  return bearer(req) || readCookie(req.headers.cookie, auth.COOKIE);
}
function sessionUser(req) {
  return auth.sessionUser(sessionToken(req));
}

app.post("/api/auth/register", (req, res) => {
  try {
    const user = auth.register(req.body || {});
    const token = auth.createSession(user.id);
    res.setHeader("Set-Cookie", cookieHeader(token, auth.SESSION_MAX_AGE));
    res.json({ user, token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post("/api/auth/login", (req, res) => {
  try {
    const user = auth.login(req.body || {});
    const token = auth.createSession(user.id);
    res.setHeader("Set-Cookie", cookieHeader(token, auth.SESSION_MAX_AGE));
    res.json({ user, token });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post("/api/auth/logout", (req, res) => {
  auth.destroySession(sessionToken(req));
  res.setHeader("Set-Cookie", cookieHeader("", 0));
  res.json({ ok: true });
});
app.get("/api/auth/me", (req, res) => {
  const user = sessionUser(req);
  if (!user) return res.status(401).json({ error: "Not signed in." });
  res.json({ user });
});

// One document: the app renders every view itself.
const appPage = path.join(__dirname, "public", "index.html");
app.get(["/", "/login", "/register", "/play"], (_req, res) => res.sendFile(appPage));
// Old links keep working.
app.get(["/login.html", "/register.html", "/play.html"], (req, res) => res.redirect(301, req.path.slice(0, -5)));

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req,res)=>res.json({ok:true, service:"filipino-dama-online"}));

const rooms = new Map();
const waiting = [];
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();

function roomView(room) {
  return { code:room.code, players:room.players.map(p=>({id:p.id,name:p.name,side:p.side,connected:p.connected})), state:publicState(room.state) };
}
function emitRoom(room) { io.to(room.code).emit("room:update", roomView(room)); }
function removeFromWaiting(id) {
  const i=waiting.findIndex(x=>x.id===id); if(i>=0) waiting.splice(i,1);
}
function leaveRoom(socket) {
  const roomCode=socket.data.roomCode; if(!roomCode) return;
  const room=rooms.get(roomCode); socket.leave(roomCode); socket.data.roomCode=null;
  if(!room) return;
  const player=room.players.find(p=>p.id===socket.id);
  if(player) player.connected=false;
  if(room.players.every(p=>!p.connected)){rooms.delete(roomCode);return;}
  emitRoom(room);
}
// Every connection belongs to a signed-in account.
io.use((socket, next) => {
  const handshake = socket.handshake;
  const token = (handshake.auth && handshake.auth.token) || readCookie(handshake.headers.cookie, auth.COOKIE);
  const user = auth.sessionUser(token);
  if (!user) return next(new Error("AUTH_REQUIRED"));
  socket.data.user = user;
  next();
});
io.on("connection", socket=>{
  const playerName = () => socket.data.user.name;
  socket.on("room:create", (_payload, ack=()=>{})=>{
    leaveRoom(socket); removeFromWaiting(socket.id);
    let c=code(); while(rooms.has(c)) c=code();
    const room={code:c,players:[{id:socket.id,name:playerName(),side:"white",connected:true}],state:initialState(),status:"waiting"};
    rooms.set(c,room); socket.join(c); socket.data.roomCode=c;
    ack({ok:true,room:roomView(room)});
  });
  socket.on("room:join", ({code:raw}={}, ack=()=>{})=>{
    const c=String(raw||"").trim().toUpperCase(), room=rooms.get(c);
    if(!room) return ack({ok:false,error:"Room not found."});
    if(room.players.length>=2) return ack({ok:false,error:"This room is full."});
    if(room.status==="playing") return ack({ok:false,error:"This game has already started."});
    leaveRoom(socket); removeFromWaiting(socket.id);
    room.players.push({id:socket.id,name:playerName(),side:"black",connected:true});
    room.status="playing"; socket.join(c); socket.data.roomCode=c;
    emitRoom(room); ack({ok:true,room:roomView(room)});
  });
  socket.on("match:quick", (_payload, ack=()=>{})=>{
    leaveRoom(socket); removeFromWaiting(socket.id);
    let opponent;
    while(waiting.length&&!opponent){const candidate=waiting.shift();if(candidate.id!==socket.id&&io.sockets.sockets.has(candidate.id))opponent=candidate;}
    if(!opponent){waiting.push({id:socket.id,name:playerName()});socket.data.waiting=true;return ack({ok:true,waiting:true});}
    const other=io.sockets.sockets.get(opponent.id);
    let c=code();while(rooms.has(c))c=code();
    const room={code:c,players:[{id:other.id,name:opponent.name,side:"white",connected:true},{id:socket.id,name:playerName(),side:"black",connected:true}],state:initialState(),status:"playing"};
    rooms.set(c,room); other.data.roomCode=c;socket.data.roomCode=c;other.data.waiting=false;
    other.join(c);socket.join(c);emitRoom(room);ack({ok:true,room:roomView(room)});
    other.emit("match:found",roomView(room));
  });
  socket.on("move", ({from,to}, ack=()=>{})=>{
    const room=rooms.get(socket.data.roomCode);
    if(!room||room.status!=="playing")return ack({ok:false,error:"No active game."});
    const player=room.players.find(p=>p.id===socket.id);
    if(!player||player.side!==room.state.turn)return ack({ok:false,error:"It is not your turn."});
    const moves=legalMoves(room.state);
    const move=moves.find(m=>m.from===from&&m.to===to);
    if(!move)return ack({ok:false,error:"Illegal move. Follow the mandatory-capture rules."});
    room.state=applyMove(room.state,move);
    const won=winner(room.state);
    if(won){room.status="finished";room.state.result=won;}
    emitRoom(room);ack({ok:true});
  });
  socket.on("game:resign",ack=>{
    const room=rooms.get(socket.data.roomCode);
    if(!room)return;
    const player=room.players.find(p=>p.id===socket.id);
    if(player){room.status="finished";room.state.result=player.side==="white"?"black":"white";room.state.resultReason="resignation";emitRoom(room);}
    if(ack)ack({ok:true});
  });
  socket.on("disconnect",()=>{
    removeFromWaiting(socket.id);
    const room=rooms.get(socket.data.roomCode);if(!room)return;
    const p=room.players.find(x=>x.id===socket.id);if(p)p.connected=false;
    emitRoom(room);
  });
});
const PORT=process.env.PORT||3000;
// On Vercel this file is loaded by api/index.js, which exports the server instead of listening.
if(require.main===module){
  server.listen(PORT,()=>console.log(`Filipino Dama listening on ${PORT}`));
}
module.exports=server;
