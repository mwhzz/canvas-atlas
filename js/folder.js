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
 const people=new Map,cards=new Map,made=new Map;
 for(const w of d.profiles)people.set(w.id,free(`${dir}/People`,fileName(w.name)||"No name","md"));
 for(const p of[...d.posts].sort((a,b)=>a.id-b.id)){
  const who=P.get(p.profile)?.name||"Unknown",say=fileName(p.title||p.text,46),base=[p.date,fileName(who,30)].filter(Boolean).join(" ")+(say?" - "+say:""),path=free(`${dir}/Posts/${fileName(p.topic,50)||"No topic"}`,base,"md"),pics=[],rest=[];
  for(const m of p.media)pics.push(await bin(m,base));const said=new Map;for(const c of p.comments)for(const m of c.media||[]){const x=await bin(m,`${base} (comment by ${fileName(c.name,24)||"someone"})`);if(x)said.set(c.id,[...(said.get(c.id)||[]),x])}
  // The original of a picture is named after its post as well. A document keeps its own name.
  for(const f of p.files||[])rest.push([f.name,f.type,await bin(f,kind(f.type)==="Documents"?fileName(f.name.replace(/\.[a-z0-9]{1,8}$/i,""))||base:/^image\//.test(f.type)?base+(/-screenshot\.png$/.test(f.name)?" (screenshot)":" (original)"):base,f.name,f.type)]);
  text(path,head({title:p.title,author:who,platform:PLAT[p.platform]?.n||p.platform,topic:p.topic,date:p.date,time:p.time,link:p.link,place:p.area,position:p.lat!=null?`${p.lat}, ${p.lon}`:"",likes:num(p.like)||"",comments:num(p.com)||"",shares:num(p.share)||"",views:num(p.views)||"",sure:TRUST[p.trust]||"",source:SOURCE[p.source]||"",why:p.why,tags:uniq([tagOf(p.topic||""),...(p.tags||[]).map(tagOf),p.platform]),dossier:p.id})
   +(p.title?`# ${p.title}\n\n`:"")+(p.text?p.text+"\n\n":"")+pics.filter(Boolean).map(x=>link(path,x,"",true)+"\n\n").join("")+rest.filter(x=>x[2]).map(([n,t,x])=>link(path,x,n,/^video|^audio/.test(t))+"\n\n").join("")
   +(people.has(p.profile)?`By ${link(path,people.get(p.profile),who)}\n`:"")+(p.comments.length?`\n## Comments\n\n${noteTree(p.comments).map(([c,d])=>[c,"  ".repeat(d)]).map(([c,s])=>`${s}- **${c.name}**${answers(c,p.comments)?` (reply to ${c.rn})`:""}: ${c.text.replace(/\n/g,"\n  "+s)}${num(c.like)?` (${num(c.like)} likes)`:""}${(said.get(c.id)||[]).map(x=>`\n  ${s}${link(path,x,"",true)}`).join("")}`).join("\n")}\n`:""));cards.set(p.id,path);made.set(path,{p:p.id});
 }
 for(const w of d.profiles){const path=people.get(w.id),pic=w.avatar?await bin(w.avatar,fileName(w.name)||"No name"):"";
  text(path,head({name:w.name,type:TYPE[w.type],work:w.field,country:w.country,date:w.date,position:w.lat!=null?`${w.lat}, ${w.lon}`:"",sure:TRUST[w.trust]||"",tags:uniq([tagOf(w.field||"")]),dossier:w.id})+`# ${w.name}\n\n`+(pic?link(path,pic,"",true)+"\n\n":"")+(w.bio?w.bio+"\n\n":"")+w.accounts.map(a=>`- ${PLAT[a.platform]?.n||a.platform}: ${a.url||a.handle}${a.followers?` (${a.followers} followers)`:""}`).join("\n")+"\n");made.set(path,{w:w.id})}
 // The canvas, in the open format that Obsidian reads too.
 const nodes=[],have=new Set;for(const n of d.notes){
  const at={id:String(n.id),x:Math.round(n.x),y:Math.round(n.y),width:n.pid?304:n.who?256:236,height:n.pid?440:200};let o;
  if(n.pid)o=cards.has(n.pid)&&{type:"file",file:cards.get(n.pid)};else if(n.who)o=people.has(n.who)&&{type:"file",file:people.get(n.who)};else if(n.topic)o={type:"text",text:"# "+n.topic};
  else if(n.kind==="links")o={type:"text",text:n.items.join("\n\n")};
  else if(n.kind==="board"){const l=[];for(const m of n.items)l.push(await bin(m,"Moodboard"));o={type:"text",text:l.filter(Boolean).map(x=>`![[${x}]]`).join("\n")}}
  else{o={type:"text",text:n.text||""};if(n.text?.trim()){const path=free(`${dir}/Notes`,fileName(n.text.split("\n")[0],50)||"Note","md");text(path,n.text+"\n");made.set(path,{n:n.id})}}
  if(o){nodes.push({...at,...o});have.add(n.id)}}
 if(nodes.length)text(free(dir,"Canvas","canvas"),JSON.stringify({nodes,edges:d.links.filter(l=>have.has(l[0])&&have.has(l[1])).map((l,i)=>({id:"e"+i,fromNode:String(l[0]),fromSide:"right",toNode:String(l[1]),toSide:"left",...(l[2]?.label?{label:l[2].label}:{})}))},null,1));
 return{files:out,media,made};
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
// What somebody changed by hand in the folder, for example in Obsidian, is taken in on a click: the details at the top of a post or a
// person, the text, and notes. Each file is compared with what was written there, so only what was really changed counts.
function readHead(t){
 const m=/^---\n([\s\S]*?)\n---\n*/.exec(t),h={};if(!m)return{h,body:t};let list=null;
 const bit=s=>{s=s.trim();if(/^".*"$/.test(s))try{return JSON.parse(s)}catch(e){}return/^'.*'$/.test(s)?s.slice(1,-1).replace(/''/g,"'"):s};
 for(const l of m[1].split("\n")){const i=/^\s*-\s+(.*)$/.exec(l),k=/^([\w-]+):\s*(.*)$/.exec(l);if(i&&list)h[list].push(bit(i[1]));else if(k){list=null;if(/^\[.*\]$/.test(k[2]))h[k[1]]=k[2].slice(1,-1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g)?.map(bit).filter(Boolean)||[];else if(k[2]==="")(h[k[1]]=[],list=k[1]);else h[k[1]]=bit(k[2])}}
 for(const k in h)if(k!=="tags"&&Array.isArray(h[k]))h[k]=h[k].join(", ");return{h,body:t.slice(m[0].length)};
}
// {set: what is new, odd: something was changed that has no place in the app}
function readEdit(was,now,o){
 if(o.n)return{set:{text:now.trimEnd()}};const a=readHead(was),b=readHead(now),post=!!o.p,x=post?postOf(o.p):profOf(o.w),set={};let odd=false;
 const sure=v=>v===""?"":Object.keys(TRUST).find(k=>fold(TRUST[k])===fold(v)),day=v=>v===""||dayNo(v)!==null?v:undefined,near=(l,v)=>v===""?"":l.find(y=>fold(y)===fold(v)),any=v=>v.slice(0,300);
 const F=post?{title:["title",any],topic:["topic",v=>v.trim().replace(/\s+/g," ").slice(0,120)],date:["date",day],time:["time",v=>/^(\d\d:\d\d)?$/.test(v)?v:undefined],link:["link",v=>v===""||safeUrl(v)?v:undefined],place:["area",v=>near(DISTRICTS.map(d=>d[0]),v)],why:["why",any],sure:["trust",sure]}:{name:["name",v=>v.trim().slice(0,200)||undefined],work:["field",any],country:["country",v=>near(COUNTRIES,v)],date:["date",day],sure:["trust",sure]};
 for(const[k,[to,fix]]of Object.entries(F)){const v=String(b.h[k]??"");if(v===String(a.h[k]??""))continue;const y=fix(v);if(y===undefined)odd=true;else set[to]=y}
 if(post){const A=[].concat(a.h.tags||[]),B=[].concat(b.h.tags||[]).map(t=>String(t).replace(/^#/,"")),gone=A.filter(t=>!B.includes(t)),more=B.filter(t=>!A.includes(t)&&t!==tagOf(set.topic??x.topic));if(gone.length||more.length)set.tags=cleanLabels([...(x.tags||[]).filter(t=>!gone.includes(tagOf(t))),...more.map(t=>t.replace(/-/g," "))])}
 // The heading, then the text between what the app put before and after it.
 const cut=t=>{const m=/^# ([^\n]*)\n+/.exec(t);return m?[m[1].trim(),t.slice(m[0].length)]:["",t]},title=post?x.title:x.name,[ta,oa]=title?cut(a.body):["",a.body],[tb,ob]=title?cut(b.body):["",b.body],key=post?"title":"name";if(title&&tb!==ta){if(tb&&set[key]===undefined)set[key]=tb;else if(!tb)odd=true}
 if(oa.trim()!==ob.trim()){const val=post?x.text:x.bio,pic=post?"":/^!\[[^\n]*\n\n/.exec(oa)?.[0]||"",end=oa.slice(pic.length+(val?val.length+2:0)).trimEnd(),n=ob.trimEnd();if(n.startsWith(pic)&&n.endsWith(end)&&n.length>=pic.length+end.length)set[post?"text":"bio"]=n.slice(pic.length,n.length-end.length).trim();else odd=true}
 return{set,odd};
}
async function foldEdits(){
 if(!plainFold()||foldState!=="on")return;await syncFolder();while(foldBusy)await new Promise(r=>setTimeout(r,60));if(foldState!=="on")return toast("The folder could not be written");
 const root=fold1.dir,k=caseKey(),l=[],fresh=[],listed=caseFile(k)+".files.json";let odd=0,again=false,gone=[],sig={},all=0;working("Reading the folder…");
 try{
  const dir=(await jsonAt(root,SYS+"/index.json"))?.cases[k]?.dir,home1=dir&&await kidOf(root,dir);sig=await jsonAt(root,listed)||{};if(home1){
   const{files,made}=await layCase(db,dir,new Set),there=new Set,byId=new Map;let own=false;
   const list=async(d,pre)=>{for await(const[n,h]of d.entries())if(h.kind==="directory")await list(h,pre+n+"/");else if(/\.md$/i.test(n))there.add(pre+n)};await list(home1,dir+"/");
   const take=async(p,was,o,more)=>{const f=await fileAt(root,p);if(!f)return;const raw=await f.text();if(p===was&&mark(raw)===sig[p])return;const r=readEdit(files.get(was).text,raw.replace(/\r\n?/g,"\n"),o);more?.(r);if(r.odd)odd++;if(Object.keys(r.set).length)l.push([o,r.set]);if(!r.odd){sig[p]=mark(raw);own=true}};
   for(const[p,o]of made)if(sig[p]){all++;if(o.p||o.w)byId.set(o.p||o.w,p);if(there.has(p))await take(p,p,o);else gone.push(p)}
   for(const p of there){
    if(made.has(p)||sig[p]||/ \(your copy( \d+)?\)\.md$/i.test(p))continue;const f=await fileAt(root,p);if(!f||f.size>5e5)continue;const raw=await f.text(),t=raw.replace(/\r\n?/g,"\n"),seg=p.slice(dir.length+1).split("/"),was=byId.get(+readHead(t).h.dossier);
    // The same post or person under another name or in another folder. The folder of a post is its topic.
    if(was){if(there.has(was)||!gone.includes(was))continue;gone=gone.filter(x=>x!==was);again=true;const o=made.get(was);await take(p,was,o,r=>{if(o.p&&seg[0]==="Posts"&&seg.length>2&&r.set.topic===undefined&&seg[1]!==was.split("/")[2])r.set.topic=seg[1]==="No topic"?"":topics().find(t=>fileName(t,50)===seg[1])||seg[1]});delete sig[was];own=true;continue}
    // Written there by hand: a person in the folder of the people, a note anywhere else.
    if(!t.trim())continue;const name=seg.at(-1).slice(0,-3).trim(),bare1=/^untitled( \d+)?$/i.test(name);
    if(seg[0]==="People"){const h=readHead(t);fresh.push({who:String(h.h.name||name).slice(0,200),bio:h.body.replace(/^# [^\n]*\n+/,"").trim()})}
    else fresh.push({text:(bare1||fold(t.replace(/^[#\s]+/,"")).startsWith(fold(name))?t:name+"\n\n"+t).trimEnd()});sig[p]=mark(raw);own=true;
   }
   if(own||again)await putAt(root,listed,jsonPart(0,sig).blob)}
 }catch(e){console.warn("Reading the folder",e);worked();return toast("The folder could not be read")}
 worked();const back=async()=>{if(fold1?.sync?.[k]){fold1.sync[k].mark="";await putFold()}await syncFolder(true)};
 const left=odd?` ${plural(odd,"file")} ${l.length+fresh.length?"also ":""}${odd>1?"have":"has"} changes that have no place here. A copy stays in the folder.`:"",n=l.length+fresh.length;
 if(n){change(()=>{
   for(const[o,s]of l){const x=o.p?postOf(o.p):o.w?profOf(o.w):nodeOf(o.n);if(!x)continue;if(o.p&&["text","title","link","date"].some(k=>k in s&&s[k]!==x[k]))x.old=[...(x.old||[]),{at:Date.now(),text:x.text,title:x.title,link:x.link,date:x.date}].slice(-30);Object.assign(x,s)}
   for(const f of fresh)if(f.who)db.profiles.push({id:uid(),name:f.who,type:"person",trust:"",source:"",why:"",time:"",date:"",color:"",who:0,field:"",country:"",bio:f.bio,avatar:null,accounts:[]});else place({text:f.text});
  });if(fresh.length)sel=null;toast(`${plural(n,"file")} taken in.${left}`,["Undo",undo])}
 else if(!gone.length&&!again)toast(odd?left.trim():"Nothing was changed in the folder");
 else if(!gone.length)toast("The app names these files itself, so the old names are back");
 if(again)await back();
 if(gone.length)foldGone(gone,k,listed,all,back);
}
// Files that were deleted there. Nothing is deleted here without an answer, and never when all of them are missing at once.
function foldGone(gone,k,listed,all,back){
 const root=fold1.dir,name=p=>p.split("/").at(-1).slice(0,-3),whole=gone.length===all&&all>1,put1=async()=>{const sig=await jsonAt(root,listed)||{};for(const p of gone)delete sig[p];await putAt(root,listed,jsonPart(0,sig).blob);await back();toast("The files are back in the folder")};
 openDialog(`<h2>${plural(gone.length,"file")} ${gone.length>1?"are":"is"} no longer in the folder</h2><p>${whole?"Everything is missing there, so nothing is deleted here.":"Was that on purpose? You can undo this until you close the page."}</p><ul class="gonel">${gone.slice(0,6).map(p=>`<li dir="auto">${esc(name(p))}</li>`).join("")}${gone.length>6?`<li>${tx(`and ${gone.length-6} more`,`আরও ${gone.length-6}টি`)}</li>`:""}</ul><footer><button type="button" class="soft gonb">Put the files back</button>${whole?"":'<button class="solid">Delete here too</button>'}</footer>`,()=>{if(whole)return;setTimeout(async()=>{
  const{made}=await layCase(db,(await jsonAt(root,SYS+"/index.json")).cases[k].dir,new Set),o=gone.map(p=>made.get(p)).filter(Boolean),P=new Set(o.map(x=>x.p).filter(Boolean)),N=new Set(o.map(x=>x.n).filter(Boolean)),W=new Set(o.map(x=>x.w).filter(Boolean).filter(id=>!db.posts.some(q=>q.profile===id&&!P.has(q.id)))),n=P.size+N.size+W.size;
  if(n){change(()=>{without(db.notes.filter(x=>P.has(x.pid)||N.has(x.id)||W.has(x.who)));db.posts=db.posts.filter(q=>!P.has(q.id));dropRefs([...P]);db.profiles=db.profiles.filter(w=>!W.has(w.id))});toast(n<o.length?"Deleted. People who still have posts were kept.":`${n} deleted`,["Undo",undo])}else{toast("People who still have posts were kept.")}
 })});
 dlg.querySelector(".gonb").onclick=()=>{dlg.close();put1().catch(e=>{console.warn(e);toast("The folder could not be written")})};
}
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
