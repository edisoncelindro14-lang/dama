const $a=id=>document.getElementById(id);
let sb=null,mode="signin";

function authMsg(text,kind){const el=$a("authMsg");el.textContent=text||"";el.className="auth-msg"+(kind?" "+kind:"");}

function logAuthEvent(session,event){
 if(!sb||!session)return;
 sb.from("auth_events").insert({user_id:session.user.id,email:session.user.email,event})
  .then(({error})=>{if(error)console.warn("Could not record auth event:",error.message);});
}

function setMode(next){
 mode=next;
 const signup=mode==="signup";
 $a("authTitle").textContent=signup?"Create your account":"Sign in to play";
 $a("authSub").textContent=signup?"Register with your email to save your player name.":"Sign in or create an account to start a game.";
 $a("authSubmit").textContent=signup?"Create account":"Sign in";
 $a("authToggle").textContent=signup?"I already have an account":"Create account";
 $a("authNameRow").hidden=!signup;
 $a("authPassword").autocomplete=signup?"new-password":"current-password";
 authMsg("");
}

function enter(session){
 $a("auth").hidden=true;
 $a("lobby").hidden=false;
 $a("account").hidden=false;
 $a("accountEmail").textContent=session?session.user.email:"Guest";
 $a("signOut").hidden=!session;
 const fallback=session?.user?.email?.split("@")[0]||"Player";
 const playerName=session?.user?.user_metadata?.player_name||fallback;
 $a("playerName").value=String(playerName).slice(0,18);
 window.startGame(session?.access_token||null);
}

$a("authToggle").onclick=()=>setMode(mode==="signup"?"signin":"signup");
$a("guestBtn").onclick=()=>enter(null);
$a("signOut").onclick=async()=>{if(sb)await sb.auth.signOut();location.reload();};

$a("authForm").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!sb)return authMsg("Accounts are not available yet.","error");
 const email=$a("authEmail").value.trim(),password=$a("authPassword").value;
 if(!email||password.length<6)return authMsg("Enter your email and a password of at least 6 characters.","error");
 $a("authSubmit").disabled=true;
 try{
  if(mode==="signup"){
   const playerName=$a("authName").value.trim().slice(0,18);
   const {data,error}=await sb.auth.signUp({email,password,options:{data:playerName?{player_name:playerName}:{}}});
   if(error)return authMsg(error.message,"error");
   if(!data.session)return authMsg("Account created. Confirm your email address, then sign in.","ok");
   enter(data.session);
   logAuthEvent(data.session,"signup");
  }else{
   const {data,error}=await sb.auth.signInWithPassword({email,password});
   if(error)return authMsg(error.message,"error");
   enter(data.session);
   logAuthEvent(data.session,"login");
  }
 }finally{$a("authSubmit").disabled=false;}
});

(async()=>{
 let cfg={};
 try{cfg=await fetch("/api/config").then(r=>r.json());}catch{}
 if(cfg.supabaseUrl&&cfg.supabaseAnonKey&&window.supabase){
  sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  const {data}=await sb.auth.getSession();
  if(data?.session)return enter(data.session);
 }else{
  $a("guestBtn").hidden=false;
  authMsg("Supabase isn't connected yet, so accounts are unavailable. You can still play as a guest.","warn");
 }
 setMode("signin");
})();
