// Everything kept on this device is read and written here. With a lock on, it is encrypted first (AES-256-GCM).
// The password makes a key that opens the real key, so changing the password does not mean encrypting everything again.
let vault=null;
const canLock=()=>!!globalThis.crypto?.subtle,ROUNDS=600000,utf=s=>new TextEncoder().encode(s),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
async function seal(buf,tie){const iv=rnd(12);return{locked:1,iv,data:await crypto.subtle.encrypt({name:"AES-GCM",iv,...(tie?{additionalData:tie}:{})},vault.key,buf)}}
const unseal=(r,key,tie)=>{const k=key||vault?.key;if(!k)return Promise.reject(new Error("Locked"));const go=k=>crypto.subtle.decrypt({name:"AES-GCM",iv:r.iv,...(tie?{additionalData:tie}:{})},k,r.data);// While the key is being changed, some records still have the old one.
 return !key&&vault.old?go(k).catch(()=>go(vault.old)):go(k)};
// Two windows can be open. When the lock was set, changed or removed in the other one, nothing more is written from here: it would be open, or under a
// key that nobody has any more. The lock is looked at in the same step as the writing, so nothing can come in between.
let lockSalt,lockShut=false,leaving=false;const saltOf=w=>w?w.salt.join():"";
addEventListener("pagehide",()=>{leaving=true},true);addEventListener("pageshow",()=>{leaving=false},true);
async function keep1(store,fn){
 if(lockShut)throw new Error("Locked");if(leaving)return idb(store,"readwrite",fn);const d=await openDB();
 return new Promise((ok,no)=>{const t=d.transaction(store==="kv"?"kv":["kv",store],"readwrite"),q=t.objectStore("kv").get("lock");let other=false,why;q.onsuccess=()=>{if(saltOf(q.result)===lockSalt)try{return fn(t.objectStore(store))}catch(e){why=e}else other=true;t.abort()};t.oncomplete=()=>ok();t.onerror=t.onabort=()=>{if(other){lockShut=true;setTimeout(boxReload)}no(other?new Error("Locked"):why||t.error||q.error)}});
}
async function kvSet(k,v){const x=v!=null&&vault?.write?await seal(utf(v)):v;return keep1("kv",o=>v==null?o.delete(k):o.put(x,k))}
async function kvGet(k){const v=await idb("kv","readonly",o=>o.get(k));return v?.locked?new TextDecoder().decode(await unseal(v)):v}
let mediaAt=-1e9;
async function mediaSet(id,blob){mediaAt=performance.now();const x=vault?.write?{...await seal(await blob.arrayBuffer()),type:blob.type}:blob;return keep1("media",o=>o.put(x,id))}
async function mediaGet(id){const v=await idb("media","readonly",o=>o.get(id));return v?.locked?new Blob([await unseal(v)],{type:v.type}):v||await foldGet(id)||null}

// How a password becomes a key. New locks use Argon2id: every guess needs 256 MB of memory. A plain number means the older way.
const ARGON="argon2id$262144$3";
let noRoom=false;const wrongPass=()=>noRoom?"This device has too little free memory to open this. Close other tabs and try again.":"That password is not right.";
async function passKey(p,salt,n){
 const m=/^argon2id\$(\d+)\$(\d+)$/.exec(n);if(!m)return passKey1(p,salt,n);if(+m[1]>1048576||m[1]*m[2]>4194304||+m[1]<8||+m[2]<1)throw new Error("Not a lock");await new Promise(r=>setTimeout(r,40));
 return crypto.subtle.importKey("raw",await argon({password:p.normalize("NFKC"),salt,parallelism:1,iterations:+m[2],memorySize:+m[1],hashLength:32,outputType:"binary"}),"AES-GCM",false,["encrypt","decrypt"]);
}
async function argon(o){try{return await hashwasm.argon2id(o)}catch(e){noRoom=true;throw e}}
const passKey1=async(p,salt,n)=>{if(!(+n>0&&+n<=1e7))throw new Error("Not a lock");return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:n},await crypto.subtle.importKey("raw",utf(p.normalize("NFKC")),"PBKDF2",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"])};
// A device with little memory gets a smaller Argon2id, and only without any the older way. Then the person is told when it opens.
const strongLock=n=>{const m=/^argon2id\$(\d+)\$(\d+)$/.exec(n);return!!m&&m[1]*m[2]>=262144};
async function wrapKey(p,raw,salt=rnd(16)){const iv=rnd(12);let n,k;for(n of[ARGON,"argon2id$65536$4",ROUNDS])try{k=await passKey(p,salt,n);break}catch(e){console.warn("Password lock",e)}return{salt,iv,n,key:await crypto.subtle.encrypt({name:"AES-GCM",iv},k,raw)}}
// Gives the raw key, or null when the password is wrong. The password of one's own key opens what was locked for that key.
async function openWrap(p,w){noRoom=false;try{return await crypto.subtle.decrypt({name:"AES-GCM",iv:w.iv},await passKey(p,w.salt,w.n),w.key)}catch(e){return w.to?.length?openByKey(p,w):null}}
const useKey=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",true,["encrypt","decrypt"]);
const lockInfo=()=>idb("kv","readonly",o=>o.get("lock")),putLock=async v=>{
 // Other windows first save what they have, and then ask for the password.
 if(v?.turning){channel?.postMessage({lock:"soon"});await new Promise(r=>setTimeout(r,400))}if(!v||v.turning)lockSalt=saltOf(v);await idb("kv","readwrite",o=>v?o.put(v,"lock"):o.delete("lock"));if(v?.turning)channel?.postMessage({lock:1});
};
// Only one window at a time goes through the records.
const oneTurn=fn=>navigator.locks?navigator.locks.request("dossier-lock-"+DB_NAME,fn):fn();

// Turns every record into its locked or open form. Stopping half way is safe: each record says which form it is in, and this runs again.
async function convert(){
 for(const store of["kv","media"]){const keys=await idb(store,"readonly",o=>o.getAllKeys());for(const k of keys){if(k==="lock"||k==="folder")continue;const v=await idb(store,"readonly",o=>o.get(k));if(v==null||!!v.locked===vault.write)continue;store==="kv"?await kvSet(k,v.locked?new TextDecoder().decode(await unseal(v)):v):await mediaSet(k,v.locked?new Blob([await unseal(v)],{type:v.type}):v)}}
}
async function convertKey(){
 for(const store of["kv","media"])for(const k of await idb(store,"readonly",o=>o.getAllKeys())){if(k==="lock"||k==="folder")continue;const v=await idb(store,"readonly",o=>o.get(k));if(v==null)continue;if(v.locked&&await crypto.subtle.decrypt({name:"AES-GCM",iv:v.iv},vault.key,v.data).catch(()=>null))continue;const b=v.locked?await unseal(v):null;store==="kv"?await kvSet(k,b?new TextDecoder().decode(b):v):await mediaSet(k,b?new Blob([b],{type:v.type}):v)}
}
// A new key for everything. With only a new password, someone who has an old copy and the old password could still open what comes later.
async function rekey(key,lock){
 await flush();await saving;const was1=await lockInfo(),iv=rnd(12),was={iv,data:await crypto.subtle.encrypt({name:"AES-GCM",iv},key,await crypto.subtle.exportKey("raw",vault.key))};
 await oneTurn(async()=>{await putLock({...lock,turning:"key",was});if(boxOn()){const l=await lockInfo().catch(()=>null),olds=new Set(fold1.olds);if(l&&!olds.has(await b64(lock.key)))olds.add(await b64(was1.key));fold1.olds=[...olds].slice(-100);await putFold()}vault={key,write:true,old:vault.key};await convertKey();delete vault.old;await putLock(lock)});
}
async function changePass(p,also){
 if(boxOn()){if(!await boxSettle())throw new Error("The file is not saved");while(filling)await new Promise(r=>setTimeout(r,60));await boxFill();const f=await fold1.dir.getFile();fold1.fresh={at:f.lastModified,size:f.size};await putFold();await also?.()}
 const raw=rnd(32),lock=await wrapKey(p,raw);await rekey(await useKey(raw),lock);if(boxOn())await syncFolder();else if(fold1)syncFolder(true);
}
async function lockOn(p){
 // A picture that is only in the open folder comes in here first. The list of its files is locked with everything else, and stays for what could not be read now.
 if(plainFold()){while(foldBusy)await new Promise(r=>setTimeout(r,60));const have=new Set(await idb("media","readonly",o=>o.getAllKeys()));for(const id of Object.keys(fold1.media||{}).map(Number))if(!have.has(id)){const b=await foldGet(id);if(b)await mediaSet(id,b)}}
 await flush();const raw=rnd(32),w=await wrapKey(p,raw),key=await useKey(raw);await oneTurn(async()=>{await putLock({...w,turning:"on"});vault={key,write:true};await convert();await putLock(w)});document.querySelectorAll("textarea,input").forEach(noTrace);if(fold1?.media)await putFold();if(fold1)syncFolder(true);
 // Copies left by the first version of this app were never encrypted.
 try{localStorage.removeItem(KEY);localStorage.removeItem(OLD_KEY)}catch(e){}
}
async function lockOff(){await flush();const w=await lockInfo();await oneTurn(async()=>{await putLock({...w,turning:"off"});vault.write=false;await convert();await putLock(null);vault=null});if(fold1)syncFolder(true);channel?.postMessage({lock:1})}
async function lockNow(){await flush();await saving;if(boxOn())await boxSettle();channel?.postMessage({lock:1});boxReload()}

function lockScreen(w){
 return new Promise(done=>{
  const el=document.createElement("div");el.id="lock";el.innerHTML=`<form><span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19.500v-15h4.500l2 2.500h1.250a6.250 6.250 0 0 1 0 12.500zM9 13.250h4.500"/></svg>Dossier</span><label><span class="lkt">Password</span><input type="password" autocomplete="current-password" autofocus></label><p class="err" role="alert" hidden></p><button class="solid">Unlock</button>${w.turning&&w.turning!=="off"?"<small>The encryption is not finished yet. It goes on when you unlock.</small>":""}<small>The password cannot be recovered.${mySpace?"":" A backup from before the lock opens without it."}</small>${mySpace?`<button type="button" class="ghost lkb">Back to my own work</button>`:""}</form>`;document.body.append(el);
  if(w.to?.length)readMe().then(m=>{if(m)el.querySelector(".lkt").textContent="Password of this file, or of your own key"});const own=el.querySelector(".lkb");if(own)own.onclick=()=>{const s=spaces();s.now="";spaces(s);boxReload()};const fl=mySpace&&Object.values(spaces().files).find(f=>f.space===mySpace);if(fl)el.querySelector("form label").insertAdjacentHTML("beforebegin",`<b dir="auto">${esc(fl.name)}</b>`);
  const i=el.querySelector("input"),b=el.querySelector("button"),e=el.querySelector(".err");i.focus();
  el.querySelector("form").onsubmit=async ev=>{ev.preventDefault();b.disabled=true;b.textContent="Unlocking…";e.hidden=true;ownNow=null;const raw=canLock()&&await openWrap(i.value,w);b.disabled=false;b.textContent="Unlock";
   if(!raw){e.textContent=canLock()?wrongPass():"Open this page over HTTPS to unlock it.";e.hidden=false;i.select();return}
   // Finishes what was stopped half way, or waits for the other window that is doing it.
   try{vault={key:await useKey(raw),write:true};if(w.turning)await oneTurn(async()=>{const n=await lockInfo();if(saltOf(n)!==saltOf(w))return boxReload();if(!n.turning)return;const{turning,was,...r}=n;vault.write=turning!=="off";if(turning==="key"){vault.old=await useKey(await unseal(was,vault.key));await convertKey();delete vault.old}else await convert();await putLock(turning==="off"?null:r);if(turning==="off")vault=null})}
   catch(x){console.warn(x);e.textContent=x?.name==="QuotaExceededError"?"The disk is full, so the encryption could not be finished. Make some room and try again.":"The encryption could not be finished. Try again.";e.hidden=false;return}if(ownNow&&mySpace)await keepSign(ownNow).catch(()=>{});ownNow=null;
   // The app's own lock gets the strong kind by itself. That of a file is in the file, so there the person is told.
   try{let l=await lockInfo();if(l&&!l.turning&&!strongLock(l.n)){if(!mySpace){const x=await wrapKey(i.value,raw,l.salt);if(strongLock(x.n))await putLock(l=x)}if(!strongLock(l.n))setTimeout(()=>toast("This password lock is of a weaker kind. Change the password to make it strong."),1500)}}catch(e){console.warn("Password lock",e)}el.remove();done()};
 });
}
// Browsers write what is typed in a page to the disk, so that it is there again after a crash. With the lock on that must not happen.
const noTrace=x=>{if(x.matches?.("textarea,input:not([type=password])"))x.autocomplete="off"};["focusin","input"].forEach(t=>addEventListener(t,e=>{if(vault?.write)noTrace(e.target)},true));
// Locks again after 15 quiet minutes. Not while something half written is open, while a film plays, or while the app is at work.
let lastMove=Date.now();["pointerdown","keydown","pointermove"].forEach(t=>addEventListener(t,()=>{lastMove=Date.now()},{passive:true,capture:true}));
const quiet=()=>{if([...document.querySelectorAll("video,audio")].some(v=>!v.paused&&!v.ended))lastMove=Date.now();return vault?.write&&(!tgJob||Date.now()-tgJob.at>9e5)&&Date.now()-lastMove>9e5&&!(dlg.open&&(dlg.touched||dlg.oncancel))};
setInterval(()=>{if(quiet())lockNow()},2e4);

const PASS2=(l="New password")=>`<label>${l}, at least 10 characters<input name="p" type="password" autocomplete="new-password" autofocus></label><label>Type it again<input name="q" type="password" autocomplete="new-password"></label><p class="err" role="alert" hidden></p>`;
// The first things anybody tries. A lock is never stronger than its password.
const EASY="This is easy to guess. Use a few words that do not belong together.",easyPass=p=>{const l=p.toLowerCase(),r=l.replace(/password|qwerty|letmein|admin|dossier|abcd[e-z]*|(0?1234|9876)\d*/g,"");return/^\d+$/.test(p)||new Set(l).size<5||r.length<6};
const badPass=d=>{const m=d.p.length<10?"Use at least 10 characters.":easyPass(d.p)?EASY:d.p!==d.q?"The two passwords are not the same.":"";if(m){const e=dlg.querySelector(".err");e.textContent=m;e.hidden=false}return m};
const working=t=>{openDialog(`<h2>${t}</h2><p>Keep this page open.</p>`,()=>false);dlg.oncancel=e=>e.preventDefault()},worked=()=>{dlg.oncancel=null;dlg.close()};
function lockForm(){
 if(!canLock())return toast("Locking needs HTTPS. Open the app from a secure address.");
 openDialog(`<h2>Lock with a password</h2><p>Every case, picture and file in this browser is encrypted. You enter the password each time you open the app, and after 15 quiet minutes.</p><p class="mute">Not locked: files you downloaded or put in a folder earlier, reports, and posts that wait in the extension. It is best to set the lock before you begin, because deleted files can leave traces on the disk.</p><p><b>Nobody can recover this password.</b> Keep a backup and write the password down somewhere safe.</p>${plainFold()?"<p>The files in My folder stay readable. Delete them there yourself.</p>":""}${PASS2("Password")}${FOOT("Lock")}`,d=>{if(badPass(d))return false;setTimeout(async()=>{working("Encrypting…");try{await lockOn(d.p);worked();toast(!strongLock((await lockInfo()).n)?"Locked, but in a weaker way, because this device has too little free memory. Use a long password.":await tgConf()?"Locked. The Telegram code was here without a lock before, so traces of it can stay on this disk.":"Locked. It will ask for the password next time.")}catch(e){worked();toast("Locking did not finish. Reload the page to continue.")}})});
}
function lockMenu(e){under(e,[["Lock now",lockNow],["Change password",()=>openDialog(`<h2>Change password</h2><label>Current password<input name="old" type="password" autocomplete="current-password" autofocus></label>${PASS2()}${FOOT("Change password")}`,d=>{if(badPass(d))return false;(async()=>{const raw=await openWrap(d.old,await lockInfo());if(!raw){const x=dlg.querySelector(".err");x.textContent=noRoom?wrongPass():"The current password is not right.";x.hidden=false;return}worked();working("Encrypting…");try{await changePass(d.p);worked();toast(boxOn()&&foldState!=="on"?"The password is changed here, but the file could not be written yet":"Password changed. Copies made earlier still open with the old one.")}catch(e){console.warn(e);worked();toast("This did not finish. Reload the page to continue.")}})();return false})],0,["Remove the lock",()=>boxOn()?toast("Stop using the locked file first, in Settings"):sure("Remove the lock?","Everything on this device will be stored without encryption again.","Remove lock",async()=>{working("Removing the lock…");try{await lockOff();worked();toast("Lock removed")}catch(e){worked();toast("This did not finish. Reload the page to continue.")}}),"bad"]])}

// Backups made while locked are encrypted with the same password.
const b64=async b=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.slice(f.result.indexOf(",")+1));f.readAsDataURL(new Blob([b]))}),unb64=s=>dataBlob("data:application/octet-stream;base64,"+s).arrayBuffer().then(b=>new Uint8Array(b));
async function sealBackup(text){if(!vault?.write)return text;const w=await lockInfo(),r=await seal(utf(text));return JSON.stringify({canvasAtlasLocked:1,n:w.n,salt:await b64(w.salt),wiv:await b64(w.iv),key:await b64(w.key),iv:await b64(r.iv),data:await b64(r.data)})}
function openBackup(o){return new Promise((ok,no)=>{
 if(!o?.canvasAtlasLocked)return ok(o);if(!canLock())return no(new Error("https"));let done=false;
 openDialog(`<h2>This backup is locked</h2><label>Password it was made with<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden>That password is not right.</p>${FOOT("Open backup")}`,d=>{(async()=>{const raw=await openWrap(d.p,{n:o.n,salt:await unb64(o.salt),iv:await unb64(o.wiv),key:await unb64(o.key)});if(!raw){const x=dlg.querySelector(".err");x.textContent=wrongPass();x.hidden=false;return}const t=await unseal({iv:await unb64(o.iv),data:await unb64(o.data)},await useKey(raw));done=true;dlg.close();ok(JSON.parse(new TextDecoder().decode(t)))})().catch(no);return false});
 dlg.addEventListener("close",()=>{if(!done)no(null)},{once:true});
})}
