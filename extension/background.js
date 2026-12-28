// Saves what the person picked. Nothing here reads Facebook without a click.
const HOME="https://mwhzz.github.io/canvas-atlas/";
const FB=/^https:\/\/([\w-]+\.)?facebook\.com\//;

async function start(tab,hint){
 if(!FB.test(tab.url||"")){
  // Not on Facebook: say what to do instead of doing nothing.
  await chrome.action.setPopup({tabId:tab.id,popup:"help.html"});try{await chrome.action.openPopup()}catch(e){}
  await chrome.action.setPopup({tabId:tab.id,popup:""});return;
 }
 const target={tabId:tab.id};if(hint)await chrome.scripting.executeScript({target,func:h=>{window.dossierHint=h},args:[hint]});
 await chrome.scripting.executeScript({target,func:()=>{window.dossierAsk=true}});await chrome.scripting.executeScript({target,files:["pick.js"]});
}
chrome.action.onClicked.addListener(t=>start(t));
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>chrome.contextMenus.create({id:"save",title:/^bn/i.test(chrome.i18n.getUILanguage())?"পোস্টটি Dossier-এ সেভ করুন":"Save this post to Dossier",contexts:["page","image","link","selection","video"],documentUrlPatterns:["https://*.facebook.com/*"]},async()=>{const{button}=await chrome.storage.local.get("button");chrome.contextMenus.create({id:"button",type:"checkbox",checked:button!==false,title:/^bn/i.test(chrome.i18n.getUILanguage())?"পোস্টের ওপর সেভ বাটন দেখান":"Show the Save button on posts",contexts:["action"]})})));
chrome.contextMenus.onClicked.addListener((i,t)=>i.menuItemId==="button"?chrome.storage.local.set({button:i.checked}):start(t,{src:i.srcUrl||"",link:i.linkUrl||"",sel:!!i.selectionText}));

// After installing or updating, pages that are already open work without a reload.
chrome.runtime.onInstalled.addListener(async()=>{
 for(const c of chrome.runtime.getManifest().content_scripts)for(const t of await chrome.tabs.query({url:c.matches.filter(m=>m.startsWith("https"))}))chrome.scripting.executeScript({target:{tabId:t.id},files:c.js}).catch(()=>{});
 const n=(await waiting()).length;if(n)chrome.action.setBadgeText({text:String(n)});
});

// Posts wait here until the app says it has them, so nothing is lost if the app is closed or locked.
const waiting=async()=>(await chrome.storage.local.get("queue")).queue||[];
const keep=async queue=>{await chrome.storage.local.set({queue});await chrome.action.setBadgeBackgroundColor({color:"#ff7a33"});await chrome.action.setBadgeText({text:queue.length?String(queue.length):""})};
let line=Promise.resolve();
const inTurn=fn=>line=line.then(fn,fn);
const results=new Map,taking=new Set;

// Videos wait as files in the extension's own storage, because they are too large for a message.
const files=(mode,fn)=>new Promise((ok,no)=>{const r=indexedDB.open("files",1);r.onupgradeneeded=()=>r.result.createObjectStore("f");r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction("f",mode),q=fn(t.objectStore("f"));t.oncomplete=()=>{r.result.close();ok(q?.result)};t.onerror=t.onabort=()=>{r.result.close();no(t.error)}}});
const attached=p=>[...(p?.videos||[]),...(p?.images||[])].filter(v=>v?.id);
const drop=l=>l?.length?files("readwrite",s=>{l.forEach(v=>s.delete(v.id))}).catch(()=>{}):0;
chrome.runtime.onStartup.addListener(async()=>{const on=new Set((await waiting()).flatMap(p=>attached(p).map(v=>v.id))),l=await files("readonly",s=>s.getAllKeys());drop(l.filter(k=>!on.has(k)).map(id=>({id})))});
const loads=new Map,MAX=4e8;
async function loadVideo(id,url){
 const st={got:0,total:0},ac=new AbortController;let calm;const wake=()=>{clearTimeout(calm);calm=setTimeout(()=>ac.abort(),3e4)};st.stop=()=>ac.abort();loads.set(id,st);setTimeout(()=>loads.delete(id),36e5);wake();
 try{
  const u=new URL(url);if(u.protocol!=="https:"||!/\.fbcdn\.net$/.test(u.hostname))throw new Error("address");["bytestart","byteend"].forEach(k=>u.searchParams.delete(k));
  const r=await fetch(u,{credentials:"omit",signal:ac.signal}),type=(r.headers.get("content-type")||"").split(";")[0];if(!r.ok||!/^video\//.test(type))throw new Error("no video");
  st.packed=!!r.headers.get("content-encoding");st.total=+r.headers.get("content-length")||0;if(st.total>MAX)throw new Error("large");
  const parts=[],rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;wake();parts.push(value);st.got+=value.length;if(st.got>MAX){rd.cancel();throw new Error("large")}}
  await files("readwrite",s=>s.put(new Blob(parts,{type}),id));Object.assign(st,{done:true,type});
 if(st.total&&st.got<st.total&&!st.packed){await drop([{id}]);st.done=false;throw new Error("cut short")}
 }catch(e){st.error=String(e?.message||e)}finally{clearTimeout(calm)}
}
// Runs inside the page, where the address of the video that is on the screen is already known. Asks Facebook for nothing.
function findInPage(mark,given){
 const el=document.querySelector(`[data-dossier-v="${mark}"]`);if(!el)return null;
 const post=el.closest("[data-dossier-p]"),KEY=/^(playable_url(_quality_hd)?|browser_native_(hd|sd)_url|progressive_url|(hd|sd)_?src(_no_ratelimit)?)$/i,good=u=>typeof u==="string"&&/^https:\/\/[^/]+\.fbcdn\.net\/.*\.mp4/.test(u),hd=(k,o)=>/hd/i.test(k)||/hd/i.test(o?.metadata?.quality||"")?2:1;
 const holder=el.closest("[data-video-id]")||el.parentElement?.querySelector("[data-video-id]"),id=holder?.getAttribute("data-video-id")||given||"";
 const dig=root=>{const out=[],seen=new WeakSet;let left=20000;const go=(o,own,d)=>{if(!o||typeof o!=="object"||d>14||left--<0||seen.has(o)||o instanceof Node||o===window)return;seen.add(o);let my=own;try{const v=o.videoId??o.videoID??o.video_id??o.id;if(/^\d{6,}$/.test(String(v)))my=String(v)}catch(e){}
   for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store)$/.test(k))continue;let v;try{v=o[k]}catch(e){continue}if(KEY.test(k)&&good(v))out.push({url:v,own:my,q:hd(k,o)});else if(v&&typeof v==="object")go(v,my,d+1)}};go(root,"",0);return out};
 // Never guess: the address must belong to this video, or be the only video there is.
 const choose=l=>{if(!l.length)return null;const mine=id?l.filter(x=>x.own===id):[],set=mine.length?mine:id&&l.some(x=>x.own)?[]:l;if(!set.length||new Set(set.map(x=>x.own)).size>1)return null;return set.sort((a,b)=>b.q-a.q)[0].url};
 if(good(el.currentSrc))return el.currentSrc;
 const fk=Object.keys(el).find(k=>k.startsWith("__reactFiber$"));let f=fk&&el[fk];
 for(let i=0;f&&i<80;i++,f=f.return){const l=dig(f.memoizedProps);if(l.length){const u=choose(l);if(u)return u;break}if(post&&f.stateNode===post)break}
 if(id)for(const s of document.querySelectorAll('script[type="application/json"]')){const t=s.textContent;if(!t.includes(id)||!t.includes(".mp4"))continue;try{const u=choose(dig(JSON.parse(t)).filter(x=>x.own===id));if(u)return u}catch(e){}}
 return null;
}

// Tells an open copy of the app that something is waiting. False when none is open.
async function nudge(){const{app}=await chrome.storage.session.get("app");if(!app)return false;try{await chrome.tabs.sendMessage(app.tab,{to:"dossier",go:1});return app.tab}catch(e){return false}}
async function toApp(show){
 const id=await nudge();if(id&&show)chrome.tabs.sendMessage(id,{to:"dossier",show}).catch(()=>{});if(id)try{const t=await chrome.tabs.update(id,{active:true});await chrome.windows.update(t.windowId,{focused:true});return}catch(e){}
 const{home}=await chrome.storage.local.get("home");await chrome.tabs.create({url:home||HOME});
}
async function save(post){
 const id=crypto.randomUUID();await inTurn(async()=>keep([...await waiting(),{...post,id}]));
 if(!post.direct){await toApp();return{ok:true}}
 if(await nudge())for(let i=0;i<(taking.has(id)||post.videos?.length?250:25)&&!results.has(id);i++)await new Promise(r=>setTimeout(r,160));
 const r=results.get(id)||{state:"waiting"};results.delete(id);taking.delete(id);return{ok:true,...r};
}

chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(from.id!==chrome.runtime.id)return;
 const jobs={
  save:()=>save(m.post),
  open:async()=>{await toApp(m.show);return{ok:true}},
  count:async()=>({n:(await waiting()).length}),
  findVideo:async()=>{const[r]=await chrome.scripting.executeScript({target:{tabId:from.tab.id,frameIds:[from.frameId]},world:"MAIN",func:findInPage,args:[m.mark,m.id||""]});return{url:r?.result||""}},
  loadVideo:async()=>{const id=crypto.randomUUID();loadVideo(id,m.url);return{id}},
  loading:async()=>{const{stop,...s}=loads.get(m.id)||{error:"stopped"};return s},
  stopVideo:async()=>{loads.get(m.id)?.stop();return{}},
  putImage:async()=>{const b=await(await fetch(m.data)).blob(),id=crypto.randomUUID();if(!/^image\//.test(b.type))return{};await files("readwrite",s=>s.put(b,id));return{id}},
  // Dossier has a window open, or could not take the post. A post that failed goes to the back so it does not hold up the others.
  busy:async()=>{results.set(m.id,{state:"busy"});setTimeout(()=>results.delete(m.id),1e4);return{}},
  took:async()=>{taking.add(m.id);setTimeout(()=>taking.delete(m.id),6e4);return{}},
  bad:()=>inTurn(async()=>{const l=await waiting(),p=l.find(p=>p.id===m.id);if(p)await keep([...l.filter(x=>x!==p),{...p,tries:(p.tries||0)+1}]);return{}}),
  piece:async()=>{const b=await files("readonly",s=>s.get(m.id));if(!b)return{};const a=new Uint8Array(await b.slice(m.at,m.at+3e6).arrayBuffer());let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return{data:btoa(s),size:b.size,type:b.type}},
  // A picture the page itself may not hand over. Only from Facebook's own picture servers.
  image:async()=>{const u=new URL(m.url);if(u.protocol!=="https:"||!/\.fbcdn\.net$/.test(u.hostname))return{};const r=await fetch(u,{credentials:"omit",cache:"force-cache"}),b=await r.blob();if(!r.ok||!/^image\//.test(b.type)||b.size>8e6)return{};const a=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return{url:`data:${b.type};base64,${btoa(s)}`}},
  shot:async()=>({url:await chrome.tabs.captureVisibleTab(from.tab.windowId,{format:"png"})}),
  // The copy of the app that was open last is the one that gets the posts.
  hello:async()=>{if(m.first)await inTurn(async()=>{const l=await waiting();if(l.some(p=>p.tries))await keep(l.map(p=>({...p,tries:0})))});await chrome.storage.session.set({app:{tab:from.tab.id}});await chrome.storage.local.set({home:from.url.split(/[?#]/)[0],lang:m.lang==="bn"?"bn":"en",topics:(m.topics||[]).map(String)});return{ok:true}},
  next:async()=>({post:(await waiting()).find(p=>(p.tries||0)<3)||null}),
  done:()=>inTurn(async()=>{results.set(m.id,{state:m.state,added:m.added,video:m.video,post:m.post,board:m.board});setTimeout(()=>results.delete(m.id),1e4);const l=await waiting();await keep(l.filter(p=>p.id!==m.id));await drop(attached(l.find(p=>p.id===m.id)));return{ok:true}})
 };
 if(!Object.hasOwn(jobs,m.do))return;
 jobs[m.do]().then(reply,e=>reply({error:String(e?.message||e)}));return true;
});
