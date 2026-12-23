// Board data, saving, undo and redo.
const KEY="trendBook2",OLD_KEY="trendKhata1",PREF="trendBookView";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const num=v=>Math.max(0,+v||0);
const score=p=>num(p.like)+num(p.com)+num(p.share);
const short=n=>new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1}).format(n);
const safeUrl=u=>/^https?:\/\//i.test(u||"")?u:"";
let lastId=0;
const uid=()=>lastId=Math.max(lastId+1,Date.now());
const EMPTY=()=>({name:"My research board",posts:[],notes:[],links:[]});

// Turns saved or restored data into a known shape. Throws when it is not a board.
function normalize(d){
 if(!d||![d.posts,d.notes,d.links].every(Array.isArray))throw new Error("Not a board");
 const posts=d.posts.map(p=>{const i=OLD_NAMES.indexOf(p.area);return{id:+p.id||uid(),name:String(p.name??""),text:String(p.text??""),topic:String(p.topic??""),
  area:i>=0?DISTRICTS[i][0]:String(p.area??""),date:String(p.date??""),link:String(p.link??""),like:num(p.like),com:num(p.com),share:num(p.share)}});
 const notes=d.notes.map(n=>{const o={id:+n.id||uid(),x:+n.x||0,y:+n.y||0};
  if(n.pid)o.pid=+n.pid;else if(n.topic)o.topic=String(n.topic);
  else if(n.kind==="links")o.kind="links",o.items=(n.items||[]).filter(safeUrl);
  else if(n.kind==="board")o.kind="board",o.items=(n.items||[]).filter(s=>/^data:image\/(jpeg|png|webp|gif);base64,[\w+/=]+$/.test(s));
  else o.text=String(n.text??"");
  return o}).filter(n=>!n.pid||posts.some(p=>p.id===n.pid));
 const ids=new Set(notes.map(n=>n.id));
 const links=d.links.filter(Array.isArray).map(l=>[+l[0],+l[1]]).filter(l=>ids.has(l[0])&&ids.has(l[1]));
 return{name:String(d.name||"My research board"),posts,notes,links};
}

let db=EMPTY(),past=[],future=[],warned=false;
try{const s=localStorage.getItem(KEY)||localStorage.getItem(OLD_KEY);if(s)db=normalize(JSON.parse(s))}catch(e){console.warn("Could not load the saved board",e)}

function save(){
 try{localStorage.setItem(KEY,JSON.stringify(db));warned=false}
 catch(e){if(!warned)toast("This browser's storage is full, so changes are not being saved. Download a backup now.",["Backup",backup]);warned=true}
}
const remember=(s=JSON.stringify(db))=>{past.push(s);if(past.length>40)past.shift();future=[]};
function change(fn){remember();fn();save();render()}
function step(from,to){if(!from.length)return;to.push(JSON.stringify(db));db=JSON.parse(from.pop());sel=null;save();render()}
const undo=()=>step(past,future),redo=()=>step(future,past);

const topics=(list=db.posts)=>[...new Set(list.map(p=>p.topic).filter(Boolean))];
const areas=(list=db.posts)=>[...new Set(list.map(p=>p.area).filter(Boolean))];
const WIRES=["#ff8a3d","#25c4b0","#e84fa0","#4aa8f5","#7a6cf0","#7fb52b","#f2c230"];
const wire=t=>{const i=topics().indexOf(t);return i<0?"#9a9a9a":WIRES[i%WIRES.length]};

function backup(){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:"application/json"}));
 a.download=`canvas-atlas-${new Date().toLocaleDateString("en-CA")}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 toast("Backup downloaded");
}
