const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");
const { initialState, legalMoves, applyMove, winner, publicState } = require("./src/game");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });
const SUPABASE_URL=(process.env.SUPABASE_URL||"").replace(/\/+$/,"");
const SUPABASE_ANON_KEY=process.env.SUPABASE_ANON_KEY||"";
const authRequired=Boolean(SUPABASE_URL&&SUPABASE_ANON_KEY);
app.use(express.static(path.join(__dirname, "public")));
app.use("/vendor/supabase-js", express.static(path.join(__dirname, "node_modules", "@supabase", "supabase-js", "dist", "umd")));
app.get("/health", (_req,res)=>res.json({ok:true, service:"filipino-dama-online"}));
// Public Supabase settings for the browser client. The anon key is public by design.
app.get("/api/config", (_req,res)=>res.json({supabaseUrl:SUPABASE_URL, supabaseAnonKey:SUPABASE_ANON_KEY, authRequired}));

const rooms = new Map();
const waiting = [];
const cleanName = v => String(v || "Player").trim().slice(0,18) || "Player";
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();

function roomView(room) {
  return { code:room.code, players:room.players.map(p=>({name:p.name,side:p.side,connected:p.connected})), state:publicState(room.state) };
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
// Players must present a valid Supabase session token. While Supabase credentials are
// absent (authRequired false) the game stays open so the app can still be used.
io.use(async (socket,next)=>{
  if(!authRequired)return next();
  const token=socket.handshake.auth?.token;
  if(!token)return next(new Error("Sign in to play."));
  try{
    const res=await fetch(`${SUPABASE_URL}/auth/v1/user`,{headers:{apikey:SUPABASE_ANON_KEY,Authorization:`Bearer ${token}`}});
    if(!res.ok)return next(new Error("Your session has expired. Please sign in again."));
    const user=await res.json();
    if(!user||!user.id)return next(new Error("Sign in to play."));
    socket.data.user={id:user.id,email:user.email};
    next();
  }catch{
    next(new Error("Could not verify your session. Please try again."));
  }
});
io.on("connection", socket=>{
  socket.on("room:create", ({name}, ack=()=>{})=>{
    leaveRoom(socket); removeFromWaiting(socket.id);
    let c=code(); while(rooms.has(c)) c=code();
    const room={code:c,players:[{id:socket.id,name:cleanName(name),side:"white",connected:true}],state:initialState(),status:"waiting"};
    rooms.set(c,room); socket.join(c); socket.data.roomCode=c;
    ack({ok:true,room:roomView(room)});
  });
  socket.on("room:join", ({code:raw,name}, ack=()=>{})=>{
    const c=String(raw||"").trim().toUpperCase(), room=rooms.get(c);
    if(!room) return ack({ok:false,error:"Room not found."});
    if(room.players.length>=2) return ack({ok:false,error:"This room is full."});
    if(room.status==="playing") return ack({ok:false,error:"This game has already started."});
    leaveRoom(socket); removeFromWaiting(socket.id);
    room.players.push({id:socket.id,name:cleanName(name),side:"black",connected:true});
    room.status="playing"; socket.join(c); socket.data.roomCode=c;
    emitRoom(room); ack({ok:true,room:roomView(room)});
  });
  socket.on("match:quick", ({name}, ack=()=>{})=>{
    leaveRoom(socket); removeFromWaiting(socket.id);
    let opponent;
    while(waiting.length&&!opponent){const candidate=waiting.shift();if(candidate.id!==socket.id&&io.sockets.sockets.has(candidate.id))opponent=candidate;}
    if(!opponent){waiting.push({id:socket.id,name:cleanName(name)});socket.data.waiting=true;return ack({ok:true,waiting:true});}
    const other=io.sockets.sockets.get(opponent.id);
    let c=code();while(rooms.has(c))c=code();
    const room={code:c,players:[{id:other.id,name:opponent.name,side:"white",connected:true},{id:socket.id,name:cleanName(name),side:"black",connected:true}],state:initialState(),status:"playing"};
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
// Local / Render: run the HTTP server. Serverless hosts (Vercel) import `app` only.
if(require.main===module)server.listen(PORT,()=>console.log(`Filipino Dama listening on ${PORT}`));
module.exports=app;
