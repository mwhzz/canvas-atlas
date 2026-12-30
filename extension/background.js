// Saves what the person picked. No post is read without a click.
importScripts("mux.js");
const HOME="https://mwhzz.github.io/canvas-atlas/";
const FB=/^https:\/\/(([\w-]+\.)?facebook|x|twitter|www\.youtube)\.com\//;

// Is there a newer version? Asked at most every six hours, from the site and from where its files are kept. Only the number is read here.
const HOMES=[HOME,"https://raw.githubusercontent.com/mwhzz/canvas-atlas/main/"],newer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);for(let i=0;i<4;i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0);return false};
async function fresh(now){
 const have=chrome.runtime.getManifest().version,{news}=await chrome.storage.local.get("news"),out=n=>n.version&&newer(n.version,have)?{ok:true,version:n.version,from:n.from}:{ok:!!n.ok};if(!now&&news&&Date.now()-news.at<(news.ok?216e5:6e5))return out(news);
 // With Dossier in a folder on the computer nothing asks the internet by itself.
 if(!now&&/^file:/.test((await chrome.storage.local.get("home")).home||""))return{};
 const l=(await Promise.all(HOMES.map(async from=>{try{const r=await fetch(from+"extension/manifest.json?t="+Date.now(),{cache:"no-store",signal:AbortSignal.timeout(8000)}),v=r.ok&&(await r.json()).version;return/^\d+(\.\d+){1,3}$/.test(v)?{version:v,from}:null}catch(e){return null}}))).filter(Boolean),best=l.reduce((a,b)=>!a||newer(b.version,a.version)?b:a,null),n={at:Date.now(),ok:!!best,...best};
 await chrome.storage.local.set({news:n});return out(n);
}
// With a password lock on Dossier, the names of its cases, its topics and which posts it has are kept only in memory, never on the disk.
const NAMES=["topics","cases","marks"];chrome.storage.session.setAccessLevel?.({accessLevel:"TRUSTED_AND_UNTRUSTED_CONTEXTS"}).catch(()=>{});
const isOn=async()=>(await chrome.storage.local.get("button")).button!==false;
async function start(tab,hint){
 if(!FB.test(tab?.url||"")||!await isOn()){try{await chrome.action.openPopup()}catch(e){}return}
 const target={tabId:tab.id};if(hint)await chrome.scripting.executeScript({target,func:h=>{window.dossierHint=h},args:[hint]});
 await chrome.scripting.executeScript({target,func:()=>{window.dossierAsk=true}});await chrome.scripting.executeScript({target,files:["pick.js"]});
}
chrome.commands.onCommand.addListener((c,t)=>{if(c==="pick")start(t)});
// Switched off, it shows nothing on any page, remembers no videos, and says so on its icon.
async function showOn(){
 const on=await isOn(),n=(await waiting()).length;chrome.contextMenus.update("save",{visible:on},()=>chrome.runtime.lastError);
 await chrome.action.setBadgeBackgroundColor({color:on||n?"#ff7a33":"#77777c"});await chrome.action.setBadgeText({text:[...grabs.values()].some(g=>g.state==="run")?"↓":n?String(n):on?"":"OFF"});if(!on){inHear=inHear.then(async()=>{heard={};await chrome.storage.session.remove("heard")}).catch(()=>{})}
}
chrome.storage.onChanged.addListener((c,area)=>{if(area==="local"&&c.button)showOn()});
chrome.runtime.onStartup.addListener(()=>{showOn();fresh().catch(()=>{})});
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>chrome.contextMenus.create({id:"save",title:/^bn/i.test(chrome.i18n.getUILanguage())?"পোস্টটি Dossier-এ সেভ করুন":"Save this post to Dossier",contexts:["page","image","link","selection","video"],documentUrlPatterns:["https://*.facebook.com/*","https://x.com/*","https://twitter.com/*","https://www.youtube.com/*"]},()=>showOn())));
chrome.contextMenus.onClicked.addListener((i,t)=>start(t,{src:i.srcUrl||"",link:i.linkUrl||"",sel:!!i.selectionText}));

// After installing or updating, pages that are already open work without a reload.
chrome.runtime.onInstalled.addListener(async d=>{
 if(d.reason==="install")chrome.tabs.create({url:chrome.runtime.getURL("setup.html")});
 // The page of the update closes when the extension restarts. It comes back once to say that it worked.
 if(d.reason==="update"&&(await chrome.storage.local.get("updated")).updated)chrome.tabs.create({url:chrome.runtime.getURL("setup.html#update")});
 const all=await chrome.permissions.contains({origins:["<all_urls>"]});if(!all)await chrome.storage.local.set({shots:false});
 for(const c of chrome.runtime.getManifest().content_scripts)for(const t of await chrome.tabs.query({url:c.matches.filter(m=>m.startsWith("https"))}))chrome.scripting.executeScript({target:{tabId:t.id},files:c.js}).catch(()=>{});
 await showOn();
});

// Posts wait here until the app says it has them, so nothing is lost if the app is closed or locked.
const waiting=async()=>(await chrome.storage.local.get("queue")).queue||[];
const keep=async queue=>{await chrome.storage.local.set({queue});await showOn()};
let line=Promise.resolve();
const inTurn=fn=>line=line.then(fn,fn);
const safeName=n=>String(n||"").normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g," ").replace(/^[. ]+|[. ]+$/g,"").slice(-150)||"document";
const results=new Map,taking=new Set;

// Videos wait as files in the extension's own storage, because they are too large for a message.
const files=(mode,fn)=>new Promise((ok,no)=>{const r=indexedDB.open("files",1);r.onupgradeneeded=()=>r.result.createObjectStore("f");r.onerror=()=>no(r.error);r.onsuccess=()=>{const t=r.result.transaction("f",mode),q=fn(t.objectStore("f"));t.oncomplete=()=>{r.result.close();ok(q?.result)};t.onerror=t.onabort=()=>{r.result.close();no(t.error)}}});
const attached=p=>[...(p?.videos||[]),...(p?.images||[]),...(p?.docs||[]),...(p?.comments||[]).flatMap(c=>c.pics||[]),p?.shot].filter(v=>v?.id);
const drop=l=>l?.length?files("readwrite",s=>{l.forEach(v=>s.delete(v.id))}).catch(()=>{}):0;
chrome.runtime.onStartup.addListener(async()=>{const on=new Set((await waiting()).flatMap(p=>attached(p).map(v=>v.id))),l=await files("readonly",s=>s.getAllKeys());drop(l.filter(k=>!on.has(k)).map(id=>({id})))});
const parcels=new Map,loads=new Map,MAX=4e8;
const OURS=/(^|\.)fbcdn\.net$|^video\.twimg\.com$/;
// What the address of a video says about itself. Facebook writes the number of the video in it, X puts it in the path.
function about(url){
 try{
  const u=new URL(url);if(u.protocol!=="https:"||!OURS.test(u.hostname))return null;
  if(u.hostname==="video.twimg.com"){const m=/\/(\d{6,})\/.*\.m3u8$/.exec(u.pathname);return m&&!/\/(avc1|mp4a|hevc|hvc1)\//.test(u.pathname)?{url,id:m[1],kind:"list"}:null}
  if(!/\.mp4$/.test(u.pathname))return null;["bytestart","byteend"].forEach(k=>u.searchParams.delete(k));const e=JSON.parse(atob(u.searchParams.get("efg").replace(/-/g,"+").replace(/_/g,"/"))),tag=String(e.vencode_tag||"");
  return{url:u.href,id:String(e.video_id||""),len:+e.duration_s||0,rate:+e.bitrate||0,tag,kind:/audio/i.test(tag)?"sound":/dash/i.test(tag)?"picture":"whole"};
 }catch(e){return null}
}
// The addresses of the videos that played in each tab, so the one that is saved can be found. Kept in memory only, until the tab or the browser is closed.
let heard=null;const hear=async()=>heard||=(await chrome.storage.session.get("heard")).heard||{};
const onVideo=d=>{if(d.tabId<0)return;const a=about(d.url);if(!a?.id)return;inHear=inHear.then(async()=>{if(!await isOn())return;const h=await hear(),l=h[d.tabId]||=[],i=l.findIndex(x=>x.id===a.id&&x.kind===a.kind&&x.tag===a.tag);if(i>=0&&l[i].url===a.url)return;if(i>=0)l.splice(i,1);l.push(a);if(l.length>120)l.splice(0,l.length-120);await chrome.storage.session.set({heard:h})}).catch(()=>{})};
let inHear=Promise.resolve();
chrome.webRequest.onBeforeRequest.addListener(onVideo,{urls:["https://*.fbcdn.net/*.mp4*","https://video.twimg.com/*.m3u8*"]});
chrome.tabs.onRemoved.addListener(id=>{inHear=inHear.then(async()=>{const h=await hear();if(h[id]){delete h[id];await chrome.storage.session.set({heard:h})}}).catch(()=>{})});
// Every way to get this video, best first. Never guesses: the number must match, or the length when only one video has it.
async function waysTo(tab,r,len){
 const ways=[],all=[...(r.tracks||[]).map(about).filter(Boolean),...((await hear())[tab]||[])];if(r.url&&!/^(sound|picture)$/.test(about(r.url)?.kind))ways.push({url:r.url});
 let mine=r.id?all.filter(a=>a.id===r.id):[];
 if(!mine.length&&len>0){const near=all.filter(a=>a.len&&Math.abs(a.len-len)<1.01);if(new Set(near.map(a=>a.id)).size===1)mine=near}
 const old=a=>/h264|avc|baseline/i.test(a.tag)?1:0,best=k=>mine.filter(a=>a.kind===k).sort((a,b)=>k==="sound"?/xhe/i.test(a.tag)-/xhe/i.test(b.tag)||b.rate-a.rate:old(b)-old(a)||b.rate-a.rate)[0]?.url;
 const whole=best("whole"),v=best("picture"),a=best("sound"),list=best("list");if(whole)ways.push({url:whole});if(v)ways.push({v,a});if(list)ways.push({list});return ways;
}
// The helper on this computer gets videos from YouTube and many other sites. It runs for one download at a time and ends with it.
const helped=(msg,on)=>new Promise((ok,no)=>{
 let port;try{port=chrome.runtime.connectNative("com.dossier.helper")}catch(e){return no(new Error("helper"))}
 let heard=false;on?.({stop:()=>{port.disconnect();no(new Error("stopped"))}});
 port.onMessage.addListener(r=>{heard=true;if(r.error)return no(new Error(r.error));if(r.done||r.ok){ok(r);port.disconnect();return}on?.(r)});
 port.onDisconnect.addListener(()=>{const e=chrome.runtime.lastError?.message||"";no(new Error(heard?"The helper stopped":"helper "+e))});port.postMessage(msg);
});
const WANTS=/^(2160|1440|1080|720|480|360|audio|subs)$/,TYPES={mp4:"video/mp4",webm:"video/webm",mkv:"video/x-matroska",mp3:"audio/mpeg",m4a:"audio/mp4",srt:"text/plain"};
async function viaHelper(url,want,send,st){
 const parts=[],o={info:{},files:[]};
 await helped({op:"get",url,want:WANTS.test(want)?want:"1080",send},r=>{if(r.stop)st.stop=r.stop;if(r.info)o.info=r.info;if(r.files)o.files=r.files;if("p"in r)Object.assign(st,{p:r.p,speed:r.speed,step:r.part});if(r.joining)st.joining=true;if(r.data){const t=atob(r.data),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);(parts[r.file]||=[]).push(a);st.got+=a.length}});
 o.blobs=o.files.map((f,i)=>parts[i]&&new Blob(parts[i],{type:TYPES[f.name.split(".").pop().toLowerCase()]||"application/octet-stream"}));return o;
}
// Downloads started from the small window. They go on when it is closed.
const grabs=new Map;
// Work that must go on when the small window is closed. It is listed there, and the browser is kept from putting the extension to sleep.
async function track(id,name,fn){
 const g={id:id||crypto.randomUUID(),at:Date.now(),name:String(name).slice(0,150),kind:"save",state:"run",got:0},awake=setInterval(()=>chrome.runtime.getPlatformInfo().catch(()=>{}),2e4);grabs.set(g.id,g);showOn();
 try{const r=await fn();Object.assign(g,r?.ok?{state:"done",kept:r.state==="waiting"?"later":"yes",post:r.post}:{state:"error",error:"save"});return r}catch(e){g.state="error";g.error="save";throw e}finally{clearInterval(awake);showOn()}
}
async function grab(id,m){
 const st=grabs.get(id);
 try{
  const o=await viaHelper(m.url,m.want,!!m.keep,st),i=o.info;st.file=o.files[0]?.name||"";st.name=i.title||st.name;st.p=100;
  if(m.keep){
   const put=async b=>{const k=crypto.randomUUID();await files("readwrite",s=>s.put(b,k));return k},videos=[],docs=[];
   for(const[n,b]of o.blobs.entries())if(b)/^video\/(mp4|webm)$/.test(b.type)?videos.push({id:await put(b)}):docs.push({id:await put(b),name:o.files[n].name});
   st.big=o.blobs.some(b=>!b);let images=[];try{const u=new URL(i.thumbnail),r=await fetch(u),b=await r.blob();if(r.ok&&/^image\/(jpeg|png|webp)$/.test(b.type)&&b.size<8e6)images=[{id:await put(b)}]}catch(e){}
   const d=/^(\d{4})(\d\d)(\d\d)$/.exec(i.upload_date||""),t=i.timestamp?new Date(i.timestamp*1000):null,two=n=>String(n).padStart(2,"0"),n=v=>v==null?"":String(v);
   const r=await save({direct:true,site:"auto",kind:"company",who:i.channel||i.uploader||new URL(m.url).hostname.replace(/^www\./,""),profile:i.uploader_url||i.channel_url||"",title:i.title||"",text:i.description||"",link:/^https:/.test(i.webpage_url)?i.webpage_url:m.url,date:t?`${t.getFullYear()}-${two(t.getMonth()+1)}-${two(t.getDate())}`:d?d.slice(1).join("-"):"",time:t?two(t.getHours())+":"+two(t.getMinutes()):"",like:n(i.like_count),com:n(i.comment_count),views:n(i.view_count),videos,docs,images,at:Date.now()}).then(later);st.kept=r.state==="waiting"?"later":"yes";
  }
  st.state="done";
 }catch(e){st.state=e.message==="stopped"?"stopped":"error";st.error=e.message}
 delete st.stop;if(![...grabs.values()].some(g=>g.state==="run"))await showOn();
}
async function loadVideo(id,way){
 const st={got:0,total:0},ac=new AbortController;let calm;const wake=()=>{clearTimeout(calm);calm=setTimeout(()=>ac.abort(),3e4)};st.stop=()=>ac.abort();loads.set(id,st);setTimeout(()=>loads.delete(id),36e5);wake();
 const open=async url=>{const u=new URL(url);if(u.protocol!=="https:"||!OURS.test(u.hostname))throw new Error("address");["bytestart","byteend"].forEach(k=>u.searchParams.delete(k));const r=await fetch(u,{credentials:"omit",signal:ac.signal});if(!r.ok)throw new Error("no video "+r.status);wake();return r};
 const pull=async(url,count=true)=>{
  const r=await open(url),type=(r.headers.get("content-type")||"").split(";")[0],size=r.headers.get("content-encoding")?0:+r.headers.get("content-length")||0;if(!/^(video|audio)\//.test(type)&&count)throw new Error("no video");if(count)st.total+=size;if(st.total>MAX)throw new Error("large");
  const parts=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;wake();parts.push(value);n+=value.length;st.got+=value.length;if(st.got>MAX){rd.cancel();throw new Error("large")}}
  if(size&&n<size)throw new Error("cut short");return{parts,type};
 },bytes=async l=>new Uint8Array(await new Blob(l).arrayBuffer());
 // X gives a list of small parts. The largest picture that plays everywhere is taken, with its sound.
 const parts=async url=>{
  const t=await(await open(url)).text(),map=/#EXT-X-MAP:.*?URI="([^"]+)"/.exec(t)?.[1],l=[...new Set([map,...t.split(/\r?\n/).filter(x=>x&&x[0]!=="#")].filter(Boolean))].map(x=>new URL(x,url).href);if(!map||/#EXT-X-KEY:(?!METHOD=NONE)/.test(t))throw new Error("list");
  const out=[];for(let i=0;i<l.length;i+=4)out.push(...(await Promise.all(l.slice(i,i+4).map(u=>pull(u,false)))).flatMap(x=>x.parts));return bytes(out);
 };
 const list=async url=>{
  const t=await(await open(url)).text(),rows=t.split(/\r?\n/),l=rows.flatMap((x,i)=>x.startsWith("#EXT-X-STREAM-INF")?[{x,u:rows.slice(i+1).find(y=>y&&y[0]!=="#"),r:+/[:,]BANDWIDTH=(\d+)/.exec(x)?.[1]||0,o:/avc1/.test(x)}]:[]).sort((a,b)=>b.o-a.o||b.r-a.r)[0];if(!l?.u)return[await parts(url)];
  const g=/AUDIO="([^"]+)"/.exec(l.x)?.[1],s=g&&rows.find(x=>x.startsWith("#EXT-X-MEDIA")&&x.includes(`GROUP-ID="${g}"`)&&/URI="/.test(x));
  return Promise.all([l.u,s&&/URI="([^"]+)"/.exec(s)[1]].filter(Boolean).map(u=>parts(new URL(u,url).href)));
 };
 try{
  let blob;if(way.page){clearTimeout(calm);const{want}=await chrome.storage.local.get("want"),o=await viaHelper(way.page,/^\d+$/.test(want)?want:way.len>1500?"720":"1080",true,st),at=o.blobs.findIndex(b=>b&&/^video\/(mp4|webm)$/.test(b.type));if(at<0)throw new Error(o.files.length?"large":"no video");blob=o.blobs[at]}
  else if(way.url){const r=await pull(way.url);if(!/^video\//.test(r.type))throw new Error("no video");blob=new Blob(r.parts,{type:r.type})}
  else blob=mp4.merge(way.list?await list(way.list):await Promise.all((await Promise.all([way.v,way.a].filter(Boolean).map(u=>pull(u)))).map(x=>bytes(x.parts))));
  await files("readwrite",s=>s.put(blob,id));Object.assign(st,{done:true,type:blob.type});
 }catch(e){ac.abort();st.error=String(e?.message||e)}finally{clearTimeout(calm)}
}
// On X, inside the page: the video files of this post, from what X has already loaded.
function findOnX(mark){
 const el=document.querySelector(`[data-dossier-v="${mark}"]`),art=el?.closest("article");if(!el)return{};
 const cover=(el.poster||el.querySelector?.("video")?.poster||el.querySelector?.("img")?.src||""),vid=el.tagName==="VIDEO"?el:el.querySelector("video"),num=/video_thumb\/(\d{6,})/.exec(cover)?.[1]||"";
 if(/^https:\/\/video\.twimg\.com\/.*\.mp4/.test(vid?.currentSrc||""))return{id:num,url:vid.currentSrc};
 const post=(art?.querySelector("a[href*='/status/'] time")?.closest("a").getAttribute("href")||location.pathname).match(/status\/(\d+)/)?.[1],fits=m=>m?.video_info?.variants,take=l=>{l=(l||[]).filter(fits);const at=[...(art?.querySelectorAll("video")||[])].indexOf(vid),m=num&&l.find(m=>String(m.id_str)===num||(m.media_url_https||"").includes("/"+num+"/"))||(l.length===1?l[0]:num?null:l[at]);if(!m)return null;const v=m.video_info.variants.filter(v=>v.content_type==="video/mp4"&&/^https:\/\/video\.twimg\.com\//.test(v.url)).sort((a,b)=>(b.bitrate||0)-(a.bitrate||0))[0];return{id:num||String(m.id_str||""),url:v?.url}};
 const fk=Object.keys(el).find(k=>k.startsWith("__reactFiber$"));let store=null;
 for(let f=fk&&el[fk],i=0;f&&i<4000;i++,f=f.return){const p=f.memoizedProps;if(!p||typeof p!=="object")continue;try{const t=p.tweet||p.data?.tweet;if(t&&(String(t.id_str)===post||num)){const r=take((t.extended_entities||t.entities)?.media);if(r?.url)return r}const s=p.store||p.value?.store;if(typeof s?.getState==="function"){store=s;break}}catch(e){}}
 try{
  const all=store?.getState().entities.tweets.entities||{},t=all[post],one=x=>take((x?.extended_entities||x?.entities)?.media);
  let r=one(t);if(!r?.url){const o=all[t?.quoted_status]||all[t?.retweeted_status];r=one(o)}if(r?.url)return r;
 }catch(e){}
 return{id:num};
}
// Also inside the page: the time and address of the post, from the part of the page that draws its date.
function metaInPage(mark){
 const post=document.querySelector(`[data-dossier-m="${mark}"]`);if(!post)return null;
 const find=(o,d,seen)=>{if(!o||typeof o!=="object"||d>5||seen.size>3000||seen.has(o)||o instanceof Node||o===window)return null;seen.add(o);try{const t=o.creation_time;if(Number.isInteger(t)&&t>1e9&&t<4e9){const u=[o.url,o.wwwURL,o.permalink_url].find(u=>typeof u==="string"&&/^https:\/\/(www|web|m)\.facebook\.com\//.test(u));return{time:t,url:u||""}}}catch(e){}
  for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store|attached_story)$/.test(k))continue;let v;try{v=o[k]}catch(e){continue}if(v&&typeof v==="object"){const r=find(v,d+1,seen);if(r)return r}}return null};
 // A second author means a shared post. Its day and address belong to the other post.
 const N='[data-ad-rendering-role="profile_name"]',from=[...post.querySelectorAll(N)].filter(e=>!e.parentElement.closest(N)&&!e.closest('[role="article"][aria-label]'))[1];
 const links=[...post.querySelectorAll("a")].filter(a=>{const c=a.closest('[role="article"]');return(!c||c===post||!c.hasAttribute("aria-label"))&&!(from&&(from.contains(a)||from.compareDocumentPosition(a)&4))}).slice(0,14);
 // A reel has no link on its time. Its date is kept beside the number of the reel, and only that one is used.
 const reel=/^\/reel\/(\d{6,})/.exec(location.pathname)?.[1];
 if(reel){
  let left=60000,hit=0;const seen=new Set,go=(o,own,d)=>{if(hit||!o||typeof o!=="object"||d>45||left--<0||seen.has(o)||o instanceof Node||o===window)return;seen.add(o);try{if([o.id,o.videoId,o.video_id].some(v=>String(v)===reel))own=true;const t=o.creation_time;if(own&&Number.isInteger(t)&&t>1e9&&t<4e9){hit=t;return}}catch(e){}for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store|feedback|comments)$/.test(k))continue;try{go(o[k],own,d+1)}catch(e){}}};
  for(const s of document.querySelectorAll('script[type="application/json"]'))if(!hit&&s.textContent.includes(reel)&&s.textContent.includes("creation_time"))try{go(JSON.parse(s.textContent),false,0)}catch(e){}
  if(!hit)for(const v of post.querySelectorAll("video")){const k=Object.keys(v).find(k=>k.startsWith("__reactFiber$"));for(let f=k&&v[k],i=0;f&&i<60&&!hit;i++,f=f.return){left=4000;go(f.memoizedProps,false,34)}}
  return hit?{time:hit,url:""}:null;
 }
 for(const a of links){const k=Object.keys(a).find(k=>k.startsWith("__reactFiber$"));let f=k&&a[k];for(let i=0;f&&i<30&&f.stateNode!==post;i++,f=f.return){const seen=new Set;let r=find(f.memoizedProps,0,seen);if(!r&&typeof f.type==="function")for(let q=f.memoizedState,n=0;q&&typeof q==="object"&&n<40&&!r;n++,q=q.next)r=find(q.memoizedState,0,seen);if(r)return r}}
 return null;
}
// On YouTube, inside the page: what the page already holds about the video with this number. After a change of video without a reload only the player has it, and what belongs to another video is never used.
function filmOnY(id){
 const l=[];for(const f of[()=>document.querySelector("#movie_player").getPlayerResponse(),()=>document.querySelector("#shorts-player").getPlayerResponse(),()=>document.querySelector("ytd-watch-flexy").playerData,()=>window.ytInitialPlayerResponse])try{l.push(f())}catch(e){}
 const its=l.filter(r=>r?.videoDetails?.videoId===id),d=its[0]?.videoDetails,m=its.map(r=>r.microformat?.playerMicroformatRenderer).find(Boolean)||{},b=m.liveBroadcastDetails||{};if(!d)return null;
 const s=v=>typeof v==="string"?v:"",live=d.isUpcoming?"soon":d.isLive||b.isLiveNow?"now":"",from=s(b.startTimestamp);
 return{id,title:s(d.title),text:s(d.shortDescription),who:s(d.author),profile:s(m.ownerProfileUrl).replace(/^http:/,"https:")||(/^UC[\w-]+$/.test(d.channelId)?"https://www.youtube.com/channel/"+d.channelId:""),day:from&&new Date(from)<=new Date?from:s(m.publishDate)||s(m.uploadDate),views:s(d.viewCount),len:+d.lengthSeconds||0,live,closed:d.isPrivate===true};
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
 const tracks=[],dig=root=>{const out=[],seen=new WeakSet;let left=20000;const go=(o,own,d)=>{if(!o||typeof o!=="object"||d>14||left--<0||seen.has(o)||o instanceof Node||o===window)return;seen.add(o);let my=own;try{const v=o.videoFBID??o.videoId??o.videoID??o.video_id??o.id;if(/^\d{6,}$/.test(String(v)))my=String(v)}catch(e){}
   for(const k of Object.keys(o)){if(/^(_owner|return|stateNode|alternate|sibling|child|_store)$/.test(k))continue;let v;try{v=o[k]}catch(e){continue}if(typeof v==="string"&&v.includes(".fbcdn.net")&&v.includes(".mp4")&&tracks.length<900&&/^(base_url|baseurl|url|.*manifest.*|playlist)$/i.test(k))tracks.push(...(v.startsWith("https:")?[v]:(v.replace(/&amp;/g,"&").match(/https:\/\/[^\s<>"]+\.mp4[^\s<>"]*/g)||[])));
    if(KEY.test(k.split("(")[0])&&good(v))out.push({url:v,own:my,q:hd(k,o)});else if(v&&typeof v==="object")go(v,my,d+1)}};go(root,"",0);return out};
 // Never guess: the address must belong to this video, or be the only video there is.
 const choose=l=>{if(!l.length)return null;const mine=id?l.filter(x=>x.own===id):[],set=mine.length?mine:id&&l.some(x=>x.own)?[]:l;if(!set.length||new Set(set.map(x=>x.own)).size>1)return null;return set.sort((a,b)=>b.q-a.q)[0].url};
 if(good(el.currentSrc))return{url:el.currentSrc,id};
 let steps=0;for(const f of up(80)){const l=dig(f.memoizedProps);if(!l.length&&typeof f.type==="function")for(let q=f.memoizedState,n=0;q&&typeof q==="object"&&n<40;n++,q=q.next)l.push(...dig(q.memoizedState));if(l.length){const u=choose(l);if(u)return{url:u,id,tracks};break}if(post&&f.stateNode===post||++steps>80)break}
 if(!id)return{};
 for(const s of document.querySelectorAll('script[type="application/json"]')){const t=s.textContent;if(!t.includes(id)||!t.includes(".mp4"))continue;try{const u=choose(dig(JSON.parse(t)).filter(x=>x.own===id));if(u)return{url:u,id,tracks}}catch(e){}}
 // What Facebook has already loaded for this page, kept by the number of each video.
 try{
  const env=v=>v&&typeof v==="object"?typeof v.getStore==="function"?v:typeof v.environment?.getStore==="function"?v.environment:null:null;let e=null;for(const f of up(3000))if(e=env(f.memoizedProps?.value)||env(f.memoizedProps?.environment)||env(f.memoizedProps))break;
  const src=e?.getStore().getSource();if(src){const l=[],seen=new Set,walk=(k,d)=>{if(d>5||seen.has(k)||seen.size>400)return;seen.add(k);const o=src.get(k);if(!o)return;for(const[n,v]of Object.entries(o)){if(good(v)&&KEY.test(n.split("(")[0]))l.push({url:v,own:id,q:hd(n,o)});else if(v&&typeof v==="object"){if(v.__ref)go(v.__ref,d);else if(Array.isArray(v.__refs))v.__refs.forEach(x=>x&&go(x,d));else dig(v).forEach(x=>l.push({...x,own:id}))}}},
   // Never into another video that this one points to.
   go=(k,d)=>{const t=src.get(k);if(t&&!(t.__typename==="Video"&&k!==id)&&!/^(User|Page|Story|Feedback|Group)$/.test(t.__typename))walk(k,d+1)};walk(id,0);const u=choose(l);if(u)return{url:u,id,tracks}}
 }catch(e){}
 return{id,tracks};
}

// Tells an open copy of the app that something is waiting. False when none is open.
// The one used last is asked first, then the others that are open.
async function nudge(){const{app,apps=[]}=await chrome.storage.session.get(["app","apps"]);for(const tab of new Set([app?.tab,...apps].filter(Boolean)))try{await chrome.tabs.sendMessage(tab,{to:"dossier",go:1});if(tab!==app?.tab)await chrome.storage.session.set({app:{tab}});return tab}catch(e){}return false}
// A post that one tab is taking is not given to another, unless that tab is closed or does not answer for a minute.
const lent=new Map;chrome.tabs.onRemoved.addListener(async id=>{let had=false;for(const[k,v]of lent)if(v.tab===id){lent.delete(k);had=true}if(had)nudge()});
// In the small window a post that Dossier could not take yet is one that waits.
const later=r=>/^(busy|stuck)$/.test(r.state)?{...r,state:"waiting"}:r;
async function toApp(show){
 const id=await nudge();if(id&&show)chrome.tabs.sendMessage(id,{to:"dossier",show}).catch(()=>{});if(id)try{const t=await chrome.tabs.update(id,{active:true});await chrome.windows.update(t.windowId,{focused:true});return}catch(e){}
 const{home}=await chrome.storage.local.get("home");await chrome.tabs.create({url:home||HOME});
}
// Where each saved post ended up, so it can still be changed from Facebook a moment later.
const placed=async(id,post)=>{const{put=[]}=await chrome.storage.session.get("put");if(post===undefined)return put.find(p=>p[0]===id)?.[1];await chrome.storage.session.set({put:[...put,[id,post]].slice(-60)})};
async function after(m){
 // One comment is let go again. It may still be waiting here, in the post or in a parcel that follows it.
 if(m.op==="uncomment"){const v=m.value||{},has=c=>v.pk?c.pk===v.pk:c.name===v.name&&c.text===v.text,was=await inTurn(async()=>{const l=await waiting(),its=l.filter(p=>!taking.has(p.id)&&(p.id===m.id||p.toQ===m.id)&&(p.comments||[]).some(has));if(!its.length)return false;await keep(l.map(p=>its.includes(p)?{...p,comments:p.comments.filter(c=>!has(c))}:p));return true});if(was)return{ok:true}}
 const here=await inTurn(async()=>{const l=await waiting(),p=l.find(p=>p.id===m.id);if(!p||taking.has(m.id))return false;if(m.op==="undo"){const its=l.filter(x=>x===p||x.toQ===m.id);await keep(l.filter(x=>!its.includes(x)));await drop(its.flatMap(attached))}else if(m.op==="topic")await keep(l.map(x=>x===p?{...p,topic:m.value}:x));else return false;return true});if(here)return{ok:true};
 const post=m.post||await placed(m.id),{app}=await chrome.storage.session.get("app");if(!post||!app)return{};
 return await chrome.tabs.sendMessage(app.tab,{to:"dossier",call:{op:m.op,value:m.value,post}}).catch(()=>null)||{};
}
async function save(post){
 const id=crypto.randomUUID();if(post.toQ&&!post.to)post={...post,to:await placed(post.toQ)||0};
 // More comments for a post that is still waiting here go into the same parcel.
 const put=await inTurn(async()=>{const l=await waiting(),{app}=await chrome.storage.session.get("app"),open=!!app&&await chrome.tabs.get(app.tab).then(()=>true,()=>false),t=post.more&&l.find(p=>(p.id===post.toQ||p.more&&p.toQ===post.toQ)&&!taking.has(p.id)&&(p.comments||[]).length+post.comments.length<=300);if(t&&!open){await keep(l.map(p=>p===t?{...p,comments:[...(p.comments||[]),...post.comments]}:p));return true}await keep([...l,{...post,id}])});if(put)return{ok:true,state:"waiting"};
 if(!post.direct){await toApp();return{ok:true}}
 if(await nudge())for(let i=0;i<(taking.has(id)||post.videos?.length?250:25)&&!results.has(id);i++)await new Promise(r=>setTimeout(r,160));
 const r=results.get(id)||{state:"waiting",topic:post.topic};results.delete(id);taking.delete(id);return{ok:true,id,...r};
}

async function getDocs(m){
 const l=(m.list||[]).slice(0,60),got=[];let bad=0;
 for(const d of l){const u=new URL(d.url);if(!/^https?:$/.test(u.protocol)){bad++;continue}
  if(m.way==="down"){try{await chrome.downloads.download({url:u.href,filename:"Dossier/"+safeName(d.name),conflictAction:"uniquify"})}catch(e){try{await chrome.downloads.download({url:u.href})}catch(x){bad++}}continue}
  try{
   const r=await fetch(u,{credentials:"include"}),type=(r.headers.get("content-type")||"").split(";")[0];if(!r.ok||/^text\/html/.test(type)||+r.headers.get("content-length")>MAX)throw 0;const b=await r.blob();if(b.size>MAX||!b.size)throw 0;
   const told=/filename\*?=(?:UTF-8\'\')?"?([^";]+)/i.exec(r.headers.get("content-disposition")||"")?.[1];let name=d.name;try{if(told)name=decodeURIComponent(told)}catch(e){}
   const id=crypto.randomUUID();await files("readwrite",s=>s.put(new Blob([b],{type:type||"application/octet-stream"}),id));got.push({id,name:safeName(name)});
  }catch(e){bad++}
 }
 if(m.way==="down")return{ok:l.length-bad,bad};if(!got.length)return{ok:0,bad};
 const r=await save({direct:true,site:"report",kind:"company",who:m.host,title:m.title,link:m.page,text:"",date:"",docs:got,at:Date.now()}).then(later);return{ok:got.length,bad,state:r.state,post:r.post};
}
async function getRepo(m){
 if(![m.o,m.r].every(x=>/^[\w.-]+$/.test(x||"")))return{};const base=`https://github.com/${m.o}/${m.r}`,ref=/^[\w.-]+$/.test(m.ref||"")?"refs/heads/"+m.ref:"HEAD",zip=`${base}/archive/${ref}.zip`,name=safeName(`${m.r}${m.ref?"-"+m.ref:""}.zip`);
 if(m.way==="down"){await chrome.downloads.download({url:zip,filename:"Dossier/"+safeName(`${m.o} ${m.r}${m.ref?" "+m.ref:""}.zip`),conflictAction:"uniquify"});return{ok:true}}
 const api=async(p,accept)=>{try{const r=await fetch(`https://api.github.com/repos/${m.o}/${m.r}${p}`,{headers:{accept},credentials:"omit"});return r.ok?r:null}catch(e){return null}},info=await(await api("","application/vnd.github+json"))?.json()||null,docs=[],put=async(b,n)=>{const id=crypto.randomUUID();await files("readwrite",s=>s.put(b,id));docs.push({id,name:n})};
 const rm=await api("/readme"+(m.ref?"?ref="+m.ref:""),"application/vnd.github.raw+json");if(rm)await put(new Blob([await rm.text()],{type:"text/markdown"}),"README.md");
 // Without a zip the details are still worth keeping.
 let big=false,got=false;try{const ac=new AbortController,r=await fetch(zip,{credentials:"include",signal:ac.signal});if(!r.ok||!/zip/.test(r.headers.get("content-type")||""))throw 0;const l=[],rd=r.body.getReader();let n=0;for(;;){const{done,value}=await rd.read();if(done)break;l.push(value);n+=value.length;if(n>MAX){big=true;ac.abort();throw 0}}await put(new Blob(l,{type:"application/zip"}),name);got=true}catch(e){}
 const text=info?[info.description,[info.language,info.license?.spdx_id&&info.license.spdx_id!=="NOASSERTION"?info.license.spdx_id:"",info.pushed_at?"updated "+info.pushed_at.slice(0,10):""].filter(Boolean).join(", "),(info.topics||[]).slice(0,8).map(t=>"#"+t).join(" ")].filter(Boolean).join("\n\n"):String(m.about||"");
 if(!info&&!docs.length)return{ok:false};
 const r=await save({direct:true,site:"auto",kind:info?.owner?.type==="User"?"person":"company",who:info?.owner?.login||m.o,profile:"https://github.com/"+m.o,title:`${m.o}/${m.r}`,text,link:base,date:(info?.created_at||"").slice(0,10),like:info?String(info.stargazers_count):"",share:info?String(info.forks_count):"",docs,images:[],at:Date.now()}).then(later);return{ok:true,zip:got,big,state:r.state,post:r.post};
}
chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(from.id!==chrome.runtime.id)return;
 const jobs=jobsFor(m,from);if(!Object.hasOwn(jobs,m.do))return;
 jobs[m.do]().then(reply,e=>reply({error:String(e?.message||e)}));return true;
});
function jobsFor(m,from){
 return{
  save:()=>{fresh().catch(()=>{});return save(m.post)},
  fresh:()=>fresh(m.now===true),
  update:async()=>{await chrome.tabs.create({url:chrome.runtime.getURL("setup.html#update")});return{ok:true}},
  open:async()=>{await toApp(m.show);return{ok:true}},
  count:async()=>({n:(await waiting()).length}),
  findVideo:async()=>{const[r]=await chrome.scripting.executeScript({target:{tabId:from.tab.id,frameIds:[from.frameId]},world:"MAIN",func:m.x?findOnX:findInPage,args:m.x?[m.mark]:[m.mark,m.id||""]});await inHear;const v=r?.result||{};return{id:v.id,ways:await waysTo(from.tab.id,v,+m.len)}},
  loadVideo:async()=>{const id=crypto.randomUUID();loadVideo(id,m.way||{});return{id}},
  // A recording made on the page arrives in pieces.
  putPiece:async()=>{const id=m.id||crypto.randomUUID(),l=parcels.get(id)||[];const t=atob(m.data),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);l.push(a);parcels.set(id,l);if(m.last){parcels.delete(id);if(!/^video\/[\w-]+$/.test(m.type))return{};await files("readwrite",s=>s.put(new Blob(l,{type:m.type}),id))}return{id}},
  loading:async()=>{const{stop,...s}=loads.get(m.id)||{error:"stopped"};return s},
  stopVideo:async()=>{loads.get(m.id)?.stop();return{}},
  putImage:async()=>{const b=await(await fetch(m.data)).blob(),id=crypto.randomUUID();if(!/^image\//.test(b.type))return{};await files("readwrite",s=>s.put(b,id));return{id}},
  // Dossier has a window open, or could not take the post. A post that failed goes to the back so it does not hold up the others.
  busy:async()=>{lent.delete(m.id);results.set(m.id,{state:"busy"});setTimeout(()=>results.delete(m.id),1e4);return{}},
  took:async()=>{taking.add(m.id);setTimeout(()=>taking.delete(m.id),6e4);return{}},
  bad:()=>inTurn(async()=>{const l=await waiting(),p=l.find(p=>p.id===m.id);lent.delete(m.id);if(p){const tries=(p.tries||0)+1;await keep([...l.filter(x=>x!==p),{...p,tries}]);if(tries>2){taking.delete(m.id);results.set(m.id,{state:"stuck"});setTimeout(()=>results.delete(m.id),1e4)}}return{}}),
  piece:async()=>{const b=await files("readonly",s=>s.get(m.id));if(!b)return{};const a=new Uint8Array(await b.slice(m.at,m.at+3e6).arrayBuffer());let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return{data:btoa(s),size:b.size,type:b.type}},
  // A file of a backup in Telegram, for Dossier itself. Telegram may not let a page read it. Only that one address is asked, and the file is forgotten once it was handed over.
  tgfile:async()=>{if(!(from.url||"").startsWith(HOME)&&!/^file:/.test(from.url||"")||!/^https:\/\/api\.telegram\.org\/file\/bot\d+:[\w-]+\/[\w-]+(\/[\w-]+)*(\.\w+)?$/.test(m.url))return{};const r=await fetch(m.url,{credentials:"omit",cache:"no-store",redirect:"error"});if(!r.ok)return{};const b=await r.blob(),id="tg-"+crypto.randomUUID();if(b.size>21e6)return{};await files("readwrite",s=>s.put(b,id));setTimeout(()=>files("readwrite",s=>s.delete(id)).catch(()=>{}),12e4);return{id}},
  tgdone:async()=>{if(/^tg-/.test(m.id))await files("readwrite",s=>s.delete(m.id));return{ok:true}},
  // A picture the page itself may not hand over. Only from the picture servers of Facebook and X.
  image:async()=>{const u=new URL(m.url);if(u.protocol!=="https:"||!/\.fbcdn\.net$|^pbs\.twimg\.com$|^i\.ytimg\.com$/.test(u.hostname))return{};const r=await fetch(u,{credentials:"omit",cache:"force-cache",signal:AbortSignal.timeout(12e3)}),b=await r.blob();if(!r.ok||!/^image\//.test(b.type)||b.size>8e6)return{};const a=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<a.length;i+=32768)s+=String.fromCharCode(...a.subarray(i,i+32768));return{url:`data:${b.type};base64,${btoa(s)}`}},
  // Only while that page is the one on the screen, so another tab is never pictured.
  shot:async()=>{const on=async()=>(await chrome.tabs.get(from.tab.id)).active;if(!await on())return{};const url=await chrome.tabs.captureVisibleTab(from.tab.windowId,{format:"png"});return await on()?{url}:{}},
  findMeta:async()=>{const[r]=await chrome.scripting.executeScript({target:{tabId:from.tab.id,frameIds:[from.frameId]},world:"MAIN",func:m.film?filmOnY:metaInPage,args:[m.film||m.mark]});return r?.result||{}},
  // The person pressed the button in the small window while a post was in front of them.
  pickHere:async()=>{const[t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});await start(t);return{}},
  // Documents the person ticked in the small window. They go to Downloads, or into Dossier.
  docs:()=>m.way==="down"?getDocs(m):track(m.job,m.title||m.host,()=>getDocs(m)),
  // One page, read when the person pressed Save in the small window. The picture is what was on the screen.
  page:async()=>{
   const o=m.page,put=async u=>{const b=await(await fetch(u,{credentials:"omit",signal:AbortSignal.timeout(15000)})).blob();if(!/^image\//.test(b.type)||b.size>2e7)return null;const id=crypto.randomUUID();await files("readwrite",s=>s.put(b,id));return{id}};
   const pic=o.pic||/^https?:/.test(o.img||"")?await put(o.pic||o.img).catch(()=>null):null,shot=m.shot?await put(m.shot).catch(()=>null):null,again=!pic&&m.shot?await put(m.shot).catch(()=>null):null;
   return save({direct:true,site:"auto",kind:"company",who:o.site,title:o.title,text:o.text,link:o.link,date:o.date||"",time:o.time||"",like:o.like||"",com:o.com||"",images:[pic||again].filter(Boolean),...(shot?{shot}:{}),at:Date.now()}).then(later);
  },
  // A GitHub project: its details from GitHub's public address for programs, its README, and all its files in one zip.
  repo:()=>m.way==="down"?getRepo(m):track(m.job,m.o+"/"+m.r,()=>getRepo(m)),
  // Videos through the helper on this computer.
  helper:async()=>{try{return await helped({op:"hello"})}catch(e){return{ok:false}}},
  grab:async()=>{const u=new URL(m.url);if(!/^https?:$/.test(u.protocol))return{};const id=crypto.randomUUID();grabs.set(id,{id,at:Date.now(),name:String(m.name||u.hostname).slice(0,150),want:m.want,got:0,state:"run",p:0});await chrome.action.setBadgeText({text:"↓"});grab(id,m);return{id}},
  grabs:async()=>({list:[...grabs.values()].map(({stop,...g})=>g).reverse().slice(0,6)}),
  grabStop:async()=>{grabs.get(m.id)?.stop?.();return{}},
  grabClear:async()=>{const g=grabs.get(m.id);if(g?.state!=="run")grabs.delete(m.id);return{}},
  grabOpen:async()=>{try{await helped({op:"open",name:grabs.get(m.id)?.file||""})}catch(e){}return{}},
  setup:async()=>{await chrome.tabs.create({url:chrome.runtime.getURL("setup.html")});return{}},
  after:()=>after(m),
  kept:async()=>{const{app}=await chrome.storage.session.get("app");return app&&await chrome.tabs.sendMessage(app.tab,{to:"dossier",call:{op:"kept",value:m.post}}).catch(()=>null)||{}},
  // The copy of the app that was open last is the one that gets the posts.
  hello:async()=>{if(m.first)await inTurn(async()=>{const l=await waiting();if(l.some(p=>p.tries))await keep(l.map(p=>({...p,tries:0})))});const{apps=[]}=await chrome.storage.session.get("apps");await chrome.storage.session.set({app:{tab:from.tab.id},apps:[from.tab.id,...apps.filter(t=>t!==from.tab.id)].slice(0,12)});await chrome.storage.local.set({home:from.url.split(/[?#]/)[0],lang:m.lang==="bn"?"bn":"en"});const[a,b]=await Promise.all(["local","session"].map(k=>chrome.storage[k].get("marks"))),marks={...a.marks,...b.marks},ids=new Set((m.cases||[]).map(c=>String(c.id)));for(const k of Object.keys(marks))if(!ids.has(k))delete marks[k];marks[+m.case||0]=(m.saved||[]).map(String);await chrome.storage[m.locked?"local":"session"].remove(NAMES);await chrome.storage[m.locked?"session":"local"].set({marks,topics:(m.topics||[]).map(String),cases:(m.cases||[]).map(c=>({id:+c.id,name:String(c.name||"")}))}).catch(()=>{});return{ok:true}},
  next:()=>inTurn(async()=>{const tab=from.tab?.id,p=(await waiting()).find(p=>{const v=lent.get(p.id);return(p.tries||0)<3&&!(v&&v.tab!==tab&&Date.now()-v.at<6e4)});if(p)lent.set(p.id,{tab,at:Date.now()});return{post:p||null}}),
  done:()=>inTurn(async()=>{lent.delete(m.id);if(m.state||!results.has(m.id))results.set(m.id,{state:m.state||"saved",added:m.added,video:m.video,other:m.other,film:m.film,post:m.post,board:m.board,topic:m.topic,case:m.case});if(m.post)await placed(m.id,m.post);setTimeout(()=>results.delete(m.id),1e4);const l=await waiting();await keep(l.filter(p=>p.id!==m.id));await drop(attached(l.find(p=>p.id===m.id)));return{ok:true}})
 };
}
// Chrome may close the small window when it asks for leave. What the person had pressed is then done here.
chrome.permissions.onAdded.addListener(async()=>{
 await new Promise(r=>setTimeout(r,1500));const{pending:p}=await chrome.storage.session.get("pending");if(!p)return;await chrome.storage.session.remove("pending");
 if(Date.now()-p.at<18e4&&["repo","docs"].includes(p.m?.do)&&await chrome.permissions.contains({origins:p.origins}))await jobsFor(p.m,{})[p.m.do]().catch(()=>{});
});
