// My folder. Everything is kept as ordinary files on any disk, such as a pen drive: posts as text, pictures and videos under their
// names, and the canvas. The folder _dossier holds the exact arrangement, so Dossier looks the same on every computer it is opened on.
// Dossier removes or replaces only files it wrote itself, and keeps a copy when such a file was changed by hand.
const SYS="_dossier",APPDIR="Dossier app";
const plainFold=()=>fold1?.v===2&&!vault?.write;
// A name every kind of disk accepts.
function fileName(s,n=60){
 s=String(s||"").replace(/[\\/:*?"<>|#^[\]%\x00-\x1f\u007f\u200b-\u200f\u202a-\u202e\ufeff]/g," ").replace(/\s+/g," ").trim();
 const l=[...s];if(l.length>n){s=l.slice(0,n).join("");const i=s.lastIndexOf(" ");if(i>n/2)s=s.slice(0,i)}
 s=s.replace(/^[. ]+|[. ]+$/g,"");return/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)?s+"_":s;
}
const kidOf=async(dir,name,make)=>{try{return await dir.getDirectoryHandle(name,{create:!!make})}catch(e){if(e.name==="NotFoundError"&&!make)return null;throw e}};
async function walk(root,path,make){const l=path.split("/"),name=l.pop();let d=root;for(const p of l){d=await kidOf(d,p,make);if(!d)return null}return{d,name}}
async function fileAt(root,path){const w=await walk(root,path);if(!w)return null;try{return await(await w.d.getFileHandle(w.name)).getFile()}catch(e){if(e.name==="NotFoundError")return null;throw e}}
async function putAt(root,path,blob){const w=await walk(root,path,true);await put(w.d,w.name,blob)}
// A file that is there but cannot be read stops everything. Taking it for empty would write over good work.
async function jsonAt(root,path){const f=await fileAt(root,path);return f?JSON.parse(await f.text()):null}
const TYPE_END={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/avif":"avif","video/mp4":"mp4","video/webm":"webm","audio/mpeg":"mp3","audio/mp4":"m4a","application/pdf":"pdf","text/plain":"txt","text/html":"html"};
const tagOf=s=>String(s).trim().replace(/[^\p{L}\p{M}\p{N}_/-]+/gu,"-").replace(/^-|-$/g,"");
// Every file one case turns into: path, a mark that changes when the content does, and the content.
async function layCase(d,dir,used){
 const out=new Map,media={},low=used,P=new Map(d.profiles.map(w=>[w.id,w]));
 const free=(folder,base,ext)=>{for(let i=1;;i++){const p=`${folder}/${base}${i>1?` ${i}`:""}.${ext}`;if(!low.has(p.toLowerCase())){low.add(p.toLowerCase());return p}}};
 const text=(p,s)=>out.set(p,{sig:mark(s),text:s}),up=(from,to)=>"../".repeat(from.split("/").length-2)+to.slice(dir.length+1);
 const link=(from,to,t,pic)=>`${pic?"!":""}[${String(t).replace(/[[\]]/g," ")}](<${up(from,to)}>)`;
 const head=o=>"---\n"+Object.entries(o).filter(([,v])=>v||v===0).filter(([,v])=>!Array.isArray(v)||v.length).map(([k,v])=>`${k}: ${typeof v==="number"?v:Array.isArray(v)?`[${v.map(x=>JSON.stringify(x)).join(", ")}]`:JSON.stringify(String(v))}`).join("\n")+"\n---\n\n";
 const kind=t=>/^image\//.test(t)?"Pictures":/^video\//.test(t)?"Videos":/^audio\//.test(t)?"Sound":"Documents";
 const bin=async(m,base,name="",type="")=>{
  if(media[m.id])return media[m.id][0];const b=await mediaGet(m.id).catch(()=>null);if(!b&&!type)return"";type=type||b.type||"application/octet-stream";
  const ext=(/\.([a-z0-9]{1,8})$/i.exec(name)?.[1]||TYPE_END[type]||"bin").toLowerCase(),p=free(`${dir}/${kind(type)}`,base,ext);if(!b)return"";media[m.id]=[p,type,b.size];out.set(p,{sig:`${m.id}.${b.size}`,blob:b});return p;
 };
 const people=new Map,cards=new Map;
 for(const w of d.profiles)people.set(w.id,free(`${dir}/People`,fileName(w.name)||"No name","md"));
 for(const p of[...d.posts].sort((a,b)=>a.id-b.id)){
  const who=P.get(p.profile)?.name||"Unknown",say=fileName(p.title||p.text,46),base=[p.date,fileName(who,30)].filter(Boolean).join(" ")+(say?" - "+say:""),path=free(`${dir}/Posts/${fileName(p.topic,50)||"No topic"}`,base,"md"),pics=[],rest=[];
  for(const m of p.media)pics.push(await bin(m,base));const said=new Map;for(const c of p.comments)for(const m of c.media||[]){const x=await bin(m,`${base} (comment by ${fileName(c.name,24)||"someone"})`);if(x)said.set(c.id,[...(said.get(c.id)||[]),x])}
  // The original of a picture is named after its post as well. A document keeps its own name.
  for(const f of p.files||[])rest.push([f.name,f.type,await bin(f,kind(f.type)==="Documents"?fileName(f.name.replace(/\.[a-z0-9]{1,8}$/i,""))||base:/^image\//.test(f.type)?base+(/-screenshot\.png$/.test(f.name)?" (screenshot)":" (original)"):base,f.name,f.type)]);
  text(path,head({title:p.title,author:who,platform:PLAT[p.platform]?.n||p.platform,topic:p.topic,date:p.date,time:p.time,link:p.link,place:p.area,position:p.lat!=null?`${p.lat}, ${p.lon}`:"",likes:num(p.like)||"",comments:num(p.com)||"",shares:num(p.share)||"",views:num(p.views)||"",sure:TRUST[p.trust]||"",source:SOURCE[p.source]||"",why:p.why,tags:uniq([tagOf(p.topic||""),...(p.tags||[]).map(tagOf),p.platform]),dossier:p.id})
   +(p.title?`# ${p.title}\n\n`:"")+(p.text?p.text+"\n\n":"")+pics.filter(Boolean).map(x=>link(path,x,"",true)+"\n\n").join("")+rest.filter(x=>x[2]).map(([n,t,x])=>link(path,x,n,/^video|^audio/.test(t))+"\n\n").join("")
   +(people.has(p.profile)?`By ${link(path,people.get(p.profile),who)}\n`:"")+(p.comments.length?`\n## Comments\n\n${noteTree(p.comments).map(([c,d])=>[c,"  ".repeat(d)]).map(([c,s])=>`${s}- **${c.name}**${answers(c,p.comments)?` (reply to ${c.rn})`:""}: ${c.text.replace(/\n/g,"\n  "+s)}${num(c.like)?` (${num(c.like)} likes)`:""}${(said.get(c.id)||[]).map(x=>`\n  ${s}${link(path,x,"",true)}`).join("")}`).join("\n")}\n`:""));cards.set(p.id,path);
 }
 for(const w of d.profiles){const path=people.get(w.id),pic=w.avatar?await bin(w.avatar,fileName(w.name)||"No name"):"";
  text(path,head({name:w.name,type:TYPE[w.type],work:w.field,country:w.country,date:w.date,position:w.lat!=null?`${w.lat}, ${w.lon}`:"",sure:TRUST[w.trust]||"",tags:uniq([tagOf(w.field||"")]),dossier:w.id})+`# ${w.name}\n\n`+(pic?link(path,pic,"",true)+"\n\n":"")+(w.bio?w.bio+"\n\n":"")+w.accounts.map(a=>`- ${PLAT[a.platform]?.n||a.platform}: ${a.url||a.handle}${a.followers?` (${a.followers} followers)`:""}`).join("\n")+"\n")}
 // The canvas, in the open format that Obsidian reads too.
 const nodes=[],have=new Set;for(const n of d.notes){
  const at={id:String(n.id),x:Math.round(n.x),y:Math.round(n.y),width:n.pid?304:n.who?256:236,height:n.pid?440:200};let o;
  if(n.pid)o=cards.has(n.pid)&&{type:"file",file:cards.get(n.pid)};else if(n.who)o=people.has(n.who)&&{type:"file",file:people.get(n.who)};else if(n.topic)o={type:"text",text:"# "+n.topic};
  else if(n.kind==="links")o={type:"text",text:n.items.join("\n\n")};
  else if(n.kind==="board"){const l=[];for(const m of n.items)l.push(await bin(m,"Moodboard"));o={type:"text",text:l.filter(Boolean).map(x=>`![[${x}]]`).join("\n")}}
  else{o={type:"text",text:n.text||""};if(n.text?.trim())text(free(`${dir}/Notes`,fileName(n.text.split("\n")[0],50)||"Note","md"),n.text+"\n")}
  if(o){nodes.push({...at,...o});have.add(n.id)}}
 if(nodes.length)text(free(dir,"Canvas","canvas"),JSON.stringify({nodes,edges:d.links.filter(l=>have.has(l[0])&&have.has(l[1])).map((l,i)=>({id:"e"+i,fromNode:String(l[0]),fromSide:"right",toNode:String(l[1]),toSide:"left",...(l[2]?.label?{label:l[2].label}:{})}))},null,1));
 return{files:out,media};
}
const bare=d=>![d.posts,d.profiles,d.notes].some(l=>l?.length)&&!d.summary;
// Something else is under this name, or our file was changed by hand: it is set aside under a new name.
async function spare(root,path,sig){
 const f=await fileAt(root,path);if(!f)return;if(sig){if(!/\.(md|canvas)$/.test(path)||mark(await f.text())===sig)return}
 const i=path.lastIndexOf(".");for(let n=1;;n++){const p=`${path.slice(0,i)} (your copy${n>1?" "+n:""})${path.slice(i)}`;if(!await fileAt(root,p))return putAt(root,p,f)}
}
async function dropAt(root,path,sig){
 const f=await fileAt(root,path);if(!f)return;if(/\.(md|canvas)$/.test(path)&&mark(await f.text())!==sig)return;
 const w=await walk(root,path);await w.d.removeEntry(w.name);
 // Folders left empty go too. A folder that still holds something is refused by the browser and stays.
 const l=path.split("/").slice(0,-1);while(l.length){const x=await walk(root,l.join("/"));if(!x)break;try{await x.d.removeEntry(x.name)}catch(e){break}l.pop()}
}
const caseFile=k=>`${SYS}/cases/${k.replace(/\W/g,"-")}`;
async function writeCase(root,ix,k,s){
 const d=normalize(JSON.parse(s)),taken=new Set(Object.entries(ix.cases).filter(([x])=>x!==k).map(([,e])=>e.dir.toLowerCase()).concat(SYS,APPDIR.toLowerCase())),name=fileName(d.name,50)||"Case";let dir=name;for(let i=2;taken.has(dir.toLowerCase());i++)dir=`${name} ${i}`;
 const listed=caseFile(k)+".files.json",old=await jsonAt(root,listed)||{},{files,media}=await layCase(d,dir,new Set),now={...old};let n=0;
 try{for(const[p,f]of files){
  if(old[p]===f.sig)continue;const there=!(p in old)&&await fileAt(root,p);
  if(!(there&&(f.blob?there.size===f.blob.size:mark(await there.text())===f.sig))){await spare(root,p,old[p]);await putAt(root,p,f.blob||new Blob([f.text],{type:"text/plain"}))}now[p]=f.sig;
  if(++n%25===0){foldNote=[k,n,files.size];paintFold()}
 }}finally{foldNote=null;if(n)await putAt(root,listed,jsonPart(0,now).blob)}
 // Files that could not be read here stay where they are, and stay known.
 for(const m of mediaRefs(d)){const x=fold1.media[m.id];if(!media[m.id]&&x&&now[x[0]]){media[m.id]=x;files.set(x[0],{sig:now[x[0]]})}}
 const rev=crypto.randomUUID(),at=Date.now();await putAt(root,caseFile(k)+".json",jsonPart(0,{v:1,rev,at,data:d,media}).blob);
 ix.cases[k]={name:d.name,dir,rev,at,n:d.posts.length+d.profiles.length};delete ix.gone[k];await putAt(root,SYS+"/index.json",jsonPart(0,ix).blob);
 Object.assign(fold1.media,media);fold1.sync[k]={rev,mark:mark(s)};await putFold();
 const gone=Object.keys(now).filter(p=>!files.has(p));for(const p of gone){await dropAt(root,p,now[p]);delete now[p]}if(gone.length)await putAt(root,listed,jsonPart(0,now).blob);
 // One copy of the words and the arrangement is kept for each of the last seven days.
 const hist=(await walk(root,SYS+"/history/x",true)).d,id=k.replace(/\W/g,"-");await put(hist,`${id}--${isoToday()}.json`,jsonPart(0,d).blob);const l=[];for await(const x of hist.keys())if(x.startsWith(id+"--"))l.push(x);for(const x of l.sort().reverse().slice(7))await hist.removeEntry(x).catch(()=>{});
}
let foldNote=null;
// Takes in what changed in the folder on another computer, then writes what changed here.
async function syncOpen(){
 await flush();await saving;const root=fold1.dir;for await(const x of root.keys())break;
 const ix=await jsonAt(root,SYS+"/index.json")||{v:1,cases:{},gone:{},now:""};if(ix.v>1)throw new Error("newer");
 fold1.sync??={};fold1.media??={};fold1.gone??={};const S=fold1.sync,wait=new Set,had=bare(db);foldDue.clear();let listed=false,both="",took=0;
 for(const[k,e]of Object.entries(ix.cases)){
  if(S[k]?.rev===e.rev||!/^(board|case:\d+)$/.test(k))continue;const box=await jsonAt(root,caseFile(k)+".json");if(!box)continue;
  const data=JSON.stringify(normalize(box.data)),mine=await kvGet(k);if(k===caseKey()&&(dirty||dlg.open)){wait.add(k);continue}
  // Changed here and there. The one from here is kept as a case of its own, so nothing is lost.
  if(mine&&mine!==data&&mark(mine)!==S[k]?.mark&&!bare(JSON.parse(mine))){const o=JSON.parse(mine),id=uid();o.name+=lang==="bn"?" (এই কম্পিউটার)":" (this computer)";await kvSet("case:"+id,JSON.stringify(o));cases.list.push({id,name:o.name,n:o.posts.length+o.profiles.length});both=o.name;listed=true}
  Object.assign(fold1.media,box.media);await keepOlder(k,mine,true);await kvSet(k,data);S[k]={rev:box.rev,mark:mark(data)};delete fold1.gone[k];took++;
  const id=k==="board"?0:+k.slice(5),c=cases.list.find(c=>c.id===id);if(c)Object.assign(c,{name:box.data.name,n:e.n});else cases.list.push({id,name:box.data.name,n:e.n});listed=true;
  if(k===caseKey()&&!dirty){db=JSON.parse(data);idx=null;past=[];future=[];sel=null;render();if(db.notes.length)home()}
 }
 for(const k of Object.keys(ix.gone)){
  const id=k==="board"?0:+k.slice(5),s=await kvGet(k);if(ix.cases[k]||!s||!cases.list.some(c=>c.id===id))continue;
  if(k!==caseKey()&&cases.list.length>1&&S[k]&&mark(s)===S[k].mark){await kvSet(k,null);cases.list=cases.list.filter(c=>c.id!==id);delete S[k];listed=true}
 }
 // A case deleted here goes from the folder too, a little later, so Undo still works.
 for(const[k,t]of Object.entries(fold1.gone)){
  if(cases.list.some(c=>caseKey(c.id)===k)){delete fold1.gone[k];continue}if(Date.now()-t<1e4){wait.add(k);continue}
  if(ix.cases[k]){const l=await jsonAt(root,caseFile(k)+".files.json")||{};delete ix.cases[k];ix.gone[k]=Date.now();await putAt(root,SYS+"/index.json",jsonPart(0,ix).blob);for(const p in l)await dropAt(root,p,l[p]);const w=await walk(root,caseFile(k)+".json");for(const x of[".json",".files.json"])await w?.d.removeEntry(k.replace(/\W/g,"-")+x).catch(()=>{})}
  delete fold1.gone[k];delete S[k];
 }
 if(listed)await keepCases();
 // An empty start shows what was open last in the folder.
 if(took&&bare(db)&&had&&ix.now!==caseKey()&&!dirty&&!dlg.open){const c=cases.list.find(c=>caseKey(c.id)===ix.now)||cases.list.find(c=>c.n);if(c&&c.id!==caseId)showCase(normalize(JSON.parse(await kvGet(caseKey(c.id)))),c.id)}
 for(const c of[...cases.list]){
  const k=caseKey(c.id);if(wait.has(k))continue;const s=await kvGet(k);if(!s||!S[k]&&bare(JSON.parse(s)))continue;
  if(S[k]?.mark===mark(s)&&ix.cases[k])continue;await writeCase(root,ix,k,s);
 }
 if(ix.now!==caseKey()&&ix.cases[caseKey()]){ix.now=caseKey();await putAt(root,SYS+"/index.json",jsonPart(0,ix).blob)}
 wait.forEach(k=>foldDue.add(k));fold1.at=Date.now();lastBackup(fold1.at);await putFold();
 if(took)render();if(both)toast(`This was changed in two places. The one from here is kept as “${both}”.`);putApp(root).catch(e=>console.warn("App copy",e));return took;
}
// A picture that is not in this browser is read from the folder, so a large library opens at once on another computer.
async function foldGet(id){if(boxOn())return boxMedia(id);const m=plainFold()&&fold1.media?.[id];if(!m)return null;try{const f=await fileAt(fold1.dir,m[0]);return f&&new Blob([f],{type:m[1]})}catch(e){return null}}
// Dossier itself goes along, so it opens from the pen drive without internet.
let appDone=false;
async function putApp(root){
 if(appDone||!/^https?:$/.test(location.protocol))return;appDone=true;const base=new URL("./",location.href),want=new Set(["index.html"]),got=new Map;
 const get=async u=>{const r=await fetch(new URL(u,base),{cache:"no-cache"});if(!r.ok)throw new Error(u);const b=await r.blob();got.set(u,b);return b};
 const html=await(await get("index.html")).text();for(const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g))want.add(m[1]);["js/bangla.js","js/demos.js","js/demo-midway.js","js/demo-storm.js","docs/save-to-dossier.zip"].forEach(u=>want.add(u));
 // A few at a time. What a file asks for itself is added to the end of the list.
 for(let i=0;i<want.size;i+=8)await Promise.all([...want].slice(i,i+8).map(async u=>{const b=got.get(u)||await get(u);if(u.endsWith(".css"))for(const m of(await b.text()).matchAll(/url\(["']?(\.\.\/fonts\/[^"')]+)["']?\)/g))want.add(m[1].slice(3));if(u==="js/world.js")for(const m of(await b.text()).matchAll(/["'`](js\/[\w-]+\.js)["'`]/g))want.add(m[1])}));
 const old=await jsonAt(root,SYS+"/app.json")||{},now={};for(const[u,b]of got){const s=/\.(js|css|html)$/.test(u)?mark(await b.text()):String(b.size);now[u]=s;if(old[u]!==s)await putAt(root,`${APPDIR}/${u}`,b)}
 const page=`<!doctype html><meta charset="utf-8"><title>Dossier</title><meta http-equiv="refresh" content="0;url=Dossier%20app/index.html"><a href="Dossier%20app/index.html">Open Dossier</a>`;if(old.open!==mark(page))await putAt(root,"Open Dossier.html",new Blob([page]));now.open=mark(page);
 await putAt(root,SYS+"/app.json",jsonPart(0,now).blob);
}
async function pickFold(){
 let dir;try{dir=await showDirectoryPicker({id:"dossier",mode:"readwrite"})}catch(e){if(e.name!=="AbortError")toast("This browser did not allow a folder");return false}
 try{if(!await kidOf(dir,SYS)&&dir.name!=="Dossier")dir=await kidOf(dir,"Dossier",true)}catch(e){toast("The folder could not be written");return false}
 const old=fold1;fold1={v:2,dir,name:dir.name,sync:{},media:{},gone:{},at:0,done:{},files:[],mode:""};if(old?.v===2&&await old.dir.isSameEntry?.(dir).catch(()=>false))Object.assign(fold1,{sync:old.sync,media:old.media,gone:old.gone});
 foldState="on";appDone=false;await putFold();toast("Opening the folder…");await syncFolder(true);
 toast(foldState==="on"?vault?.write?"The lock is on, so the folder gets locked backup files only.":"Your folder is ready. Everything is kept there from now on.":"The folder could not be written");return foldState==="on";
}
