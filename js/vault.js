// Everything kept on this device is read and written here. With a lock on, it is encrypted first (AES-256-GCM).
// The password makes a key that opens the real key, so changing the password does not mean encrypting everything again.
let vault=null;
const canLock=()=>!!globalThis.crypto?.subtle,ROUNDS=600000,utf=s=>new TextEncoder().encode(s),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
async function seal(buf){const iv=rnd(12);return{locked:1,iv,data:await crypto.subtle.encrypt({name:"AES-GCM",iv},vault.key,buf)}}
const unseal=(r,key)=>{const k=key||vault?.key;if(!k)return Promise.reject(new Error("Locked"));const go=k=>crypto.subtle.decrypt({name:"AES-GCM",iv:r.iv},k,r.data);// While the key is being changed, some records still have the old one.
 return !key&&vault.old?go(k).catch(()=>go(vault.old)):go(k)};
async function kvSet(k,v){const x=v!=null&&vault?.write?await seal(utf(v)):v;return idb("kv","readwrite",o=>v==null?o.delete(k):o.put(x,k))}
async function kvGet(k){const v=await idb("kv","readonly",o=>o.get(k));return v?.locked?new TextDecoder().decode(await unseal(v)):v}
let mediaAt=-1e9;
async function mediaSet(id,blob){mediaAt=performance.now();const x=vault?.write?{...await seal(await blob.arrayBuffer()),type:blob.type}:blob;return idb("media","readwrite",o=>o.put(x,id))}
async function mediaGet(id){const v=await idb("media","readonly",o=>o.get(id));return v?.locked?new Blob([await unseal(v)],{type:v.type}):v||await foldGet(id)||null}

// How a password becomes a key. New locks use Argon2id: every guess needs 256 MB of memory. A plain number means the older way.
const ARGON="argon2id$262144$3";
async function passKey(p,salt,n){
 const m=/^argon2id\$(\d+)\$(\d+)$/.exec(n);if(!m)return passKey1(p,salt,n);if(+m[1]>1048576||+m[2]>10||+m[1]<8||+m[2]<1)throw new Error("Not a lock");await new Promise(r=>setTimeout(r,40));
 return crypto.subtle.importKey("raw",await hashwasm.argon2id({password:p.normalize("NFKC"),salt,parallelism:1,iterations:+m[2],memorySize:+m[1],hashLength:32,outputType:"binary"}),"AES-GCM",false,["encrypt","decrypt"]);
}
const passKey1=async(p,salt,n)=>crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:n},await crypto.subtle.importKey("raw",utf(p.normalize("NFKC")),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
async function wrapKey(p,raw){const salt=rnd(16),iv=rnd(12);let n=ARGON,k;try{k=await passKey(p,salt,n)}catch(e){k=await passKey(p,salt,n=ROUNDS)}return{salt,iv,n,key:await crypto.subtle.encrypt({name:"AES-GCM",iv},k,raw)}}
// Gives the raw key, or null when the password is wrong. The password of one's own key opens what was locked for that key.
async function openWrap(p,w){try{return await crypto.subtle.decrypt({name:"AES-GCM",iv:w.iv},await passKey(p,w.salt,w.n),w.key)}catch(e){return w.to?.length?openByKey(p,w):null}}
const useKey=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",true,["encrypt","decrypt"]);
const lockInfo=()=>idb("kv","readonly",o=>o.get("lock")),putLock=v=>idb("kv","readwrite",o=>v?o.put(v,"lock"):o.delete("lock"));

// Turns every record into its locked or open form. Stopping half way is safe: each record says which form it is in, and this runs again.
async function convert(){
 for(const store of["kv","media"]){const keys=await idb(store,"readonly",o=>o.getAllKeys());for(const k of keys){if(k==="lock"||k==="folder")continue;const v=await idb(store,"readonly",o=>o.get(k));if(v==null||!!v.locked===vault.write)continue;store==="kv"?await kvSet(k,v.locked?new TextDecoder().decode(await unseal(v)):v):await mediaSet(k,v.locked?new Blob([await unseal(v)],{type:v.type}):v)}}
}
async function convertKey(){
 for(const store of["kv","media"])for(const k of await idb(store,"readonly",o=>o.getAllKeys())){if(k==="lock"||k==="folder")continue;const v=await idb(store,"readonly",o=>o.get(k));if(v==null)continue;if(v.locked&&await crypto.subtle.decrypt({name:"AES-GCM",iv:v.iv},vault.key,v.data).catch(()=>null))continue;const b=v.locked?await unseal(v):null;store==="kv"?await kvSet(k,b?new TextDecoder().decode(b):v):await mediaSet(k,b?new Blob([b],{type:v.type}):v)}
}
// A new key for everything. With only a new password, someone who has an old copy and the old password could still open what comes later.
async function rekey(key,lock){
 await flush();await saving;const iv=rnd(12),was={iv,data:await crypto.subtle.encrypt({name:"AES-GCM",iv},key,await crypto.subtle.exportKey("raw",vault.key))};
 await putLock({...lock,turning:"key",was});channel?.postMessage({lock:1});vault={key,write:true,old:vault.key};await convertKey();delete vault.old;await putLock(lock);
}
async function changePass(p,also){
 if(boxOn()){if(!await boxSettle())throw new Error("The file is not saved");while(filling)await new Promise(r=>setTimeout(r,60));await boxFill();const f=await fold1.dir.getFile();fold1.fresh={at:f.lastModified,size:f.size};await putFold();await also?.()}
 const raw=rnd(32),lock=await wrapKey(p,raw);await rekey(await useKey(raw),lock);if(boxOn())await syncFolder();else if(fold1)syncFolder(true);
}
async function lockOn(p){
 await flush();const raw=rnd(32),w=await wrapKey(p,raw);await putLock({...w,turning:"on"});vault={key:await useKey(raw),write:true};await convert();await putLock(w);if(fold1)syncFolder(true);
 // Copies left by the first version of this app were never encrypted.
 try{localStorage.removeItem(KEY);localStorage.removeItem(OLD_KEY)}catch(e){}channel?.postMessage({lock:1});
}
async function lockOff(){await flush();const w=await lockInfo();await putLock({...w,turning:"off"});vault.write=false;await convert();await putLock(null);vault=null;if(fold1)syncFolder(true);channel?.postMessage({lock:1})}
async function lockNow(){await flush();await saving;if(boxOn())await boxSettle();channel?.postMessage({lock:1});boxReload()}

function lockScreen(w){
 return new Promise(done=>{
  const el=document.createElement("div");el.id="lock";el.innerHTML=`<form><span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19.500v-15h4.500l2 2.500h1.250a6.250 6.250 0 0 1 0 12.500zM9 13.250h4.500"/></svg>Dossier</span><label><span class="lkt">Password</span><input type="password" autocomplete="current-password" autofocus></label><p class="err" role="alert" hidden></p><button class="solid">Unlock</button><small>The password cannot be recovered.${mySpace?"":" Without it, use a backup."}</small>${mySpace?`<button type="button" class="ghost lkb">Back to my own work</button>`:""}</form>`;document.body.append(el);
  if(w.to?.length)readMe().then(m=>{if(m)el.querySelector(".lkt").textContent="Password of this file, or of your own key"});const own=el.querySelector(".lkb");if(own)own.onclick=()=>{const s=spaces();s.now="";spaces(s);boxReload()};const fl=mySpace&&Object.values(spaces().files).find(f=>f.space===mySpace);if(fl)el.querySelector("form label").insertAdjacentHTML("beforebegin",`<b dir="auto">${esc(fl.name)}</b>`);
  const i=el.querySelector("input"),b=el.querySelector("button"),e=el.querySelector(".err");i.focus();
  el.querySelector("form").onsubmit=async ev=>{ev.preventDefault();b.disabled=true;b.textContent="Unlocking…";e.hidden=true;ownNow=null;const raw=canLock()&&await openWrap(i.value,w);b.disabled=false;b.textContent="Unlock";
   if(!raw){e.textContent=canLock()?"That password is not right.":"Open this page over HTTPS to unlock it.";e.hidden=false;i.select();return}
   vault={key:await useKey(raw),write:w.turning!=="off"};if(w.turning){const{turning,was,...r}=w;if(turning==="key"){vault.old=await useKey(await unseal(was,vault.key));await convertKey();delete vault.old}else await convert();await putLock(turning==="off"?null:r);if(turning==="off")vault=null}if(ownNow&&mySpace)await keepSign(ownNow).catch(()=>{});ownNow=null;el.remove();done()};
 });
}
// Locks again after 15 quiet minutes. Not while something half written is open, while a film plays, or while the app is at work.
let lastMove=Date.now();["pointerdown","keydown","pointermove"].forEach(t=>addEventListener(t,()=>{lastMove=Date.now()},{passive:true,capture:true}));
const quiet=()=>{if([...document.querySelectorAll("video,audio")].some(v=>!v.paused&&!v.ended))lastMove=Date.now();return vault?.write&&Date.now()-lastMove>9e5&&!(dlg.open&&(dlg.touched||dlg.oncancel))};
setInterval(()=>{if(quiet())lockNow()},2e4);

const PASS2=(l="New password")=>`<label>${l}, at least 10 characters<input name="p" type="password" autocomplete="new-password" autofocus></label><label>Type it again<input name="q" type="password" autocomplete="new-password"></label><p class="err" role="alert" hidden></p>`;
const badPass=d=>{const m=d.p.length<10?"Use at least 10 characters.":d.p!==d.q?"The two passwords are not the same.":"";if(m){const e=dlg.querySelector(".err");e.textContent=m;e.hidden=false}return m};
const working=t=>{openDialog(`<h2>${t}</h2><p>Keep this page open.</p>`,()=>false);dlg.oncancel=e=>e.preventDefault()},worked=()=>{dlg.oncancel=null;dlg.close()};
function lockForm(){
 if(!canLock())return toast("Locking needs HTTPS. Open the app from a secure address.");
 openDialog(`<h2>Lock with a password</h2><p>Every case, picture and file on this device is encrypted. You enter the password each time you open the app, and after 15 quiet minutes.</p><p><b>Nobody can recover this password.</b> Keep a backup and write the password down somewhere safe.</p>${PASS2("Password")}${FOOT("Lock")}`,d=>{if(badPass(d))return false;setTimeout(async()=>{working("Encrypting…");try{await lockOn(d.p);worked();toast("Locked. It will ask for the password next time.")}catch(e){worked();toast("Locking did not finish. Reload the page to continue.")}})});
}
function lockMenu(e){under(e,[["Lock now",lockNow],["Change password",()=>openDialog(`<h2>Change password</h2><label>Current password<input name="old" type="password" autocomplete="current-password" autofocus></label>${PASS2()}${FOOT("Change password")}`,d=>{if(badPass(d))return false;(async()=>{const raw=await openWrap(d.old,await lockInfo());if(!raw){const x=dlg.querySelector(".err");x.textContent="The current password is not right.";x.hidden=false;return}worked();working("Encrypting…");try{await changePass(d.p);worked();toast(boxOn()&&foldState!=="on"?"The password is changed here, but the file could not be written yet":"Password changed. Copies made earlier still open with the old one.")}catch(e){console.warn(e);worked();toast("This did not finish. Reload the page to continue.")}})();return false})],0,["Remove the lock",()=>boxOn()?toast("Stop using the locked file first, in Settings"):sure("Remove the lock?","Everything on this device will be stored without encryption again.","Remove lock",async()=>{working("Removing the lock…");try{await lockOff();worked();toast("Lock removed")}catch(e){worked();toast("This did not finish. Reload the page to continue.")}}),"bad"]])}

// Backups made while locked are encrypted with the same password.
const b64=async b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.slice(f.result.indexOf(",")+1));f.readAsDataURL(new Blob([b]))}),unb64=s=>dataBlob("data:application/octet-stream;base64,"+s).arrayBuffer().then(b=>new Uint8Array(b));
async function sealBackup(text){if(!vault?.write)return text;const w=await lockInfo(),r=await seal(utf(text));return JSON.stringify({canvasAtlasLocked:1,n:w.n,salt:await b64(w.salt),wiv:await b64(w.iv),key:await b64(w.key),iv:await b64(r.iv),data:await b64(r.data)})}
function openBackup(o){return new Promise((ok,no)=>{
 if(!o?.canvasAtlasLocked)return ok(o);if(!canLock())return no(new Error("https"));let done=false;
 openDialog(`<h2>This backup is locked</h2><label>Password it was made with<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden>That password is not right.</p>${FOOT("Open backup")}`,d=>{(async()=>{const raw=await openWrap(d.p,{n:o.n,salt:await unb64(o.salt),iv:await unb64(o.wiv),key:await unb64(o.key)});if(!raw){dlg.querySelector(".err").hidden=false;return}const t=await unseal({iv:await unb64(o.iv),data:await unb64(o.data)},await useKey(raw));done=true;dlg.close();ok(JSON.parse(new TextDecoder().decode(t)))})().catch(no);return false});
 dlg.addEventListener("close",()=>{if(!done)no(null)},{once:true});
})}
