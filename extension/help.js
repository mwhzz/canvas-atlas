(async()=>{
 const{lang,button}=await chrome.storage.local.get(["lang","button"]),bn=lang?lang==="bn":/^bn/i.test(navigator.language),q=s=>document.querySelector(s),t=(s,en,b)=>q(s).textContent=bn?b:en;let pdf=false,on=button!==false,docs=[],web=false,film=false,repo=null,plain=false,shut=false,mine=new Set;
 const SITES={fb:["https://www.facebook.com/*","https://web.facebook.com/*"],x:["https://x.com/*","https://twitter.com/*"],yt:["https://www.youtube.com/*"]};
 document.documentElement.lang=bn?"bn":"en";const[now]=await chrome.tabs.query({active:true,currentWindow:true}).catch(()=>[]),onSite=/^https:\/\/((www|web)\.facebook|x|twitter|www\.youtube)\.com\//.test(now?.url||"");
 t(".n","Save","সেভ");t(".y","Saved ✓","সেভ আছে ✓");t("#app","Open Dossier","Dossier খুলুন");t("#set","Settings","সেটিংস");
 const draw=()=>{
  document.body.classList.toggle("off",!on);q("#on").setAttribute("aria-checked",String(on));t("#on span",on?"On":"Off",on?"চালু":"বন্ধ");q("#on").title=bn?"এক্সটেনশন চালু বা বন্ধ করুন":"Turn the extension on or off";
  if(on&&shut)t("h1","Not on this page","এই পেজে হবে না"),t("#how","Chrome does not let extensions read this page. Open another page.","Chrome এই পেজ পড়তে দেয় না। অন্য কোনো পেজ খুলুন।");
  else if(on){t("h1","Save a post in one click","এক ক্লিকে পোস্ট সেভ");t("#how","On Facebook, X or YouTube, move the mouse over a post and press Save.","ফেসবুক, X বা YouTube-এ পোস্টের ওপর মাউস নিন, তারপর সেভ চাপুন।")}
  else{t("h1","It is off","এখন বন্ধ আছে");t("#how","No Save button is shown. Turn it on again at the top.","সেভ বাটন দেখাবে না। আবার চালু করতে ওপরের সুইচ চাপুন।")}
  q("#here").hidden=!on||!onSite;q("#go").hidden=!on||onSite;q("#docs").hidden=!on||!docs.length;q("#vid").hidden=!on||!web;for(const s of["h1","#how",".scene"])q(s).hidden=on&&(web||pdf);q("#go").hidden||=web||plain||pdf;q(".scene").hidden||=shut;q("#page").hidden=!on||!plain;if(on&&plain)for(const s of["h1","#how",".scene"])q(s).hidden=true;
  // One main button at a time: the video on a video's page, otherwise the post or the documents.
  q("#here").classList.toggle("calm",web);q("#get").classList.toggle("calm",plain||!!docs.length&&!film);q("#keep").classList.toggle("plain",onSite||film||plain);
 };draw();
 const film0=/youtube\.com\/(watch|shorts)/.test(now?.url||""),post0=/(x|twitter)\.com\/\w+\/status\/\d|facebook\.com\/([^?#]*\/posts\/|permalink|story)/.test(now?.url||"");film0?t("#here","Save this video's details","ভিডিওর বিস্তারিত সেভ করুন"):post0?t("#here","Save this post","এই পোস্ট সেভ করুন"):t("#here","Choose a post on this page","এই পেজের পোস্ট বাছুন");
 // These work at once, also while the page is still loading.
 q("#here").onclick=async()=>{chrome.runtime.sendMessage({do:"pickHere"}).catch(()=>{});setTimeout(close,120)};
 q("#app").onclick=q("#wait").onclick=async()=>{await chrome.runtime.sendMessage({do:"open"}).catch(()=>{});close()};q("#set").onclick=async()=>{await chrome.runtime.openOptionsPage();close()};
 chrome.runtime.sendMessage({do:"count"}).then(r=>{if(r?.n){t("#wait",`${r.n} waiting`,`${r.n.toLocaleString("bn")}টি অপেক্ষায়`);q("#wait").hidden=false}},()=>{});
 // Something done in the page that is open. A page that never answers does not hold up this window.
 const inPage=async(func,ms=3000)=>{let r;try{r=await Promise.race([chrome.scripting.executeScript({target:{tabId:now.id},func,injectImmediately:true}).then(l=>({v:l[0]?.result})),new Promise(f=>setTimeout(()=>f({slow:true}),ms))])}catch(e){return{no:true}}return r};
 // The files of the extension were replaced, but the browser still runs the old ones. Until it is restarted, buttons can do nothing.
 fetch("manifest.json",{cache:"no-store"}).then(r=>r.json()).then(m=>{if(m.version===chrome.runtime.getManifest().version)return;t("#nh","A new version is ready","নতুন ভার্সন তৈরি আছে");t("#nt","Press the button to finish. Nothing you saved is lost.","শেষ করতে বাটনটি চাপুন। সেভ করা কিছুই হারাবে না।");t("#nb","Update now","এখনই আপডেট করুন");q("#new").hidden=false;q("#nb").onclick=()=>chrome.runtime.reload();return true}).catch(()=>{}).then(async here=>{if(here)return;const r=await chrome.runtime.sendMessage({do:"fresh"}).catch(()=>null);if(!r?.version)return;t("#nh","A new version is ready","নতুন ভার্সন এসেছে");t("#nt",`Version ${r.version}. Nothing you saved is lost.`,`ভার্সন ${r.version}। সেভ করা কিছুই হারাবে না।`);t("#nb","Update","আপডেট করুন");q("#new").hidden=false;q("#nb").onclick=async()=>{await chrome.runtime.sendMessage({do:"update"}).catch(()=>{});close()}});
 q("#on").onclick=async()=>{on=!on;draw();await chrome.storage.local.set({button:on})};
 // Go to the page that is already open instead of opening another.
 const go=(id,home)=>q(id).onclick=async()=>{const[tab]=await chrome.tabs.query({url:SITES[id.slice(1)]}).catch(()=>[]);if(tab){await chrome.tabs.update(tab.id,{active:true});await chrome.windows.update(tab.windowId,{focused:true})}else await chrome.tabs.create({url:home});close()};go("#fb","https://www.facebook.com/");go("#x","https://x.com/");go("#yt","https://www.youtube.com/");
 // Documents linked on the page that is open. Looked for only now, while this window is open.
 const look=()=>{
  const EXT=/\.(pdf|docx?|xlsx?|pptx?|csv|rtf|odt|ods|odp|epub|zip|rar|7z)$/i,out=new Map;
  for(const a of document.querySelectorAll("a[href],iframe[src],embed[src],object[data]")){let u;try{u=new URL(a.href||a.src||a.data,location.href)}catch(e){continue}if(!/^https?:$/.test(u.protocol))continue;
   const g=/^\/(document|spreadsheets|presentation)\/d\/([\w-]{20,})/.exec(u.hostname==="docs.google.com"?u.pathname:""),e=EXT.exec(u.pathname)?.[1]?.toLowerCase();let t=(a.innerText||a.title||"").replace(/\s+/g," ").trim().slice(0,90),name="",kind=e;
   if(g){kind=g[1]==="spreadsheets"?"xlsx":"pdf";u=new URL(g[1]==="presentation"?`https://docs.google.com/presentation/d/${g[2]}/export/pdf`:`https://docs.google.com/${g[1]}/d/${g[2]}/export?format=${kind}`);name=(t||"Google file")+"."+kind}
   else if(e){try{name=decodeURIComponent(u.pathname.split("/").pop())}catch(x){name=u.pathname.split("/").pop()}}else continue;
   u.hash="";if(!out.has(u.href))out.set(u.href,{url:u.href,name,kind,label:t.length>3&&!/^(download|pdf|here|click here|ডাউনলোড)$/i.test(t)?t:name})}
  return[...out.values()].slice(0,60);
 };
 if(/^https?:/.test(now?.url||"")){const f=/\/([^/?#]+\.pdf)([?#]|$)/i.exec(now.url);if(f){let name=f[1];try{name=decodeURIComponent(name)}catch(e){}pdf=true;docs=[{url:now.url.split("#")[0],name,kind:"pdf",label:now.title||name}]}else{const r=await inPage(look);if(r.no)shut=!onSite;docs=r.v||[]}}
 // Video on this page, through the helper on this computer.
 web=!pdf&&!shut&&/^https?:/.test(now?.url||"")&&!now.url.startsWith("https://mwhzz.github.io/canvas-atlas/");
 film=/youtube\.com\/(watch|shorts|live)|facebook\.com\/(watch|reel|share\/[vr]\/|[^?#]*\/videos\/)|(x|twitter)\.com\/[^/]+\/status\//.test(now?.url||"");if(onSite&&!film)web=false;
 // On Facebook and X the Save button takes the video by itself. This card is an extra there, for those who have the helper.
 if(web&&onSite&&!film0)web=!!(await inPage(()=>!!document.querySelector("video,[data-testid=videoPlayer]"))).v&&!!(await Promise.race([chrome.runtime.sendMessage({do:"helper"}).catch(()=>null),new Promise(f=>setTimeout(f,3000))]))?.ok;
 const at=/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/tree\/([\w.-]+)\/?$)?/.exec((now?.url||"").split(/[?#]/)[0]);if(at&&!/^(features|topics|collections|sponsors|settings|orgs|marketplace|explore|search|login|about|pricing|apps|users|notifications)$/.test(at[1]))repo={o:at[1],r:at[2].replace(/\.git$/,""),ref:at[3]||""};
 plain=web&&!onSite;
 // A page without a video does not need the video card.
 if(plain)web=!!(await inPage(()=>!!document.querySelector("video,iframe[src*=youtube],iframe[src*=vimeo],iframe[src*=player],iframe[src*=video],meta[property^='og:video']"))).v&&!repo;
 if(web){
  const{want="1080"}=await chrome.storage.local.get("want"),W=[["1080","1080p"],["720","720p"],["480","480p"],["audio",bn?"শুধু অডিও":"Audio only"],["subs",bn?"সাবটাইটেল":"Subtitles"]];let pick=want,ready=null;
  t("#vh","Video on this page","এই পেজের ভিডিও");t(".also span","Keep it in Dossier too","Dossier-এও রাখুন");t("#get","Download","ডাউনলোড");
  const chips=()=>q("#want").replaceChildren(...W.map(([k,n])=>{const b=document.createElement("button");b.type="button";b.textContent=n;b.setAttribute("role","radio");b.setAttribute("aria-checked",String(k===pick));b.onclick=()=>{pick=k;chrome.storage.local.set({want:k});chips()};return b}));chips();
  chrome.runtime.sendMessage({do:"helper"}).then(r=>{ready=!!r?.ok;if(!ready)t("#get","Set up video download","ভিডিও ডাউনলোড সেট করুন")}).catch(()=>{});
  q("#get").onclick=async()=>{if(ready===false){await chrome.runtime.sendMessage({do:"setup"});return close()}q("#get").disabled=true;await chrome.runtime.sendMessage({do:"grab",url:now.url,want:pick,keep:q("#also").checked,name:now.title});await jobs();setTimeout(()=>q("#get").disabled=false,1200)};
  draw();
 }
 // Asks Chrome for leave. If Chrome closes this window while asking, the background goes on with msg.
 const leave=async(origins,msg)=>{try{await chrome.storage.session.set({pending:{m:msg,origins,at:Date.now()}});return await chrome.permissions.request({origins})}catch(e){return false}finally{await chrome.storage.session.remove("pending").catch(()=>{})}};
 if(plain){
  // The page itself: its title, main words (or the part that is marked), date, picture, and how it looks now.
  const readPage=async()=>{
   // A site that draws its next page without a reload often leaves the head of the first one. Then only what is on the screen counts.
   const at=u=>{try{const x=new URL(u,location.href);for(const k of[...x.searchParams.keys()])if(/^(utm_.*|fbclid|gclid|igsh|ref)$/i.test(k))x.searchParams.delete(k);return x.pathname.replace(/\/$/,"")+x.search}catch(e){return""}},here=at(location.href),old=at(performance.getEntriesByType("navigation")[0]?.name||"")!==here&&![document.querySelector('link[rel="canonical"]')?.href,document.querySelector('meta[property="og:url"]')?.content].some(u=>u&&at(u)===here);
   const m=(...l)=>old?"":l.map(p=>document.querySelector(`meta[property="${p}"],meta[name="${p}"],meta[itemprop="${p}"]`)?.content?.trim()).find(Boolean)||"",tidy=s=>(s||"").replace(/[ \t\u00a0]+/g," ").replace(/ ?\n ?/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
   let day=m("article:published_time","datePublished","date","pubdate"),by=[m("author"),m("article:author")].find(x=>x&&!/^https?:/.test(x))||"";
   for(const s of old?[]:document.querySelectorAll('script[type="application/ld+json"]'))try{const go=(o,n)=>{if(!o||typeof o!=="object"||n>5)return;if(Array.isArray(o))return o.forEach(x=>go(x,n+1));if(/Article|Posting|Report/.test(String(o["@type"]))){day||=o.datePublished||"";by||=[o.author].flat().map(a=>a?.name||(typeof a==="string"?a:"")).filter(Boolean).join(", ")}go(o["@graph"],n+1)};go(JSON.parse(s.textContent),0)}catch(e){}
   // The part that holds the story: a post that is open in a window, the marked text, the article with the heading, and only then all of the page. Without marks, the smallest part with most of the paragraphs.
   const seen=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1},one=q=>[...document.querySelectorAll(q)].filter(seen).sort((a,b)=>b.innerText.length-a.innerText.length)[0],arts=[...document.querySelectorAll("article")].filter(seen),size=e=>[...e.querySelectorAll("p")].reduce((n,p)=>n+p.textContent.length,0);
   let root=one("[role=dialog] article")||one("[itemprop=articleBody]")||arts.find(a=>a.querySelector("h1"))||(arts.length===1?arts[0]:one("main,[role=main]"));if(!root)for(root=document.body;;){const n=size(root),k=n&&[...root.children].find(c=>size(c)>n*.7);if(!k)break;root=k}
   const SIDE="aside,nav,footer,form,figure,button,[role=navigation],[role=complementary],[aria-hidden=true]",home=root.closest("article"),links=e=>[...e.querySelectorAll("a")].reduce((n,a)=>n+a.innerText.length,0),prose=tidy([...root.querySelectorAll("p,h2,h3,h4,li,blockquote,pre")].filter(e=>seen(e)&&!e.closest(SIDE)&&(!home||e.closest("article")===home)&&!e.parentElement.closest("p,li,blockquote,pre")&&links(e)<e.innerText.length*.8).map(e=>e.innerText).join("\n\n"));
   day||=(root.querySelector("time[datetime]")||document.querySelector("article time[datetime],main time[datetime]"))?.dateTime||"";const said=tidy(String(getSelection())),long=prose.length>200?prose:root===document.body?"":tidy(root.innerText);
   // On these sites the title says who wrote the post and what, and the description has the day and the counts.
   const soc=/(^|\.)(instagram|tiktok|threads|linkedin)\.(com|net)$/.test(location.hostname),on=soc&&/^(?:\(\d+\+?\)\s*)?(.{1,100}?) on (?:Instagram|TikTok|Threads|LinkedIn)(?::\s*["“]?([\s\S]*?)["”]?)?\s*$/i.exec(m("og:title")||document.title),ig=soc&&/^([\d.,KMB]+) likes?, ([\d.,KMB]+) comments? - \S+ on ([A-Z][a-z]+ \d+, \d{4})/i.exec(m("og:description"))||[],user=soc&&/^\/@([\w.]+)/.exec(location.pathname)?.[1];day||=ig[3]||"";
   const d=new Date(day),two=n=>String(n).padStart(2,"0");
   let pic="",u=m("og:image","twitter:image");try{u=u&&new URL(u,location.href).href}catch(e){}if(/^https?:/.test(u))try{const r=await fetch(u,{credentials:"omit",signal:AbortSignal.timeout(4000)}),b=await r.blob();if(r.ok&&/^image\/(jpeg|png|webp)$/.test(b.type)&&b.size<8e6)pic=await new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)})}catch(e){}
   const can=document.querySelector('link[rel="canonical"]')?.href||"";let link=location.href.split("#")[0];try{if(!old&&new URL(can).host===location.host&&new URL(can).pathname!=="/")link=can}catch(e){}
   const head=tidy(m("og:title")||document.title),body=long.startsWith(head)?long.slice(head.length).trim():long,text=said.length>20?said:on?.[2]?on[2].trim():body.length>200?body:m("og:description","description")||tidy(document.body.innerText).slice(0,4000);if(by&&/^https?:/.test(by))by="";
   // A time written for London is the day before in Dhaka until six in the morning. A time with its own zone stays as the site wrote it.
   const good=day&&!isNaN(d)&&d<=Date.now()+864e5,iso=/^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d))?/.exec(day),own=iso&&!(iso[2]&&/(Z|[+-]00:?00)$/i.test(day)),who=soc&&(on?.[1]||by||user)||"";
   return{site:(who||document.querySelector('meta[property="og:site_name"]')?.content?.trim()||location.hostname.replace(/^www\./,"")).slice(0,100),title:on?"":(m("og:title")||document.title).slice(0,300),text:((by&&!who?by.slice(0,150)+"\n\n":"")+text).slice(0,20000),date:!good?"":own?iso[1]:`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`,time:!good||!iso?.[2]?"":own?iso[2]:two(d.getHours())+":"+two(d.getMinutes()),like:ig[1]||"",com:ig[2]||"",link,pic,img:u};
  };
  t("#ph",repo?"GitHub project":"This page",repo?"GitHub প্রজেক্ট":"এই পেজ");q("#pt").textContent=repo?`${repo.o}/${repo.r}`:now.title||now.url;t("#psave","Save in Dossier","Dossier-এ সেভ");t("#pzip","Download zip","zip ডাউনলোড");q("#pzip").hidden=!repo;
  const said=(en,b,post)=>{t("#ps",en,b);if(post){const a=document.createElement("button");a.type="button";a.className="see";a.textContent=bn?"দেখুন":"See it";a.onclick=async()=>{await chrome.runtime.sendMessage({do:"open",show:post}).catch(()=>{});close()};q("#ps").append(" ",a)}q("#ps").hidden=false},busy=v=>q("#psave").disabled=q("#pzip").disabled=v,BAD=["This page could not be read.","পেজটি পড়া যায়নি।"];
  q("#pzip").onclick=async()=>{const r=await chrome.runtime.sendMessage({do:"repo",way:"down",...repo}).catch(()=>null);r?.ok?said("Downloading to Downloads, Dossier folder.","Downloads-এর Dossier ফোল্ডারে নামছে।"):said("The zip could not be downloaded.","zip নামানো যায়নি।")};
  q("#psave").onclick=async()=>{
   if(repo){const job=crypto.randomUUID(),msg={do:"repo",...repo,about:now.title,job},yes=await leave(["https://github.com/*","https://codeload.github.com/*","https://api.github.com/*"],msg);mine.add(job);busy(true);said("Getting the project… You can close this window.","প্রজেক্ট আনা হচ্ছে… এই উইন্ডো বন্ধ করলেও চলবে।");const r=await chrome.runtime.sendMessage(msg).catch(()=>null);busy(false);
    if(!r?.ok)return said("The project could not be read. It may be private.","প্রজেক্টটি পড়া যায়নি। হয়তো এটি প্রাইভেট।");const l=r.state==="waiting";
    return r.zip?said(l?"Kept with its zip. It goes in when you open Dossier.":"Saved in Dossier with its zip.",l?"zip সহ রাখা হয়েছে। Dossier খুললে ঢুকবে।":"zip সহ Dossier-এ সেভ হয়েছে।",l?0:r.post):said("The details are saved, but not the zip. Use Download zip."+(yes?"":" Dossier was not given leave for GitHub."),"বিস্তারিত সেভ হয়েছে, কিন্তু zip আসেনি। “zip ডাউনলোড” চাপুন।")}
   busy(true);said("Working…","কাজ চলছে…");let o=null,shot="";o=(await inPage(readPage,9000)).v;try{shot=await chrome.tabs.captureVisibleTab(now.windowId,{format:"png"})}catch(e){}
   if(!o){busy(false);return said(...BAD)}const r=await chrome.runtime.sendMessage({do:"page",page:o,shot}).catch(()=>null);busy(false);
   !r?.ok?said(...BAD):r.state==="waiting"?said("Kept. It goes in when you open Dossier.","রাখা হয়েছে। Dossier খুললে ঢুকবে।"):r.state==="old"?said("This page is already saved.","এই পেজ আগেই সেভ আছে।",r.post):said("Saved in Dossier.","Dossier-এ সেভ হয়েছে।",r.post);
  };
 }
 if(plain)draw();
 // What is coming down now, and what came just before.
 const WHY=e=>/^helper/.test(e)?["Video download is not set up yet.","ভিডিও ডাউনলোড এখনো সেট করা হয়নি।"]:/DRM/i.test(e)?["This video is protected, so it cannot be downloaded.","ভিডিওটি সুরক্ষিত, তাই নামানো যাবে না।"]:/private|[Ll]og ?in|[Ss]ign in|members|cookies/i.test(e)?["This video is not public, or the site asks for a sign-in.","ভিডিওটি পাবলিক নয়, অথবা সাইটটি লগইন চায়।"]:/no subtitles/.test(e)?["This video has no subtitles in Bangla or English.","ভিডিওটির বাংলা বা ইংরেজি সাবটাইটেল নেই।"]:/Unsupported URL|[Nn]o video|nothing was/.test(e)?["No video was found on this page. Open the page of the video itself.","এই পেজে ভিডিও পাওয়া যায়নি। ভিডিওটির নিজের পেজ খুলুন।"]:["It did not work. Run the helper's INSTALL again to update it, then try once more.","কাজ হয়নি। সহকারীর INSTALL আবার চালিয়ে আপডেট করুন, তারপর আবার চেষ্টা করুন।"];
 const drawn=new Map;
 async function jobs(){
  const r=await chrome.runtime.sendMessage({do:"grabs"}).catch(()=>({})),list=(r?.list||[]).filter(g=>!mine.has(g.id)).slice(0,3),box=q("#jobs"),el=(k,x,p={})=>Object.assign(document.createElement(k),{textContent:x||"",...p});box.hidden=!list.length;
  // A row is made again only when its state changes, so a press on its button is never lost.
  for(const g of list){
   const run=g.state==="run",save=g.kind==="save";let c=drawn.get(g.id);
   if(c?.state!==g.state){
    const row=el("div","",{className:"job"}),top=el("div"),name=el("b","",{dir:"auto"}),act=(en,b,d)=>el("button",bn?b:en,{type:"button",onclick:async()=>{await chrome.runtime.sendMessage(typeof d==="string"?{do:d,id:g.id}:d);jobs()}});
    const b=run?save?null:act("Stop","থামান","grabStop"):g.state!=="done"?act("Close","সরান","grabClear"):save?g.post?act("See it","দেখুন",{do:"open",show:g.post}):act("Close","সরান","grabClear"):act("Show file","ফাইল দেখুন","grabOpen");
    top.append(name,...(b?[b]:[]));row.append(top);const bar=run?el("div","",{className:"bar"+(save?" wait":"")}):null,i=el("i"),say=el("small");if(bar){bar.append(i);row.append(bar)}row.append(say);c?.row.replaceWith(row);c={state:g.state,row,name,i,say};drawn.set(g.id,c);
   }
   c.name.textContent=c.name.title=g.name;c.i.style.width=(save?35:g.joining?100:g.p||2)+"%";
   const n=Math.floor(g.p||0),msg=save?run?["Working. You can close this window.","কাজ চলছে। এই উইন্ডো বন্ধ করলেও চলবে।"]:g.state==="done"?g.kept==="later"?["Kept. It goes in when you open Dossier.","রাখা হয়েছে। Dossier খুললে ঢুকবে।"]:["Saved in Dossier","Dossier-এ সেভ হয়েছে"]:["It could not be saved. Try again on that page.","সেভ হয়নি। ওই পেজে আবার চেষ্টা করুন।"]:run?g.joining?["Almost done","প্রায় শেষ"]:g.p?[`${n}%  ${g.speed||""}`,`${n.toLocaleString("bn")}%  ${g.speed||""}`]:["Looking for the video…","ভিডিও খোঁজা হচ্ছে…"]:g.state==="done"?g.big?["In Downloads, Dossier folder. Too large to keep in Dossier.","Downloads-এর Dossier ফোল্ডারে আছে। Dossier-এ রাখার জন্য বেশি বড়।"]:g.kept==="yes"?["In Downloads and in Dossier","Downloads ও Dossier দুই জায়গায় আছে"]:g.kept==="later"?["In Downloads. It goes into Dossier when you open it.","Downloads-এ আছে। Dossier খুললে সেখানেও ঢুকবে।"]:["In Downloads, Dossier folder","Downloads-এর Dossier ফোল্ডারে আছে"]:g.state==="stopped"?["Stopped","থামানো হয়েছে"]:WHY(g.error||"");const s=bn?msg[1]:msg[0];if(c.say.textContent!==s)c.say.textContent=s;
  }
  for(const[k,c]of drawn)if(!list.some(g=>g.id===k)){c.row.remove();drawn.delete(k)}
  list.forEach((g,i)=>{const e=drawn.get(g.id).row;if(box.children[i]!==e)box.insertBefore(e,box.children[i]||null)});
  clearTimeout(jobs.t);if(list.some(g=>g.state==="run"))jobs.t=setTimeout(jobs,700);
 }
 jobs();document.documentElement.dataset.ready="1";
 if(docs.length){
  const list=q("#list"),said=(en,b)=>{t("#said",en,b);q("#said").hidden=false},picked=()=>[...list.querySelectorAll("input:checked")].map(i=>docs[+i.value]);
  list.append(...docs.map((d,i)=>{const l=document.createElement("label"),c=document.createElement("input"),s=document.createElement("span"),k=document.createElement("i");c.type="checkbox";c.value=i;c.checked=docs.length===1;s.textContent=d.label;s.title=d.name;s.dir="auto";k.textContent=d.kind;l.append(c,s,k);return l}));
  const count=()=>{const n=picked().length;q("#keep").disabled=q("#down").disabled=!n;t("#all",n===docs.length?"None":"All",n===docs.length?"কোনোটি না":"সব")};
  t("#dn",docs.length===1?"1 document here":docs.length+" documents here",`এখানে ${docs.length.toLocaleString("bn")}টি ডকুমেন্ট`);t("#keep","Save in Dossier","Dossier-এ সেভ");t("#down","Download","ডাউনলোড");list.onchange=count;count();
  q("#all").onclick=()=>{const all=picked().length!==docs.length;list.querySelectorAll("input").forEach(i=>i.checked=all);count()};
  const run=async way=>{
   const l=picked(),job=crypto.randomUUID(),msg={do:"docs",way,list:l,page:now.url,title:now.title,host:new URL(now.url).hostname.replace(/^www\./,""),job};mine.add(job);
   // Reading a file into Dossier needs leave for the site that holds it. Only those sites are asked for.
   if(way==="keep"){const origins=[...new Set(l.map(d=>new URL(d.url).origin+"/*"))];const yes=await leave(origins,msg);if(!yes)return said("Dossier was not given leave for that site. Download still works.","ওই সাইটের অনুমতি দেওয়া হয়নি। ডাউনলোড করা যাবে।")}
   q("#keep").disabled=q("#down").disabled=true;said("Working…","কাজ চলছে…");const r=await chrome.runtime.sendMessage(msg).catch(()=>null),n=r?.ok||0,b=r?.bad||0;count();
   if(!n)return said("The site did not hand over the file. Try Download, or open it there first.","সাইটটি ফাইল দেয়নি। ডাউনলোড চেপে দেখুন, অথবা আগে সেখানে খুলুন।");
   const rest=b?[` ${b} could not be read.`,` ${b.toLocaleString("bn")}টি পড়া যায়নি।`]:["",""];
   way==="keep"?r.state==="waiting"?said(`${n} kept. They go in when you open Dossier.`+rest[0],`${n.toLocaleString("bn")}টি রাখা হয়েছে। Dossier খুললে ঢুকবে।`+rest[1]):said(`${n} saved in Dossier.`+rest[0],`${n.toLocaleString("bn")}টি Dossier-এ সেভ হয়েছে।`+rest[1]):said(`${n} downloading to Downloads, Dossier folder.`+rest[0],`${n.toLocaleString("bn")}টি Downloads-এর Dossier ফোল্ডারে নামছে।`+rest[1]);
  };q("#keep").onclick=()=>run("keep");q("#down").onclick=()=>run("down");draw();
 }

})();
