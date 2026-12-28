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
chrome.runtime.onInstalled.addListener(async d=>{
 if(d.reason==="install")chrome.tabs.create({url:chrome.runtime.getURL("setup.html")});
 const all=await chrome.permissions.contains({origins:["<all_urls>"]});await chrome.storage.local.set({shots:all});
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
const attached=p=>[...(p?.videos||[]),...(p?.images||[]),p?.shot].filter(v=>v?.id);
const drop=l=>l?.length?files("readwrite",s=>{l.forEach(v=>s.delete(v.id))}).catch(()=>{}):0;
chrome.runtime.onStartup.addListener(async()=>{const on=new Set((await waiting()).flatMap(p=>attached(p).map(v=>v.id))),l=await files("readonly",s=>s.getAllKeys());drop(l.filter(k=>!on.has(k)).map(id=>({id})))});
const parcels=new Map,loads=new Map,MAX=4e8;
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
// Also inside the page: the time and address of the post, from the part of the page that draws its date.
function metaInPage(mark){
 const post=document.querySelector(`[data-dossier-m="${mark}"]`);if(!post)return null;
 const find=(o,d,seen)=>{if(!o||typeof o!=="object"||d>5||seen.size>3000||seen.has(o)||o instanceof Node||o===window)return null;seen.add(o);try{const t=o.creation_time;if(Number.isInteger(t)&&t>1e9&&t<4e9){const u=[o.url,o.wwwURL,o.permalink_url].find(u=>typeof u==="string"&&/^https:\/\/(www|web|m)\.facebook\.com\//.test(u));return{time:t,url:u||""}}}catch(e){}
  for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store|attached_story)$/.test(k))continue;let v;try{v=o[k]}catch(e){continue}if(v&&typeof v==="object"){const r=find(v,d+1,seen);if(r)return r}}return null};
 const links=[...post.querySelectorAll("a")].filter(a=>{const c=a.closest('[role="article"]');return!c||c===post||!c.hasAttribute("aria-label")}).slice(0,14);
 for(const a of links){const k=Object.keys(a).find(k=>k.startsWith("__reactFiber$"));let f=k&&a[k];for(let i=0;f&&i<30&&f.stateNode!==post;i++,f=f.return){const seen=new Set;let r=find(f.memoizedProps,0,seen);if(!r&&typeof f.type==="function")for(let q=f.memoizedState,n=0;q&&typeof q==="object"&&n<40&&!r;n++,q=q.next)r=find(q.memoizedState,0,seen);if(r)return r}}
 return null;
}
// Runs inside the page, where the address of the video that is on the screen is already known. Asks Facebook for nothing.
function findInPage(mark,given){
 const el=document.querySelector(`[data-dossier-v="${mark}"]`);if(!el)return{};
 const post=el.closest("[data-dossier-p]"),KEY=/^(playable_url(_quality_hd)?|browser_native_(hd|sd)_url|progressive_url|(hd|sd)_?src(_no_ratelimit)?)$/i,good=u=>typeof u==="string"&&/^https:\/\/[^/]+\.fbcdn\.net\/.*\.mp4/.test(u),hd=(k,o)=>/hd/i.test(k)||/hd/i.test(o?.metadata?.quality||"")?2:1;
 const holder=el.closest("[data-video-id]")||el.parentElement?.querySelector("[data-video-id]"),fk=Object.keys(el).find(k=>k.startsWith("__reactFiber$")),up=function*(n){for(let f=fk&&el[fk],i=0;f&&i<n;i++,f=f.return)yield f};
 let id=holder?.getAttribute("data-video-id")||"";
 // The player is told the number of its video a few steps above the video itself.
 if(!id)for(const f of up(60)){if(post&&f.stateNode===post)break;const p=f.memoizedProps;if(!p||typeof p!=="object")continue;const v=[p,p.video,p.videoData,p.playerProps,p.coreVideoPlayerMetaData].flatMap(o=>o&&typeof o==="object"?[o.videoFBID,o.videoID,o.videoId,o.video_id]:[]).find(v=>/^\d{6,}$/.test(String(v)));if(v){id=String(v);break}}
 id||=given||"";
 const dig=root=>{const out=[],seen=new WeakSet;let left=20000;const go=(o,own,d)=>{if(!o||typeof o!=="object"||d>14||left--<0||seen.has(o)||o instanceof Node||o===window)return;seen.add(o);let my=own;try{const v=o.videoFBID??o.videoId??o.videoID??o.video_id??o.id;if(/^\d{6,}$/.test(String(v)))my=String(v)}catch(e){}
   for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store)$/.test(k))continue;let v;try{v=o[k]}catch(e){continue}if(KEY.test(k.split("(")[0])&&good(v))out.push({url:v,own:my,q:hd(k,o)});else if(v&&typeof v==="object")go(v,my,d+1)}};go(root,"",0);return out};
 // Never guess: the address must belong to this video, or be the only video there is.
 const choose=l=>{if(!l.length)return null;const mine=id?l.filter(x=>x.own===id):[],set=mine.length?mine:id&&l.some(x=>x.own)?[]:l;if(!set.length||new Set(set.map(x=>x.own)).size>1)return null;return set.sort((a,b)=>b.q-a.q)[0].url};
 if(good(el.currentSrc))return{url:el.currentSrc,id};
 let steps=0;for(const f of up(80)){const l=dig(f.memoizedProps);if(!l.length&&typeof f.type==="function")for(let q=f.memoizedState,n=0;q&&typeof q==="object"&&n<40;n++,q=q.next)l.push(...dig(q.memoizedState));if(l.length){const u=choose(l);if(u)return{url:u,id};break}if(post&&f.stateNode===post||++steps>80)break}
 if(!id)return{};
 for(const s of document.querySelectorAll('script[type="application/json"]')){const t=s.textContent;if(!t.includes(id)||!t.includes(".mp4"))continue;try{const u=choose(dig(JSON.parse(t)).filter(x=>x.own===id));if(u)return{url:u,id}}catch(e){}}
 // What Facebook has already loaded for this page, kept by the number of each video.
 try{
  const env=v=>v&&typeof v==="object"?typeof v.getStore==="function"?v:typeof v.environment?.getStore==="function"?v.environment:null:null;let e=null;for(const f of up(3000))if(e=env(f.memoizedProps?.value)||env(f.memoizedProps?.environment)||env(f.memoizedProps))break;
  const src=e?.getStore().getSource();if(src){const l=[],seen=new Set,walk=(k,d)=>{if(d>5||seen.has(k)||seen.size>400)return;seen.add(k);const o=src.get(k);if(!o)return;for(const[n,v]of Object.entries(o)){if(good(v)&&KEY.test(n.split("(")[0]))l.push({url:v,own:id,q:hd(n,o)});else if(v&&typeof v==="object"){if(v.__ref)go(v.__ref,d);else if(Array.isArray(v.__refs))v.__refs.forEach(x=>x&&go(x,d));else dig(v).forEach(x=>l.push({...x,own:id}))}}},
   // Never into another video that this one points to.
   go=(k,d)=>{const t=src.get(k);if(t&&!(t.__typename==="Video"&&k!==id)&&!/^(User|Page|Story|Feedback|Group)$/.test(t.__typename))walk(k,d+1)};walk(id,0);const u=choose(l);if(u)return{url:u,id}}
 }catch(e){}
 return{id};
}

// Tells an open copy of the app that something is waiting. False when none is open.
async function nudge(){const{app}=await chrome.storage.session.get("app");if(!app)return false;try{await chrome.tabs.sendMessage(app.tab,{to:"dossier",go:1});return app.tab}catch(e){return false}}
async function toApp(show){
 const id=await nudge();if(id&&show)chrome.tabs.sendMessage(id,{to:"dossier",show}).catch(()=>{});if(id)try{const t=await chrome.tabs.update(id,{active:true});await chrome.windows.update(t.windowId,{focused:true});return}catch(e){}
 const{home}=await chrome.storage.local.get("home");await chrome.tabs.create({url:home||HOME});
}
// Where each saved post ended up, so it can still be changed from Facebook a moment later.
const placed=async(id,post)=>{const{put=[]}=await chrome.storage.session.get("put");if(post===undefined)return put.find(p=>p[0]===id)?.[1];await chrome.storage.session.set({put:[...put,[id,post]].slice(-60)})};
async function after(m){
 const here=await inTurn(async()=>{const l=await waiting(),p=l.find(p=>p.id===m.id);if(!p||taking.has(m.id))return false;if(m.op==="undo"){await keep(l.filter(x=>x!==p));await drop(attached(p))}else if(m.op==="topic")await keep(l.map(x=>x===p?{...p,topic:m.value}:x));else return false;return true});if(here)return{ok:true};
 const post=m.post||await placed(m.id),{app}=await chrome.storage.session.get("app");if(!post||!app)return{};
 return await chrome.tabs.sendMessage(app.tab,{to:"dossier",call:{op:m.op,value:m.value,post}}).catch(()=>null)||{};
}
async function save(post){
 const id=crypto.randomUUID();if(post.toQ&&!post.to)post={...post,to:await placed(post.toQ)||0};await inTurn(async()=>keep([...await waiting(),{...post,id}]));
 if(!post.direct){await toApp();return{ok:true}}
 if(await nudge())for(let i=0;i<(taking.has(id)||post.videos?.length?250:25)&&!results.has(id);i++)await new Promise(r=>setTimeout(r,160));
 const r=results.get(id)||{state:"waiting",topic:post.topic};results.delete(id);taking.delete(id);return{ok:true,id,...r};
}

chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(from.id!==chrome.runtime.id)return;
 const jobs={
  save:()=>save(m.post),
  open:async()=>{await toApp(m.show);return{ok:true}},
  count:async()=>({n:(await waiting()).length}),
  findVideo:async()=>{const[r]=await chrome.scripting.executeScript({target:{tabId:from.tab.id,frameIds:[from.frameId]},world:"MAIN",func:findInPage,args:[m.mark,m.id||""]});return r?.result||{}},
  loadVideo:async()=>{const id=crypto.randomUUID();loadVideo(id,m.url);return{id}},
  // A recording made on the page arrives in pieces.
  putPiece:async()=>{const id=m.id||crypto.randomUUID(),l=parcels.get(id)||[];const t=atob(m.data),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);l.push(a);parcels.set(id,l);if(m.last){parcels.delete(id);if(!/^video\/[\w-]+$/.test(m.type))return{};await files("readwrite",s=>s.put(new Blob(l,{type:m.type}),id))}return{id}},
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
  // Only while that page is the one on the screen, so another tab is never pictured.
  shot:async()=>{const on=async()=>(await chrome.tabs.get(from.tab.id)).active;if(!await on())return{};const url=await chrome.tabs.captureVisibleTab(from.tab.windowId,{format:"png"});return await on()?{url}:{}},
  findMeta:async()=>{const[r]=await chrome.scripting.executeScript({target:{tabId:from.tab.id,frameIds:[from.frameId]},world:"MAIN",func:metaInPage,args:[m.mark]});return r?.result||{}},
  setup:async()=>{await chrome.tabs.create({url:chrome.runtime.getURL("setup.html")});return{}},
  after:()=>after(m),
  // The copy of the app that was open last is the one that gets the posts.
  hello:async()=>{if(m.first)await inTurn(async()=>{const l=await waiting();if(l.some(p=>p.tries))await keep(l.map(p=>({...p,tries:0})))});await chrome.storage.session.set({app:{tab:from.tab.id}});await chrome.storage.local.set({home:from.url.split(/[?#]/)[0],lang:m.lang==="bn"?"bn":"en",topics:(m.topics||[]).map(String),cases:(m.cases||[]).map(c=>({id:+c.id,name:String(c.name||"")}))});const{marks={}}=await chrome.storage.local.get("marks"),ids=new Set((m.cases||[]).map(c=>String(c.id)));for(const k of Object.keys(marks))if(!ids.has(k))delete marks[k];marks[+m.case||0]=(m.saved||[]).map(String);await chrome.storage.local.set({marks});return{ok:true}},
  next:async()=>({post:(await waiting()).find(p=>(p.tries||0)<3)||null}),
  done:()=>inTurn(async()=>{results.set(m.id,{state:m.state,added:m.added,video:m.video,post:m.post,board:m.board,topic:m.topic,case:m.case});await placed(m.id,m.post);setTimeout(()=>results.delete(m.id),1e4);const l=await waiting();await keep(l.filter(p=>p.id!==m.id));await drop(attached(l.find(p=>p.id===m.id)));return{ok:true}})
 };
 if(!Object.hasOwn(jobs,m.do))return;
 jobs[m.do]().then(reply,e=>reply({error:String(e?.message||e)}));return true;
});
