// Library and board data: loading, saving, images, undo and backup.
// Everything lives in IndexedDB. Images are separate records, so undo steps stay small.
const KEY="trendBook2",OLD_KEY="trendKhata1",PREF="trendBookView";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// Reads 1200, "1,200", "1.2K", "1,2 mil", "১.২ হাজার" and Bangla digits.
const TIMES={k:1e3,thousand:1e3,tsd:1e3,"হাজার":1e3,lakh:1e5,lac:1e5,"লাখ":1e5,"লক্ষ":1e5,m:1e6,mn:1e6,mio:1e6,mln:1e6,mill:1e6,million:1e6,"কোটি":1e7,crore:1e7,b:1e9,bn:1e9,billion:1e9};
function num(v){
 if(typeof v==="number")return v>0&&isFinite(v)?v:0;
 const m=/^\s*([\d.,]+)\s*([\p{L}\p{M}]*)/u.exec(String(v??"").normalize("NFC").slice(0,60).replace(/[০-৯]/g,c=>c.charCodeAt(0)-0x9e6));if(!m)return 0;
 const w=m[2].toLowerCase(),k=w==="mil"?/,\d{1,2}$/.test(m[1])?1e3:1e6:TIMES[w]||1,s=k>1&&/^\d+,\d{1,2}$/.test(m[1])?m[1].replace(",","."):k===1&&/^\d{1,3}(\.\d{3})+$/.test(m[1])?m[1].replace(/\./g,""):m[1].replace(/,/g,"");return Math.round((parseFloat(s)||0)*k);
}
const likes=p=>num(p.like)+num(p.com)+num(p.share);
// When no post here has likes, comments or shares, posts are compared by views.
const byViews=()=>{const X=index();return X.views??=!db.posts.some(likes)&&db.posts.some(p=>num(p.views)>0)},score=p=>byViews()?num(p.views):likes(p),MEAS=()=>byViews()?"views":"engagement";
const compact=new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}),short=n=>compact.format(n);
const safeUrl=u=>/^https?:\/\//i.test(u||"")?u:"";
const isoToday=()=>new Date().toLocaleDateString("en-CA");
let lastId=0;
const uid=()=>lastId=Math.max(lastId+1,Date.now());
const cleanCycle0=()=>({tasks:[],done:[],drop:[],trans:[],judg:[],signs:[],papers:[],sends:[],acts:[],feed:[],hand:[],masks:[],readers:[],checks:{}});
// root marks where a case began. Copies of one case share it, so their numbers mean the same things.
const newRoot=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>(x%36).toString(36)).join("");
const EMPTY=()=>({root:newRoot(),name:"My research board",summary:"",ignored:[],report:{},plan:[],claims:[],cycle:cleanCycle0(),lastNo:0,profiles:[],posts:[],notes:[],links:[]});

// Storage
let dbp;
// Work from a locked file that somebody else began is kept in a place of its own. Empty means one's own work.
const mySpace=(()=>{try{const s=JSON.parse(localStorage.getItem("dossierSpaces")||"{}").now||"";return/^\w{3,20}$/.test(s)?s:""}catch(e){return""}})(),DB_NAME=mySpace?"canvasAtlas-"+mySpace:"canvasAtlas";
const openDB=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{r.result.createObjectStore("kv");r.result.createObjectStore("media")};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function idb(store,mode,fn){
 const d=await openDB();
 return new Promise((ok,no)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error);if(mode==="readwrite")t.commit?.()});
}
let warned=false,timer=0,dirty=false;
const channel="BroadcastChannel"in window?new BroadcastChannel(DB_NAME):null;
const failed=e=>{if(!warned)toast(e?.name==="QuotaExceededError"?"The disk is full, so your last changes are not saved. Make some room.":"This browser is not saving your changes. Download a backup now.",["Backup",backup]);warned=true};
// Saves run one after another, so an older one can never land on top of a newer one.
let saving=Promise.resolve();
function flush(){
 if(!dirty)return saving;dirty=false;clearTimeout(timer);const s=JSON.stringify(db),k=caseKey();
 return saving=saving.then(async()=>{try{await kvSet(k,s);if(warned)toast("Everything is saved again");warned=false;channel?.postMessage({saved:k});noteCase(k);noteFold(k);keepOlder(k,s)}catch(e){dirty=true;failed(e);clearTimeout(timer);timer=setTimeout(flush,15000)}});
}
function save(){idx=null;dirty=true;clearTimeout(timer);timer=setTimeout(flush,200)}
addEventListener("pagehide",flush);document.addEventListener("visibilitychange",()=>{if(document.hidden)flush()});

// Images. A reference is {id,w,h}; the picture itself is a Blob.
const urls=new Map();
const DATA_ANY=/^data:[\w.+-]*\/?[\w.+-]*(;[\w=.+-]+)*;base64,[\w+/=]*$/;
const DATA_IMG=/^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/;
function dataBlob(s){const[h,b]=s.split(","),t=atob(b),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return new Blob([a],{type:h.slice(5,h.indexOf(";"))})}
function putMedia(blob,w=1,h=1,id=uid()){if(!urls.has(id))urls.set(id,URL.createObjectURL(blob));mediaSet(id,blob).catch(failed);return{id,w,h}}
async function mediaUrl(id){
 if(!urls.has(id)){const b=await mediaGet(id).catch(()=>null);if(!b)return"";if(!urls.has(id))urls.set(id,URL.createObjectURL(b))}
 return urls.get(id);
}
const img=(m,alt="")=>`<img data-m="${m.id}" alt="${esc(alt)}" draggable="false"${urls.has(m.id)?` src="${urls.get(m.id)}"`:""}>`;
const PLAYS=f=>/^(audio|video)\//.test(f.type||"");
const players=p=>(p.files||[]).filter(PLAYS).map(f=>{const v=f.type[0]==="v";return`<figure class="play">${v?"<video":"<audio"} controls preload="metadata" playsinline data-play="${f.id}" aria-label="${esc(f.name)}"></${v?"video":"audio"}>${v?`<button type="button" class="soft" data-act="keepFrame" data-id="${p.id}" data-f="${f.id}">Keep this moment as a picture</button>`:`<figcaption dir="auto">${esc(f.name)}</figcaption>`}</figure>`}).join("");
const hydrate=root=>{root.querySelectorAll("[data-play]:not([src])").forEach(async v=>{const u=await mediaUrl(+v.dataset.play);if(u)v.src=u;else v.replaceWith("This file is not on this device")});hydrate1(root)},hydrate1=root=>{root.querySelectorAll("img[data-m]:not([src])").forEach(async i=>{const u=await mediaUrl(+i.dataset.m);if(u)i.src=u});root.querySelectorAll("video[data-th]:not([src])").forEach(async v=>{const u=await mediaUrl(+v.dataset.th);if(u)v.src=u+"#t=0.5"})};
// Files of university work that was saved here before it moved to Wisdom Atlas. They must never be cleaned up.
const fileRefs=r=>[...(r?.starts||[]).flatMap(s=>(s.costs||[]).flatMap(c=>c.file?[c.file]:[])),...[...(r?.works||[]),...(r?.draft?[r.draft]:[])].flatMap(w=>(w.blocks||[]).flatMap(b=>[...(b.items||[]),...(b.file?[b.file]:[])]))];
// Comments in the order people read them: each answer under the one it answers, with how deep it is.
const noteTree=l=>{const by=new Map(l.filter(c=>c.pk).map(c=>[c.pk,c])),kids=new Map,tops=[],out=[],done=new Set;for(const c of l){const p=c.re&&by.get(c.re);p&&p!==c?kids.set(p,[...(kids.get(p)||[]),c]):tops.push(c)}
 const go=(c,d)=>{if(done.has(c))return;done.add(c);out.push([c,d]);(kids.get(c)||[]).forEach(k=>go(k,d+1))};tops.forEach(c=>go(c,0));l.forEach(c=>go(c,0));return out};
// Whom a comment answers, when the comment it answers was not kept.
const answers=(c,l)=>c.rn&&!l.some(x=>x!==c&&x.pk&&x.pk===c.re)?c.rn:"";
const mediaRefs=d=>[...d.posts.flatMap(p=>[...p.media,...(p.files||[]),...(p.comments||[]).flatMap(c=>c.media||[])]),...d.profiles.flatMap(p=>p.avatar?[p.avatar]:[]),...d.notes.flatMap(n=>n.kind==="board"?n.items:[])];
// An outline of a picture: its average colours in 8 by 8 squares. Copies that were resized or saved again keep nearly the
// same one. The averages are worked out here, because one big resize skips pixels and gives another answer for each size.
function look(src){
 let s=src,w=src.width,h=src.height;const draw=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:w===144&&h===144});g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(s,0,0,w,h);s=c;return g};
 while(w>288||h>288)draw(w=Math.max(144,Math.ceil(w/2)),h=Math.max(144,Math.ceil(h/2)));
 const d=draw(144,144).getImageData(0,0,144,144).data,o=new Float64Array(192);for(let y=0,i=0;y<144;y++)for(let x=0;x<144;x++,i+=4){const k=((y/18|0)*8+(x/18|0))*3;o[k]+=d[i];o[k+1]+=d[i+1];o[k+2]+=d[i+2]}
 const v=Array.from(o,x=>Math.round(x/324)),l=greys(v);return l.s<32?{}:{p:btoa(String.fromCharCode(...v))};
}
// Brightness of each square around the average, and how much it varies. A plain picture has no outline: it would match every other plain one.
function greys(v){const g=Array.from({length:64},(_,i)=>v[3*i]*.3+v[3*i+1]*.59+v[3*i+2]*.11),m=g.reduce((a,b)=>a+b)/64;let s=0;for(let i=0;i<64;i++){g[i]-=m;s+=g[i]*g[i]}return{g,s:Math.sqrt(s)}}
const seenLooks=new Map,outlineOf=p=>{let o=seenLooks.get(p);if(!o){const v=Uint8Array.from(atob(p),c=>c.charCodeAt(0));seenLooks.set(p,o={v,l:greys(v)})}return o};
function sameLook(a,b){
 let n=0;for(let i=0;i<192;i++){n+=Math.abs(a.v[i]-b.v[i]);if(n>576)return false}
 let r=0;for(let i=0;i<64;i++)r+=a.l.g[i]*b.l.g[i];return r>.98*a.l.s*b.l.s;
}
async function shrink(file,max=1100){
 const b=await createImageBitmap(file),k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);
 return Object.assign(putMedia(await new Promise(r=>c.toBlob(r,"image/jpeg",.84)),c.width,c.height),look(c));
}
async function shrinkAll(files,max){const out=[];for(const f of files)try{out.push(await shrink(f,max))}catch(e){toast(`Could not read ${f.name||"that image"}`)}return out}

// Turns saved or restored data into a known shape. Throws when it is not a board.
// Boards from before profiles existed get one profile per page name.
function normalize(d){
 if(!d||![d.posts,d.notes,d.links].every(Array.isArray))throw new Error("Not a board");
 Object.entries(d.media||{}).forEach(([id,s])=>{if(!+id||typeof s!=="string")return;if(DATA_IMG.test(s))putMedia(dataBlob(s),1,1,+id);else if(DATA_ANY.test(s))mediaSet(+id,dataBlob(s)).catch(failed)});
 // A date is put on the page as it is, so nothing that could be code may be in it.
 const str=v=>String(v??""),day=v=>str(v).replace(/[<>&"'`]/g,"").slice(0,40),arr=v=>Array.isArray(v)?v:[];
 const ref=m=>typeof m==="string"?(DATA_IMG.test(m)?putMedia(dataBlob(m)):null):m&&+m.id?{id:+m.id,w:+m.w||1,h:+m.h||1,...(+m.f?{f:+m.f}:{}),...(/^[A-Za-z0-9+/]{256}$/.test(m.p)?{p:m.p}:{})}:null;
 // What is known about any item: how sure, how good the source is, why, when and where.
 const pos=o=>o.lat!=null&&o.lon!=null&&Math.abs(o.lat)<=90&&Math.abs(o.lon)<=180?{lat:+o.lat,lon:+o.lon}:{},time=v=>/^\d\d:\d\d$/.test(v)?v:"",facts=o=>({trust:TRUST[o.trust]?o.trust:"",source:SOURCE[o.source]?o.source:"",why:str(o.why),time:time(o.time),...pos(o)});
 const file=f=>f&&+f.id?{id:+f.id,name:str(f.name),type:str(f.type),size:+f.size||0,sha:/^[0-9a-f]{64}$/.test(f.sha)?f.sha:"",at:+f.at||0,from:str(f.from),...(+f.captured?{captured:+f.captured}:{}),...(+f.no?{no:+f.no}:{}),...(arr(f.log).length?{log:arr(f.log).map(l=>({at:+l?.at||0,act:str(l?.act),who:str(l?.who),note:str(l?.note),...(/^[0-9a-f]{64}$/.test(l?.h)?{h:l.h}:{}),...(typeof l?.same==="boolean"?{same:l.same}:{})}))}:{}),...(f.meta&&typeof f.meta==="object"?{meta:{taken:str(f.meta.taken),camera:str(f.meta.camera),...pos(f.meta)}}:{})}:null;
 const plat=v=>PLAT[v]?v:"web";
 const profiles=arr(d.profiles).map(p=>({id:+p.id||uid(),name:str(p.name),type:TYPE[p.type]?p.type:"company",...facts(p),date:day(p.date),color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:"",who:+p.who||0,...(num(p.r)>0?{r:num(p.r)}:{}),field:str(p.field),country:str(p.country),bio:str(p.bio),avatar:ref(p.avatar),
  accounts:arr(p.accounts).map(a=>({platform:plat(a.platform),handle:str(a.handle),url:safeUrl(a.url),followers:num(a.followers)}))}));
 // Pins from the first world map are places now.
 arr(d.places).forEach(p=>{if(p&&pos(p).lat!=null)profiles.push({id:+p.id||uid(),name:str(p.name),type:"place",...facts(p),date:"",color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:"",who:+p.who||0,field:"",country:"",bio:str(p.note),avatar:null,accounts:[]})});
 const byId=new Set(profiles.map(p=>p.id)),byName=new Map(profiles.map(p=>[p.name.toLowerCase(),p]));
 const posts=d.posts.map(p=>{
  const i=OLD_NAMES.indexOf(p.area),area=i>=0?DISTRICTS[i][0]:str(p.area),l=parseLink(p.link),platform=PLAT[p.platform]?p.platform:l.platform;let who=+p.profile;
  if(!byId.has(who)){
   const name=str(p.name)||"Unknown",k=name.toLowerCase();let q=byName.get(k);
   if(!q){q={id:uid(),name,type:"company",field:"",country:area?"Bangladesh":"",bio:"",avatar:null,accounts:[]};profiles.push(q);byId.add(q.id);byName.set(k,q)}
   if(!q.accounts.some(a=>a.platform===platform))q.accounts.push({platform,handle:l.handle,url:l.profileUrl,followers:0});
   who=q.id;
  }
  return{id:+p.id||uid(),profile:who,platform,title:str(p.title),text:str(p.text),topic:str(p.topic),area,date:day(p.date),link:str(p.link),like:num(p.like),com:num(p.com),share:num(p.share),views:num(p.views),
   ...facts(p),...(cleanLabels(p.tags).length?{tags:cleanLabels(p.tags)}:{}),...(p.by?{by:str(p.by)}:{}),saved:+p.saved||0,sha:/^[0-9a-f]{64}$/.test(p.sha)?p.sha:"",old:arr(p.old).slice(-30).map(o=>({at:+o.at||0,text:str(o.text),title:str(o.title),link:str(o.link),date:day(o.date)})),files:arr(p.files).map(file).filter(Boolean),media:arr(p.media).map(ref).filter(Boolean),comments:arr(p.comments).map(c=>({id:+c.id||uid(),name:str(c.name),text:str(c.text),like:num(c.like),...(c.pk?{pk:str(c.pk)}:{}),...(c.re?{re:str(c.re)}:{}),...(c.rn?{rn:str(c.rn)}:{}),...(arr(c.media).length?{media:arr(c.media).map(ref).filter(Boolean)}:{})}))}});
 const pids=new Set(posts.map(p=>p.id));
 const notes=d.notes.map(n=>{const o={id:+n.id||uid(),x:+n.x||0,y:+n.y||0};
  if(n.pid)o.pid=+n.pid;else if(n.who)o.who=+n.who;else if(n.topic)o.topic=str(n.topic);
  else if(n.kind==="links")o.kind="links",o.items=arr(n.items).filter(safeUrl);
  else if(n.kind==="board")o.kind="board",o.items=arr(n.items).map(ref).filter(Boolean);
  else o.text=str(n.text);
  return o}).filter(n=>(!n.pid||pids.has(n.pid))&&(!n.who||byId.has(n.who)));
 const ids=new Set(notes.map(n=>n.id));
 const links=d.links.filter(Array.isArray).map(l=>[+l[0],+l[1],...(l[2]&&typeof l[2]==="object"?[{label:str(l[2].label),trust:TRUST[l[2].trust]?l[2].trust:"",why:str(l[2].why)}]:[])]).filter(l=>ids.has(l[0])&&ids.has(l[1]));
 return{root:/^\w{3,20}$/.test(d.root)?d.root:"old",name:str(d.name)||"My research board",summary:str(d.summary),ignored:arr(d.ignored).map(str),report:d.report&&typeof d.report==="object"&&!Array.isArray(d.report)?d.report:{},lastNo:+d.lastNo||0,...(d.joins?{joins:cleanJoins(d.joins)}:{}),
  plan:arr(d.plan).map(x=>({id:+x.id||uid(),text:str(x.text),who:str(x.who),due:str(x.due),state:/^(todo|doing|done)$/.test(x.state)?x.state:"todo",note:str(x.note),why:str(x.why),by:str(x.by),top:!!x.top,refs:arr(x.refs).map(Number).filter(i=>pids.has(i))})),
  claims:arr(d.claims).map(c=>({id:+c.id||uid(),text:str(c.text),by:str(c.by),q:str(c.q),verdict:/^(true|mostly|mislead|false|unproven)$/.test(c.verdict)?c.verdict:"",note:str(c.note),refs:arr(c.refs).map(r=>({id:+r?.id,side:r?.side==="against"?"against":"for"})).filter(r=>pids.has(r.id))})),profiles,posts,notes,links,cycle:cleanCycle(d.cycle,pids,byId)};
}

async function copy(t){try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement("textarea");a.value=t;(dlg.open?dlg:document.body).append(a);a.select();document.execCommand("copy");a.remove()}toast("Copied")}

let db=EMPTY(),past=[],future=[];
async function load(){
 let s;try{const w=await lockInfo();lockSalt=saltOf(w);if(w)await lockScreen(w);await readCases();caseId=cases.now;s=await kvGet(caseKey())}catch(e){failed()}
 // First run: bring over a board from the older version. The old copy is left alone.
 if(!s&&!mySpace){try{s=localStorage.getItem(KEY)||localStorage.getItem(OLD_KEY)}catch(e){}if(s)dirty=true}
 if(s)try{const d=JSON.parse(s);await keepOldWork(d.research);db=normalize(d);keepOlder(caseKey(),s)}catch(e){console.warn("Could not load the saved board",e)}
 idx=null;if(dirty)save();setTimeout(sweep,8e3);setTimeout(()=>keyNudge(),7e3);
}
// Another tab saved.
if(channel)channel.onmessage=async({data:m})=>{
 if(m.lock==="soon")return void flush();if(m.lock){lockShut=true;return boxReload()}if(m.cases)return void readCases().then(()=>cases.now=caseId);const k=caseKey();if(dirty||m.saved!==k)return;
 // Taken in at once, also behind an open window, or the next save here would write over what the other tab saved. Only the drawing waits.
 try{const s=await kvGet(k);if(dirty||!s||k!==caseKey())return;db=JSON.parse(s);idx=null;past=[];future=[];if(dlg.open||document.activeElement?.matches("textarea")){behind=true;if(noteBefore)noteBefore=s}else render()}catch(e){}};let behind=false;

function remember(s=JSON.stringify(db)){
 past.push(s);let size=past.reduce((a,x)=>a+x.length,0);while(past.length>1&&(past.length>40||size>6e7))size-=past.shift().length;future=[];
}
function change(fn){remember();idx=null;fn();save();render()}
function step(from,to){if(!from.length)return;to.push(JSON.stringify(db));db=JSON.parse(from.pop());sel=null;save();render()}
const undo=()=>step(past,future),redo=()=>step(future,past);

// Lookups and search text, rebuilt after each change.
let idx=null;
const COUNTRY_ALIAS={Bangladesh:"bd বাংলাদেশ",India:"ভারত ইন্ডিয়া",Pakistan:"পাকিস্তান","United States":"usa america আমেরিকা","United Kingdom":"uk britain","United Arab Emirates":"uae dubai"};
const fold=s=>s.toLowerCase().normalize("NFC");
function index(){
 if(idx)return idx;
 const prof=new Map(db.profiles.map(p=>[p.id,p])),post=new Map(db.posts.map(p=>[p.id,p])),of=new Map(db.profiles.map(p=>[p.id,[]])),topic=new Map(),on=new Set(db.notes.map(n=>n.pid||n.who).filter(Boolean));
 const base=p=>[p.name,p.field,p.country,COUNTRY_ALIAS[p.country]||"",p.type==="person"?"person people মানুষ":p.type==="company"?"company brand কোম্পানি":TYPE[p.type],p.why||"",p.date||""].join(" ");
 const hay=new Map();
 db.posts.forEach(p=>{const w=prof.get(p.profile);of.get(p.profile)?.push(p);if(p.topic&&!topic.has(p.topic))topic.set(p.topic,topic.size);
  hay.set(p.id,fold([w?base(w):"",acct(p,w||null).handle,PLAT[p.platform].n,PLAT[p.platform].alias,p.title,p.text,p.topic,...(p.tags||[]),p.area,p.why||"",p.by||"",...(p.files||[]).map(f=>f.name),...p.comments.map(c=>c.name+" "+c.text)].join(" ")))});
 db.profiles.forEach(p=>hay.set(p.id,fold([base(p),p.bio,...p.accounts.map(a=>`${a.handle} ${PLAT[a.platform].n} ${PLAT[a.platform].alias}`),...new Set(of.get(p.id).map(x=>x.topic))].join(" "))));
 return idx={prof,post,of,topic,hay,on};
}
const postOf=id=>index().post.get(id)||db.posts.find(p=>p.id===id);
const profOf=id=>index().prof.get(id)||db.profiles.find(p=>p.id===id);
const nameOf=p=>profOf(p.profile)?.name||"Unknown";
const words=q=>fold(q).split(/\s+/).filter(Boolean);
const hits=(id,w)=>{const h=index().hay.get(id)||"";return w.every(x=>h.includes(x))};
const topics=()=>[...index().topic.keys()];
const uniq=l=>[...new Set(l.filter(Boolean))];
const WIRES=["#ff8a3d","#25c4b0","#e84fa0","#4aa8f5","#7a6cf0","#7fb52b","#f2c230"];
const wire=t=>{const i=index().topic.get(t);return i===undefined?"#9a9a9a":WIRES[i%WIRES.length]};

