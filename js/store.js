// Library and board data: loading, saving, images, undo and backup.
// Everything lives in IndexedDB. Images are separate records, so undo steps stay small.
const KEY="trendBook2",OLD_KEY="trendKhata1",PREF="trendBookView";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
// Reads 1200, "1,200", "1.2K" and Bangla digits.
function num(v){
 if(typeof v==="number")return v>0&&isFinite(v)?v:0;
 const m=/^\s*([\d.,]+)\s*([kmb]?)/i.exec(String(v??"").replace(/[০-৯]/g,c=>c.charCodeAt(0)-0x9e6));if(!m)return 0;
 return Math.round((parseFloat(m[1].replace(/,/g,""))||0)*({k:1e3,m:1e6,b:1e9}[m[2].toLowerCase()]||1));
}
const score=p=>num(p.like)+num(p.com)+num(p.share);
const compact=new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}),short=n=>compact.format(n);
const safeUrl=u=>/^https?:\/\//i.test(u||"")?u:"";
const isoToday=()=>new Date().toLocaleDateString("en-CA");
let lastId=0;
const uid=()=>lastId=Math.max(lastId+1,Date.now());
const EMPTY=()=>({name:"My research board",profiles:[],posts:[],notes:[],links:[],places:[],research:{topics:[],works:[],draft:null}});

// Storage
let dbp;
const openDB=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open("canvasAtlas",1);r.onupgradeneeded=()=>{r.result.createObjectStore("kv");r.result.createObjectStore("media")};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function idb(store,mode,fn){
 const d=await openDB();
 return new Promise((ok,no)=>{const t=d.transaction(store,mode),r=fn(t.objectStore(store));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error);if(mode==="readwrite")t.commit?.()});
}
let warned=false,timer=0,dirty=false;
const channel="BroadcastChannel"in window?new BroadcastChannel("canvasAtlas"):null;
const failed=()=>{if(!warned)toast("This browser is not saving your changes. Download a backup now.",["Backup",backup]);warned=true};
async function flush(){
 if(!dirty)return;dirty=false;clearTimeout(timer);const s=JSON.stringify(db);
 try{await idb("kv","readwrite",o=>o.put(s,"board"));warned=false;channel?.postMessage("saved")}catch(e){dirty=true;failed()}
}
function save(){idx=null;dirty=true;clearTimeout(timer);timer=setTimeout(flush,200)}
addEventListener("pagehide",flush);document.addEventListener("visibilitychange",()=>{if(document.hidden)flush()});

// Images. A reference is {id,w,h}; the picture itself is a Blob.
const urls=new Map();
const DATA_ANY=/^data:[\w.+-]*\/?[\w.+-]*(;[\w=.+-]+)*;base64,[\w+/=]*$/;
const DATA_IMG=/^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/;
function dataBlob(s){const[h,b]=s.split(","),t=atob(b),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return new Blob([a],{type:h.slice(5,h.indexOf(";"))})}
function putMedia(blob,w=1,h=1,id=uid()){if(!urls.has(id))urls.set(id,URL.createObjectURL(blob));idb("media","readwrite",o=>o.put(blob,id)).catch(failed);return{id,w,h}}
async function mediaUrl(id){
 if(id>=FROM_SERVER)return"api/files/"+id;
 if(!urls.has(id)){const b=await idb("media","readonly",o=>o.get(id)).catch(()=>null);if(!b)return"";if(!urls.has(id))urls.set(id,URL.createObjectURL(b))}
 return urls.get(id);
}
const img=(m,alt="")=>`<img data-m="${m.id}" alt="${esc(alt)}" draggable="false"${urls.has(m.id)?` src="${urls.get(m.id)}"`:""}>`;
const hydrate=root=>root.querySelectorAll("img[data-m]:not([src])").forEach(async i=>{const u=await mediaUrl(+i.dataset.m);if(u)i.src=u});
const mediaRefs=d=>[...d.posts.flatMap(p=>p.media),...d.profiles.flatMap(p=>p.avatar?[p.avatar]:[]),...d.notes.flatMap(n=>n.kind==="board"?n.items:[]),...fileRefs(d.research)];
async function shrink(file,max=1100){
 const b=await createImageBitmap(file),k=Math.min(1,max/Math.max(b.width,b.height)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(b.width*k));c.height=Math.max(1,Math.round(b.height*k));const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);
 return putMedia(await new Promise(r=>c.toBlob(r,"image/jpeg",.84)),c.width,c.height);
}
async function shrinkAll(files,max){const out=[];for(const f of files)try{out.push(await shrink(f,max))}catch(e){toast(`Could not read ${f.name||"that image"}`)}return out}

// Turns saved or restored data into a known shape. Throws when it is not a board.
// Boards from before profiles existed get one profile per page name.
function normalize(d){
 if(!d||![d.posts,d.notes,d.links].every(Array.isArray))throw new Error("Not a board");
 Object.entries(d.media||{}).forEach(([id,s])=>{if(!+id||typeof s!=="string")return;if(DATA_IMG.test(s))putMedia(dataBlob(s),1,1,+id);else if(DATA_ANY.test(s))idb("media","readwrite",o=>o.put(dataBlob(s),+id)).catch(failed)});
 const str=v=>String(v??""),arr=v=>Array.isArray(v)?v:[];
 const ref=m=>typeof m==="string"?(DATA_IMG.test(m)?putMedia(dataBlob(m)):null):m&&+m.id?{id:+m.id,w:+m.w||1,h:+m.h||1}:null;
 const plat=v=>PLAT[v]?v:"web";
 const profiles=arr(d.profiles).map(p=>({id:+p.id||uid(),name:str(p.name),type:p.type==="person"?"person":"company",field:str(p.field),country:str(p.country),bio:str(p.bio),avatar:ref(p.avatar),
  accounts:arr(p.accounts).map(a=>({platform:plat(a.platform),handle:str(a.handle),url:safeUrl(a.url),followers:num(a.followers)}))}));
 const byId=new Set(profiles.map(p=>p.id)),byName=new Map(profiles.map(p=>[p.name.toLowerCase(),p]));
 const posts=d.posts.map(p=>{
  const i=OLD_NAMES.indexOf(p.area),area=i>=0?DISTRICTS[i][0]:str(p.area),l=parseLink(p.link),platform=PLAT[p.platform]?p.platform:l.platform;let who=+p.profile;
  if(!byId.has(who)){
   const name=str(p.name)||"Unknown",k=name.toLowerCase();let q=byName.get(k);
   if(!q){q={id:uid(),name,type:"company",field:"",country:area?"Bangladesh":"",bio:"",avatar:null,accounts:[]};profiles.push(q);byId.add(q.id);byName.set(k,q)}
   if(!q.accounts.some(a=>a.platform===platform))q.accounts.push({platform,handle:l.handle,url:l.profileUrl,followers:0});
   who=q.id;
  }
  return{id:+p.id||uid(),profile:who,platform,title:str(p.title),text:str(p.text),topic:str(p.topic),area,date:str(p.date),link:str(p.link),like:num(p.like),com:num(p.com),share:num(p.share),views:num(p.views),
   media:arr(p.media).map(ref).filter(Boolean),comments:arr(p.comments).map(c=>({id:+c.id||uid(),name:str(c.name),text:str(c.text),like:num(c.like)}))}});
 const pids=new Set(posts.map(p=>p.id));
 const notes=d.notes.map(n=>{const o={id:+n.id||uid(),x:+n.x||0,y:+n.y||0};
  if(n.pid)o.pid=+n.pid;else if(n.who)o.who=+n.who;else if(n.topic)o.topic=str(n.topic);
  else if(n.kind==="links")o.kind="links",o.items=arr(n.items).filter(safeUrl);
  else if(n.kind==="board")o.kind="board",o.items=arr(n.items).map(ref).filter(Boolean);
  else o.text=str(n.text);
  return o}).filter(n=>(!n.pid||pids.has(n.pid))&&(!n.who||byId.has(n.who)));
 const ids=new Set(notes.map(n=>n.id));
 const links=d.links.filter(Array.isArray).map(l=>[+l[0],+l[1]]).filter(l=>ids.has(l[0])&&ids.has(l[1]));
 return{name:str(d.name)||"My research board",profiles,posts,notes,links,places:arr(d.places).filter(p=>p&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180).map(p=>({id:+p.id||uid(),name:str(p.name),note:str(p.note),lat:+p.lat,lon:+p.lon,color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:"#ff7a33",who:+p.who||0})),research:cleanResearch(d.research)};
}

let db=EMPTY(),past=[],future=[];
async function load(){
 let s;try{s=await idb("kv","readonly",o=>o.get("board"))}catch(e){failed()}
 // First run: bring over a board from the older version. The old copy is left alone.
 if(!s){try{s=localStorage.getItem(KEY)||localStorage.getItem(OLD_KEY)}catch(e){}if(s)dirty=true}
 if(s)try{db=normalize(JSON.parse(s))}catch(e){console.warn("Could not load the saved board",e)}
 idx=null;if(dirty)save();
 // Drop day-old images nothing uses any more.
 const used=new Set(mediaRefs(db).map(m=>m.id)),old=Date.now()-864e5;
 idb("media","readonly",o=>o.getAllKeys()).then(k=>{const x=k.filter(i=>i<old&&!used.has(i));if(x.length)idb("media","readwrite",o=>{x.forEach(i=>o.delete(i))})}).catch(()=>{});
}
// Another tab saved.
if(channel)channel.onmessage=async()=>{if(dirty||dlg.open||document.activeElement?.matches("textarea"))return;const s=await idb("kv","readonly",o=>o.get("board")).catch(()=>null);if(s&&!dirty){db=JSON.parse(s);idx=null;past=[];future=[];render()}};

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
 const base=p=>[p.name,p.field,p.country,COUNTRY_ALIAS[p.country]||"",p.type==="person"?"person people মানুষ":"company brand কোম্পানি"].join(" ");
 const hay=new Map();
 db.posts.forEach(p=>{const w=prof.get(p.profile);of.get(p.profile)?.push(p);if(p.topic&&!topic.has(p.topic))topic.set(p.topic,topic.size);
  hay.set(p.id,fold([w?base(w):"",acct(p,w).handle,PLAT[p.platform].n,PLAT[p.platform].alias,p.title,p.text,p.topic,p.area,...p.comments.map(c=>c.name+" "+c.text)].join(" ")))});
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

async function backup(){
 const media={};let big=0;
 for(const m of mediaRefs(db)){if(m.size>3e7){big++;continue}const b=await idb("media","readonly",o=>o.get(m.id)).catch(()=>null);if(b)media[m.id]=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({...db,media})],{type:"application/json"}));
 a.download=`canvas-atlas-${isoToday()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 toast(big?`Backup downloaded without ${big} large file${big>1?"s":""}. Keep those separately.`:"Backup downloaded");
}
