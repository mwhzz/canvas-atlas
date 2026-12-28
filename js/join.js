// Joining the work of several people. Each works alone, without internet, and brings a backup. Here all of them become one case.
// Nothing is lost on the way: the same post is joined into one, and where two people wrote different things, ours stays and theirs is listed.
const thisDevice=()=>{try{let d=localStorage.getItem("canvasAtlasDevice");if(!d)localStorage.setItem("canvasAtlasDevice",d=newRoot());return d}catch(e){return""}};
// ids: what an item from another computer is called here, when its own number was taken. people: who a computer belongs to. roots: whose work is in here already. diffs: where two people differ.
function cleanJoins(j){
 const O=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:{},S=x=>typeof x==="string"?x:"";j=O(j);
 return{ids:Object.fromEntries(Object.entries(O(j.ids)).filter(([,v])=>+v).map(([k,v])=>[k,+v])),people:Object.fromEntries(Object.entries(O(j.people)).filter(([,v])=>typeof v==="string")),
  roots:(Array.isArray(j.roots)?j.roots:[]).filter(x=>S(x)),diffs:(Array.isArray(j.diffs)?j.diffs:[]).filter(x=>x&&typeof x==="object"&&S(x.k)&&S(x.f)).map(x=>({k:x.k,id:x.k==="link"?S(x.id):+x.id||0,f:x.f,v:typeof x.v==="number"?x.v:S(x.v),who:S(x.who),done:!!x.done}))};
}
const lettersOf=s=>fold(String(s||"")).replace(/[^\p{L}\p{M}\p{N}]+/gu,"");
// Two texts are kin when at least a third of the shorter one's words are in the other.
function kin(a,b){if(lettersOf(a)===lettersOf(b))return true;const w=s=>new Set(fold(String(s||"")).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean));let x=w(a),y=w(b);if(x.size>y.size)[x,y]=[y,x];if(!x.size)return false;let n=0;x.forEach(v=>{if(y.has(v))n++});return n/x.size>=.34}
async function alike(a,b){
 if(a.size!==b.size)return false;for(let i=0;i<a.size;i+=4194304){const[x,y]=await Promise.all([a,b].map(async f=>new Uint8Array(await f.slice(i,i+4194304).arrayBuffer())));for(let j=0;j<x.length;j++)if(x[j]!==y[j])return false}return true;
}
// Gives every picture and file of a backup a place here. A number that already belongs to another picture is never written over.
async function mediaDesk(get,ids={},dev=""){
 const have=new Set(await idb("media","readonly",o=>o.getAllKeys())),done=new Map,desk={lost:0,async bring(id){
  if(done.has(id))return done.get(id);const b=await get(id).catch(e=>{if(/^(OperationError|NotReadableError)$/.test(e?.name))throw e;return null}),k="m|"+dev+"|"+id,here=await mediaGet(id).catch(()=>null),own=!!here||have.has(id)||urls.has(id);let to=0;
  if(b){for(const i of[id,dev&&ids[k]]){if(!i)continue;const x=i===id?here:await mediaGet(i).catch(()=>null);if(x&&await alike(x,b)){to=i;break}}}else desk.lost++;
  if(!to){to=id;if(own||id>Date.now()+DAY){do to=uid();while(have.has(to)||urls.has(to));if(dev)ids[k]=to}if(b){await mediaSet(to,b);have.add(to)}}
  done.set(id,to);return to}};return desk;
}
// For a backup that opens as a case of its own.
async function settleMedia(d,get,research){
 const desk=await mediaDesk(get);for(const p of d.posts){const f=new Map;for(const x of p.files){const i=x.id;x.id=await desk.bring(i);f.set(i,x.id)}for(const m of[...p.media,...p.comments.flatMap(c=>c.media||[])]){m.id=await desk.bring(m.id);if(f.has(m.f))m.f=f.get(m.f)}}
 for(const m of[...mediaRefs({posts:[],profiles:d.profiles,notes:d.notes}),...fileRefs(research)])m.id=await desk.bring(m.id);return desk.lost;
}
const JOIN_LISTS=[// [list in the case, texts that must match for it to be the same one, fields that can differ, numbers that point elsewhere]
 ["plan",["text"],["text","who","due","note","why","by"]],["claims",["text"],["text","by","q","verdict","note"]],
 ["tasks",["text","kind","who","place"],["text","kind","who","place","due","note"]],["judg",["text"],["text","odds","conf","why","change","date"]],["signs",["text"],["text","means","date"]],
 ["sends",["to","how","date","time"],["to","how","date","time"]],["acts",["text","who"],["text","who","due","result"]],["feed",["by","text","date"],["by","ok","text","date"]],
 ["hand",["date","time","from","note"],["to","note"]],["readers",["name","role"],["name","role","level"]]];
const FURTHER=["todo","plan","quiet","wait","draft","doing","out","watch","sent","check","none","stop","back","seen","read","done","ready"];
const listOf=(a,k)=>k==="plan"||k==="claims"?a[k]:a.cycle[k]||[];
function joinItem(a,k,id){
 if(k==="case")return a;if(k==="post")return a.posts.find(x=>x.id===id);if(k==="profile")return a.profiles.find(x=>x.id===id);if(k==="note")return a.notes.find(x=>x.id===id);
 if(k==="comment"){for(const p of a.posts)for(const c of p.comments)if(c.id===id)return c;return}
 if(k==="link"){const l=a.links.find(l=>l[0]+","+l[1]===id);return l&&(l[2]||(l[2]={label:"",trust:"",why:""}))}return listOf(a,k).find(x=>x.id===id);
}
const getField=(x,f)=>f==="pos"?(x.lat==null?"":x.lat+", "+x.lon):f.startsWith("side:")?x.refs.find(r=>r.id===+f.slice(5))?.side||"":x[f]??"";
function setField(x,f,v){if(f==="pos"){const[a,b]=String(v).split(",").map(Number);if(v){x.lat=a;x.lon=b}else{delete x.lat;delete x.lon}}else if(f.startsWith("side:")){const r=x.refs.find(r=>r.id===+f.slice(5));if(r)r.side=v}else x[f]=v}
const upLoops=(l,id,up)=>{const by=new Map(l.map(p=>[p.id,p.who])),seen=new Set;for(let i=up;i;i=by.get(i)){if(i===id||seen.has(i))return true;seen.add(i)}return false};

// Joins one person's work (d) into a. src: {dev, who, get(id)}. a is a copy, so nothing here changes until all of it worked.
async function joinOne(a,d,src){
 const J=a.joins=cleanJoins(a.joins),me=thisDevice(),said={who:src.who,posts:0,same:0,comments:0,files:0,cards:0,profiles:0,other:0,diffs:0,lost:0};
 const cyc=a.cycle,CY=["tasks","judg","signs","papers","sends","acts","feed","hand","readers"],used=new Set([...a.posts,...a.profiles,...a.notes,...a.plan,...a.claims,...CY.flatMap(k=>cyc[k]),...a.posts.flatMap(p=>p.comments)].map(x=>x.id));
 const newId=(k,id)=>{let to=id;if(!id||used.has(id)||id>Date.now()+DAY){do to=uid();while(used.has(to));if(src.dev&&id)J.ids[k+"|"+src.dev+"|"+id]=to}used.add(to);return to};
 // Their backup may hold our own items under new numbers, from when they joined our work.
 const back=new Map,theirs=cleanJoins(d.joins);for(const[k,v]of Object.entries(theirs.ids)){const[x,dev,id]=k.split("|"),i=J.ids[k]||(dev===me?+id:0);if(me&&i)back.set(x+"|"+v,i)}
 // Equal numbers only mean the same thing when both cases share a beginning. Otherwise it is chance.
 const roots=new Set([a.root,...J.roots]),shared=[d.root,...theirs.roots].some(r=>roots.has(r));
 const known=(k,id)=>[src.dev&&J.ids[k+"|"+src.dev+"|"+id],back.get(k+"|"+id)].filter(Boolean);
 const diff=(k,id,f,v)=>{if(J.diffs.some(x=>x.k===k&&x.id===id&&x.f===f&&x.v===v))return;J.diffs.push({k,id,f,v,who:src.who,done:false});said.diffs++};
 const near=(x,y)=>x===y||typeof x==="string"&&typeof y==="string"&&x.trim()===y.trim();
 // An empty field takes what the other wrote. Two different answers are both kept.
 const field=(k,x,y,f,id=x.id)=>{const v=getField(x,f),w=getField(y,f);if(w===""||near(v,w))return;if(v==="")setField(x,f,w);else diff(k,id,f,w)};
 const desk=await mediaDesk(src.get,J.ids,src.dev);
 // First by number, then by what it says. Two items of the same person are never joined with each other.
 const pair=(k,mine,theirs,isKin,find)=>{const by=new Map(mine.map(x=>[x.id,x])),to=new Map,taken=new Set,put=(y,x)=>{to.set(y,x);taken.add(x);if(src.dev){const i=k+"|"+src.dev+"|"+y.id;if(x.id!==y.id)J.ids[i]=x.id;else delete J.ids[i]}};
  for(const y of theirs)for(const i of known(k,y.id)){const x=by.get(i);if(x&&!taken.has(x)){put(y,x);break}}
  if(shared)for(const y of theirs){const x=!to.has(y)&&by.get(y.id);if(x&&!taken.has(x)&&isKin(x,y))put(y,x)}
  for(const y of theirs)if(!to.has(y)){const x=find(y,x=>!taken.has(x));if(x)put(y,x)}return to};
 const table=(l,keys)=>{const m=new Map;for(const x of l)for(const k of keys(x)){const g=m.get(k);g?g.push(x):m.set(k,[x])}return(y,free,fits=()=>true)=>{for(const k of keys(y)){const x=m.get(k)?.find(x=>free(x)&&fits(x,y));if(x)return x}}};
 // The same picture: the same bytes, or the same look at the same size.
 const sameBytes=async(x,y)=>{const[p,q]=await Promise.all([mediaGet(x.id).catch(()=>null),src.get(y.id).catch(()=>null)]);return p&&q?alike(p,q):!q&&x.id===y.id};
 const joinPics=async(mine,theirs,fm)=>{let n=0;const taken=new Set;for(const y of theirs){let hit=null;for(const x of mine)if(!taken.has(x)&&(x.p&&x.p===y.p&&x.w===y.w&&x.h===y.h||await sameBytes(x,y))){hit=x;break}
   if(hit){taken.add(hit);if(!hit.f&&fm?.get(y.f))hit.f=fm.get(y.f);continue}const m={...y,id:await desk.bring(y.id)};if(fm?.has(y.f))m.f=fm.get(y.f);mine.push(m);taken.add(m);n++}return n};
 const nos=new Set(a.posts.flatMap(p=>p.files).map(f=>f.no).filter(Boolean));
 const takeFile=async y=>{const f={...y,id:await desk.bring(y.id)};if(f.no){if(nos.has(f.no)){const step={at:Date.now(),act:"Number changed",who:src.who,note:"It was "+exNo(f)};f.no=a.lastNo=Math.max(a.lastNo,...nos)+1;f.log=[...(f.log||[]),await addStep(f,step)]}nos.add(f.no);a.lastNo=Math.max(a.lastNo,f.no)}return f};

 // Profiles
 const Pm=new Map,acc=w=>w.accounts.flatMap(x=>[x.handle&&x.platform+"@"+fold(x.handle),x.url&&"u"+sameLink(cleanUrl(x.url))].filter(Boolean)),
  clash=(x,y)=>x.accounts.some(p=>p.handle&&y.accounts.some(q=>q.platform===p.platform&&q.handle))&&!acc(x).some(k=>acc(y).includes(k)),far=(x,y)=>x.lat!=null&&y.lat!=null&&Math.hypot(x.lat-y.lat,x.lon-y.lon)>.02;
 const byAcc=table(a.profiles,acc),byName=table(a.profiles,w=>w.name.trim()?[w.type+"|"+fold(w.name.trim())]:[]);
 const PP=pair("w",a.profiles,d.profiles,(x,y)=>kin(x.name,y.name)||acc(x).some(k=>acc(y).includes(k)),(y,free)=>byAcc(y,free)||byName(y,free,(x,y)=>!clash(x,y)&&!far(x,y)));
 for(const y of d.profiles){let x=PP.get(y);
  if(!x){x={...y,id:newId("w",y.id),who:0,avatar:y.avatar&&{...y.avatar,id:await desk.bring(y.avatar.id)}};a.profiles.push(x);said.profiles++}
  else{for(const f of["name","type","trust","source","why","date","time","field","country","bio","pos"])field("profile",x,y,f);if(!x.color)x.color=y.color;if(!x.r&&y.r)x.r=y.r;if(!x.avatar&&y.avatar)x.avatar={...y.avatar,id:await desk.bring(y.avatar.id)};
   for(const q of y.accounts){const o=x.accounts.find(p=>p.platform===q.platform&&(fold(p.handle)===fold(q.handle)||p.url&&q.url&&sameLink(cleanUrl(p.url))===sameLink(cleanUrl(q.url))));if(o){if(!o.handle)o.handle=q.handle;if(!o.url)o.url=q.url;o.followers=Math.max(o.followers||0,q.followers||0)}else x.accounts.push({...q})}}
  Pm.set(y.id,x.id);PP.set(y,x)}
 for(const y of d.profiles){const x=PP.get(y),up=Pm.get(y.who)||0;if(!up||up===x.who)continue;if(x.who)diff("profile",x.id,"who",up);else if(!upLoops(a.profiles,x.id,up))x.who=up}

 // Posts
 const M=new Map,theirName=(l=>p=>l.get(p.profile)||"")(new Map(d.profiles.map(p=>[p.id,p.name]))),ourName=(l=>p=>l.get(p.profile)||"")(new Map(a.profiles.map(p=>[p.id,p.name])));
 const lk=p=>p.link?sameLink(cleanUrl(p.link)):"",wordsIn=p=>[p.title,p.text].filter(Boolean).join("\n"),kinPost=(x,y)=>{if(lk(x)&&lk(x)===lk(y)||x.saved&&x.saved===y.saved)return true;const p=wordsIn(x),q=wordsIn(y);return p&&q?kin(p,q)||x.old.some(o=>kin(wordsIn(o),q))||y.old.some(o=>kin(wordsIn(o),p)):lettersOf(ourName(x))===lettersOf(theirName(y))};
 const byLink=table(a.posts,p=>lk(p)?[lk(p)]:[]),saysOf=n=>p=>{const t=lettersOf(wordsIn(p));return t.length>20||t&&p.date?[p.platform+"|"+lettersOf(n(p))+"|"+t]:[]},mineSays=new Map;for(const p of a.posts)for(const k of saysOf(ourName)(p)){const g=mineSays.get(k);g?g.push(p):mineSays.set(k,[p])}
 const Q=pair("p",a.posts,d.posts,kinPost,(y,free)=>byLink(y,free,(x,y)=>!wordsIn(x)||!wordsIn(y)||kin(wordsIn(x),wordsIn(y)))||saysOf(theirName)(y).flatMap(k=>mineSays.get(k)||[]).find(x=>free(x)&&(!lk(x)||!lk(y))&&(!x.date||!y.date||x.date===y.date)));
 const TX=["text","title","link","date"],cut=s=>lettersOf(String(s).replace(/(\.\.\.|…)?\s*(see more|আরও দেখুন|আরো দেখুন)?\s*$/i,""));
 for(const y of d.posts){let x=Q.get(y);
  if(!x){const fm=new Map,files=[];for(const f of y.files){const g=await takeFile(f);fm.set(f.id,g.id);files.push(g)}
   const pics=async l=>{const out=[];for(const m of l)out.push({...m,id:await desk.bring(m.id),...(fm.has(m.f)?{f:fm.get(m.f)}:{})});return out};
   x={...y,id:newId("p",y.id),profile:Pm.get(y.profile)||y.profile,by:y.by||src.who,files,media:await pics(y.media),comments:[]};for(const c of y.comments)x.comments.push({...c,id:newId("c",c.id),...(c.media?{media:await pics(c.media)}:{})});
   a.posts.push(x);M.set(y.id,x.id);said.posts++;continue}
  M.set(y.id,x.id);said.same++;
  // Text that one of them changed later: the later one stays on top, the earlier one stays in its history.
  const was={at:Date.now(),text:x.text,title:x.title,link:x.link,date:x.date};let moved=false;
  for(const f of TX){const v=x[f],w=y[f];if(!w||near(v,w))continue;if(!v){x[f]=w;continue}if(f==="link"&&lk(x)===lk(y))continue;if(x.old.some(o=>near(o[f],w)))continue;
   if(y.old.some(o=>near(o[f],v))||f==="text"&&cut(v).length>20&&lettersOf(w).startsWith(cut(v))){x[f]=w;moved=true}else if(!(f==="text"&&cut(w).length>20&&lettersOf(v).startsWith(cut(w))))diff("post",x.id,f,w)}
  const ok=o=>[o.text,o.title,o.link,o.date].join("\n"),seen=new Set([...x.old.map(ok),ok(x)]),more=[...y.old,...(moved?[was]:[])].filter(o=>!seen.has(ok(o))&&seen.add(ok(o)));if(more.length){const l=[...x.old,...more].sort((p,q)=>p.at-q.at);x.old=l.length>30?[l[0],...l.slice(-29)]:l}
  for(const f of["topic","area","trust","source","why","time","pos"])if(f!=="topic"||fold(x.topic)!==fold(y.topic))field("post",x,y,f);
  if(y.tags?.length)x.tags=cleanLabels([...(x.tags||[]),...y.tags]);
  const w=Pm.get(y.profile);if(w&&w!==x.profile)diff("post",x.id,"profile",w);
  for(const f of["like","com","share","views"])x[f]=Math.max(x[f]||0,y[f]||0);
  const fm=new Map,held=new Set;for(const f of y.files){let g=null;for(const h of x.files)if(!held.has(h)&&h.size===f.size&&(h.sha&&f.sha?h.sha===f.sha:await sameBytes(h,f))){g=h;break}
   if(g){const sk=l=>[l.at,l.act,l.who,l.note].join("|"),got=new Set((g.log||[]).map(sk));for(const{h,...l}of f.log||[])if(!got.has(sk({...l}))&&l.act!=="Number changed")(g.log||=[]).push(await addStep(g,l));if(!g.no&&f.no&&!nos.has(f.no)){g.no=f.no;nos.add(f.no);a.lastNo=Math.max(a.lastNo,f.no)}if(!g.from)g.from=f.from}
   else{g=await takeFile(f);x.files.push(g);said.files++}held.add(g);fm.set(f.id,g.id)}
  said.files+=await joinPics(x.media,y.media,fm);
  // Comments: by the number the site gave them, else by who said what.
  const say=c=>lettersOf(c.name)+"|"+(lettersOf(c.text)||c.text.trim()),pk=new Map(x.comments.filter(c=>c.pk).map(c=>[c.pk,c])),by=new Map,busy=new Set;for(const c of x.comments){const k=say(c);by.has(k)?by.get(k).push(c):by.set(k,[c])}
  for(const c of y.comments){const e=c.pk&&pk.get(c.pk)||(by.get(say(c))||[]).find(o=>!busy.has(o)&&!(o.pk&&c.pk))||shared&&x.comments.find(o=>o.id===c.id&&!busy.has(o)&&!(o.pk&&c.pk)&&kin(o.text,c.text));
   if(e){busy.add(e);if(!near(e.text,c.text)&&lettersOf(e.text)!==lettersOf(c.text))field("comment",e,c,"text");e.like=Math.max(e.like||0,c.like||0);for(const f of["pk","re","rn"])if(!e[f]&&c[f])e[f]=c[f];if(c.media?.length)said.files+=await joinPics(e.media||=[],c.media)}
   else{const n={...c,id:newId("c",c.id)};if(c.media){n.media=[];await joinPics(n.media,c.media)}x.comments.push(n);busy.add(n);said.comments++}}
 }

 // Questions, claims and the work of every desk
 const refs=l=>(l||[]).map(r=>typeof r==="object"?{...r,id:M.get(r.id)}:M.get(r)).filter(r=>typeof r==="object"?r.id:r),maps={},dc=d.cycle;
 const link=(k,y)=>{const o={...y};if("refs"in o)o.refs=refs(o.refs);if("q"in o&&k!=="claims"&&!Array.isArray(o.q))o.q=maps.plan.get(o.q)||0;if("p"in o)o.p=maps.papers.get(o.p)||0;return o};
 const joinList=([k,key,fields])=>{const mine=listOf(a,k),theirs=listOf(d,k).map(y=>({y,o:link(k,y)})),of=new Map(theirs.map(t=>[t.y,t.o])),sig=x=>[...key.map(f=>lettersOf(x[f])),k==="sends"||k==="feed"||k==="acts"?x.p:""].join("|"),find=table(mine,x=>[sig(x)]),m=maps[k]=new Map;
  const P=pair(k,mine,theirs.map(t=>t.y),(x,y)=>kin(key.map(f=>x[f]).join(" "),key.map(f=>y[f]).join(" ")),(y,free)=>{const o=of.get(y);return key.some(f=>lettersOf(o[f]))?find(o,free):null});
  for(const{y,o}of theirs){const x=P.get(y);if(!x){o.id=newId(k,y.id);mine.push(o);m.set(y.id,o.id);said.other++;continue}
   m.set(y.id,x.id);for(const f of fields)field(k,x,o,f);if(x.state&&FURTHER.indexOf(o.state)>FURTHER.indexOf(x.state))x.state=o.state;if(o.top)x.top=true;if(o.seen)x.seen=true;for(const f of["q","p"])if(k!=="claims"&&!x[f]&&o[f])x[f]=o[f];
   for(const r of o.refs||[]){if(typeof r==="object"){const e=x.refs.find(z=>z.id===r.id);if(!e)x.refs.push(r);else if(e.side!==r.side)diff(k,x.id,"side:"+r.id,r.side)}else if(!x.refs.includes(r))x.refs.push(r)}
   for(const s of o.assume||[])if(!x.assume.some(z=>near(z,s)))x.assume.push(s)}};
 const L=k=>JOIN_LISTS.find(l=>l[0]===k);["plan","claims","tasks","judg","signs"].forEach(k=>joinList(L(k)));
 // The numbers inside a paper belong to its own evidence, so two versions of a paper stay two papers.
 maps.papers=new Map;for(const y of dc.papers){const o={...y,refs:y.refs.map(r=>M.get(r)),q:y.q.map(i=>maps.plan.get(i)).filter(Boolean),judg:y.judg.map(i=>maps.judg.get(i)).filter(Boolean)},same=x=>JSON.stringify({...x,id:0}),x=cyc.papers.find(x=>same(x)===same(o));if(x)maps.papers.set(y.id,x.id);else{o.id=newId("papers",y.id);cyc.papers.push(o);maps.papers.set(y.id,o.id);said.other++}}
 ["sends","acts","feed","hand","readers"].forEach(k=>joinList(L(k)));
 for(const i of refs(dc.done))if(!cyc.done.includes(i)&&!cyc.drop.includes(i))cyc.done.push(i);for(const i of refs(dc.drop))if(!cyc.done.includes(i)&&!cyc.drop.includes(i))cyc.drop.push(i);
 for(const t of dc.trans){const id=M.get(t.id),x=cyc.trans.find(x=>x.id===id);if(x)field("trans",x,t,"text");else if(id)cyc.trans.push({...t,id})}
 for(const k of dc.masks){const id=Pm.get(k.id),x=cyc.masks.find(x=>x.id===id);if(x)field("masks",x,k,"name");else if(id)cyc.masks.push({...k,id})}
 for(const[k,v]of Object.entries(dc.checks))if(!cyc.checks[k]||v>cyc.checks[k])cyc.checks[k]=v;

 // Canvas: a post, a profile and a topic have one card. The new cards keep their own order and stand beside ours.
 const C=new Map,fresh=[],cardKey=n=>n.pid?"p"+n.pid:n.who?"w"+n.who:n.topic?"t"+fold(n.topic):n.kind==="links"?"l"+[...n.items].sort().join():n.text!==undefined&&n.text.trim()?"x"+n.text.trim():"",theirCard=n=>({...n,...(n.pid?{pid:M.get(n.pid)}:n.who?{who:Pm.get(n.who)}:{})}),cards=new Map(d.notes.map(n=>[n,theirCard(n)])),findCard=table(a.notes,n=>cardKey(n)?[cardKey(n)]:[]),sort=n=>n.pid?"p":n.who?"w":n.topic?"t":n.kind||"x";
 const N=pair("n",a.notes,d.notes,(x,y)=>{const o=cards.get(y);return sort(x)===sort(o)&&(x.pid||x.who||x.topic?cardKey(x)===cardKey(o):x.kind?x.kind==="board"||x.items.some(i=>o.items.includes(i))||!x.items.length:!x.text||kin(x.text,o.text))},(y,free)=>findCard(cards.get(y),free));
 for(const y of d.notes){const o=cards.get(y);let x=N.get(y);
  if(!x&&y.kind==="board"&&y.items.length)for(const b of a.notes){if(b.kind!=="board"||b.items.length!==y.items.length||fresh.includes(b))continue;let all=true;for(let i=0;i<y.items.length&&all;i++)all=await sameBytes(b.items[i],y.items[i]);if(all){x=b;break}}
  if(x){if(y.kind==="links")x.items.push(...y.items.filter(i=>!x.items.includes(i)));else if(y.kind==="board")said.files+=await joinPics(x.items,y.items);else if("text"in x)field("note",x,o,"text")}
  else{x={...o,id:newId("n",y.id)};if(y.kind==="board"){x.items=[];await joinPics(x.items,y.items)}fresh.push(x)}C.set(y.id,x.id)}
 if(fresh.length){const H=560,W=330,hit=a.notes.some(n=>fresh.some(f=>n.x<f.x+W&&f.x<n.x+W&&n.y<f.y+H&&f.y<n.y+H));if(hit&&a.notes.length){const dx=Math.round(a.notes.reduce((m,n)=>Math.max(m,n.x),-1e9)+W+140-fresh.reduce((m,n)=>Math.min(m,n.x),1e9)),dy=Math.round(a.notes.reduce((m,n)=>Math.min(m,n.y),1e9)-fresh.reduce((m,n)=>Math.min(m,n.y),1e9));fresh.forEach(n=>{n.x+=dx;n.y+=dy})}a.notes.push(...fresh);said.cards+=fresh.length}
 const ties=new Map(a.links.map(l=>[l[0]+","+l[1],l]));for(const[p,q,x]of d.links){const i=C.get(p),j=C.get(q);if(!i||!j||i===j)continue;const e=ties.get(i+","+j)||ties.get(j+","+i);if(!e){const l=[i,j,...(x?[{...x}]:[])];a.links.push(l);ties.set(i+","+j,l)}else if(x){if(!e[2])e[2]={...x};else for(const f of["label","trust","why"])field("link",e[2],x,f,e[0]+","+e[1])}}

 field("case",a,d,"summary",0);for(const[k,v]of Object.entries(d.report))if(!a.report[k]||Array.isArray(a.report[k])&&!a.report[k].length)a.report[k]=v;
 for(const v of d.ignored){const m=/^picture:([\d-]+)$/.exec(v),t=m?"picture:"+m[1].split("-").map(i=>M.get(+i)).filter(Boolean).sort().join("-"):v;if(!a.ignored.includes(t))a.ignored.push(t)}
 if(src.dev&&src.who&&src.dev!==me)J.people[src.dev]=src.who;for(const[k,v]of Object.entries(cleanJoins(d.joins).people))if(k!==me&&!J.people[k])J.people[k]=v;
 // What they had not decided yet, about items that are here.
 const km={post:M,profile:Pm,note:C,...maps};for(const x of cleanJoins(d.joins).diffs){if(x.done||!km[x.k])continue;const id=km[x.k].get(x.id),it=id&&joinItem(a,x.k,id);let v=x.v;if(x.f==="profile"||x.f==="who"&&x.k==="profile"){v=Pm.get(v);if(!v)continue}if(!it||x.f.startsWith("side:")||near(getField(it,x.f),v))continue;const n=J.diffs.length;diff(x.k,id,x.f,v);if(J.diffs.length>n&&x.who)J.diffs.at(-1).who=x.who}
 J.roots=[...new Set([...J.roots,d.root,...theirs.roots])].filter(r=>r!==a.root);said.lost=desk.lost;return said;
}

// Several people, one after the other. Tried again when something was saved here in the meantime.
async function joinAll(list){
 for(let go=0;go<4;go++){
  const was=JSON.stringify(db),id=caseId;let a=normalize(JSON.parse(was));const said=[];
  for(const x of list)said.push(await joinOne(a,normalize(JSON.parse(x.json)),x));a=normalize(a);
  if(id!==caseId)throw new Error("moved");if(JSON.stringify(db)!==was)continue;
  change(()=>{db=a;sel=null});await flush();await saving;return said;
 }
 throw new Error("busy");
}
const openDiffs=()=>(db.joins?.diffs||[]).filter(x=>{const it=!x.done&&joinItem(db,x.k,x.id);return it&&getField(it,x.f)!==x.v&&!((x.f==="profile"||x.k==="profile"&&x.f==="who")&&!profOf(x.v))});
function joinDone(said,name){
 const n=openDiffs().length,lost=said.reduce((s,x)=>s+x.lost,0);
 openDialog(`<h2>Everything is together</h2><div class="alist jn">${said.map(x=>{const l=[x.posts?plural(x.posts,"new post"):"",x.same?`${x.same} already here`:"",x.comments?plural(x.comments,"new comment"):""].filter(Boolean),any=x.posts+x.comments+x.files+x.cards+x.profiles+x.other;return`<div><b dir="auto">${esc(x.who)}</b><small>${l.join(", ")||(any?"Joined":"")}${any||x.diffs?"":`${l.length?". ":""}Nothing new`}</small></div>`}).join("")}</div>
 ${n?`<p>${plural(n,"answer")} differ. Yours stay until you choose.</p>`:""}${lost?`<p class="mute">${plural(lost,"picture or file")} could not be found in the backups.</p>`:""}<footer><button type="button" class="ghost jun">Undo</button>${n?`<button type="button" class="soft jdf">See differences</button>`:""}<button class="solid">Done</button></footer>`,()=>{});
 dlg.querySelector(".jun").onclick=()=>{dlg.close();undo();toast("Back as it was before")};const b=dlg.querySelector(".jdf");if(b)b.onclick=diffList;
}
const DIFF_NAMES={text:"Text",title:"Title",link:"Link",date:"Date",topic:"Topic",area:"District",trust:"How sure",source:"Source",why:"How you know",time:"Time",pos:"Place",profile:"Posted by",name:"Name",type:"Kind",field:"Field",country:"Country",bio:"About",who:"Belongs to",due:"Due date",note:"Note",verdict:"Verdict",label:"Connection",summary:"Summary",q:"Question",by:"Who"};
function diffWord(x,v){
 if(x.f==="profile"||x.k==="profile"&&x.f==="who")return`<span dir="auto">${esc(profOf(+v)?.name||"")}</span>`;const w=x.f==="trust"?TRUST[v]:x.f==="source"?SOURCE[v]:x.f==="type"?TYPE[v]:x.f==="conf"?CONF[v]:x.f==="odds"?ODDS[+v]?.[0]:x.f==="kind"?SRC_KINDS[v]:x.f==="level"?LEVELS[v]:x.f==="verdict"?VERDICT[v]:x.f.startsWith("side:")?(v==="for"?"Supports it":"Against it"):null;
 return w?`<span>${esc(w)}</span>`:`<span dir="auto">${esc(String(v))}</span>`;
}
function diffTitle(x){const o=joinItem(db,x.k,x.id);return x.k==="case"?db.name:x.k==="post"?[nameOf(o),o.title||o.text].filter(Boolean).join(": "):x.k==="trans"?postOf(x.id)?.title||postOf(x.id)?.text||"":o.name||o.title||o.text||o.label||""}
// One at a time, so it stays easy to read.
function diffList(){
 const l=openDiffs(),x=l[0];if(!x){dlg.close();return toast("Nothing left to choose")}const o=joinItem(db,x.k,x.id),mine=getField(o,x.f);
 openDialog(`<h2>Which one is right?</h2><p dir="auto" class="jt">${esc(diffTitle(x).slice(0,140))}</p><p class="mute">${DIFF_NAMES[x.f]||"Answer"}</p><div class="jd"><button type="button" class="soft" data-pick="0"><small>Here now</small>${diffWord(x,mine)}</button><button type="button" class="soft" data-pick="1"><small dir="auto">${esc(x.who||"")}</small>${diffWord(x,x.v)}</button></div><footer><span class="mute">${plural(l.length,"answer")} left</span>${l.length>1?`<button type="button" class="ghost" data-pick="all">Keep mine for all</button>`:""}<button type="button" class="soft" data-close>Later</button></footer>`,()=>{});
 dlg.querySelector("form").onclick=e=>{const b=e.target.closest("[data-pick]");if(!b)return;const k=b.dataset.pick;
  change(()=>{const D=db.joins.diffs;if(k==="all")return D.forEach(z=>z.done=true);const at=D.find(z=>z.k===x.k&&z.id===x.id&&z.f===x.f&&z.v===x.v&&!z.done),it=joinItem(db,x.k,x.id);at.done=true;if(k!=="1")return;
   if(x.k==="profile"&&x.f==="who"&&upLoops(db.profiles,x.id,x.v))return;if(x.k==="post"&&["text","title","link","date"].includes(x.f))it.old=[...(it.old||[]),{at:Date.now(),text:it.text,title:it.title,link:it.link,date:it.date}].slice(-30);setField(it,x.f,x.v);at.v=mine});
  diffList()};
}

// Choosing backups. One can open as a case of its own; one or more can be joined into the case that is open.
const sayBad=x=>x?.message==="cut"?"This backup is not complete. The file was cut short.":x?.message==="https"?"Open this page over HTTPS to read a locked backup":x?.message==="sign"?boxSay(x):x?.message==="empty"?"There is nothing in this file yet":"This file is not a Dossier backup";
const joinWhy=e=>e?.name==="QuotaExceededError"?"There is not enough room on this computer. Nothing was changed.":"These could not be joined. Nothing was changed.";
async function openBackups(files){
 const got=[],bad=[];let shut=0;for(const f of files)try{if(await isBox(f))(await boxCases(f)).forEach(x=>got.push({file:f,box:true,...x}));else got.push({file:f,...await readRaw(f)})}catch(e){if(e)bad.push([f.name,sayBad(e)]);else shut++}joinPass="";
 if(!got.length)return bad.length?toast(bad.length>1?"None of these files could be read":bad[0][1]):0;
 const many=got.some((x,i)=>got.some((y,j)=>j!==i&&y.file===x.file)),fit=got.some(x=>x.d.root===db.root),one=got.length===1,empty=!db.posts.length&&!db.profiles.length&&!db.notes.length,known=db.joins?.people||{},nameFor=x=>known[x.dev]||x.d.report?.by||x.file.name.replace(/\.(atlas|json)$/i,"").replace(/-\d{4}-\d\d-\d\d( ?\(\d+\))?$/,"");
 openDialog(`<h2>${one?"Open this backup?":"Put these together?"}</h2><div class="alist jn">${got.map((x,i)=>`<label>${many?`<input type="checkbox" name="t${i}"${!fit||x.d.root===db.root?" checked":""}>`:""}<span dir="auto">${esc(x.d.name)}</span><small>${plural(x.d.posts.length,"post")}</small><input name="w${i}" value="${esc(nameFor(x))}" aria-label="Whose work is this" title="Whose work is this" autocomplete="off" dir="auto"></label>`).join("")}</div>${bad.map(([n,w])=>`<p class="err"><b dir="auto">${esc(n)}</b> <span>${w}</span></p>`).join("")}<p class="mute">${one&&!mySpace?"Open it as a case of its own, or join it with the case that is open now. Nothing is lost.":"The same posts become one. Everything else is kept."} In the box, write whose work it is.</p><footer><button type="button" class="soft" data-close>Cancel</button>${one?`${empty?"":`<button type="button" class="${mySpace?"solid":"soft"} jin">Join with this case</button>`}${mySpace&&!empty?"":`<button class="solid">${mySpace?"Put together":"Open as new case"}</button>`}`:empty?`<button class="solid">Put together</button>`:`${mySpace?"":`<button type="button" class="soft jnew">In a new case</button>`}<button class="solid">Join with this case</button>`}</footer>`,v=>{setTimeout(()=>one&&!mySpace?single():join(v))});
 const vals=()=>Object.fromEntries(new FormData(dlg.querySelector("form")));
 const single=async()=>{const{d,get,research}=got[0];try{const lost=await settleMedia(d,get,research);await newCase(d);await keepOldWork(research);if(lost)toast(`${plural(lost,"picture or file")} could not be found in the backups.`)}catch(e){console.warn(e);toast(joinWhy(e))}};
 const join=async(v,fresh)=>{const all=got.map((x,i)=>({...x,as:(v["w"+i]||"").trim()||nameFor(x),on:!many||v["t"+i]})).filter(x=>x.on);if(!all.length)return toast("Choose at least one");openDialog(`<h2>Putting it together…</h2><p>Keep this page open.</p>`,()=>false);
  try{if(fresh)await newCase({name:all[0].d.name});else if(empty&&!db.posts.length&&db.name===EMPTY().name)db.name=all[0].d.name;
   const said=await joinAll(all.map(x=>({json:JSON.stringify({...x.d}),get:x.get,dev:x.dev,who:x.as})));for(const x of all)if(x.research&&!await oldWork()){for(const m of fileRefs(x.research)){const k=await mediaDesk(x.get);m.id=await k.bring(m.id)}await keepOldWork(x.research)}joinDone(said);if(fresh||empty)home()}
  catch(e){console.warn(e);dlg.close();toast(joinWhy(e))}};
 for(const[s,f]of[[".jin",0],[".jnew",1]]){const b=dlg.querySelector(s);if(b)b.onclick=()=>{const v=vals();dlg.close();join(v,f)}}
}
// Cases that are already here can be joined too. The others stay as they are.
function joinCases(){
 const l=cases.list.filter(c=>c.id!==caseId);openDialog(`<h2>Join cases</h2><p>What you choose is added to the case that is open now. The others stay as they are.</p><div class="alist picks">${l.map(c=>`<label class="wrow"><input type="checkbox" name="c${c.id}"><b dir="auto">${esc(c.name)}</b><small>${plural(c.n||0,"item")}</small></label>`).join("")}</div>${FOOT("Join")}`,v=>{const p=l.filter(c=>v["c"+c.id]);if(!p.length)return false;setTimeout(async()=>{
  openDialog(`<h2>Putting it together…</h2><p>Keep this page open.</p>`,()=>false);try{const list=[];for(const c of p)list.push({json:await kvGet(caseKey(c.id)),get:mediaGet,dev:"case"+c.id,who:c.name});joinDone(await joinAll(list))}catch(e){console.warn(e);dlg.close();toast(joinWhy(e))}})});
}
