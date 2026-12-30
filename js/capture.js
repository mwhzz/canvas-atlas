// Turns whatever gets pasted, dropped or sent here into a post that is ready to save.
const HOME="https://mwhzz.github.io/canvas-atlas/";
const URL_RE=/https?:\/\/[^\s<>"“”]+/gi;
// Tracking parts differ each time a link is copied. Without them, repeats can be spotted.
function cleanUrl(u){
 try{const x=new URL(u.replace(/[).,;!?]+$/,""));[...x.searchParams.keys()].forEach(k=>{if(/^(utm_.*|fbclid|gclid|igsh|igshid|si|mibextid|rdid|share_url|ref|ref_src|ref_url|feature|_r|_t|is_from_webapp|sender_device|trk|rcm|__cft__.*|__tn__)$/i.test(k)||k==="s"&&/(x|twitter)\.com$/.test(x.hostname)||k==="t"&&/(x|twitter)\.com$/.test(x.hostname))x.searchParams.delete(k)});
  if(!/youtube\.com$/.test(x.hostname))x.hash="";return x.href}catch(e){return u}
}
const sameLink=u=>u.replace(/^https?:\/\/(www\.|m\.|web\.|mobile\.)?/i,"").replace(/\/$/,"").toLowerCase();
// One video or X post has many links. Its number is the same in each.
const postKey=u=>{const k=parseLink(u).platform,i=k==="youtube"?ytId(u):k==="x"?/\/status\/(\d+)/.exec(u)?.[1]:"";return i?k+":"+i:sameLink(u)};
const savedAs=u=>{const k=u&&postKey(u);return k?db.posts.find(p=>p.link&&postKey(cleanUrl(p.link))===k):undefined};

// Copying a whole post also copies buttons and counts. Counts go to their fields, buttons are dropped.
const N="([\\d০-৯][\\d০-৯.,]*\\s*(?:[KMB]|হাজার|লাখ|লক্ষ|কোটি)?)",KIND={like:"likes?|reactions?|লাইক",com:"comments?|replies|কমেন্ট|মন্তব্য",share:"shares?|reposts?|retweets?|শেয়ার",views:"views?|plays?|ভিউ"};
const COUNT_LINE=new RegExp(`^(?:\\s*[·•,|]?\\s*${N}\\s*(?:${Object.values(KIND).join("|")})(?![\\p{L}\\p{M}]))+\\s*$`,"iu"),UI_LINE=/^(like|comment|share|reply|repost|send|save|follow|following|subscribe|see more|\.\.\.\s*more|…\s*more|see translation|view all comments|লাইক|কমেন্ট করুন|শেয়ার করুন|·|•)$/i;
function readText(raw){
 const lines=raw.split("\n"),got={},keep=[];let hits=0,ui=0,next=false;
 const rest=lines.filter(l=>{const t=l.trim();
  if(/^all reactions:?$/i.test(t)){next=true;hits++;return false}
  if(next&&new RegExp(`^${N}$`,"i").test(t)){got.like=num(t);next=false;return false}
  if(t.length<200&&COUNT_LINE.test(t)){Object.entries(KIND).forEach(([k,w])=>{const m=new RegExp(`${N}\\s*(?:${w})`,"iu").exec(t);if(m)got[k]=num(m[1])});hits++;return false}
  if(UI_LINE.test(t)){ui++;keep.push(l);return true}return true});
 return{text:(hits||ui>1?rest.filter(l=>!UI_LINE.test(l.trim())):rest).join("\n").trim(),counts:got};
}
// Best guess: a topic named in the text, then the topic in use right now, then what this profile usually posts about.
function guessTopic(text,w){
 const t=fold(text);let best="",score=0;
 if(t)topics().forEach(x=>{const ws=words(x).filter(y=>y.length>2),n=ws.filter(y=>t.includes(y)).length/(ws.length||1);if(n>score&&n>.5){score=n;best=x}});
 if(best)return best;if(last.topic&&Date.now()-last.at<18e5)return last.topic;
 const l=w?group(index().of.get(w.id)||[],"topic").sort((a,b)=>b.n-a.n):[];return l[0]?.name||"";
}
// Page details sent by the save button.
function fromPage(o){
 const s=v=>String(v||"").slice(0,20000),link=/^https?:/i.test(o.u)?cleanUrl(s(o.u)):"",l=parseLink(link),h=s(o.h).trim(),d=s(o.d).trim(),r={link,text:s(o.s).trim(),who:"",counts:{},date:"",title:"",followers:0};
 const ig=/^([\d.,KMB]+) likes?, ([\d.,KMB]+) comments? - (\S+) on ([A-Z][a-z]+ \d+, \d{4}):?\s*["“]?([\s\S]*?)["”]?\.?\s*$/i.exec(d);
 if(ig){r.counts={like:num(ig[1]),com:num(ig[2])};const t=new Date(ig[4]+" UTC");if(!isNaN(t))r.date=t.toISOString().slice(0,10);r.text||=ig[5].trim()}
 const on=/^(.+?) on (?:Instagram|X|TikTok|Threads):?\s*["“]?([\s\S]*?)["”]?(?: \/ X)?$/i.exec(h);
 if(on){r.who=on[1].trim();if(!r.text)r.text=on[2].trim()}
 const f=/([\d.,]+\s*[KMB]?)\s+(?:followers|subscribers)/i.exec(d);if(f)r.followers=num(f[1]);
 if(l.isProfile)r.who=h.replace(/\s*[(|•·-]\s*(@|Instagram|Facebook|YouTube|TikTok|LinkedIn|X\b)[\s\S]*$/i,"").replace(/\s*\(@.*$/,"").trim();
 if(l.platform==="youtube")r.title=h;else if(l.platform==="facebook"&&!l.isProfile){r.who||=h.length<60?h:"";r.text||=d}
 if(l.platform==="web"){r.title=h||s(o.t);r.text||=d;try{r.who=s(o.n)||new URL(link).hostname.replace(/^www\./,"")}catch(e){}}
 return r;
}
// The one door for anything new.
function ingest(text,extra={}){
 const t=text.trim(),one=/^https?:\/\/\S+$/i.test(t),l=one?parseLink(cleanUrl(t)):null;
 if(l?.isProfile){const w=byHandle(l);return w?openProfile(w.id):profileForm(0,{name:l.handle,accounts:[{platform:l.platform,handle:l.handle,url:l.profileUrl,followers:0}]})}
 postForm(0,{smart:t,...(page==="library"&&lib.who?{who:profOf(lib.who)?.name,auto:true}:{}),...extra});
}
function ingestPage(o,kept={}){
 const r=fromPage(o),l=parseLink(r.link);
 if(l.isProfile&&!kept.files?.length){const w=byHandle(l);return w?openProfile(w.id):profileForm(0,{name:r.who||l.handle,accounts:[{platform:l.platform,handle:l.handle,url:l.profileUrl,followers:r.followers}]})}
 postForm(0,{url:r.link,text:r.text,guess:r.who,title:r.title,...(r.date?{date:r.date}:{}),...r.counts,...kept});
}
// Arrivals from the save button (#add=) and from the phone share sheet (?url=&text=).
function arrivals(){
 let o=null;
 try{if(location.hash.startsWith("#add="))o=JSON.parse(decodeURIComponent(location.hash.slice(5)))}catch(e){toast("That page could not be read. Paste its link here instead.")}
 const q=new URLSearchParams(location.search),shared=[q.get("url"),q.get("text")].filter(Boolean).join("\n");
 if(o||shared||location.hash.startsWith("#add="))history.replaceState(null,"",location.pathname);
 if(!o&&!shared)return;
 // Half written text stays. What arrived goes in after that window is closed.
 const take=()=>{if(dlg.open&&dlg.touched)return dlg.addEventListener("close",take,{once:true});if(dlg.open)dlg.close();o?ingestPage(o):ingest(uniq(shared.split("\n")).join("\n"))};if(dlg.open&&dlg.touched)toast("Another post is waiting. It goes in when you finish this one.");take();
}
addEventListener("hashchange",()=>{if(location.hash.startsWith("#add="))arrivals()});
// Runs on the page being saved. Page details are used only when they belong to the address in view.
const saver=()=>{
 const app=location.protocol==="file:"?HOME:location.origin+location.pathname;
 return"javascript:"+encodeURIComponent(`(function(){var m=function(p){var e=document.querySelector('meta[property="'+p+'"],meta[name="'+p+'"]');return e?e.content:""},g=m("og:url"),k=false;try{k=!g||new URL(g,location.href).pathname.replace(/\\/$/,"")===location.pathname.replace(/\\/$/,"")}catch(e){}var o={u:location.href,s:String(getSelection()),t:document.title};if(k){o.h=m("og:title");o.d=m("og:description");o.n=m("og:site_name")}window.open(${JSON.stringify(app)}+"#add="+encodeURIComponent(JSON.stringify(o)),"canvasAtlas")})()`);
};
function helpers(){
 openDialog(`<h2>Save faster</h2>
 <div class="ways"><div><h3>From Facebook, X and YouTube, in one go</h3><p>With the extension, every post gets a Save button. One click keeps its text, pictures, video, date, counts and open comments, without leaving the page.</p><p><a href="https://github.com/mwhzz/canvas-atlas/tree/main/extension#readme" target="_blank" rel="noopener">How to add the button</a></p></div>
 <div><h3>Drag and paste</h3><p>Drag a picture from any page and drop it here. To add many comments, copy them together and paste them in the comment box of a saved post.</p></div>
 <div><h3>From any website</h3><p>Drag this button to your bookmarks bar. On a post, select its text if you like, then click it.</p><a class="solid drag" href="${esc(saver())}" draggable="true">Save to Dossier</a></div>
 <div><h3>From your phone</h3><p>Open the <a href="${HOME}" target="_blank" rel="noopener">live site</a> in Chrome on Android and choose Install app from the menu. Dossier then appears when you tap Share in other apps.</p></div>
 <div><h3>Keep the whole page</h3><p>In Chrome or Edge press Ctrl+S, choose Webpage, Single File, then drop that file anywhere here. The link, text and date are read from it, and the page is kept as evidence even if the post is deleted.</p></div>
 <div><h3>Many at once</h3><p>Copy several post links, one per line, and paste them anywhere here. They are saved together.</p></div></div>
 <footer><button type="button" class="solid" data-close>Done</button></footer>`,()=>{});
 dlg.querySelector(".drag").onclick=e=>{e.preventDefault();toast("Drag this to your bookmarks bar. On a phone, use the share option.")};
}
if(/^https?:$/.test(location.protocol)){const l=document.createElement("link");l.rel="manifest";l.href="manifest.json";document.head.append(l)}
// Comments copied from a page: a name, the words, then a line such as "3h Like Reply". Without such a line it is ordinary text.
function readComments(raw){
 const T="[\\d০-৯]+\\s*(?:s|m|mins?|h|hrs?|d|w|y|yrs?|সে|মি|মিনিট|ঘ|ঘণ্টা|ঘন্টা|দিন|সপ্তাহ|বছর)",B="like|reply|share|see translation|hide|edited|লাইক|উত্তর দিন|উত্তর|রিপ্লাই|শেয়ার|অনুবাদ দেখুন|সম্পাদিত";
 const end=new RegExp(`^(?:(?:${T}|${B})(?:\\s*[·•]\\s*|\\s+|$))+$`,"i"),skip=/^(author|top fan|follow|following|admin|moderator|verified account|most relevant|all comments|newest|view (all|more|\d+).*|\d+ repl(y|ies)|see more|write a (public )?comment.*|·|•|লেখক|ফলো করুন|সবচেয়ে প্রাসঙ্গিক|সব কমেন্ট|আরও দেখুন)$/i,out=[];
 let now=[],shut=false;
 for(const x of raw.split(/\r?\n/)){const t=x.trim();if(!t||skip.test(t))continue;
  if(end.test(t)){if(now.length>1)out.push({name:now[0],text:now.slice(1).join("\n"),like:0});if(now.length)shut=now.length>1;now=[];continue}
  if(!now.length&&shut&&/^[\d০-৯][\d০-৯.,]*\s*[KM]?$/i.test(t)){out.at(-1).like=num(t);continue}
  now.push(t)}
 return out;
}
// A post sent by the browser extension in the extension folder. It waits there until it is taken here, and until any open window is closed.
// Lets the extension show which posts are here already: the link, and the first letters of the text for when Facebook hides the link.
const extMarks=()=>db.posts.filter(p=>/^(facebook|x|youtube)$/.test(p.platform)).slice(-5000).flatMap(p=>{const l=(p.text||"").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,"").slice(0,40);return[p.link&&sameLink(cleanUrl(p.link)),l.length>14&&(profOf(p.profile)?.name||"").trim().toLowerCase()+"|"+l].filter(Boolean)});
let appReady=false,taking=0,taken="";
const callExt=first=>{if(appReady&&!dlg.open)postMessage({dossier:"ready",first:first===true,locked:!!vault?.write,lang,topics:uniq([...[...db.posts].sort((a,b)=>b.id-a.id).slice(0,60).map(p=>p.topic),...topics()]).filter(Boolean).slice(0,200),cases:cases.list.map(c=>({id:c.id,name:c.id===caseId?db.name:c.name})),case:caseId,saved:extMarks()},"*")};
const siteOf=p=>p.site==="auto"?parseLink(p.link).platform:["x","youtube","report"].includes(p.site)?p.site:"facebook";
const extVideos=async(p,link)=>{const out=[];for(const b of(Array.isArray(p.videos)?p.videos:[]).slice(0,4))if(b instanceof Blob&&/^video\/[\w-]+$/.test(b.type)){const k=await keepFile(new File([b],`${siteOf(p)}-video-${out.length+1}.${b.type.slice(6)}`,{type:b.type}),link);if(k)out.push(k)}return out};
const SHOT=/-screenshot\.png$/,extShot=async(p,link)=>{if(!(p.shot instanceof Blob)||p.shot.type!=="image/png")return[];const k=await keepFile(new File([p.shot],siteOf(p)+"-screenshot.png",{type:"image/png"}),link);if(!k)return[];k.captured=+p.at||Date.now();return[k]};
// Facebook gives one post several links, so the same words by the same person in the same minute are the same post too.
const extOld=p=>{if(!p.direct)return null;const web=/^https?:\/\//.test(p.link);return web&&savedAs(cleanUrl(p.link))||(String(p.text||"").length>20?db.posts.find(o=>o.platform===siteOf(p)&&o.text===String(p.text).trim()&&fold(profOf(o.profile)?.name||"")===fold(p.who||"")&&(!web||(o.link?p.time&&o.time===p.time:true)&&o.date===p.date)):null)};
const extImgs=p=>(Array.isArray(p.images)?p.images:[]).slice(0,10).flatMap((d,i)=>d instanceof Blob&&/^image\/(jpeg|png|webp|gif|avif)$/.test(d.type)?[new File([d],`${siteOf(p)}-${i+1}.${d.type.slice(6)}`,{type:d.type})]:[]);
async function fromExtension(p){
 // A video that arrives later belongs to the post it came from. If that post was taken back, the video goes too.
 if(p.to||p.toQ){const o=postOf(+p.to||extPut.get(p.toQ));if(o)return addToOld(o,p);if(+p.to||extPut.has(p.toQ))return{state:"gone"}}
 const old=extOld(p);if(old)return addToOld(old,p);
 // Comments alone never make a post. Theirs is in another case or was deleted.
 if(p.more)return{state:"gone"};
 const s=(v,n=20000)=>String(v||"").slice(0,n),files=[];
 for(const[i,d]of(Array.isArray(p.images)?p.images:[])
  .slice(0,10).entries())if(d instanceof Blob&&/^image\/(jpeg|png|webp|gif|avif)$/.test(d.type))files.push(new File([d],`${siteOf(p)}-${i+1}.${d.type.slice(6)}`,{type:d.type}));else if(/^data:image\/(jpeg|png|webp|gif|avif);base64,/.test(d))files.push(new File([await(await fetch(d)).blob()],`${siteOf(p)}-${i+1}.${d.slice(11,d.indexOf(";"))}`,{type:d.slice(5,d.indexOf(";"))}));
 const link=/^https?:\/\//.test(p.link)?cleanUrl(s(p.link)):"",kept=await keepImages(files);for(const d of(Array.isArray(p.docs)?p.docs:[]).slice(0,60))if(d instanceof Blob){const k=await keepFile(d,link);if(k)kept.files.push(k)}for(const f of[...await extVideos(p,link),...await extShot(p,link)])kept.files.push(f);kept.files.forEach(f=>f.from=link);
 const v={platform:siteOf(p),url:link,title:s(p.title,300),by:/^https:\/\//.test(p.profile)?p.profile:"",time:/^\d\d:\d\d$/.test(p.time)?p.time:"",topic:s(p.topic,120),text:s(p.text),guess:s(p.who,120),date:/^\d{4}-\d\d-\d\d$/.test(p.date)?p.date:"",...Object.fromEntries(["like","com","share","views"].map(k=>[k,s(p[k],20)])),comments:await extNotes(p),...kept};if(p.direct)return saveDirect(v,p.kind==="person"?"person":"company");
 while(dlg.open)await new Promise(r=>dlg.addEventListener("close",r,{once:true}));postForm(0,v);
 if(p.missed)toast("Some pictures could not be read. Drag them here from the post.");
}
// What can still be done from Facebook right after saving: set the topic, take the post back, or move it to another case.
// Comments from the extension, with the pictures people put in them. pk is the mark of a comment where it came from, so the same one is not added twice.
const extNote=c=>({name:String(c?.name||"").slice(0,120)||"Someone",text:String(c?.text||"").slice(0,20000),like:num(c?.like),...(c?.pk?{pk:String(c.pk).slice(0,120)}:{}),...(c?.re?{re:String(c.re).slice(0,120)}:{}),...(c?.rn?{rn:String(c.rn).slice(0,120)}:{})}),PIC_ONLY=/^\((picture|ছবি)\)$/;
const extPics=async c=>{const l=(Array.isArray(c?.pics)?c.pics:[]).slice(0,4).filter(b=>b instanceof Blob&&/^image\/(jpeg|png|webp|gif|avif)$/.test(b.type)),media=l.length?await shrinkAll(l.map(b=>new File([b],"comment picture",{type:b.type})),1600):[];return media.length?{media}:{}};
async function extNotes(p){const out=[];for(const c of(Array.isArray(p.comments)?p.comments:[]).slice(0,300)){const n={...extNote(c),...await extPics(c)};if(n.text||n.media)out.push(n)}return out}
const extNew=new Map,extPut=new Map;
function takeOut(id){
 const w=extNew.get(id),p=postOf(id);if(!p)return;const gone=new Set(db.notes.filter(n=>n.pid===id).map(n=>n.id));db.posts=db.posts.filter(x=>x!==p);db.notes=db.notes.filter(n=>!gone.has(n.id));db.links=db.links.filter(l=>!gone.has(l[0])&&!gone.has(l[1]));
 if(w&&!db.posts.some(x=>x.profile===w)&&!db.notes.some(n=>n.who===w))db.profiles=db.profiles.filter(x=>x.id!==w);idx=null;
}
async function fromFacebook(m){
 if(m.op==="kept"){const o=extOld({...m.value,direct:true});return o?{ok:true,post:o.id,ids:o.comments.map(c=>c.pk||c.name+"\n"+c.text)}:{}}
 const id=+m.post,p=postOf(id);if(dlg.open)return{busy:true};if(!p)return{};
 if(m.op==="fix")return await fixPost(id)?{ok:true}:{};
 if(m.op==="topic"){change(()=>{postOf(id).topic=String(m.value||"").slice(0,120)});return{ok:true}}
 if(m.op==="undo"){change(()=>takeOut(id));toast(p.platform==="facebook"?"The post from Facebook was taken back":p.platform==="x"?"The post from X was taken back":"The post was taken back",["Undo",undo]);return{ok:true}}
 if(m.op==="uncomment"){const v=m.value||{},has=c=>v.pk?c.pk===String(v.pk):c.name===v.name&&c.text===v.text;if(p.comments.some(has))change(()=>{const q=postOf(id);q.comments=q.comments.filter(c=>!has(c))});return{ok:true}}
 if(m.op==="move"){
  const to=cases.list.find(c=>c.id===+m.value);if(!to||to.id===caseId)return{};await flush();await saving;
  // The other case is written first. The post leaves this one only when it is safely there.
  const raw=await kvGet(caseKey(to.id));if(!raw&&to.n)return{};const d=raw?normalize(JSON.parse(raw)):{...EMPTY(),name:to.name},src=profOf(p.profile);let w=d.profiles.find(x=>x.id===src.id)||d.profiles.find(x=>isPoster(x)&&fold(x.name)===fold(src.name));if(!w){w=structuredClone(src);if("who"in w)w.who=0;d.profiles.push(w)}
  d.posts.push({...structuredClone(p),profile:w.id});await kvSet(caseKey(to.id),JSON.stringify(d));to.n=d.posts.length+d.profiles.length;channel?.postMessage({saved:caseKey(to.id)});change(()=>takeOut(id));keepCases();return{ok:true};
 }
 return{};
}
// Checked on Facebook already, so it is saved without asking again.
function saveDirect(v,type){
 const l=parseLink(v.by||v.url);let name=v.guess.trim()||"Someone";
 const made=uid();
 change(()=>{
  let w=byHandle(l)||byPoster(name);
  // The same name with another address on the same site is somebody else.
  if(w&&l.handle&&!byHandle(l)&&w.accounts.some(a=>a.platform===v.platform&&a.handle)){name=`${name} (${l.handle})`;w=byPoster(name)}if(!w){w={id:uid(),name,type,field:"",country:"",bio:"",avatar:null,accounts:[]};db.profiles.push(w);extNew.set(made,w.id)}
  const a=w.accounts.find(a=>a.platform===v.platform);if(!a)w.accounts.push({platform:v.platform,handle:l.handle,url:l.profileUrl,followers:0});else if(!a.handle&&l.handle)Object.assign(a,{handle:l.handle,url:l.profileUrl});
  db.posts.push({id:made,saved:Date.now(),old:[],trust:"",source:"",why:"",profile:w.id,platform:v.platform,topic:v.topic||guessTopic([v.title,v.text].filter(Boolean).join("\n"),w),area:"",date:v.date,time:v.time,link:v.url,title:v.title||"",text:v.text,media:v.media,files:v.files,like:num(v.like),com:num(v.com),share:num(v.share),views:num(v.views),comments:v.comments.map(c=>({id:uid(),...c,name:c.name||"Someone"}))});idx=null;
 });
 toast({x:"Saved from X",youtube:"Saved from YouTube",github:"Saved from GitHub",web:v.files.some(f=>/^video\//.test(f.type))?"Video saved":"Page saved",report:"Documents saved",facebook:"Saved from Facebook"}[v.platform]||"Video saved",["Undo",undo]);return{state:"saved",post:made,board:db.name,topic:postOf(made).topic,case:caseId};
}
// A post saved earlier with the words of another one, as could happen before version 1.25 of the extension. It can be put right in one step: its topic, labels, comments and cards stay, and the old words stay in its history.
const extFix=new Map,bareText=t=>String(t||"").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,"");
const isOther=(o,p)=>{if(p.more||siteOf(p)!=="facebook"||o.platform!=="facebook")return false;const a=bareText(o.text),b=bareText(p.text);if(b.length<15)return false;return!a||!(a.includes(b.slice(0,40))||b.includes(a.slice(0,40)))||a.length>b.length+15&&/sharedfrom|শেয়ারকরাহয়েছে/.test(a)&&!/sharedfrom|শেয়ারকরাহয়েছে/.test(b)};
async function fixPost(id){
 const p=extFix.get(id),o=postOf(id);if(!p||!o)return false;const files=[];for(const[i,d]of(Array.isArray(p.images)?p.images:[]).slice(0,10).entries())if(d instanceof Blob&&/^image\/(jpeg|png|webp|gif|avif)$/.test(d.type))files.push(new File([d],`facebook-${i+1}.${d.type.slice(6)}`,{type:d.type}));
 const link=o.link||p.link,kept=await keepImages(files);kept.files.push(...await extVideos(p,link),...await extShot(p,link));kept.files.forEach(f=>f.from=link);if(!postOf(id))return false;
 // Files the person added stay. Only what the extension put there makes room.
 change(()=>{const q=postOf(id),mine=(q.files||[]).filter(f=>!/^facebook-(\d+|video-\d+|screenshot)\.\w+$/.test(f.name)),ids=new Set(mine.map(f=>f.id));q.old=[...(q.old||[]),{at:Date.now(),text:q.text,title:q.title,link:q.link,date:q.date}].slice(-30);
  Object.assign(q,{text:String(p.text).slice(0,20000),media:[...kept.media,...q.media.filter(m=>ids.has(m.f))],files:[...kept.files,...mine],...(/^\d{4}-\d\d-\d\d$/.test(p.date)?{date:p.date,time:/^\d\d:\d\d$/.test(p.time)?p.time:""}:{}),...Object.fromEntries(["like","com","share","views"].filter(k=>p[k]).map(k=>[k,num(String(p[k]).slice(0,20))]))})});
 extFix.delete(id);toast("The post was put right",["Undo",undo]);return true;
}
async function addToOld(o,p){
 const other=isOther(o,p);if(other)extFix.set(o.id,p);else if(!p.more)extFix.delete(o.id);
 const vids=(o.files||[]).some(f=>/^video\//.test(f.type))?[]:await extVideos(p,o.link||p.link);if(!(o.files||[]).some(f=>SHOT.test(f.name)))vids.push(...await extShot(p,o.link||p.link));
 const say=c=>c.name+"\n"+(c.text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,"")||c.text),kind=c=>/\.\w{3,4}$/.test(c.pk),film=(o.files||[]).some(f=>/^video\//.test(f.type)),l=[],fix=[],byPk=new Map,byText=new Map;for(const c of o.comments){if(c.pk)byPk.set(c.pk,c);byText.set(say(c),c)}
 // mend: what stands on the page now. It only completes comments that are kept already; none of it is added.
 const mend=new Set((Array.isArray(p.mend)?p.mend:[]).slice(0,300));let order=false;
 for(const x of[...mend,...(Array.isArray(p.comments)?p.comments:[]).slice(0,300)]){
  const c=extNote(x),t=byText.get(say(c)),old=c.pk&&byPk.get(c.pk)||(t&&(!(t.pk&&c.pk)||c.text&&kind(t)!==kind(c))?t:null);if(!old){if(mend.has(x))continue;const n={id:uid(),...c,...await extPics(x)};if(n.text||n.media){l.push(n);if(n.pk)byPk.set(n.pk,n);byText.set(say(n),n)}continue}
  // Known already. A picture or the rest of a long text that was missing before is put in.
  const m=old.media?{}:await extPics(x),set={...m,...(c.re&&c.re!==old.re?{re:c.re}:{}),...(c.rn&&c.rn!==old.rn?{rn:c.rn}:{}),...(c.pk&&(!old.pk||kind(old)&&!kind(c))?{pk:c.pk}:{}),...(c.text.length>old.text.length||m.media&&PIC_ONLY.test(old.text)?{text:c.text}:{})};if(Object.keys(set).length){if(set.re)order=true;fix.push([old,set])};
 }
 // A long comment that was cut short before and is here in full now takes the place of the short one.
 const longer=[];for(let i=l.length;i--;){const c=o.comments.find(x=>x.name===l[i].name&&x.text.length>100&&l[i].text.startsWith(x.text.replace(/…$/,"")));if(c)longer.push([c.id,l.splice(i,1)[0].text])}for(const[old,set]of fix)longer.push([old.id,set.text,set])
 const gap={};if(!o.date&&/^\d{4}-\d\d-\d\d$/.test(p.date))gap.date=p.date;if(!o.link&&/^https:\/\//.test(p.link))gap.link=cleanUrl(p.link);
 // The whole text of a post that was cut short, and pictures that could not be read before. Words changed by hand are left alone.
 let shots=null;if(!other&&!p.more){const a=bareText(o.text),b=bareText(p.text);if(a&&b.length>a.length&&b.startsWith(a)&&!(o.old||[]).some(x=>x.text!==o.text))gap.text=String(p.text).trim().slice(0,20000);if(!o.media.length){const k=await keepImages(extImgs(p));k.files.forEach(f=>f.from=o.link);if(k.media.length)shots=k}}
 const docs=[];for(const d of(Array.isArray(p.docs)?p.docs:[]).slice(0,60))if(d instanceof Blob&&!(o.files||[]).some(f=>f.name===d.name&&f.size===d.size)){const k=await keepFile(d,o.link);if(k)docs.push(k)}vids.push(...docs);
 if(l.length||longer.length||vids.length||shots||Object.keys(gap).length)change(()=>{const q=postOf(o.id);q.comments.push(...l);for(const[id,t,set]of longer){const c=q.comments.find(c=>c.id===id);if(c)Object.assign(c,set||{text:t})}if(gap.text)q.old=[...(q.old||[]),{at:Date.now(),text:q.text,title:q.title,link:q.link,date:q.date}].slice(-30);if(shots){q.media.push(...shots.media);vids.push(...shots.files)}if(vids.length)q.files=[...(q.files||[]),...vids];Object.assign(q,gap)});if(other)toast("This post was saved earlier with other words or pictures.",["Put it right",()=>fixPost(o.id)]);else if(!p.more)toast(l.length?`${plural(l.length,"comment")} added`:order?"The comments were put in order":fix.length?"What was missing in the comments was added":vids.some(f=>/^video\//.test(f.type))?"The video was added to the saved post":vids.length?"The files were added to the saved post":gap.text?"The rest of the text was added":"You already saved this one.");return{state:"old",post:o.id,other,added:l.length,film,video:vids.some(f=>/^video\//.test(f.type)),topic:o.topic,case:caseId};
}
addEventListener("message",async e=>{
 if(e.source!==window||!appReady)return;const m=e.data;
 if(m?.dossier==="hi")return callExt(true);if(m?.dossier==="renew")return toast("The extension was updated. Reload Dossier so that new posts come in.",["Reload",()=>location.reload()]);if(m?.dossier==="show"){if(!dlg.open&&postOf(+m.id))openPost(+m.id);return}
 if(m?.dossier==="do"){const result=await fromFacebook(m).catch(()=>({}));postMessage({dossier:"did",n:m.n,result},"*");if(result.ok&&m.op!=="kept")setTimeout(()=>callExt(),300);return}
 if(m?.dossier!=="post"||!m.post||taking)return;if(m.post.id===taken)return postMessage({dossier:dirty?"bad":"got",id:taken,post:extPut.get(taken)},"*");
 if(dlg.open){postMessage({dossier:"busy",id:m.post.id},"*");return toast("Another post is waiting. It goes in when you finish this one.")}
 taking=1;taken=m.post.id;postMessage({dossier:"took",id:taken},"*");try{const r=await fromExtension(e.data.post);if(r?.post)extPut.set(e.data.post.id,r.post);
  // The extension lets go of the post only when it is written here. On a full disk it keeps it.
  for(let i=0;i<3&&dirty;i++){await flush();await saving}postMessage(dirty?{dossier:"bad",id:e.data.post.id}:{dossier:"got",id:e.data.post.id,...r},"*")}catch(x){console.warn(x);taken="";postMessage({dossier:"bad",id:e.data.post.id},"*");toast("A post could not be saved. It is still in the extension.")}finally{taking=0;setTimeout(()=>callExt(),300)}
});
dlg.addEventListener("close",()=>setTimeout(()=>callExt(),300));

// Links, text and pictures dragged in from another window. A picture from a website can come as a file or only as its address.
const pageImages=h=>h?uniq([...new DOMParser().parseFromString(h,"text/html").images].map(i=>i.getAttribute("src")||"").filter(u=>/^(https?:|data:image\/)/.test(u))).slice(0,10):[];
async function getImages(l){
 const out=[];for(const u of l)try{const b=await(await fetch(u,{credentials:"omit",referrerPolicy:"no-referrer"})).blob();if(/^image\//.test(b.type))out.push(new File([b],"picture."+b.type.slice(6).split("+")[0],{type:b.type}))}catch(e){}
 if(!out.length)toast("This site did not hand over the picture. Right-click it, choose Copy image, then press Ctrl+V here.");return out;
}
function dragged(e){
 const d=e.dataTransfer,files=[...d.files],pics=files.length?[]:pageImages(d.getData("text/html")),u=d.getData("text/uri-list").split(/\r?\n/).find(x=>/^https?:/.test(x))||"";
 return{files,pics,text:d.getData("text/plain"),link:u&&parseLink(cleanUrl(u)).platform!=="web"&&!/\.(jpe?g|png|webp|gif)$/i.test(u.split("?")[0])?cleanUrl(u):""};
}
addEventListener("dragover",e=>{if(!dlg.open||dlg.onfiles&&(!e.target.matches?.("input,textarea")||[...e.dataTransfer.types].some(t=>t==="Files"||t==="text/html")))e.preventDefault()});
addEventListener("drop",async e=>{
 if(e.defaultPrevented)return;
 if(dlg.open){
  const typing=e.target.matches?.("input,textarea"),g=dragged(e),post=dlg.onlink,take=dlg.onfiles;
  if(!g.files.length&&!g.pics.length&&typing)return;e.preventDefault();if(!take)return;
  if(post&&g.link)post(g.link);const l=g.files.length?g.files:await getImages(g.pics),ok=post?l:l.filter(f=>f.type.startsWith("image/"));if(ok.length&&dlg.onfiles===take)take(ok);return;
 }
 const g=dragged(e),t=e.dataTransfer.getData("text/uri-list")||g.text;if(!g.files.length&&!g.pics.length&&!t)return;e.preventDefault();
 if(g.files.length&&!(g.link&&g.files.every(f=>f.type.startsWith("image/"))))return takeFiles(g.files);
 if(g.files.length||g.pics.length){const l=g.files.length?g.files:await getImages(g.pics);if(l.length&&!dlg.open)return postForm(0,{...(g.link?{url:g.link}:{}),...await keepImages(l)});if(!g.link)return}
 if(t&&!t.startsWith("javascript:"))ingest(g.link||t);
});
