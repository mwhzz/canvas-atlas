// Turns whatever gets pasted, dropped or sent here into a post that is ready to save.
const HOME="https://mwhzz.github.io/canvas-atlas/";
const URL_RE=/https?:\/\/[^\s<>"“”]+/gi;
// Tracking parts differ each time a link is copied. Without them, repeats can be spotted.
function cleanUrl(u){
 try{const x=new URL(u.replace(/[).,;!?]+$/,""));[...x.searchParams.keys()].forEach(k=>{if(/^(utm_.*|fbclid|gclid|igsh|igshid|si|mibextid|rdid|share_url|ref|ref_src|ref_url|feature|_r|_t|is_from_webapp|sender_device|trk|rcm|__cft__.*|__tn__)$/i.test(k)||k==="s"&&/(x|twitter)\.com$/.test(x.hostname)||k==="t"&&/(x|twitter)\.com$/.test(x.hostname))x.searchParams.delete(k)});
  if(!/youtube\.com$/.test(x.hostname))x.hash="";return x.href}catch(e){return u}
}
const sameLink=u=>u.replace(/^https?:\/\/(www\.|m\.|web\.|mobile\.)?/i,"").replace(/\/$/,"").toLowerCase();
const savedAs=u=>u&&db.posts.find(p=>p.link&&sameLink(cleanUrl(p.link))===sameLink(u));

// Copying a whole post also copies buttons and counts. Counts go to their fields, buttons are dropped.
const N="([\\d০-৯][\\d০-৯.,]*\\s*[KMB]?)",KIND={like:"likes?|reactions?|লাইক",com:"comments?|replies|কমেন্ট|মন্তব্য",share:"shares?|reposts?|retweets?|শেয়ার",views:"views?|plays?|ভিউ"};
const COUNT_LINE=new RegExp(`^(?:\\s*[·•,|]?\\s*${N}\\s*(?:${Object.values(KIND).join("|")})(?![\\p{L}\\p{M}]))+\\s*$`,"iu"),UI_LINE=/^(like|comment|share|reply|repost|send|save|follow|following|subscribe|see more|\.\.\.\s*more|…\s*more|see translation|view all comments|লাইক|কমেন্ট করুন|শেয়ার করুন|·|•)$/i;
function readText(raw){
 const lines=raw.split("\n"),got={},keep=[];let hits=0,ui=0,next=false;
 const rest=lines.filter(l=>{const t=l.trim();
  if(/^all reactions:?$/i.test(t)){next=true;hits++;return false}
  if(next&&new RegExp(`^${N}$`,"i").test(t)){got.like=num(t);next=false;return false}
  if(COUNT_LINE.test(t)){Object.entries(KIND).forEach(([k,w])=>{const m=new RegExp(`${N}\\s*(?:${w})`,"iu").exec(t);if(m)got[k]=num(m[1])});hits++;return false}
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
 postForm(0,{smart:t,...(page==="library"&&lib.who?{who:profOf(lib.who)?.name}:{}),...extra});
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
 if(dlg.open)dlg.close();if((o||shared)&&page==="research")go("library");
 if(o)ingestPage(o);else if(shared)ingest(uniq(shared.split("\n")).join("\n"));
}
addEventListener("hashchange",()=>{if(location.hash.startsWith("#add="))arrivals()});
// Runs on the page being saved. Page details are used only when they belong to the address in view.
const saver=()=>{
 const app=location.protocol==="file:"?HOME:location.origin+location.pathname;
 return"javascript:"+encodeURIComponent(`(function(){var m=function(p){var e=document.querySelector('meta[property="'+p+'"],meta[name="'+p+'"]');return e?e.content:""},g=m("og:url"),k=false;try{k=!g||new URL(g,location.href).pathname.replace(/\\/$/,"")===location.pathname.replace(/\\/$/,"")}catch(e){}var o={u:location.href,s:String(getSelection()),t:document.title};if(k){o.h=m("og:title");o.d=m("og:description");o.n=m("og:site_name")}window.open(${JSON.stringify(app)}+"#add="+encodeURIComponent(JSON.stringify(o)),"canvasAtlas")})()`);
};
function helpers(){
 openDialog(`<h2>Save faster</h2>
 <div class="ways"><div><h3>From any website</h3><p>Drag this button to your bookmarks bar. On a post, select its text if you like, then click it.</p><a class="solid drag" href="${esc(saver())}" draggable="true">Save to Atlas</a></div>
 <div><h3>From your phone</h3><p>Open the <a href="${HOME}" target="_blank" rel="noopener">live site</a> in Chrome on Android and choose Install app from the menu. Canvas Atlas then appears when you tap Share in other apps.</p></div>
 <div><h3>Keep the whole page</h3><p>In Chrome or Edge press Ctrl+S, choose Webpage, Single File, then drop that file anywhere here. The link, text and date are read from it, and the page is kept as evidence even if the post is deleted.</p></div>
 <div><h3>Many at once</h3><p>Copy several post links, one per line, and paste them anywhere here. They are saved together.</p></div></div>
 <footer><button type="button" class="solid" data-close>Done</button></footer>`,()=>{});
 dlg.querySelector(".drag").onclick=e=>{e.preventDefault();toast("Drag this to your bookmarks bar. On a phone, use the share option.")};
}
if(/^https?:$/.test(location.protocol)){const l=document.createElement("link");l.rel="manifest";l.href="manifest.json";document.head.append(l)}
// Links and text dragged in from another window.
addEventListener("dragover",e=>{if(!dlg.open)e.preventDefault()});
addEventListener("drop",e=>{
 if(e.defaultPrevented||dlg.open)return;
 if(page==="research"){e.preventDefault();const a=[...e.dataTransfer.files];takeIn(a,a.length?"":e.dataTransfer.getData("text/uri-list")||e.dataTransfer.getData("text/plain"));return}
 const f=[...e.dataTransfer.files],t=e.dataTransfer.getData("text/uri-list")||e.dataTransfer.getData("text/plain");
 if(!f.length&&!t)return;e.preventDefault();if(f.length)takeFiles(f);else if(!t.startsWith("javascript:"))ingest(t);
});
