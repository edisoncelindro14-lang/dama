const socket=io();
const $=id=>document.getElementById(id);
let mySide=null,room=null,selected=null,view=null,legal=[],me=null,boardIntro=true,lastMoveKey="";
const files="abcdefgh",X0=105,Y0=695,STEP=84;
const xy=(x,y)=>[X0+x*STEP,Y0-(y-1)*STEP],parse=s=>[files.indexOf(s[0]),Number(s.slice(1))],playable=(x,y)=>x>=0&&x<8&&y>=1&&y<=8&&((x+y)%2===1);
const loginUrl="/login.html?next=%2Fplay.html";
function msg(t){$("notice").textContent=t}
function lobbyMsg(t){$("lobbyMsg").textContent=t}
function setAccount(user){me=user;$("accountName").textContent=user.name;$("lobbyName").textContent=user.name;}
function showRoom(r){room=r;view=r.state;boardIntro=true;lastMoveKey="";const mine=r.players.find(p=>p.id===socket.id);if(mine)mySide=mine.side; if(!mySide&&r.players.length)mySide=r.players.find(p=>p.side)?.side;
 $("lobby").hidden=true;$("game").hidden=false;$("game").classList.add("enter");$("roomText").textContent=`Room ${r.code} · You are ${mySide||"spectator"}`;
 $("whitePlayer").textContent="⚪ "+(r.players.find(p=>p.side==="white")?.name||"Waiting for player");
 $("blackPlayer").textContent="⚫ "+(r.players.find(p=>p.side==="black")?.name||"Waiting for player");
 render();}
function render(){
 if(!view)return;
 const b=$("board");let s=`<rect width="800" height="800" fill="#c98545"/><path d="M55 40H760V760H55Z" fill="#ffd09d"/>`;
 for(let y=1;y<=8;y++)for(let x=0;x<8;x++)if(playable(x,y))for(const [dx,dy] of [[1,1],[-1,1]]){let a=x+dx,c=y+dy;if(playable(a,c)){let [x1,y1]=xy(x,y),[x2,y2]=xy(a,c);s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#17120e" stroke-width="4" stroke-linecap="round"/>`;}}
 for(let x=0;x<8;x++){let [px]=xy(x,1);s+=`<text class="coord" x="${px}" y="786">${files[x]}</text>`}
 for(let y=1;y<=8;y++){let [,py]=xy(0,y);s+=`<text class="coord" x="24" y="${py+6}">${y}</text>`}
 const fresh=!!(view.lastMove&&(view.lastMove.from+view.lastMove.to)!==lastMoveKey);
 if(view.lastMove)lastMoveKey=view.lastMove.from+view.lastMove.to;
 const targets=legal.filter(m=>m.from===selected);
 let idx=0;
 for(let y=1;y<=8;y++)for(let x=0;x<8;x++)if(playable(x,y)){let k=files[x]+y,[px,py]=xy(x,y),p=view.pieces[k],isSel=k===selected,isTarget=targets.some(m=>m.to===k);s+=`<g class="node ${isSel?"selected":""} ${isTarget?"target":""}" data-pos="${k}"><circle class="halo" cx="${px}" cy="${py}" r="32"/>`;if(p){const cls=`${p.side}${boardIntro?" in":""}${fresh&&view.lastMove.to===k?" moved":""}`;s+=`<circle class="piece ${cls}" style="--i:${idx++}" cx="${px}" cy="${py}" r="27"/>`;if(p.king)s+=`<text class="crown" x="${px}" y="${py+1}">♛</text>`;}s+="</g>";}
 if(fresh)for(const c of view.lastMove.captures){const [cx,cy]=xy(...parse(c));s+=`<circle class="capture-fade" cx="${cx}" cy="${cy}" r="27"/>`;}
 boardIntro=false;
 b.innerHTML=s;b.querySelectorAll(".node").forEach(n=>n.addEventListener("click",()=>tap(n.dataset.pos)));
 const turn=view.turn==="white"?"White":"Black";
 const turnLabel=view.result?(view.result==="draw"?"Game drawn":`${view.result.toUpperCase()} wins`):`${turn} to move`;
 if($("turnText").textContent!==turnLabel){$("turnText").textContent=turnLabel;$("turnText").classList.remove("swap");void $("turnText").offsetWidth;$("turnText").classList.add("swap");}
 if(view.result)msg(view.resultReason||"Game finished.");else if(view.turn!==mySide)msg("Waiting for your opponent's move.");else msg(selected?"Choose a highlighted destination.":"Select one of your pieces.");
}
function tap(pos){
 if(!view||view.result||view.turn!==mySide)return;
 if(selected){const move=legal.find(m=>m.from===selected&&m.to===pos);if(move){socket.emit("move",{from:move.from,to:move.to},r=>{if(!r.ok)msg(r.error);});selected=null;return;}}
 if(view.pieces[pos]?.side===mySide){selected=pos;legal=view.legalMoves;render();if(!legal.some(m=>m.from===pos))msg("No legal move for this piece. A capture elsewhere may be compulsory.");}
 else {selected=null;render();}
}
function ack(event,data){socket.emit(event,data,r=>{if(!r.ok)lobbyMsg(r.error);else if(r.waiting)lobbyMsg("Searching for another player… Keep this page open.");else if(r.room)showRoom(r.room);});}
$("create").onclick=()=>ack("room:create",{});
$("join").onclick=()=>ack("room:join",{code:$("roomCode").value});
$("quick").onclick=()=>ack("match:quick",{});
$("copy").onclick=async()=>{if(room)try{await navigator.clipboard.writeText(room.code);msg("Room code copied: "+room.code)}catch{msg("Room code: "+room.code)}};
$("resign").onclick=()=>{if(confirm("Resign this game?"))socket.emit("game:resign");};
$("signout").onclick=async()=>{try{await fetch("/api/auth/logout",{method:"POST"})}finally{location.assign("/")}};
socket.on("room:update",r=>{if(room&&r.code===room.code){room=r;view=r.state;legal=view.legalMoves;render();}});
socket.on("match:found",r=>{mySide=r.players.find(p=>p.id===socket.id)?.side||"black";showRoom(r);lobbyMsg("Opponent found!");});
socket.on("disconnect",()=>{if(!$("game").hidden)msg("Connection lost. Reconnect and create/join a room again.");});
socket.on("connect",()=>lobbyMsg("Connected. Choose Quick Match or create a private room."));
socket.on("connect_error",err=>{if(err&&err.message==="AUTH_REQUIRED")location.replace(loginUrl);});
fetch("/api/auth/me").then(r=>r.ok?r.json():Promise.reject()).then(d=>setAccount(d.user)).catch(()=>location.replace(loginUrl));
