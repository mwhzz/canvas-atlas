// Backups in a private Telegram group of one's own. A bot of the person puts them there and brings them back, straight from this browser.
// Telegram and the others in the group only ever get locked files. What is there already is never sent twice.
//
// How it is locked. This app makes a code of 256 random bits, once. The code is never sent, and nothing in the group is made from a password, so there
// is nothing to guess. Each piece gets a key of its own from the code and 32 random bytes (HKDF-SHA-512), and is locked with it (AES-256-GCM). A quantum
// computer halves the strength of such a lock, which leaves 128 bits; it would break locks that rest on a public key, and there is none here.
// The name of each piece is locked in with it, so pieces cannot change places. Random bytes fill each file up, so its size says little.
//
// In the group: parts of at most 19 MB, because a bot can fetch no more than 20, and one list, which is pinned. The list says which piece of which part
// each file is. Any computer with the token and the code can open it.
const TG="https://api.telegram.org/",TGPART=19*1048576,TGSTEP=262144,TGLIST="dossier-index.dossier",TGKEY="telegram",TGHALF="telegramHalf";
const TGEVERY=18e5;let tgTried=0,tgWhy="";
const TGHEAD='{"dossier":"telegram2"}\n';
let tgJob=null,tgSent=0;
const tgRest=ms=>new Promise(r=>setTimeout(r,ms)),tgErr=(k,more)=>Object.assign(new Error(k),{tg:k,more});
const tgConf=async()=>{try{return JSON.parse(await kvGet(TGKEY)||"null")}catch(e){return null}};
// Adds to what is kept here about the connection, unless it was ended or changed meanwhile.
const tgNote=async(c,x)=>{Object.assign(c,x);const n=await tgConf();if(n?.of===c.of)await kvSet(TGKEY,JSON.stringify({...n,...x}))};
const TGNEAR="telegramList",tgNear=async c=>{try{const l=JSON.parse(await kvGet(TGNEAR)||"null");return l?.of===c.of?l:null}catch(e){return null}},tgBot=c=>c.token.split(":")[0],tgLive=()=>{if(tgJob?.stop)throw tgErr("stop")};
const tgSay=e=>({tab:"Telegram is still busy with the last one",read:"The backups are in Telegram, but this browser may not fetch them back. Add the extension Save to Dossier, or choose Open downloaded files.",bot:"These backups were made with another bot, and only that one can fetch them. Use its token.",wipe:"This group deletes its messages by itself. Turn off Auto-Delete in Telegram first.",race:"Another computer is saving at this moment. Try again a little later.",stop:"Stopped. What was sent already is not sent again.",net:"Telegram could not be reached. Check the internet connection.",token:"Telegram does not know this token. Copy it again from BotFather.",busy:"This bot is used by another program. Make a new one for Dossier.",out:"The bot is not in the group any more. Add it again as an admin.",pin:"The bot may not pin messages. Make it an admin with that right.",pass:"The backups in this group have another code. Connect again.",list:"Another message is pinned in this group. Unpin it, or pin the newest file named dossier-index if there are backups already.",gone:"A part of this backup is no longer in the group.",hurt:"This backup is damaged and was not opened.",code:"The code kept in this browser is damaged. Disconnect, then connect again with your code."})[e?.tg]||(e?.name==="QuotaExceededError"?"There is not enough room on this computer.":"Telegram did not accept this. Try again a little later.");

// One question to Telegram. It waits when Telegram says so, and tries again when the connection drops.
async function tgCall(token,method,params={},file,name){
 for(let n=0;;){
  tgLive();let r,j;
  if(file){const w=tgSent+3100-Date.now();if(w>0)await tgRest(w);tgLive();tgSent=Date.now()}
  try{let body;if(file){body=new FormData;for(const[k,v]of Object.entries(params))body.append(k,String(v));body.append("document",file,name)}else body=new URLSearchParams(Object.entries(params).map(([k,v])=>[k,String(v)]));
   r=await fetch(`${TG}bot${token}/${method}`,{method:"POST",body,credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store"});j=await r.json()}
  catch(e){if(++n>(tgJob?4:1))throw tgErr("net");await tgRest(1000*2**n);continue}
  if(j.ok){if(tgJob)tgJob.at=Date.now();return j.result}const p=j.parameters||{};
  if(p.retry_after){if(++n>20)throw tgErr("net");for(let s=0;s<=p.retry_after;s++){tgLive();await tgRest(1000)}continue}
  if(p.migrate_to_chat_id)throw Object.assign(tgErr("moved"),{to:p.migrate_to_chat_id});
  if(r.status>=500&&++n<5){await tgRest(1000*2**n);continue}
  throw tgErr(r.status===401||r.status===404?"token":r.status===409?"busy":r.status===403||/chat not found|kicked/i.test(j.description||"")?"out":"no",j.description);
 }
}
// A group gets a new number when Telegram turns it into a larger one.
async function tgChat(c,method,params={},file,name){
 try{return await tgCall(c.token,method,{chat_id:c.chat,...params},file,name)}
 catch(e){if(e.tg!=="moved")throw e;await tgNote(c,{chat:e.to});return tgCall(c.token,method,{chat_id:c.chat,...params},file,name)}
}
// Telegram may let a page send files and yet not read them. Then the extension reads them for this page, when it is there.
let tgVia=false;
const tgExt=url=>new Promise((ok,no)=>{const n=crypto.randomUUID(),end=f=>{clearTimeout(t);removeEventListener("message",on);f()},on=e=>{const m=e.data;if(e.source!==window||m?.n!==n)return;if(m.dossier==="tgwait"){clearTimeout(t);t=setTimeout(()=>end(no),12e4)}if(m.dossier==="tgfiled")end(()=>m.blob instanceof Blob?ok(m.blob):no())};let t=setTimeout(()=>end(no),1500);addEventListener("message",on);postMessage({dossier:"tgfile",n,url},"*")});
async function tgGet(c,id){
 for(let n=0;;){
  let f;try{f=await tgCall(c.token,"getFile",{file_id:id})}catch(e){throw e.tg==="no"?tgErr("gone"):e}
  const url=`${TG}file/bot${c.token}/${f.file_path}`,full=b=>{if(f.file_size&&b.byteLength!==f.file_size)throw 0;return b};let shut=false;
  if(!tgVia)try{const r=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",cache:"no-store"}).catch(()=>{shut=true;throw 0});if(!r.ok)throw 0;return full(await r.arrayBuffer())}catch(e){}
  tgLive();if(shut||tgVia)try{const b=full(await(await tgExt(url)).arrayBuffer());tgVia=true;return b}catch(e){}
  // Telegram answered a moment ago, so it is not the connection.
  tgLive();if(++n>(shut?1:4))throw tgErr(shut||tgVia?"read":"net");await tgRest(1000*2**n);
 }
}

const tgOwn=async(key,salt,name)=>{const b=new Uint8Array(await crypto.subtle.deriveBits({name:"HKDF",hash:"SHA-512",salt,info:utf("Dossier telegram v2|"+name)},key,352));return[await crypto.subtle.importKey("raw",b.subarray(0,32),"AES-GCM",false,["encrypt","decrypt"]),{name:"AES-GCM",iv:b.slice(32),additionalData:utf(name)}]};
const tgLock=async(key,buf,name)=>{const salt=rnd(32),[k,how]=await tgOwn(key,salt,name);return new Blob([salt,await crypto.subtle.encrypt(how,k,buf)])};
const tgOpen=async(key,buf,name)=>{const b=new Uint8Array(buf);try{const[k,how]=await tgOwn(key,b.slice(0,32),name);return await crypto.subtle.decrypt(how,k,b.subarray(32))}catch(e){throw tgErr("hurt")}};
const tgFill=n=>{const l=[];for(;n>0;n-=65536)l.push(rnd(Math.min(n,65536)));return new Blob(l)};
const tgHash=async s=>b64(await crypto.subtle.digest("SHA-256",utf(s)));

// The pinned list as it lies in the group: {head, body, msg, file}, or null when there is none yet.
async function tgRaw(c){
 const d=(await tgChat(c,"getChat")).pinned_message,ours=d?.document?.file_name===TGLIST,file=ours?d.document.file_id:c.list||"";if(!file){if(d)throw tgErr("list");return null}
 const buf=await tgGet(c,file),u=new Uint8Array(buf),end=u.indexOf(10);let head;try{head=JSON.parse(new TextDecoder().decode(u.subarray(0,end)));if(head.dossier!=="telegram2")throw 0}catch(e){throw tgErr("list")}
 return{head,body:buf.slice(end+1),msg:ours?d.message_id:0,file,uid:ours?d.document.file_unique_id:""};
}
// Nothing but a whole code of 256 bits is ever used. An empty or short one would lock too, and anybody could open it.
const tgKeyOf=async c=>{let b=null;try{b=await unb64(c.raw)}catch(e){}if(b?.length!==32)throw tgErr("code");return crypto.subtle.importKey("raw",b,"HKDF",false,["deriveBits"])};
const tgSeen=async(c,uid,ix)=>{if((await tgConf())?.of===c.of)await kvSet(TGNEAR,JSON.stringify({of:c.of,uid:uid||"",ix}))};
const tgJoin=(ix,add)=>{Object.assign(ix.parts,add.parts);Object.assign(ix.files,add.files);const on=new Set(ix.saves.map(s=>s.k));ix.saves=[...ix.saves,...add.saves.filter(s=>!on.has(s.k))].sort((a,b)=>a.at-b.at);return ix};
// Each list names the ones before it. When the pinned one does not know the last one that was seen here, it is older or was made beside it, and both are put together.
async function tgList(c,key){
 const near=await tgNear(c),pin=near&&(await tgChat(c,"getChat")).pinned_message;if(near&&pin?.document?.file_unique_id===near.uid)return{ix:near.ix,msg:pin.message_id,file:pin.document.file_id,mended:false};
 const r=await tgRaw(c),read=async b=>JSON.parse(new TextDecoder().decode(await tgOpen(key,b,"list")));if(!r)return{ix:{v:1,parts:{},files:{},saves:[]},msg:0};let ix,mended=false;try{ix=await read(r.body)}catch(e){throw tgErr("pass")}
 if(ix.bot&&ix.bot!==tgBot(c))throw tgErr("bot");
 if(c.last&&c.list&&!(ix.was||[]).includes(c.last))try{if(near)tgJoin(ix,near.ix);else{const b=await tgGet(c,c.list);tgJoin(ix,await read(b.slice(new Uint8Array(b).indexOf(10)+1)))}mended=true}catch(e){if(!["gone","hurt"].includes(e?.tg))throw e}
 // A list of another computer is remembered as soon as it was seen here, so an older one cannot take its place unnoticed.
 const now=ix.was?.at(-1);if(!mended&&now&&now!==c.last){await tgNote(c,{list:r.file,last:now});await tgSeen(c,r.uid,ix)}
 return{ix,msg:r.msg,file:r.file,mended};
}
// The newest thousand stay, and always the last one of each case and every file from the disk.
const tgTrim=ix=>{const seen=new Set;ix.saves=ix.saves.reverse().filter((s,i)=>{const k=s.file?s.k:s.dev+":"+s.id,first=!seen.has(k);seen.add(k);return first||i<1000}).reverse();const on=new Set(ix.saves.map(s=>s.k));for(const k in ix.files)if(/^[sf]:/.test(k)&&!on.has(k))delete ix.files[k]};
// Another computer may have put something there meanwhile. So the list is read again, what is new is added to it, and a moment later it is looked at whether it is still the pinned one.
async function tgPin(c,key,add){
 for(let n=0;n<6;n++){
  const{ix,msg,file,mended}=await tgList(c,key);if(n&&!mended&&add.saves.every(s=>ix.saves.some(x=>x.k===s.k))&&Object.keys(add.files).every(k=>ix.files[k]||/^[sf]:/.test(k))){await tgNote(c,{list:file,last:ix.was.at(-1),at:Date.now()});return ix}
  tgJoin(ix,add);tgTrim(ix);ix.bot=tgBot(c);const last=crypto.randomUUID().slice(0,8);ix.was=[...(ix.was||[]),...(c.last?[c.last]:[]),last].filter((x,i,l)=>l.lastIndexOf(x)===i).slice(-500);const text=JSON.stringify(ix);
  const m=await tgChat(c,"sendDocument",{disable_notification:true,disable_content_type_detection:true},new Blob([TGHEAD,await tgLock(key,utf(text+" ".repeat(16384-utf(text).length%16384)),"list")]),TGLIST);if(!m.document)throw tgErr("no");
  try{await tgChat(c,"pinChatMessage",{message_id:m.message_id,disable_notification:true})}catch(e){throw e.tg==="no"?tgErr("pin"):e}
  await tgNote(c,{list:m.document.file_id,last,at:Date.now()});await tgSeen(c,m.document.file_unique_id,ix);
  // The list before this one is of no use any more. Telegram lets a bot delete what is younger than two days.
  const drop=id=>tgChat(c,"deleteMessage",{message_id:id}).catch(()=>tgChat(c,"unpinChatMessage",{message_id:id})).catch(()=>{});if(msg)await drop(msg);
  await tgRest(2500+Math.random()*1500);if((await tgChat(c,"getChat")).pinned_message?.message_id===m.message_id)return ix;await drop(m.message_id);
 }
 throw tgErr("race");
}

const tgPart=(id,i,n)=>`dossier-${id}${n>1?"-"+(i+1):""}.part`;
// Sends things of {k, type, get()} in as few messages as possible. After each part it is written down here what arrived, so stopping loses nothing.
async function tgSend(c,key,things,half,tell){
 let box=[],size=0,done=0;
 const post=async()=>{
  if(!box.length)return;const all=new Blob([...box.map(x=>x.b),tgFill((TGSTEP-size%TGSTEP)%TGSTEP)]),id=crypto.randomUUID().slice(0,8),l=[],n=Math.ceil(all.size/TGPART);
  for(let i=0;i<n;i++){tell(done,things.length,n>1?`${i+1} / ${n}`:"");const b=all.slice(i*TGPART,(i+1)*TGPART),m=await tgChat(c,"sendDocument",{disable_notification:true,disable_content_type_detection:true},b,tgPart(id,i,n));if(!m.document)throw tgErr("no");l.push([m.document.file_id,b.size])}
  half.parts[id]=l;let o=0;for(const x of box){half.files[x.k]=[id,o,x.b.size,x.type];o+=x.b.size}if((await tgConf())?.of===c.of)await kvSet(TGHALF,JSON.stringify(half));done+=box.length;box=[];size=0;
 };
 for(const x of things){tgLive();const b=await x.get(),raw=await b?.arrayBuffer().catch(()=>null);if(!raw){x.gone=true;done++;continue}const s=await tgLock(key,raw,x.k);if(size&&size+s.size>TGPART)await post();box.push({k:x.k,b:s,type:b.type});size+=s.size;if(size>=TGPART)await post()}
 await post();
}

// While something is sent or fetched. The window can be closed; a message says when it is done.
function tgShow(title){
 openDialog(`<h2>${title}</h2><p data-tg role="status">Starting…</p><p class="mute">Keep this page open. You can close this window and go on working.</p><footer><button type="button" class="soft" data-tgstop>Stop this</button><button type="button" class="solid" data-close>Go on working</button></footer>`,()=>{});
 const b=dlg.querySelector("[data-tgstop]");b.onclick=()=>{if(tgJob)tgJob.stop=true;b.disabled=true;b.textContent="Stopping…"};
}
const tgTell=t=>{const e=dlg.open&&dlg.querySelector("[data-tg]");if(e)e.textContent=t};
async function tgRun(title,fn,quiet=false){
 if(tgJob){if(quiet)return;if(tgJob.title===title){tgJob.quiet=false;return tgShow(title)}return toast("Telegram is still busy with the last one")}
 const job=tgJob={stop:false,quiet,title,at:Date.now()};if(!quiet)tgShow(title);const shut=()=>{if(dlg.open&&dlg.querySelector("[data-tg]"))dlg.close()};
 try{const c=await tgConf();if(!c)throw tgErr("token");const go=async()=>{if(title==="Saving to Telegram")await tgNote(c,{why:""});return fn(c,await tgKeyOf(c))},end=await(navigator.locks?navigator.locks.request("dossier-telegram",{ifAvailable:true},l=>{if(!l)throw tgErr("tab");return go()}):go());tgJob=null;if(title==="Saving to Telegram")tgWhy="";shut();if(!job.quiet)end?.()}
 catch(e){if(tgJob===job)tgJob=null;shut();if(!e?.tg)console.warn(e);if(!["stop","tab"].includes(e?.tg)&&title==="Saving to Telegram"){tgWhy=tgSay(e);const n=await tgConf();if(n)await tgNote(n,{why:tgWhy})}if(!job.quiet)toast(tgSay(e))}
}
addEventListener("beforeunload",e=>{if(tgJob&&!tgJob.quiet&&!boxOn.go)e.preventDefault()});
// Once connected it saves by itself: every half hour while somebody is working and something changed.
setInterval(async()=>{try{if(!appReady||tgJob||boxOn()||!navigator.onLine||Date.now()-lastMove>3e5||Date.now()-tgTried<TGEVERY)return;const c=await tgConf();if(!c||c.auto===false||Date.now()-c.at<TGEVERY)return;tgTried=Date.now();tgSave(true)}catch(e){}},6e4);

// Every case that changed since the last time, with the pictures and files that are not there yet.
const tgSave=(quiet=false)=>tgRun("Saving to Telegram",async(c,key)=>{
 await flush();await saving;if((await tgChat(c,"getChat")).message_auto_delete_time)throw tgErr("wipe");const{ix,mended}=await tgList(c,key),dev=thisDevice(),half=await tgHalf(c),has=k=>half.files[k]||ix.files[k]&&!c.lost?.includes(ix.files[k][0]),need=new Map,saves=[];let gone=0;
 for(const w of cases.list){
  const mine=w.id===caseId,raw=mine?JSON.stringify(db):await kvGet(caseKey(w.id));if(!raw)continue;const d=mine?db:normalize(JSON.parse(raw)),old=mine?await oldWork():null;if(bare(d)&&!d.plan.length&&!d.claims.length&&!Object.values(d.cycle).some(x=>x?.length)&&!old)continue;
  const text=JSON.stringify({...d,...(old?{research:old}:{}),dev}),hash=await tgHash(text),was=ix.saves.filter(s=>s.dev===dev&&s.id===w.id).at(-1);
  for(const m of[...mediaRefs(d),...fileRefs(old)]){const k=dev+":"+m.id;if(!has(k))need.set(k,{k,get:()=>mediaGet(m.id).catch(()=>null)})}
  if(was?.hash===hash)continue;const k="s:"+crypto.randomUUID();need.set(k,{k,get:async()=>new Blob([text],{type:"application/json"})});saves.push({k,at:Date.now(),id:w.id,dev,hash,name:d.name,posts:d.posts.length});
 }
 if(!need.size&&!mended&&!Object.keys(half.files).length)return()=>toast("Everything is in Telegram already");
 const l=[...need.values()];await tgSend(c,key,l,half,(n,all,part)=>tgTell(`Sending ${n+1} of ${all}${part?`, part ${part}`:""}`));gone=l.filter(x=>x.gone).length;tgTell("Finishing…");await tgPin(c,key,{...half,saves});await kvSet(TGHALF,null);
 // Once, it is tried whether a file really comes back. A backup that cannot be read is said to be one.
 let far=false;if(!c.reads)try{await tgGet(c,c.list);await tgNote(c,{reads:1})}catch(e){if(e.tg==="stop")throw e;far=e.tg==="read"}
 await tgNote(c,{lost:[],why:far?tgSay(tgErr("read")):gone?`${plural(gone,"file")} could not be read and ${gone===1?"is":"are"} not in it.`:""});lastBackup(Date.now());
 return()=>far?tgFar():toast(gone?`Saved in Telegram. ${plural(gone,"file")} could not be read and ${gone===1?"is":"are"} not in it.`:"Saved in Telegram");
},quiet);
// What was sent before it was stopped. It counts only for the same group and key.
async function tgHalf(c){let h=null;try{h=JSON.parse(await kvGet(TGHALF)||"null")}catch(e){}return h?.of===c.of?h:{of:c.of,parts:{},files:{}}}
// Backup files that were downloaded earlier.
const tgFiles=files=>tgRun("Saving to Telegram",async(c,key)=>{
 const half=await tgHalf(c),saves=[],l=[];
 for(const f of files){const k="f:"+crypto.randomUUID();l.push({k,get:async()=>f});saves.push({k,at:Date.now(),file:f.name,size:f.size})}
 await tgSend(c,key,l,half,(n,all,part)=>tgTell(`Sending ${n+1} of ${all}${part?`, part ${part}`:""}`));tgTell("Finishing…");await tgPin(c,key,{...half,saves});await kvSet(TGHALF,null);
 return()=>toast(`${plural(files.length,"file")} saved in Telegram`);
});

// Puts one backup together. get gives a part: from Telegram, or from files the person downloaded. What is missing does not keep the rest away.
async function tgBuild(s,ix,key,get){
 let near=new Map;const lost=new Set;
 const piece=async k=>{
  const f=ix.files[k];if(!f)return null;const[id,o,n,type]=f,l=ix.parts[id];if(!l)throw tgErr("gone");const out=[];let at=0;
  for(const[i,[file,size]]of l.entries()){if(at+size>o&&at<o+n){tgLive();if(!near.has(file)){if(near.size>1)near.delete(near.keys().next().value);try{near.set(file,await get(file,tgPart(id,i,l.length)))}catch(e){if(e?.tg==="gone")lost.add(id);throw e}}out.push(near.get(file).slice(Math.max(0,o-at),Math.min(size,o+n-at)))}at+=size}
  try{return new Blob([await tgOpen(key,await new Blob(out).arrayBuffer(),k)],{type})}catch(e){lost.add(id);throw e}
 };
 tgTell("Fetching…");const first=await piece(s.k);if(!first)throw tgErr("gone");if(s.file)return{file:new File([first],s.file),lost,gone:0};
 const o=JSON.parse(await first.text()),ids=[...new Set([...mediaRefs(normalize(structuredClone(o))),...fileRefs(o.research)].map(m=>m.id))],where=id=>ix.files[s.dev+":"+id],order=ids.filter(where).sort((a,b)=>where(a)[0].localeCompare(where(b)[0])||where(a)[1]-where(b)[1]),l=[{id:"data",b:first}];
 for(const[i,id]of order.entries()){tgTell(`Fetching ${i+1} of ${order.length}`);try{l.push({id,b:await piece(s.dev+":"+id)})}catch(e){if(!["gone","hurt"].includes(e?.tg))throw e}}near=null;
 return{file:new File([MAGIC,JSON.stringify({parts:l.map(x=>({id:x.id,type:x.b.type,size:x.b.size}))}),"\n",...l.map(x=>x.b)],`${fileSlug(s.name)}-${new Date(s.at).toLocaleDateString("en-CA")}.atlas`),lost,gone:ids.length+1-l.length};
}
const tgMiss=n=>{if(n)toast(n===1?"1 picture or file was damaged or could not be found in the backups.":`${n} pictures or files were damaged or could not be found in the backups.`)};
// Brings one backup back and opens it the same way as a backup file from the disk.
const tgBring=(s,ix)=>tgRun("Fetching from Telegram",async(c,key)=>{
 const r=await tgBuild(s,ix,key,file=>tgGet(c,file));if(r.lost.size)await tgNote(c,{lost:[...new Set([...(c.lost||[]),...r.lost])]});
 return()=>{openBackups([r.file]);tgMiss(r.gone)};
});
// Without the bot, or when the browser may not read from Telegram: the files are downloaded in Telegram by hand and opened here with the code.
const tgFar=()=>openDialog(`<h2>Saved in Telegram</h2><p>This browser may not fetch the backups back by itself. There are two ways:</p><ol class="tgsteps"><li>Add the extension Save to Dossier to this browser. It fetches them for you.</li><li>Or download the files of the group in Telegram, and choose <b>Open downloaded files</b> here.</li></ol><footer><button class="solid">Got it</button></footer>`,()=>{});
async function tgHand(){
 const conf=await tgConf(),i=document.createElement("input");i.type="file";i.multiple=true;i.accept=".dossier,.part";
 i.onchange=()=>{const all=[...i.files],lists=all.filter(f=>/^dossier-index.*\.dossier$/i.test(f.name)),parts=new Map(all.map(f=>[/^dossier-[0-9a-f]{8}(-\d+)?(?=[ (.])/i.exec(f.name)?.[0],f]).filter(x=>x[0]).map(([k,f])=>[k+".part",f]));if(!lists.length)return toast("Choose the file dossier-index too. It is the pinned message of the group.");
  const go=async raw=>{
   const key=await tgKeyOf({raw:await b64(raw)});let ix=null;for(const f of lists)try{const b=await f.arrayBuffer(),n=JSON.parse(new TextDecoder().decode(await tgOpen(key,b.slice(new Uint8Array(b).indexOf(10)+1),"list")));if(!ix||n.saves.at(-1)?.at>ix.saves.at(-1)?.at)ix=n}catch(e){}if(!ix)return false;
   openDialog(`<h2>Backups in these files</h2><p>Choose one to open it here. What you have now stays.</p><div class="alist"></div><footer><button type="button" class="soft" data-close>Close</button></footer>`,()=>{});
   tgRows([...ix.saves].reverse(),async s=>{const need=new Set;dlg.close();let r;try{r=await tgBuild(s,ix,key,async(_,name)=>{const f=parts.get(name);if(!f){need.add(name);throw tgErr("gone")}return f.arrayBuffer()})}catch(e){if(!e?.tg)console.warn(e);if(!need.size)return toast(tgSay(e))}
    if(need.size)return openDialog(`<h2>Some files are still needed</h2><p>Download these from the group too. Then choose all of them together.</p><p class="mono" translate="no">${[...need].slice(0,40).map(esc).join("<br>")}</p><footer>${r?`<button type="button" class="soft" data-tgw>Open without them</button>`:""}<button type="button" class="solid" data-tgh>Choose files</button></footer>`,()=>{}),dlg.querySelector("[data-tgh]").onclick=()=>tgHand(),r&&(dlg.querySelector("[data-tgw]").onclick=()=>{dlg.close();openBackups([r.file])});
    openBackups([r.file]);tgMiss(r.gone)});return true};
  (async()=>{if(conf&&await go(await unb64(conf.raw)))return;
   openDialog(`<h2>The code of your backups</h2><label>Code<input name="p" class="mono" autocomplete="off" autocapitalize="off" spellcheck="false" autofocus></label><p class="err" role="alert" hidden></p>${FOOT("Open")}`,d=>{(async()=>{const raw=await tgCodeIn(d.p),e=dlg.querySelector(".err");if(!raw||!await go(raw)){e.textContent=raw?"This is the code of other backups.":"This code is not whole, or a letter is wrong.";e.hidden=false}})();return false})})()};i.click();
}
// The list of backups in the window that is open.
function tgRows(l,then){
 const a=dlg.querySelector(".alist"),draw=all=>{a.innerHTML=(all?l:l.slice(0,6)).map((s,i)=>`<button type="button" class="wrow" data-tgi="${i}"><b dir="auto">${esc(s.file||s.name)}</b><small>${stamp(s.at)}</small><small>${s.file?fbytes(s.size):plural(+s.posts||0,"post")}</small></button>`).join("")+(!all&&l.length>6?`<button type="button" class="ghost" data-tgall>Show all ${l.length}</button>`:"");
  a.querySelectorAll("[data-tgi]").forEach(b=>b.onclick=()=>then(l[+b.dataset.tgi]));const m=a.querySelector("[data-tgall]");if(m)m.onclick=()=>draw(true)};draw(false);
}
// Everything about Telegram in one window. It opens at once, and the list comes when Telegram has answered.
async function tgHome(){
 const c=await tgConf();if(!c)return tgConnect();
 openDialog(`<h2>Backups in Telegram</h2><p role="status" data-tgs>Looking in Telegram…</p><div class="alist"></div><label class="chk"><input type="checkbox" name="auto"${c.auto===false?"":" checked"}>Save by itself while I work</label><div class="tga"><button type="button" class="ghost" data-tga="file">Send a backup file</button><button type="button" class="ghost" data-tga="hand">Open downloaded files</button><button type="button" class="ghost" data-tga="code">Show the code</button><button type="button" class="ghost bad" data-tga="off">Disconnect</button></div><footer><button type="button" class="soft" data-close>Close</button><button type="button" class="solid" data-tga="save">Save now</button></footer>`,()=>{});
 const f=dlg.querySelector("form"),say=t=>{f.querySelector("[data-tgs]").textContent=t};f.querySelector("[name=auto]").onchange=async e=>{const on=e.target.checked,n=await tgConf();if(n)await kvSet(TGKEY,JSON.stringify({...n,auto:on}))};
 f.addEventListener("click",e=>{const k=e.target.closest("[data-tga]")?.dataset.tga;if(!k)return;if(k==="file")return tgPick();if(k==="hand")return tgHand();dlg.close();({save:()=>tgSave(),code:tgShowCode,off:tgOff})[k]()});
 try{
  const{ix}=await tgList(c,await tgKeyOf(c)),l=[...ix.saves].reverse();if(!f.isConnected)return;if(!l.length)return say("There is no backup in Telegram yet");say("Choose one to open it here. What you have now stays.");
  tgRows(l,s=>{dlg.close();tgBring(s,ix)});
 }catch(e){if(!e?.tg)console.warn(e);if(f.isConnected)say(tgSay(e))}
}

// Connecting: a bot, a private group, a code. Each is one step, and each is looked at before the next one comes.
function tgConnect(){
 if(!canLock())return toast("Locking needs HTTPS. Open the app from a secure address.");
 openDialog(`<h2>Backups in Telegram</h2><p>They go to a private group of yours. A small bot, which you make yourself, carries them.</p><ol class="tgsteps"><li>Open <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">BotFather</a> in Telegram and send it <b translate="no">/newbot</b>.</li><li>Write any name. Then write a username that ends in <b translate="no">bot</b>.</li><li>Copy its whole answer and paste it here. Give it to nobody.</li></ol><p class="tgn">Lost the bot? <button type="button" class="tglink">Open files you downloaded from the group</button></p><label>Answer of BotFather<input name="t" type="password" autocomplete="off" spellcheck="false" autofocus></label><p class="err" role="alert" hidden></p>${FOOT("Next")}`,d=>{
  const f=dlg.querySelector("form"),b=f.querySelector("footer .solid"),no=t=>{if(!f.isConnected)return;const e=f.querySelector(".err");e.textContent=t;e.hidden=false;b.disabled=false},token=/\d{5,}:[\w-]{30,}/.exec(d.t)?.[0];
  if(!token){no("There is no token in it. It looks like 123456789:AA…");return false}b.disabled=true;
  tgCall(token,"getMe").then(me=>{if(f.isConnected&&dlg.open)tgGroup({token,bot:me.username,me:me.id})},e=>no(tgSay(e)));return false});
 dlg.querySelector(".tglink").onclick=()=>tgHand();
}
function tgGroup(c){
 openDialog(`<h2>Your private group</h2><ol class="tgsteps"><li>Make a group in Telegram with only yourself in it.</li><li>Press the button, choose that group, and leave the bot an admin.</li></ol><a class="solid tgadd" href="https://t.me/${encodeURIComponent(c.bot)}?startgroup=dossier&admin=pin_messages" target="_blank" rel="noopener noreferrer">Add the bot to my group</a><p class="tgn">No group? <a href="https://t.me/${encodeURIComponent(c.bot)}?start=dossier" target="_blank" rel="noopener noreferrer">Open the bot and press Start</a>. The backups then go to your chat with it.</p><p class="tgn">Is the bot in the group already? Write any message there.</p><p data-tgw role="status">Waiting for the group…</p><div class="alist"></div><footer><button type="button" class="soft" data-close>Cancel</button></footer>`,()=>false);
 const f=dlg.querySelector("form"),say=t=>{f.querySelector("[data-tgw]").textContent=t};let last="";
 const look=async()=>{
  if(!f.isConnected||!dlg.open)return;
  try{
   const seen=new Map;for(const u of await tgCall(c.token,"getUpdates",{offset:-100,allowed_updates:'["my_chat_member","message"]'})){const g=u.my_chat_member?.chat||u.message?.chat;if(!/group$|^private$/.test(g?.type||""))continue;const to=u.message?.migrate_to_chat_id;if(to)seen.delete(g.id);seen.set(to||g.id,1)}
   const good=[];let why="";
   for(const id of seen.keys()){try{const g=await tgCall(c.token,"getChat",{chat_id:id});if(g.message_auto_delete_time){why=tgSay(tgErr("wipe"));continue}if(g.type==="private"){good.push({id:g.id,own:1,title:[g.first_name,g.last_name].filter(Boolean).join(" ")});continue}if(g.username||g.active_usernames?.length){why="That group is public. Choose a private one.";continue}const m=await tgCall(c.token,"getChatMember",{chat_id:id,user_id:c.me});if(m.status!=="administrator"||!m.can_pin_messages){why="Make the bot an admin of the group who may pin messages.";continue}good.push({id:g.id,title:g.title||""})}catch(e){if(e.tg==="net")throw e}}
   if(!f.isConnected||!dlg.open)return;say(good.length?"Press it to go on:":why||"Waiting for the group…");
   const now=JSON.stringify(good);if(now!==last){last=now;const a=f.querySelector(".alist");a.innerHTML=good.map((g,i)=>`<button type="button" class="wrow" data-g="${i}"><b dir="auto">${esc(g.title)}</b>${g.own?"<small>Chat with the bot</small>":""}</button>`).join("");a.querySelectorAll("button").forEach(b=>b.onclick=()=>tgPass({...c,chat:good[+b.dataset.g].id,title:good[+b.dataset.g].title}))}
  }catch(e){if(f.isConnected)say(tgSay(e))}
  setTimeout(look,3000);
 };look();
}
// The code: 256 bits and 19 more that show a slip of the pen, in letters and digits that are not mixed up easily.
const TGABC="0123456789abcdefghjkmnpqrstvwxyz";
async function tgCode(raw){let n=0n,o="";for(const b of raw)n=n<<8n|BigInt(b);const h=await hash256(raw);n=n<<19n|BigInt(h[0]<<11|h[1]<<3|h[2]>>5);for(let i=0;i<55;i++){o=TGABC[Number(n&31n)]+o;n>>=5n}return o.replace(/(.{5})(?=.)/g,"$1-")}
async function tgCodeIn(t){
 const m=/(?:[0-9a-z]{5}[-\s]*){10}[0-9a-z]{5}/i.exec(t);if(!m)return null;let n=0n;for(const x of m[0].toLowerCase().replace(/[-\s]/g,"").replace(/[il]/g,"1").replace(/o/g,"0")){const i=TGABC.indexOf(x);if(i<0)return null;n=n<<5n|BigInt(i)}
 n>>=19n;const raw=new Uint8Array(32);for(let i=31;i>=0;i--){raw[i]=Number(n&255n);n>>=8n}return(await tgCode(raw)).replace(/-/g,"")===m[0].toLowerCase().replace(/[-\s]/g,"").replace(/[il]/g,"1").replace(/o/g,"0")?raw:null;
}
const TGKEEP=code=>`<p class="mono" translate="no">${code}</p><div class="tgk"><button type="button" class="soft" data-tgc="copy">Copy</button><button type="button" class="soft" data-tgc="file">Download</button></div>`;
const tgKeep=(code,then)=>dlg.querySelectorAll("[data-tgc]").forEach(b=>b.onclick=()=>{b.dataset.tgc==="copy"?copy(code):saveFile("dossier-telegram-code.txt",`Dossier: the code of the backups in Telegram\r\n\r\n${code}\r\n\r\nWithout this code nobody can open the backups. Never send it through Telegram.\r\n`);then?.()});
const TGBARE=()=>vault?.write?"":`<p class="tgn">This browser keeps the token and the code without a lock. Set a password lock first if others can get at this computer.</p>`;
async function tgPass(c){
 const wait=dlg.querySelector("[data-tgw]"),f0=dlg.querySelector("form"),here=()=>dlg.open&&f0.isConnected;if(f0.busy)return;f0.busy=true;if(wait)wait.textContent="Looking in the group…";let old;try{old=await tgRaw(c)}catch(e){f0.busy=false;if(here())toast(tgSay(e));return}if(!here())return;
 const join=async(raw,no)=>{const conf={token:c.token,bot:c.bot,chat:c.chat,title:c.title,raw:await b64(raw),of:await b64(await hash256(joinBytes(utf("Dossier telegram code|"+c.token.split(":")[0]+"|"),raw))),list:old?.file||"",at:0},f=dlg.querySelector("form");
  try{if(old)await tgList(conf,await tgKeyOf(conf))}catch(e){return no(e.tg==="pass"?"This is the code of other backups.":tgSay(e))}if(!f.isConnected||!dlg.open)return;await kvSet(TGKEY,JSON.stringify(conf));await kvSet(TGNEAR,null);dlg.close();old?tgHome():tgSave()};
 if(old){
  openDialog(`<h2>This group has backups already</h2><p>Enter the code they are locked with. A computer that is connected shows it in Settings.</p><p class="tgn">No code any more? Make a new group and connect that one.</p>${TGBARE()}<label>Code<input name="p" class="mono" autocomplete="off" autocapitalize="off" spellcheck="false" autofocus></label><div class="tgk"><button type="button" class="soft" data-tgf>Open the file with the code</button></div><p class="err" role="alert" hidden></p>${FOOT("Connect")}`,d=>{
   const f=dlg.querySelector("form"),b=f.querySelector("footer .solid"),no=t=>{if(!f.isConnected)return;const e=f.querySelector(".err");e.textContent=t;e.hidden=false;b.disabled=false};b.disabled=true;
   (async()=>{const raw=await tgCodeIn(d.p);if(!raw)return no("This code is not whole, or a letter is wrong.");await join(raw,no)})().catch(e=>{console.warn(e);no(tgSay(e))});return false});
  dlg.querySelector("[data-tgf]").onclick=()=>takeFile(".txt",async f=>{const i=dlg.querySelector("[name=p]");if(!i)return;i.value=/(?:[0-9a-z]{5}-){10}[0-9a-z]{5}/i.exec(f.size<1e5?await f.text():"")?.[0]||"";dlg.querySelector("footer .solid").click()});return;
 }
 const raw=rnd(32),code=await tgCode(raw);
 openDialog(`<h2>The code of your backups</h2><p>Everything is locked with this code before it leaves this computer. As far as is known today, a quantum computer cannot break it either.</p>${TGKEEP(code)}<p><b>Without the code nobody can open the backups, not even you.</b> Keep it on paper or a pen drive, never in Telegram.</p><p class="tgn">Used this group before? Then stop here and pin the newest dossier-index in it first.</p>${TGBARE()}<p class="err" role="alert" hidden></p>${FOOT("I have kept it, save now")}`,()=>{const f=dlg.querySelector("form"),b=f.querySelector("footer .solid");b.disabled=true;join(raw,t=>{const e=f.querySelector(".err");e.textContent=t;e.hidden=false;b.disabled=false}).catch(e=>{console.warn(e);b.disabled=false});return false});
 const b=dlg.querySelector("footer .solid");b.disabled=true;tgKeep(code,()=>{b.disabled=false});
}
async function tgShowCode(){
 const c=await tgConf();if(!c)return;const code=await tgCode(await unb64(c.raw));openDialog(`<h2>The code of your backups</h2><p>Another computer needs it to open them. Never send it through Telegram.</p>${TGKEEP(code)}<footer><button class="solid">Done</button></footer>`,()=>{});tgKeep(code);
}
const tgOff=()=>sure("Disconnect Telegram?","The backups stay in the group. To reach them again you need the token of the bot and the code.","Disconnect",async()=>{if(tgJob)tgJob.stop=true;await kvSet(TGKEY,null);await kvSet(TGHALF,null);await kvSet(TGNEAR,null);toast("Telegram is disconnected")});
// The line in Settings.
async function tgRow(el){
 const c=await tgConf();if(!el?.isConnected)return;const s=el.querySelector("small"),b=el.querySelector("[data-tgb]");s.textContent=!c?"Backups go to your own Telegram by themselves, locked":tgJob?.title==="Saving to Telegram"?"Saving to Telegram":tgWhy||c.why||(c.at?`Saved ${stamp(c.at)}`:"Nothing saved yet");s.classList.toggle("late",!!c&&!tgJob&&!!(tgWhy||c.why||!c.at));
 b.innerHTML=c?`<button type="button" class="soft" data-do="tghome">Open</button><button type="button" class="soft" data-do="tgsave">Save now</button>`:`<button type="button" class="soft" data-do="tgon">Connect</button>`;el.hidden=false;
}
function tgPick(){const i=document.createElement("input");i.type="file";i.multiple=true;i.accept=".atlas,.json,.dossier";i.onchange=()=>{const l=[...i.files];if(l.length)tgFiles(l)};i.click()}
const TGDO={tgon:tgConnect,tghome:tgHome,tgsave:()=>tgSave()};
