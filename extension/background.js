// Runs only after a click on the button, the right-click menu or Alt+S. There is no standing permission for Facebook.
const HOME="https://mwhzz.github.io/canvas-atlas/";
const FB=/^https:\/\/([\w-]+\.)?facebook\.com\//;

async function start(tab,hint){
 if(!FB.test(tab.url||"")){
  // Not on Facebook: say what to do instead of doing nothing.
  await chrome.action.setPopup({tabId:tab.id,popup:"help.html"});try{await chrome.action.openPopup()}catch(e){}
  await chrome.action.setPopup({tabId:tab.id,popup:""});return;
 }
 const target={tabId:tab.id};if(hint)await chrome.scripting.executeScript({target,func:h=>{window.dossierHint=h},args:[hint]});
 await chrome.scripting.executeScript({target,files:["pick.js"]});
}
chrome.action.onClicked.addListener(t=>start(t));
chrome.runtime.onInstalled.addListener(()=>chrome.contextMenus.removeAll(()=>chrome.contextMenus.create({id:"save",title:/^bn/i.test(chrome.i18n.getUILanguage())?"পোস্টটি Dossier-এ সেভ করুন":"Save this post to Dossier",contexts:["page","image","link","selection","video"],documentUrlPatterns:["https://*.facebook.com/*"]})));
chrome.contextMenus.onClicked.addListener((i,t)=>start(t,{src:i.srcUrl||"",link:i.linkUrl||"",sel:!!i.selectionText}));

// Posts wait here until the app says it has them, so nothing is lost if the app is closed or locked.
const waiting=async()=>(await chrome.storage.local.get("queue")).queue||[];
const keep=async queue=>{await chrome.storage.local.set({queue});await chrome.action.setBadgeBackgroundColor({color:"#ff7a33"});await chrome.action.setBadgeText({text:queue.length?String(queue.length):""})};
let line=Promise.resolve();
const inTurn=fn=>line=line.then(fn,fn);
const results=new Map;

// Tells an open copy of the app that something is waiting. False when none is open.
async function nudge(){const{app}=await chrome.storage.session.get("app");if(!app)return false;try{await chrome.tabs.sendMessage(app.tab,{to:"dossier",go:1});return app.tab}catch(e){return false}}
async function toApp(){
 const id=await nudge();if(id)try{const t=await chrome.tabs.update(id,{active:true});await chrome.windows.update(t.windowId,{focused:true});return}catch(e){}
 const{home}=await chrome.storage.local.get("home");await chrome.tabs.create({url:home||HOME});
}
async function save(post){
 const id=crypto.randomUUID();await inTurn(async()=>keep([...await waiting(),{...post,id}]));
 if(!post.direct){await toApp();return{ok:true}}
 if(await nudge())for(let i=0;i<25&&!results.has(id);i++)await new Promise(r=>setTimeout(r,160));
 const r=results.get(id)||{state:"waiting"};results.delete(id);return{ok:true,...r};
}

chrome.runtime.onMessage.addListener((m,from,reply)=>{
 if(from.id!==chrome.runtime.id)return;
 const jobs={
  save:()=>save(m.post),
  open:async()=>{await toApp();return{ok:true}},
  count:async()=>({n:(await waiting()).length}),
  shot:async()=>({url:await chrome.tabs.captureVisibleTab(from.tab.windowId,{format:"png"})}),
  // The copy of the app that was open last is the one that gets the posts.
  hello:async()=>{await chrome.storage.session.set({app:{tab:from.tab.id}});await chrome.storage.local.set({home:from.url.split(/[?#]/)[0],lang:m.lang==="bn"?"bn":"en",topics:(m.topics||[]).map(String)});return{ok:true}},
  next:async()=>({post:(await waiting())[0]||null}),
  done:()=>inTurn(async()=>{results.set(m.id,{state:m.state,added:m.added});setTimeout(()=>results.delete(m.id),1e4);await keep((await waiting()).filter(p=>p.id!==m.id));return{ok:true}})
 };
 if(!Object.hasOwn(jobs,m.do))return;
 jobs[m.do]().then(reply,e=>reply({error:String(e?.message||e)}));return true;
});
