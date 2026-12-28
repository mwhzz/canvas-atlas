// Everything kept on this device is read and written here. With a lock on, it is encrypted first (AES-256-GCM).
// The password makes a key that opens the real key, so changing the password does not mean encrypting everything again.
let vault=null;
const canLock=()=>!!globalThis.crypto?.subtle,ROUNDS=600000,utf=s=>new TextEncoder().encode(s),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
async function seal(buf){const iv=rnd(12);return{locked:1,iv,data:await crypto.subtle.encrypt({name:"AES-GCM",iv},vault.key,buf)}}
const unseal=(r,key=vault?.key)=>key?crypto.subtle.decrypt({name:"AES-GCM",iv:r.iv},key,r.data):Promise.reject(new Error("Locked"));
async function kvSet(k,v){const x=v!=null&&vault?.write?await seal(utf(v)):v;return idb("kv","readwrite",o=>v==null?o.delete(k):o.put(x,k))}
async function kvGet(k){const v=await idb("kv","readonly",o=>o.get(k));return v?.locked?new TextDecoder().decode(await unseal(v)):v}
let mediaAt=-1e9;
async function mediaSet(id,blob){mediaAt=performance.now();const x=vault?.write?{...await seal(await blob.arrayBuffer()),type:blob.type}:blob;return idb("media","readwrite",o=>o.put(x,id))}
async function mediaGet(id){const v=await idb("media","readonly",o=>o.get(id));return v?.locked?new Blob([await unseal(v)],{type:v.type}):v||await foldGet(id)||null}

const passKey=async(p,salt,n)=>crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:n},await crypto.subtle.importKey("raw",utf(p.normalize("NFKC")),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
async function wrapKey(p,raw){const salt=rnd(16),iv=rnd(12);return{salt,iv,n:ROUNDS,key:await crypto.subtle.encrypt({name:"AES-GCM",iv},await passKey(p,salt,ROUNDS),raw)}}
// Gives the raw key, or null when the password is wrong.
async function openWrap(p,w){try{return await crypto.subtle.decrypt({name:"AES-GCM",iv:w.iv},await passKey(p,w.salt,w.n),w.key)}catch(e){return null}}
const useKey=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
const lockInfo=()=>idb("kv","readonly",o=>o.get("lock")),putLock=v=>idb("kv","readwrite",o=>v?o.put(v,"lock"):o.delete("lock"));

// Turns every record into its locked or open form. Stopping half way is safe: each record says which form it is in, and this runs again.
async function convert(){
 for(const store of["kv","media"]){const keys=await idb(store,"readonly",o=>o.getAllKeys());for(const k of keys){if(k==="lock"||k==="folder")continue;const v=await idb(store,"readonly",o=>o.get(k));if(v==null||!!v.locked===vault.write)continue;store==="kv"?await kvSet(k,v.locked?new TextDecoder().decode(await unseal(v)):v):await mediaSet(k,v.locked?new Blob([await unseal(v)],{type:v.type}):v)}}
}
async function lockOn(p){
 await flush();const raw=rnd(32),w=await wrapKey(p,raw);await putLock({...w,turning:"on"});vault={key:await useKey(raw),write:true};await convert();await putLock(w);if(fold1)syncFolder(true);
 // Copies left by the first version of this app were never encrypted.
 try{localStorage.removeItem(KEY);localStorage.removeItem(OLD_KEY)}catch(e){}channel?.postMessage({lock:1});
}
async function lockOff(){await flush();const w=await lockInfo();await putLock({...w,turning:"off"});vault.write=false;await convert();await putLock(null);vault=null;if(fold1)syncFolder(true);channel?.postMessage({lock:1})}
async function lockNow(){await flush();await saving;channel?.postMessage({lock:1});location.reload()}

function lockScreen(w){
 return new Promise(done=>{
  const el=document.createElement("div");el.id="lock";el.innerHTML=`<form><span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19.500v-15h4.500l2 2.500h1.250a6.250 6.250 0 0 1 0 12.500zM9 13.250h4.500"/></svg>Dossier</span><label>Password<input type="password" autocomplete="current-password" autofocus></label><p class="err" role="alert" hidden></p><button class="solid">Unlock</button><small>The password cannot be recovered. Without it, use a backup.</small></form>`;document.body.append(el);
  const i=el.querySelector("input"),b=el.querySelector("button"),e=el.querySelector(".err");i.focus();
  el.querySelector("form").onsubmit=async ev=>{ev.preventDefault();b.disabled=true;b.textContent="Unlocking…";e.hidden=true;const raw=canLock()&&await openWrap(i.value,w);b.disabled=false;b.textContent="Unlock";
   if(!raw){e.textContent=canLock()?"That password is not right.":"Open this page over HTTPS to unlock it.";e.hidden=false;i.select();return}
   vault={key:await useKey(raw),write:w.turning!=="off"};if(w.turning){await convert();const{turning,...r}=w;await putLock(turning==="off"?null:r);if(turning==="off")vault=null}el.remove();done()};
 });
}
// Locks again after 15 quiet minutes, but never while a form is open.
let lastMove=Date.now();["pointerdown","keydown","pointermove"].forEach(t=>addEventListener(t,()=>{lastMove=Date.now()},{passive:true,capture:true}));
setInterval(()=>{if(vault?.write&&Date.now()-lastMove>9e5&&!dlg.open)lockNow()},2e4);

const PASS2=(l="New password")=>`<label>${l}, at least 10 characters<input name="p" type="password" autocomplete="new-password" autofocus></label><label>Type it again<input name="q" type="password" autocomplete="new-password"></label><p class="err" role="alert" hidden></p>`;
const badPass=d=>{const m=d.p.length<10?"Use at least 10 characters.":d.p!==d.q?"The two passwords are not the same.":"";if(m){const e=dlg.querySelector(".err");e.textContent=m;e.hidden=false}return m};
const working=t=>{openDialog(`<h2>${t}</h2><p>Keep this page open.</p>`,()=>false);dlg.oncancel=e=>e.preventDefault()},worked=()=>{dlg.oncancel=null;dlg.close()};
function lockForm(){
 if(!canLock())return toast("Locking needs HTTPS. Open the app from a secure address.");
 openDialog(`<h2>Lock with a password</h2><p>Every case, picture and file on this device is encrypted. You enter the password each time you open the app, and after 15 quiet minutes.</p><p><b>Nobody can recover this password.</b> Keep a backup and write the password down somewhere safe.</p>${PASS2("Password")}${FOOT("Lock")}`,d=>{if(badPass(d))return false;setTimeout(async()=>{working("Encrypting…");try{await lockOn(d.p);worked();toast("Locked. It will ask for the password next time.")}catch(e){worked();toast("Locking did not finish. Reload the page to continue.")}})});
}
function lockMenu(e){under(e,[["Lock now",lockNow],["Change password",()=>openDialog(`<h2>Change password</h2><label>Current password<input name="old" type="password" autocomplete="current-password" autofocus></label>${PASS2()}${FOOT("Change password")}`,d=>{if(badPass(d))return false;(async()=>{const raw=await openWrap(d.old,await lockInfo());if(!raw){const x=dlg.querySelector(".err");x.textContent="The current password is not right.";x.hidden=false;return}await putLock(await wrapKey(d.p,raw));dlg.close();if(fold1)syncFolder(true);toast("Password changed")})();return false})],0,["Remove the lock",()=>sure("Remove the lock?","Everything on this device will be stored without encryption again.","Remove lock",async()=>{working("Removing the lock…");try{await lockOff();worked();toast("Lock removed")}catch(e){worked();toast("This did not finish. Reload the page to continue.")}}),"bad"]])}

// Backups made while locked are encrypted with the same password.
const b64=async b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.slice(f.result.indexOf(",")+1));f.readAsDataURL(new Blob([b]))}),unb64=s=>dataBlob("data:application/octet-stream;base64,"+s).arrayBuffer().then(b=>new Uint8Array(b));
async function sealBackup(text){if(!vault?.write)return text;const w=await lockInfo(),r=await seal(utf(text));return JSON.stringify({canvasAtlasLocked:1,n:w.n,salt:await b64(w.salt),wiv:await b64(w.iv),key:await b64(w.key),iv:await b64(r.iv),data:await b64(r.data)})}
function openBackup(o){return new Promise((ok,no)=>{
 if(!o?.canvasAtlasLocked)return ok(o);if(!canLock())return no(new Error("https"));let done=false;
 openDialog(`<h2>This backup is locked</h2><label>Password it was made with<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden>That password is not right.</p>${FOOT("Open backup")}`,d=>{(async()=>{const raw=await openWrap(d.p,{n:o.n,salt:await unb64(o.salt),iv:await unb64(o.wiv),key:await unb64(o.key)});if(!raw){dlg.querySelector(".err").hidden=false;return}const t=await unseal({iv:await unb64(o.iv),data:await unb64(o.data)},await useKey(raw));done=true;dlg.close();ok(JSON.parse(new TextDecoder().decode(t)))})().catch(no);return false});
 dlg.addEventListener("close",()=>{if(!done)no(null)},{once:true});
})}
