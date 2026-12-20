// Server-authoritative Filipino Dama rules engine.
// Coordinates are algebraic nodes: a1..h8. Only nodes where (file+rank)%2===1 are playable.
const FILES="abcdefgh";
const key=(x,y)=>FILES[x]+y;
const parse=s=>[FILES.indexOf(s[0]),Number(s.slice(1))];
const inside=(x,y)=>x>=0&&x<8&&y>=1&&y<=8;
const playable=(x,y)=>inside(x,y)&&((x+y)%2===1);
const dirs=[[1,1],[-1,1],[1,-1],[-1,-1]];
const clone=s=>JSON.parse(JSON.stringify(s));

function initialState(){
 const pieces={};
 for(let y=1;y<=3;y++)for(let x=0;x<8;x++)if(playable(x,y))pieces[key(x,y)]={side:"white",king:false};
 for(let y=6;y<=8;y++)for(let x=0;x<8;x++)if(playable(x,y))pieces[key(x,y)]={side:"black",king:false};
 return {pieces,turn:"white",moveNumber:1,quietPlies:0,lastMove:null,result:null,resultReason:null};
}
function sideDirs(p){return p.king?dirs:(p.side==="white"?[[1,1],[-1,1]]:[[1,-1],[-1,-1]]);}
function clonePieces(p){return JSON.parse(JSON.stringify(p));}

// Enumerate complete capture paths. Captured pieces are removed during the search,
// so a piece cannot be captured twice or block a later landing square.
function capturePaths(pieces,from,piece){
 const [sx,sy]=parse(from), paths=[];
 if(!piece.king){
  for(const [dx,dy] of dirs){
   const mx=sx+dx,my=sy+dy,tx=sx+2*dx,ty=sy+2*dy;
   const mid=pieces[key(mx,my)];
   if(playable(tx,ty)&&mid&&mid.side!==piece.side&&!pieces[key(tx,ty)]){
    const next=clonePieces(pieces);delete next[from];delete next[key(mx,my)];next[key(tx,ty)]={...piece};
    const tails=capturePaths(next,key(tx,ty),piece);
    if(tails.length)for(const tail of tails)paths.push({to:tail.to,captures:[key(mx,my),...tail.captures],path:[key(tx,ty),...tail.path],capturedKings:(mid.king?1:0)+tail.capturedKings});
    else paths.push({to:key(tx,ty),captures:[key(mx,my)],path:[key(tx,ty)],capturedKings:mid.king?1:0});
   }
  }
 } else {
  for(const [dx,dy] of dirs){
   let x=sx+dx,y=sy+dy,enemy=null;
   while(inside(x,y)){
    const at=pieces[key(x,y)];
    if(!enemy){
     if(!at){x+=dx;y+=dy;continue;}
     if(at.side===piece.side)break;
     enemy=key(x,y);x+=dx;y+=dy;continue;
    }
    if(at)break;
    const landing=key(x,y),next=clonePieces(pieces);
    delete next[from];delete next[enemy];next[landing]={...piece};
    const tails=capturePaths(next,landing,piece);
    if(tails.length)for(const tail of tails)paths.push({to:tail.to,captures:[enemy,...tail.captures],path:[landing,...tail.path],capturedKings:(pieces[enemy].king?1:0)+tail.capturedKings});
    else paths.push({to:landing,captures:[enemy],path:[landing],capturedKings:pieces[enemy].king?1:0});
    x+=dx;y+=dy;
   }
  }
 }
 return paths;
}
function simpleMoves(pieces,from,piece){
 const [x,y]=parse(from),out=[];
 if(piece.king){
  for(const [dx,dy] of dirs){let a=x+dx,b=y+dy;while(playable(a,b)&&!pieces[key(a,b)]){out.push({from,to:key(a,b),captures:[],path:[key(a,b)],capturedKings:0});a+=dx;b+=dy;}}
 }else{
  for(const [dx,dy] of sideDirs(piece)){const a=x+dx,b=y+dy;if(playable(a,b)&&!pieces[key(a,b)])out.push({from,to:key(a,b),captures:[],path:[key(a,b)],capturedKings:0});}
 }
 return out;
}
function legalMoves(state){
 const allCaps=[];
 for(const [from,p] of Object.entries(state.pieces))if(p.side===state.turn)
  for(const path of capturePaths(state.pieces,from,p))allCaps.push({from,movingKing:p.king,...path});
 if(allCaps.length){
  const max= Math.max(...allCaps.map(m=>m.captures.length));
  const maxCount=allCaps.filter(m=>m.captures.length===max);
  // App listing: when capture counts tie, the player's Dama (flying king)
  // must capture before an ordinary man.
  const damaAvailable=maxCount.some(m=>m.movingKing);
  return damaAvailable?maxCount.filter(m=>m.movingKing):maxCount;
 }
 return Object.entries(state.pieces).filter(([,p])=>p.side===state.turn).flatMap(([from,p])=>simpleMoves(state.pieces,from,p));
}
function applyMove(state,move){
 const next=clone(state),piece=next.pieces[move.from];
 delete next.pieces[move.from];
 for(const c of move.captures)delete next.pieces[c];
 const [x,y]=parse(move.to);
 // Promotion occurs when the complete turn ends on the far rank.
 const promoted=!piece.king&&((piece.side==="white"&&y===8)||(piece.side==="black"&&y===1));
 next.pieces[move.to]={...piece,king:piece.king||promoted};
 next.quietPlies=move.captures.length||promoted?0:next.quietPlies+1;
 next.lastMove={from:move.from,to:move.to,captures:move.captures,promoted};
 next.turn=state.turn==="white"?"black":"white";next.moveNumber++;
 if(next.quietPlies>=80) {next.result="draw";next.resultReason="40-move no-capture/no-promotion limit";}
 return next;
}
function winner(state){
 if(state.result)return state.result;
 const enemy=Object.values(state.pieces).filter(p=>p.side===state.turn).length;
 if(!enemy)return state.turn==="white"?"black":"white";
 if(!legalMoves(state).length)return state.turn==="white"?"black":"white";
 return null;
}
function publicState(s){return {pieces:s.pieces,turn:s.turn,moveNumber:s.moveNumber,lastMove:s.lastMove,result:s.result,resultReason:s.resultReason,legalMoves:legalMoves(s)};}
module.exports={initialState,legalMoves,applyMove,winner,publicState};
