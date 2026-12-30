// Keeping data safe: backup files of any size, a folder that is kept up to date by itself, and use without internet.

// A backup file is one line of JSON that lists its parts, then the parts themselves. Large files are never turned into text.
const MAGIC="CANVASATLAS2\n";
// Every locked part is tied to its name and its place in this one backup, so parts cannot change places unnoticed. Older backups have no tie.
const packTie=(tie,i,n,id,type)=>utf(["backup",tie,i,n,id,type].join("|"));
async function pack(parts){
 const w=vault?.write?await lockInfo():null,list=[],out=[],tie=w?newRoot():"";
 for(const[i,p]of parts.entries()){let b=p.blob,iv="";if(w){const r=await seal(await b.arrayBuffer(),packTie(tie,i,parts.length,p.id,b.type));b=new Blob([r.data]);iv=await b64(r.iv)}list.push({id:p.id,type:p.blob.type,size:b.size,...(iv?{iv}:{})});out.push(b)}
 return new Blob([MAGIC,JSON.stringify({...(w?{n:w.n,salt:await b64(w.salt),wiv:await b64(w.iv),key:await b64(w.key),tie}:{}),parts:list}),"\n",...out],{type:"application/octet-stream"});
}
// Gives back a list of {id, get()}. Asks for the password once when the parts are locked.
const opened=new Map();
async function readParts(file){
 if(await file.slice(0,MAGIC.length).text()!==MAGIC)throw new Error("Not a backup");
 let at=MAGIC.length,head="",end=-1;while(end<0){const t=await file.slice(at+head.length,at+head.length+262144).text();if(!t)throw new Error("Not a backup");head+=t;end=head.indexOf("\n")}
 const h=JSON.parse(head.slice(0,end));at+=utf(head.slice(0,end)).length+1;let key=null;
 if(h.key){if(!canLock())throw new Error("https");key=opened.get(h.key)||await askKey(h,file.name);opened.set(h.key,key)}
 if(h.parts.reduce((a,p)=>a+p.size,at)>file.size)throw new Error("cut");
 return h.parts.map((p,i)=>{const b=file.slice(at,at+=p.size);return{id:p.id,get:async()=>new Blob([key?await unseal({iv:await unb64(p.iv),data:await b.arrayBuffer()},key,h.tie?packTie(h.tie,i,h.parts.length,p.id,p.type):null):b],{type:p.type})}});
}
// Several people often use one password, so the last one is tried first while one batch is opened.
let joinPass="";
const wrapOf=async h=>({n:h.n,salt:await unb64(h.salt),iv:await unb64(h.wiv),key:await unb64(h.key),id:h.id,to:h.to});
const askKey=async(h,name="")=>{const raw=joinPass&&await openWrap(joinPass,await wrapOf(h));return raw?useKey(raw):askKey1(h,name)};
const askKey1=(h,name)=>new Promise((ok,no)=>{let done=false;
 openDialog(`<h2>This backup is locked</h2>${name?`<p dir="auto">${esc(name)}</p>`:""}<label>${h.to?.length?"Password of this file, or of your own key":"Password it was made with"}<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden>That password is not right.</p>${FOOT("Open backup")}`,d=>{(async()=>{const raw=await openWrap(d.p,await wrapOf(h));if(!raw){const x=dlg.querySelector(".err");x.textContent=wrongPass();x.hidden=false;return}joinPass=d.p;const k=await useKey(raw);done=true;dlg.close();ok(k)})().catch(no);return false});
 dlg.addEventListener("close",()=>{if(!done&&!dlg.open)no(null)},{once:true})});
const jsonPart=(id,o)=>({id,blob:new Blob([typeof o==="string"?o:JSON.stringify(o)],{type:"application/json"})});
const fileSlug=s=>s.replace(/[^\p{L}\p{M}\p{N}]+/gu,"-").replace(/^-|-$/g,"").toLowerCase().slice(0,60)||"dossier";
const lastBackup=v=>{try{if(v)localStorage.setItem("canvasAtlasBackup",v);return+localStorage.getItem("canvasAtlasBackup")||0}catch(e){return 0}};
async function backup(){
 toast("Making the backup…");const old=await oldWork(),parts=[jsonPart("data",{...db,...(old?{research:old}:{}),dev:thisDevice()})],seen=new Set;let gone=0;
 for(const m of[...mediaRefs(db),...fileRefs(old)]){if(seen.has(m.id))continue;seen.add(m.id);const b=await mediaGet(m.id).catch(()=>null);b?parts.push({id:m.id,blob:b}):gone++}
 const a=document.createElement("a");a.href=URL.createObjectURL(await pack(parts));a.download=`${fileSlug(db.name)}-${isoToday()}.atlas`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
 lastBackup(Date.now());toast(gone?`Backup downloaded. ${plural(gone,"file")} could not be read and ${gone===1?"is":"are"} not in it.`:"Backup downloaded with every file"+(vault?.write?"":". It is not locked."));
}
// Reads the new kind of backup and the older .json kind. Nothing is written until the person chooses what to do with it.
async function readRaw(file){
 let o,get;
 if(await file.slice(0,MAGIC.length).text()!==MAGIC){o=await openBackup(JSON.parse(await file.text()));const m=o.media||{};get=async id=>DATA_ANY.test(m[id]||"")?dataBlob(m[id]):null}
 else{const parts=await readParts(file),by=new Map(parts.map(p=>[+p.id,p]));o=JSON.parse(await(await parts.find(p=>p.id==="data").get()).text());get=async id=>by.has(id)?by.get(id).get():null}
 const{media,research,dev,...rest}=o;return{d:normalize(rest),get,research,dev:typeof dev==="string"?dev:""};
}

// University work moved to an app of its own, Wisdom Atlas. What was saved here before stays as it is, and can be taken along.
const WISDOM="https://mwhzz.github.io/wisdom-atlas/";
async function oldWork(){const d=JSON.parse(await kvGet("research")||"null");return d?.topics?.length?d:null}
async function keepOldWork(r){if(r?.topics?.length&&!await oldWork())await kvSet("research",JSON.stringify(r))}
// Made without a password, because Wisdom Atlas cannot ask for one.
async function moveOldWork(){
 const d=await oldWork(),l=[jsonPart("data",{...EMPTY(),research:d})],seen=new Set;let gone=0;
 for(const m of fileRefs(d)){if(seen.has(m.id))continue;seen.add(m.id);const b=await mediaGet(m.id).catch(()=>null);b?l.push({id:m.id,blob:b}):gone++}
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([MAGIC,JSON.stringify({parts:l.map(p=>({id:p.id,type:p.blob.type,size:p.blob.size}))}),"\n",...l.map(p=>p.blob)],{type:"application/octet-stream"}));a.download=`university-work-${isoToday()}.atlas`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
 toast(gone?`Downloaded. ${plural(gone,"file")} could not be read and ${gone===1?"is":"are"} not in it.`:"Downloaded. Open this file in the Settings of Wisdom Atlas.");
}

// The folder. Each case gets one file a day and the newest seven are kept. Pictures and files are written once.
let fold1=null,foldState="off",foldBusy=false;const foldDue=new Set;
const canFold=()=>"showDirectoryPicker"in window;
// Some browsers cannot remember a folder. It then works until the page is closed.
// The names of its files hold titles and people, so that list is a record of its own, locked when the rest is.
const putFold=async()=>{const f=fold1;try{if(!f||f.media)await kvSet("foldMedia",f?JSON.stringify(f.media):null);if(fold1!==f)return;const{media,...r}=f||{};await idb("kv","readwrite",o=>f?o.put(f.pocket?{...r,dir:null}:r,"folder"):o.delete("folder"))}catch(e){console.warn("The folder is not remembered",e)}};
const mark=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)+s.length};
const foldMode=async()=>{const w=vault?.write&&await lockInfo();return w?await b64(w.salt):"open"};
async function put(dir,name,blob){const f=await dir.getFileHandle(name,{create:true}),w=await f.createWritable();try{await w.write(blob);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}}
async function syncFolder(all){
 if(!fold1||foldState==="ask"||foldBusy)return;foldBusy=true;const run=all=>boxOn()?syncBox():plainFold()?syncOpen():writeFolder(all);
 try{await(navigator.locks?.request("canvasAtlasFolder",{ifAvailable:true},l=>l?run(all):0)??run(all));foldState="on";if(fold1)fold1.tries=0}
 catch(e){if(fold1)fold1.err=e;// The file was replaced at the very moment it was read. That passes, so it is tried again a few times.
  const again=boxOn()&&(e?.message==="again"||/^(NotReadableError|NotFoundError)$/.test(e?.name))&&(fold1.tries=(fold1.tries||0)+1)<6;foldState=e?.name==="NotAllowedError"?"ask":boxOn()&&e?.message==="pass"?"pass":again?"on":"bad";if(again)foldDue.add(caseKey());else console.warn("Folder backup",e)}
 foldBusy=false;paintFold();if(foldDue.size&&foldState==="on")foldSoon();
}
async function writeFolder(all){
 const dir=fold1.dir,mode=await foldMode(),fresh=mode!==fold1.mode;if(fresh){fold1.done={};fold1.files=[];fold1.mode=mode}
 const keys=all||fresh?[...cases.list.map(c=>caseKey(c.id)),"research"]:[...foldDue];foldDue.clear();
 const files=await dir.getDirectoryHandle("files",{create:true}),have=new Set(fold1.files);
 try{for(const k of keys){
  const s=await kvGet(k);if(!s)continue;const m=mark(s);if(fold1.done[k]===m)continue;const d=JSON.parse(s),refs=k==="research"?fileRefs(d):mediaRefs({posts:[],profiles:[],notes:[],...d});
  for(const r of refs){if(!r||have.has(r.id))continue;const b=await mediaGet(r.id).catch(()=>null);if(!b)continue;await put(files,r.id+".atlas",await pack([{id:r.id,blob:b}]));have.add(r.id);fold1.files.push(r.id)}
  const id=k.replace(/\W/g,"-");await put(dir,`${id}--${isoToday()}.atlas`,await pack([jsonPart("data",s)]));fold1.done[k]=m;
  // Files made before the lock was turned on or off must not stay beside the new ones.
  const l=[];for await(const n of dir.keys())if(n.startsWith(id+"--")&&n.endsWith(".atlas"))l.push(n);l.sort().reverse();for(const n of fresh?l.slice(1):l.slice(7))await dir.removeEntry(n).catch(()=>{});
 }
 }catch(e){keys.forEach(k=>foldDue.add(k));throw e}
 finally{if(fold1)await putFold()}
 fold1.at=Date.now();lastBackup(fold1.at);await putFold();
}
function foldSoon(){clearTimeout(foldSoon.t);foldSoon.t=setTimeout(()=>syncFolder(),boxOn()?fold1.tries?700:Math.max(2500,Math.min(6e4,(fold1.cost||0)*4)):plainFold()?3e3:8e3);if(boxOn())paintFold()}
function noteFold(k){if(fold1){foldDue.add(k);foldSoon()}else nudge()}
// After a new password the file from before may come back, for example from somebody who was taken out and still has it.
const askOlder=()=>new Promise(ok=>{openDialog(`<h2>This is an older file</h2><p>The password was changed after it was saved. Somebody you took out can still open it, and would read what you save in it.</p>${FOOT("Open it anyway")}`,()=>{setTimeout(()=>ok(true))});dlg.addEventListener("close",()=>setTimeout(()=>ok(false),80),{once:true})});
async function resumeFold(){
 if(boxOn()&&foldState==="pass")try{const f=await fold1.dir.getFile(),h=await boxHead(f);if(fold1.olds?.includes(h.key)&&!await askOlder())return;joinPass="";ownNow=null;const key=await askKey({n:h.n,salt:h.salt,wiv:h.iv,key:h.key,id:h.id,to:slotList(await boxSlots(f,h))},fold1.name);joinPass="";working("Encrypting…");try{await rekey(key,await boxWrap(h,f));await putFolk([]);await keepSign(ownNow);ownNow=null}finally{worked()}}catch(e){return e?toast("The file could not be opened"):0}
 if(!fold1.pocket&&await fold1.dir.requestPermission({mode:"readwrite"})!=="granted")return;foldState="on";await syncFolder(true);toast(foldState==="on"?boxOn()?"Your file is open":plainFold()?"Your folder is open":"Backup is up to date":boxOn()?foldState==="pass"?"The password of this file was changed":boxSay(fold1.err):"The folder could not be written")}
async function stopFold(){if(boxOn()){if(!await boxSettle())toast("The last changes are not in the file");while(filling)await new Promise(r=>setTimeout(r,60));await boxFill();if(boxOn()){const s=spaces();delete s.files[fold1.id];spaces(s)}fold1=null;boxNow=null;foldState="off";foldDue.clear();await putFold();paintFold();return toast("The file is no longer used. It stays where it is.")}fold1=null;foldState="off";foldDue.clear();await putFold();paintFold();toast("The folder is no longer used. The files in the folder stay there.")}
const foldText=()=>boxOn()?foldNote?"Saving to your file":foldState==="ask"?`Paused. ${fold1.name} needs your permission again.`:foldState==="pass"?fold1.older?"This file is from before the last new password":"The password of this file was changed":foldState==="bad"?boxHurt(fold1.err)||fold1.pocket?boxSay(fold1.err):`${fold1.name} could not be written. Is the disk connected?`:fold1.pocket&&fold1.at?`${fold1.name}. ${unsent()?"The newest changes were not sent yet.":"The newest changes were sent."}`:`${fold1.name}, ${fold1.size?fbytes(fold1.size)+", ":""}${fold1.at?"last saved "+stamp(fold1.at):"starting"}`:foldNote?`Writing ${foldNote[1]} of ${foldNote[2]}`:!canFold()?"This browser cannot write to a folder. Chrome and Edge can. Download a backup instead.":!fold1?vault?.write?"Keep locked backups on a pen drive or any disk.":"Keep everything as ordinary files on a pen drive or any disk. Anyone who has the disk can read them.":foldState==="ask"?`Paused. ${fold1.name} needs your permission again.`:foldState==="bad"?`${fold1.name} could not be written. Is the disk connected?`:`${fold1.name}, ${fold1.at?"last saved "+stamp(fold1.at):"starting"}`;
function paintFold(){const b=$("foldBtn"),stuck=fold1&&/^(ask|bad|pass)$/.test(foldState),busy=boxOn()&&foldState==="on"&&(foldNote||foldDue.size);const send=!stuck&&!busy&&unsent();b.hidden=!stuck&&!busy&&!send;b.disabled=!!busy;b.dataset.act=send?"boxSend":"resumeFold";b.textContent=busy?"Saving to your file":send?"Send file":boxOn()?foldState==="ask"?"Open my file":foldState==="pass"?fold1.older?"This is an older file":"Enter the new password":"File not saved":foldState==="ask"?fold1?.v===2?"Open my folder":"Resume backup":fold1?.v===2?"Folder not found":"Backup failed";const t=dlg.querySelector("[data-fold]");if(t)t.textContent=foldText()}
// Asks the browser not to clear this work by itself when the disk gets full. Chrome and Edge answer without a question.
async function holdWork(){try{if(navigator.userAgentData&&db.posts.length+db.profiles.length&&!await navigator.storage.persisted())await navigator.storage.persist()}catch(e){}}
async function roomText(){
 try{const e=await navigator.storage.estimate(),safe=await navigator.storage.persisted?.();return`${mapSize(e.usage||0)} used on this device. ${safe?"The browser keeps it until you delete it.":"The browser may clear it when the disk is full, so keep a backup."}`}catch(e){return""}
}
async function startFold(){
 try{const f=await idb("kv","readonly",o=>o.get("folder"))||null,had=!!f?.media;if(f?.v===2&&!had)f.media=JSON.parse(await kvGet("foldMedia").catch(()=>null)||"{}");fold1=f;if(had)await putFold()}catch(e){}if(pocketOnly())setTimeout(pocketSweep,2e4);if(!fold1)return;
 if(fold1.pocket){try{fold1.dir=await pocketAt(fold1.file);foldState="on"}catch(e){fold1.err=e;foldState="bad"}paintFold();if(foldState==="on")setTimeout(pocketFirst,200);return}
 try{foldState=await fold1.dir.queryPermission({mode:"readwrite"})==="granted"?"on":"ask";if(boxOn()&&foldState==="ask"&&navigator.userActivation?.isActive&&await fold1.dir.requestPermission({mode:"readwrite"}).catch(()=>"")==="granted")foldState="on"}catch(e){foldState="bad"}paintFold();if(foldState==="on")setTimeout(()=>syncFolder(true),plainFold()||boxOn()?200:4e3);
}
// Brings cases back from a folder. They open as new cases, so nothing here is replaced.
async function fromFolder(){
 let dir;try{dir=await showDirectoryPicker({id:"canvasAtlas"})}catch(e){return}const l=[];for await(const[n,h]of dir.entries()){const m=/^(board|case-\d+|research)--(\d{4}-\d\d-\d\d)\.atlas$/.exec(n);if(m)l.push({n,h,k:m[1],day:m[2]})}
 const good=[],here=!!await oldWork();let shut=0;for(const x of l.sort((a,b)=>b.day.localeCompare(a.day)))try{x.d=JSON.parse(await(await(await readParts(await x.h.getFile()))[0].get()).text());if(x.k==="research"?!here&&x.d.topics?.length:[x.d.posts,x.d.profiles,x.d.notes].some(l=>l?.length))good.push(x)}catch(e){if(e===null)return;shut++}
 if(!good.length)return toast(shut?"The backups in this folder could not be read":"There are no Dossier backups in this folder");
 const seen=new Set;openDialog(`<h2>Bring back from ${esc(dir.name)}</h2><p>Each one opens as a new case. Nothing here is replaced.</p><div class="alist picks">${good.map((x,i)=>{const first=!seen.has(x.k);seen.add(x.k);return`<label class="wrow"><input type="checkbox" name="b${i}"${first?" checked":""}><b dir="auto">${x.k==="research"?"University work":esc(x.d.name)}</b><small>${when(x.day,"full")}</small></label>`}).join("")}</div>${shut?`<p class="mute">${plural(shut,"file")} could not be read.</p>`:""}${FOOT("Bring back")}`,d=>{setTimeout(async()=>{
  const files=await dir.getDirectoryHandle("files").catch(()=>null);let lost=0;const get=async id=>{const p=await readParts(await(await files.getFileHandle(id+".atlas")).getFile());if(+p[0].id!==+id)throw new Error("Not this file");return p[0].get()};
  toast("Bringing back…");for(const[i,x]of good.entries()){if(!d["b"+i])continue;if(x.k==="research"){lost+=await settleMedia(EMPTY(),get,x.d);await keepOldWork(x.d);continue}
   const c=normalize(x.d);lost+=await settleMedia(c,get);await newCase(c)}
  render();toast(lost?`Done, but ${plural(lost,"picture or file")} could not be found`:"Everything is back")})});
}

// The browser is asked not to clear this data by itself, and people without a folder are reminded now and then.
let nudged=false;
function nudge(){
 if(nudged||!db.posts.length)return;nudged=true;navigator.storage?.persist?.().catch(()=>{});
 if(db.posts.length+db.profiles.length<15)return;const t=lastBackup();if(!t)return void lastBackup(Date.now()-6*DAY);if(Date.now()-t>7*DAY)setTimeout(()=>toast("It has been a week since your last backup.",["Back up",canFold()?()=>settings("safe"):backup]),5e3);
}
// After the first visit over HTTPS, the app opens without internet.
if("serviceWorker"in navigator&&/^https?:/.test(location.protocol))addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
// A page that stays open for days would go on with old code. When a newer version is out, it says so.
const verOf=h=>/<meta name="version" content="([\d.]+)"/.exec(h)?.[1]||"";let verAt=0;
const renew=async()=>{await flush();await saving;await boxSettle();boxReload()};
async function newer(){
 if(document.hidden||!/^https?:/.test(location.protocol)||Date.now()-verAt<3e5)return;verAt=Date.now();
 try{const v=verOf(await(await fetch(location.pathname,{cache:"no-store"})).text()),own=document.querySelector('meta[name="version"]')?.content;if(!v||!own||v===own)return;$("newVer").hidden=false;toast("Dossier has a new version.",["Update",renew])}catch(e){}
}
addEventListener("visibilitychange",newer);setInterval(newer,6e5);setTimeout(newer,8e3);
