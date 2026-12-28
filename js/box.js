// One case, one locked file. Everything in the case (posts, pictures, videos, sound, documents, canvas) is in a single file on any disk,
// with a password of its own.
// It grows when something is added and shrinks when something is deleted. From outside only its size can be seen.
//
// How it is locked. The file has a random key of 256 bits. Everything is encrypted with it in pieces (AES-256-GCM), and every piece is
// tied to its own place, so a piece cannot be changed, swapped or left out unnoticed. The key itself is locked with the password through
// Argon2id, which makes each guess cost 256 MB of memory. There is no public key anywhere, the part of cryptography that quantum
// computers break; against a 256 bit key they have no known way that matters. What is left to guess is the password.
//
// The file: one line that names the kind, a head of fixed size (salt, locked key, where the list is), the pieces, and the encrypted list.
const BOX="DOSSIER3\n",BOX_HEAD=1024,PIECE=4194304,BOX_NAME=/^(c:(board|case:\d+)|m:\d+|r)$/;
const boxOn=()=>fold1?.v===3,canBox=()=>"showSaveFilePicker"in window&&canLock();
let boxNow=null;
const boxTie=(id,name,i,n)=>utf([id,name,i,n].join("|"));
async function boxHead(f){
 if(await f.slice(0,BOX.length).text()!==BOX)throw new Error("Not a locked file");if(f.size<BOX_HEAD)throw new Error("cut");const h=JSON.parse(await f.slice(BOX.length,BOX_HEAD).text());
 if(!/^\w{3,20}$/.test(h.id)||![h.salt,h.iv,h.key,h.ix?.[2]].every(x=>typeof x==="string")||!(h.ix[0]>=BOX_HEAD&&h.ix[1]>0))throw new Error("Not a locked file");if(h.ix[0]+h.ix[1]>f.size)throw new Error("cut");return h;
}
const boxWrap=async h=>({n:h.n,salt:await unb64(h.salt),iv:await unb64(h.iv),key:await unb64(h.key)});
async function boxIndex(f,h,key){
 const b=await crypto.subtle.decrypt({name:"AES-GCM",iv:await unb64(h.ix[2]),additionalData:boxTie(h.id,"list",h.key,0)},key,await f.slice(h.ix[0],h.ix[0]+h.ix[1]).arrayBuffer());return JSON.parse(new TextDecoder().decode(b));
}
async function boxPart(f,h,ix,key,name){
 const p=Object.hasOwn(ix.parts,name)&&ix.parts[name];if(!p)return null;const out=[];let at=p.at;for(const[i,iv]of p.ivs.entries()){const n=Math.min(PIECE,p.size-i*PIECE)+16;out.push(await crypto.subtle.decrypt({name:"AES-GCM",iv:await unb64(iv),additionalData:boxTie(h.id,name,i,p.ivs.length)},key,await f.slice(at,at+n).arrayBuffer()));at+=n}
 return new Blob(out,{type:p.type});
}
const boxLen=size=>size+16*Math.max(1,Math.ceil(size/PIECE));
// Writes the whole file anew beside the old one, then the two change places. A pulled pen drive or a crash leaves the old file as it was.
// Parts that did not change are copied as they are. want: name -> a function that gives the content, or null to copy from the old file.
async function boxWrite(handle,old,lock,id,key,ix,want){
 const w=await handle.createWritable();let at=BOX_HEAD,run=null;const parts={};
 const push=async()=>{if(run){await w.write(old.f.slice(run[0],run[1]));run=null}};
 try{
  await w.write(new Uint8Array(BOX_HEAD));
  for(const[name,get]of want){
   const o=!get&&old?.ix.parts[name];if(o){const n=boxLen(o.size);if(run&&run[1]===o.at)run[1]+=n;else{await push();run=[o.at,o.at+n]}parts[name]={...o,at};at+=n;continue}
   const b=await get?.();if(!b)continue;await push();const n=Math.max(1,Math.ceil(b.size/PIECE)),ivs=[],from=at;
   for(let i=0;i<n;i++){const iv=rnd(12),x=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:boxTie(id,name,i,n)},key,await b.slice(i*PIECE,(i+1)*PIECE).arrayBuffer());await w.write(x);at+=x.byteLength;ivs.push(await b64(iv))}parts[name]={at:from,size:b.size,type:b.type,ivs};
  }
  await push();const lk=await b64(lock.key),iv=rnd(12);let t=JSON.stringify({...ix,parts});const more=4096-utf(t).length%4096;t+=" ".repeat(more);
  const x=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:boxTie(id,"list",lk,0)},key,utf(t));await w.write(x);
  const head=BOX+JSON.stringify({v:3,id,n:lock.n,salt:await b64(lock.salt),iv:await b64(lock.iv),key:lk,ix:[at,x.byteLength,await b64(iv)]});
  await w.write({type:"write",position:0,data:head.padEnd(BOX_HEAD-1)+"\n"});
  // Somebody else wrote to it meanwhile, for example a second window: nothing is replaced, and it starts again.
  if(old){const f=await handle.getFile();if(f.lastModified!==old.f.lastModified||f.size!==old.f.size)throw new Error("again")}
  await w.close();
 }catch(e){await w.abort?.().catch(()=>{});throw e}
 // Read back, so "saved" is only said when the file really opens.
 const f=await handle.getFile(),h=await boxHead(f);return{f,h,ix:await boxIndex(f,h,key)};
}
async function boxRead(){
 const f=await fold1.dir.getFile();if(!f.size)return null;const h=await boxHead(f),lk=await lockInfo();if(h.key!==await b64(lk.key))throw new Error("pass");return{f,h,ix:await boxIndex(f,h,vault.key)};
}
async function boxMedia(id){if(!vault?.key||!boxNow)return null;try{return await boxPart(boxNow.f,boxNow.h,boxNow.ix,vault.key,"m:"+id)}catch(e){console.warn("Not in the file",e);return null}}
// Takes in what is new in the file, then writes the file when something here is new.
async function syncBox(){
 await flush();await saving;if(!vault?.write)throw new Error("open");const S=fold1.sync,wait=new Set,had=bare(db);foldDue.clear();
 let old=null;
 // After a new password the whole file is written with the new key, but only over the very file that was read before.
 if(fold1.fresh){const f=await fold1.dir.getFile();if(f.lastModified!==fold1.fresh.at||f.size!==fold1.fresh.size)delete fold1.fresh}
 old=boxNow=fold1.fresh?null:await boxRead();const ix=old?.ix||{v:1,cases:{},gone:{},now:"",parts:{}};let took=0,listed=false,joined=false,need=!old;
 for(const[k,e]of Object.entries(ix.cases)){
  // The file is behind: it has a version this browser already went on from.
  if(!/^(board|case:\d+)$/.test(k)||S[k]&&(S[k].rev===e.rev||S[k].past?.includes(e.rev)))continue;if(k===caseKey()&&(dirty||dlg.open)){wait.add(k);continue}
  const box=normalize(JSON.parse(await(await boxPart(old.f,old.h,ix,vault.key,"c:"+k)).text())),mine=await kvGet(k);let data=JSON.stringify(box),m=mark(data);
  // Only a file that went on from the version here may replace it. Otherwise two people worked apart: the two are joined, and what differs is listed.
  const next=S[k]&&mine&&mark(mine)===S[k].mark&&e.past?.includes(S[k].rev);let past=[...(e.past||[])];
  if(mine&&mine!==data&&!next&&!bare(JSON.parse(mine))){const a=normalize(JSON.parse(mine));await joinOne(a,box,{dev:"",who:tx("The file","ফাইল"),get:id=>boxPart(old.f,old.h,ix,vault.key,"m:"+id)});data=JSON.stringify(normalize(a));m="";joined=true;if(S[k])past=[...new Set([S[k].rev,...past,...(S[k].past||[])])].slice(0,300)}
  if(k===caseKey()&&dirty){wait.add(k);continue}await kvSet(k,data);S[k]={rev:e.rev,mark:m,past};delete fold1.gone[k];took++;
  const id=k==="board"?0:+k.slice(5),c=cases.list.find(c=>c.id===id);if(c)Object.assign(c,{name:box.name,n:e.n});else cases.list.push({id,name:box.name,n:e.n});listed=true;
  if(k===caseKey()){db=JSON.parse(data);idx=null;past=[];future=[];sel=null;render();if(db.notes.length)home()}
 }
 for(const k of Object.keys(ix.gone)){const id=k==="board"?0:+k.slice(5),s=await kvGet(k);if(ix.cases[k]||!s||!cases.list.some(c=>c.id===id))continue;if(k!==caseKey()&&cases.list.length>1&&S[k]&&mark(s)===S[k].mark&&ix.gone[k].past?.includes(S[k].rev)){await kvSet(k,null);cases.list=cases.list.filter(c=>c.id!==id);delete S[k];listed=true}}
 const drop=[];for(const[k,t]of Object.entries(fold1.gone)){if(cases.list.some(c=>caseKey(c.id)===k)){delete fold1.gone[k];continue}if(Date.now()-t<1e4){wait.add(k);continue}drop.push(k);if(ix.cases[k])need=true}
 if(took&&old.ix.parts.r)await keepOldWork(JSON.parse(await(await boxPart(old.f,old.h,ix,vault.key,"r")).text()));
 if(took&&bare(db)&&had&&ix.now!==caseKey()&&!dirty&&!dlg.open){const c=cases.list.find(c=>caseKey(c.id)===ix.now)||cases.list.find(c=>c.n);if(c&&c.id!==caseId)showCase(normalize(JSON.parse(await kvGet(caseKey(c.id)))),c.id);
  if(!ix.cases.board&&cases.list.length>1&&caseId!==0){const s=await kvGet("board");if(!s||bare(JSON.parse(s))){await kvSet("board",null);cases.list=cases.list.filter(c=>c.id!==0);listed=true}}}
 if(listed)await keepCases();
 const texts=new Map;for(const c of cases.list){const k=caseKey(c.id);if(wait.has(k)||drop.includes(k))continue;const s=await kvGet(k);if(!s||!S[k]&&bare(JSON.parse(s)))continue;texts.set(k,s);if(S[k]?.mark!==mark(s)||S[k].rev!==ix.cases[k]?.rev)need=true}
 if(need){
  foldNote=["",0,0];paintFold();const t0=performance.now(),want=new Map,now={v:1,rev:crypto.randomUUID(),at:Date.now(),now:caseKey(),dev:thisDevice(),cases:{},gone:{...ix.gone}},marks={};
  for(const k of drop)if(ix.cases[k])now.gone[k]={at:Date.now(),past:[ix.cases[k].rev,...(ix.cases[k].past||[])].slice(0,300)};
  const same=k=>old&&ix.cases[k]&&S[k]?.rev===ix.cases[k].rev&&old.ix.parts[k==="r"?k:"c:"+k],refs=[];
  for(const k of Object.keys(ix.cases))if(!texts.has(k)&&!drop.includes(k)){now.cases[k]=ix.cases[k];want.set("c:"+k,null);refs.push(JSON.parse(await(await boxPart(old.f,old.h,ix,vault.key,"c:"+k)).text()))}
  for(const[k,s]of texts){const d=JSON.parse(s),m=mark(s);refs.push(d);delete now.gone[k];if(same(k)&&S[k]?.mark===m){now.cases[k]=ix.cases[k];want.set("c:"+k,null)}else{now.cases[k]={name:d.name,n:d.posts.length+d.profiles.length,rev:newRoot(),past:S[k]?[...new Set([S[k].rev,...(S[k].past||[])])].slice(0,300):[]};want.set("c:"+k,()=>new Blob([s],{type:"application/json"}))}marks[k]=m}
  const work=await oldWork();if(work)want.set("r",()=>new Blob([JSON.stringify(work)]));
  const have=new Set(await idb("media","readonly",o=>o.getAllKeys())),ids=new Set([...refs.flatMap(d=>mediaRefs({posts:[],profiles:[],notes:[],...d}).map(m=>m.id)),...fileRefs(work).map(m=>m.id)]);
  for(const id of ids){const n="m:"+id;if(old?.ix.parts[n])want.set(n,null);else want.set(n,()=>mediaGet(id).catch(()=>null))}
  // What leaves the file stays in this browser for a day, because Undo may ask for it.
  for(const n of Object.keys(ix.parts))if(n.startsWith("m:")&&!want.has(n)&&!have.has(+n.slice(2))){const b=await boxMedia(+n.slice(2));if(b)await mediaSet(+n.slice(2),b)}
  try{boxNow=await boxWrite(fold1.dir,old,await lockInfo(),fold1.id,vault.key,now,want)}finally{foldNote=null}
  for(const k in marks)S[k]={rev:now.cases[k].rev,mark:marks[k],past:now.cases[k].past||[]};fold1.cost=performance.now()-t0;fold1.size=boxNow.f.size;delete fold1.fresh;
 }
 for(const k of drop){delete fold1.gone[k];delete S[k]}wait.forEach(k=>foldDue.add(k));fold1.at=Date.now();lastBackup(fold1.at);await putFold();
 if(took)render();if(joined)toast("This was changed in two places. Both are joined.",openDiffs().length?["See differences",diffList]:null);
 setTimeout(boxFill,500);return took;
}
// Pictures and files are brought into this browser as well, encrypted, so nothing is missing when the disk is taken out.
let filling=false;
async function boxFill(){
 if(filling||!boxOn()||!boxNow)return;filling=true;try{const have=new Set(await idb("media","readonly",o=>o.getAllKeys()));for(const n of Object.keys(boxNow.ix.parts)){const id=n.startsWith("m:")&&+n.slice(2);if(!id||have.has(id))continue;if(!boxOn())break;const b=await boxMedia(id);if(b)await mediaSet(id,b)}}catch(e){console.warn("Pictures from the file",e)}filling=false;
}
// Waits until the file has everything. false: it could not be written.
async function boxSettle(){
 if(!boxOn())return true;await flush();await saving;for(let i=0;i<4;i++){while(foldBusy)await new Promise(r=>setTimeout(r,60));if(foldState!=="on"&&i)break;if(i&&!foldDue.size&&!dirty)return true;if(fold1.tries)await new Promise(r=>setTimeout(r,400));await syncFolder()}while(foldBusy)await new Promise(r=>setTimeout(r,60));return foldState==="on"&&!foldDue.size&&!dirty;
}
addEventListener("beforeunload",e=>{if(boxOn()&&!boxOn.go&&foldState==="on"&&(dirty||foldDue.size||foldNote))e.preventDefault()});
const boxReload=()=>{boxOn.go=true;location.reload()};

// Each file that is opened has a place of its own in this browser, so the work of others never mixes with one's own by itself.
const spaces=v=>{try{if(v)localStorage.setItem("dossierSpaces",JSON.stringify(v));const s=JSON.parse(localStorage.getItem("dossierSpaces")||"{}");return{now:s.now||"",files:s.files||{}}}catch(e){return{now:"",files:{}}}};
const inSpace=(name,fn)=>new Promise((ok,no)=>{const r=indexedDB.open(name?"canvasAtlas-"+name:"canvasAtlas",1);r.onupgradeneeded=()=>{r.result.createObjectStore("kv");r.result.createObjectStore("media")};r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction("kv","readwrite");fn(t.objectStore("kv"));t.oncomplete=()=>{d.close();ok()};t.onerror=t.onabort=()=>{d.close();no(t.error)}}});
const BOX_TYPE=[{description:"Dossier",accept:{"application/x-dossier":[".dossier"]}}];
const makeStrong=()=>{const A="abcdefghjkmnpqrstuvwxyz23456789",o=[];while(o.length<25){const b=rnd(1)[0];if(b<248)o.push(A[b%31])}return o.join("").replace(/(.{5})(?=.)/g,"$1-")};
const boxSay=e=>e?.name==="QuotaExceededError"?"There is not enough room on the disk. It needs room for a second copy while saving.":"The file could not be written";
// from: the case that is open now moves into the file. Otherwise a new, empty case begins there.
function boxNew(from,name=""){
 if(!canBox())return toast("This needs Chrome or Edge on a computer.");const old=from&&(fold1||lastBackup());
 openDialog(`<h2>${from?"Lock this case in a file":"New case in a locked file"}</h2><p>One case, one encrypted file. Posts, pictures, videos and documents are all inside, and only the password opens it. You can send that file to others.</p>${from?`<p>The case moves into the file. The open copy in this browser is removed.${old?" Backups you made earlier stay readable, so delete those yourself.":""}</p>`:`<label>Case name<input name="name" value="${esc(name)}" autocomplete="off" dir="auto"></label>`}<p><b>Nobody can recover this password, not even the maker of this app.</b> Write it down.</p>${PASS2("Password").replace("at least 10","at least 12")}<button type="button" class="ghost bxs">Make a strong one for me</button>${FOOT("Choose where to keep it")}`,d=>{
  const e=dlg.querySelector(".err"),no=t=>{e.textContent=t;e.hidden=false;return false},title=from?db.name:d.name.trim();if(!title)return no("Write a name for the case.");if(d.p.length<12)return no("Use at least 12 characters.");if(d.p!==d.q)return no("The two passwords are not the same.");
  // The window for choosing a place only opens right after a click, so it comes first.
  let picked;try{picked=showSaveFilePicker({suggestedName:fileSlug(title)+".dossier",types:BOX_TYPE})}catch(x){return no("This browser did not allow a file")}
  (async()=>{let h;try{h=await picked}catch(x){return x.name==="AbortError"?0:no("This browser did not allow a file")}
   if((await h.getFile()).size&&await boxHead(await h.getFile()).then(()=>true,()=>false))return no("This is already a locked file. Use Open for it, or choose another name.");
   working("Encrypting…");try{await boxMake(h,d.p,from,title)}catch(x){console.warn(x);worked();toast(x.message==="changed"?"Something was saved meanwhile. Nothing was moved. Try again.":boxSay(x))}})();return false});
 const b=dlg.querySelector(".bxs");if(b)b.onclick=()=>{const p=makeStrong();for(const n of["p","q"]){const i=dlg.querySelector(`[name=${n}]`);i.type="text";i.value=p}dlg.querySelector(".err").hidden=true;dlg.querySelector("[name=p]").select();b.textContent="Write this down before you go on"};
}
async function boxMake(h,p,from,title){
 if(!await boxSettle())throw new Error("not saved");await flush();await saving;const k=caseKey(),d=from?normalize(JSON.parse(JSON.stringify(db))):{...EMPTY(),name:title},text=JSON.stringify(d),was=from&&JSON.stringify(db),refs=new Set(mediaRefs(d).map(m=>m.id));
 const raw=rnd(32),lock=await wrapKey(p,raw),key=await useKey(raw),id=newRoot(),want=new Map([["c:board",()=>new Blob([text],{type:"application/json"})]]);let lost=0;for(const m of refs)want.set("m:"+m,async()=>{const b=await mediaGet(m);if(!b)lost++;return b});
 const ix={v:1,rev:newRoot(),at:Date.now(),now:"board",dev:thisDevice(),cases:{board:{name:title,n:d.posts.length+d.profiles.length,rev:newRoot(),past:[]}},gone:{}},made=await boxWrite(h,null,lock,id,key,ix,want);
 // The open copy only goes after every part was read back from the file and is the same.
 if(await(await boxPart(made.f,made.h,made.ix,key,"c:board")).text()!==text)throw new Error("not the same");
 for(const m of refs){const a=await mediaGet(m).catch(()=>null);if(!a)continue;const b=await boxPart(made.f,made.h,made.ix,key,"m:"+m);if(!b||!await alike(a,b))throw new Error("not the same")}
 if(from&&JSON.stringify(db)!==was)throw new Error("changed");
 const name=newRoot(),s=spaces();await inSpace(name,o=>{o.put(lock,"lock");o.put({v:3,id,dir:h,name:h.name,sync:{},gone:{},at:0},"folder")});
 if(from)await boxLeave(k,refs);s.files[id]={space:name,name:h.name};s.now=name;spaces(s);boxReload();
}
// Takes a case out of this browser, with every picture and file that no other case uses.
async function boxLeave(k,refs){
 const id=caseId,used=new Set(fileRefs(await oldWork()).map(m=>m.id));for(const c of cases.list){if(c.id===id)continue;const t=await kvGet(caseKey(c.id));if(t)mediaRefs(normalize(JSON.parse(t))).forEach(m=>used.add(m.id))}
 if(plainFold()&&foldState==="on"){await syncFolder();for(const x of[1,2])while(foldBusy)await new Promise(r=>setTimeout(r,60))}
 clearTimeout(timer);dirty=false;past=[];future=[];await kvSet(k,null);cases.list=cases.list.filter(c=>c.id!==id);if(!cases.list.length)cases.list=[{id:id?0:uid(),name:"",n:0}];caseId=cases.now=cases.list[0].id;await keepCases();
 const t=await kvGet(caseKey());db=t?normalize(JSON.parse(t)):EMPTY();idx=null;dirty=false;const go=[...refs].filter(m=>!used.has(m));if(go.length)await idb("media","readwrite",o=>{go.forEach(m=>o.delete(m))});
 // The plain files of this case in "My folder" go too, with their daily copies.
 if(plainFold()){(fold1.gone??={})[k]=1;await putFold();if(foldState==="on"){await syncFolder();try{const w=await walk(fold1.dir,SYS+"/history/x");const l=[];if(w)for await(const n of w.d.keys())if(n.startsWith(k.replace(/\W/g,"-")+"--"))l.push(n);for(const n of l)await w.d.removeEntry(n)}catch(e){console.warn("Daily copies",e)}}}
}
// Goes to another locked case, or with "" to one's own work.
async function boxGo(name){if(!await boxSettle())return toast("The file that is open now is not saved yet");const s=spaces();s.now=name;spaces(s);boxReload()}
async function boxOpen(handle){
 if(!canBox())return toast("This needs Chrome or Edge on a computer.");let h=handle;if(!h)try{[h]=await showOpenFilePicker({types:BOX_TYPE})}catch(e){return e.name==="AbortError"?0:toast("This browser did not allow a file")}
 let head;try{head=await boxHead(await h.getFile())}catch(e){return toast(e.message==="cut"?"This file is not complete. It was cut short.":"This is not a locked file of Dossier")}
 try{if(await h.requestPermission?.({mode:"readwrite"})==="denied")return toast("Without permission the file cannot be kept up to date")}catch(e){}
 if(!await boxSettle())return toast("The file that is open now is not saved yet");const s=spaces(),was=s.files[head.id];
 if(was&&was.space===mySpace&&boxOn()){fold1.dir=h;fold1.name=h.name;was.name=h.name;spaces(s);await putFold();await syncFolder(true);return foldState==="pass"?resumeFold():toast(foldState==="on"?"Your file is open":boxSay(fold1.err))}
 const name=was&&was.space!==mySpace?was.space:newRoot(),box={v:3,id:head.id,dir:h,name:h.name,sync:{},gone:{},at:0},lock=await boxWrap(head);
 await inSpace(name,o=>{const q=o.get("folder");q.onsuccess=()=>{const x=q.result;if(x?.v===3&&x.id===head.id)o.put({...x,dir:h,name:h.name},"folder");else o.put(box,"folder")};const l=o.get("lock");l.onsuccess=()=>{if(!l.result)o.put(lock,"lock")}});
 s.files[head.id]={space:name,name:h.name};s.now=name;spaces(s);boxReload();
}
// Back to one's own work. The copy in this browser can go, the file stays.
async function boxShut(gone){
 if(gone){if(!await boxSettle())return toast("The file is not saved yet, so nothing was removed");const f=await boxRead().catch(()=>null);for(const c of cases.list){const t=await kvGet(caseKey(c.id));if(t&&!bare(JSON.parse(t))&&!(f?.ix.cases[caseKey(c.id)]&&fold1.sync[caseKey(c.id)]?.mark===mark(t)))return toast("The file is not saved yet, so nothing was removed")}}
 const s=spaces(),own=mySpace;s.now="";if(gone)for(const k in s.files)if(s.files[k].space===own)delete s.files[k];spaces(s);
 if(gone&&own){dirty=false;(await openDB()).close();await new Promise(r=>{const q=indexedDB.deleteDatabase("canvasAtlas-"+own);q.onsuccess=q.onerror=q.onblocked=r})}boxReload();
}
function boxClose(){
 openDialog(`<h2>Close this file?</h2><p>You go back to your own work. The file stays where it is.</p><label class="chk"><input type="checkbox" name="g" checked>Remove its copy from this browser</label>${FOOT("Close file")}`,d=>{setTimeout(()=>boxShut(!!d.g))});
}
// The case of a locked file, for joining them with other work.
async function boxCases(file){
 const h=await boxHead(file);if(!canLock())throw new Error("https");const wrap={n:h.n,salt:h.salt,wiv:h.iv,key:h.key},key=opened.get(h.key)||await askKey(wrap,file.name);opened.set(h.key,key);const ix=await boxIndex(file,h,key),out=[];
 for(const k of Object.keys(ix.cases)){const d=normalize(JSON.parse(await(await boxPart(file,h,ix,key,"c:"+k)).text()));if(!bare(d))out.push({d,dev:typeof ix.dev==="string"?ix.dev:"",get:id=>boxPart(file,h,ix,key,"m:"+id)})}if(!out.length)throw new Error("empty");return out;
}
