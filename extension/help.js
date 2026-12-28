(async()=>{
 const{lang,button}=await chrome.storage.local.get(["lang","button"]),bn=lang?lang==="bn":/^bn/i.test(navigator.language),q=s=>document.querySelector(s),t=(s,en,b)=>q(s).textContent=bn?b:en;let on=button!==false,docs=[],web=false,film=false,repo=null,plain=false;
 const SITES={fb:["https://www.facebook.com/*","https://web.facebook.com/*"],x:["https://x.com/*","https://twitter.com/*"],yt:["https://www.youtube.com/*"]};
 document.documentElement.lang=bn?"bn":"en";const[now]=await chrome.tabs.query({active:true,currentWindow:true}).catch(()=>[]),onSite=/^https:\/\/((www|web)\.facebook|x|twitter|www\.youtube)\.com\//.test(now?.url||"");
 t(".n","Save","সেভ");t(".y","Saved ✓","সেভ আছে ✓");t("#here","Choose a post on this page","এই পেজের পোস্ট বাছুন");t("#app","Open Dossier","Dossier খুলুন");t("#set","Settings","সেটিংস");
 const draw=()=>{
  document.body.classList.toggle("off",!on);q("#on").setAttribute("aria-checked",String(on));t("#on span",on?"On":"Off",on?"চালু":"বন্ধ");q("#on").title=bn?"এক্সটেনশন চালু বা বন্ধ করুন":"Turn the extension on or off";
  if(on){t("h1","Save a post in one click","এক ক্লিকে পোস্ট সেভ");t("#how","On Facebook, X or YouTube, move the mouse over a post and press Save.","ফেসবুক, X বা YouTube-এ পোস্টের ওপর মাউস নিন, তারপর সেভ চাপুন।")}
  else{t("h1","It is off","এখন বন্ধ আছে");t("#how","No Save button is shown. Turn it on again at the top.","সেভ বাটন দেখাবে না। আবার চালু করতে ওপরের সুইচ চাপুন।")}
  q("#here").hidden=!on||!onSite;q("#go").hidden=!on||onSite;q("#docs").hidden=!on||!docs.length;q("#vid").hidden=!on||!web;for(const s of["h1","#how",".scene"])q(s).hidden=on&&web;q("#go").hidden||=web||plain;q("#page").hidden=!on||!plain;if(on&&plain)for(const s of["h1","#how",".scene"])q(s).hidden=true;
  // One main button at a time: the video on a video's page, otherwise the post or the documents.
  q("#here").classList.toggle("calm",web);q("#get").classList.toggle("calm",plain||!!docs.length&&!film);q("#keep").classList.toggle("plain",onSite||film||plain);
 };draw();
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
 if(/^https?:/.test(now?.url||"")){const pdf=/\/([^/?#]+\.pdf)([?#]|$)/i.exec(now.url);if(pdf)docs=[{url:now.url.split("#")[0],name:decodeURIComponent(pdf[1]),kind:"pdf",label:now.title||pdf[1]}];else try{docs=(await chrome.scripting.executeScript({target:{tabId:now.id},func:look}))[0]?.result||[]}catch(e){}}
 // Video on this page, through the helper on this computer.
 web=/^https?:/.test(now?.url||"")&&!now.url.startsWith("https://mwhzz.github.io/canvas-atlas/");
 film=/youtube\.com\/(watch|shorts|live)|facebook\.com\/(watch|reel|share\/[vr]\/|[^?#]*\/videos\/)|(x|twitter)\.com\/[^/]+\/status\//.test(now?.url||"");if(onSite&&!film)web=false;
 const at=/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/tree\/([\w.-]+)\/?$)?/.exec((now?.url||"").split(/[?#]/)[0]);if(at&&!/^(features|topics|collections|sponsors|settings|orgs|marketplace|explore|search|login|about|pricing|apps|users|notifications)$/.test(at[1]))repo={o:at[1],r:at[2].replace(/\.git$/,""),ref:at[3]||""};
 plain=web&&!onSite;
 // A page without a video does not need the video card.
 if(plain)try{web=!!(await chrome.scripting.executeScript({target:{tabId:now.id},func:()=>!!document.querySelector("video,iframe[src*=youtube],iframe[src*=vimeo],iframe[src*=player],iframe[src*=video],meta[property^='og:video']")}))[0]?.result&&!repo}catch(e){}
 if(web){
  const{want="720"}=await chrome.storage.local.get("want"),W=[["1080","1080p"],["720","720p"],["480","480p"],["audio",bn?"শুধু অডিও":"Audio only"],["subs",bn?"সাবটাইটেল":"Subtitles"]];let pick=want,ready=null;
  t("#vh","Video on this page","এই পেজের ভিডিও");t(".also span","Keep it in Dossier too","Dossier-এও রাখুন");t("#get","Download","ডাউনলোড");
  const chips=()=>q("#want").replaceChildren(...W.map(([k,n])=>{const b=document.createElement("button");b.type="button";b.textContent=n;b.setAttribute("role","radio");b.setAttribute("aria-checked",String(k===pick));b.onclick=()=>{pick=k;chrome.storage.local.set({want:k});chips()};return b}));chips();
  chrome.runtime.sendMessage({do:"helper"}).then(r=>{ready=!!r?.ok;if(!ready)t("#get","Set up video download","ভিডিও ডাউনলোড সেট করুন")}).catch(()=>{});
  q("#get").onclick=async()=>{if(ready===false){await chrome.runtime.sendMessage({do:"setup"});return close()}q("#get").disabled=true;await chrome.runtime.sendMessage({do:"grab",url:now.url,want:pick,keep:q("#also").checked,name:now.title});await jobs();setTimeout(()=>q("#get").disabled=false,1200)};
  draw();
 }
 if(plain){
  // The page itself: its title, main words (or the part that is marked), date, picture, and how it looks now.
  const readPage=async()=>{
   const m=(...l)=>l.map(p=>document.querySelector(`meta[property="${p}"],meta[name="${p}"],meta[itemprop="${p}"]`)?.content?.trim()).find(Boolean)||"",tidy=s=>(s||"").replace(/[ \t\u00a0]+/g," ").replace(/ ?\n ?/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
   let day=m("article:published_time","datePublished","date","pubdate"),by=m("author","article:author");
   for(const s of document.querySelectorAll('script[type="application/ld+json"]'))try{const go=(o,n)=>{if(!o||typeof o!=="object"||n>5)return;if(Array.isArray(o))return o.forEach(x=>go(x,n+1));if(/Article|Posting|Report/.test(String(o["@type"]))){day||=o.datePublished||"";by||=[o.author].flat().map(a=>a?.name||(typeof a==="string"?a:"")).filter(Boolean).join(", ")}go(o["@graph"],n+1)};go(JSON.parse(s.textContent),0)}catch(e){}
   day||=document.querySelector("article time[datetime],main time[datetime]")?.dateTime||"";const said=tidy(String(getSelection())),long=[...document.querySelectorAll("article,main,[role=main],[itemprop=articleBody]")].map(e=>tidy(e.innerText)).sort((a,b)=>b.length-a.length)[0]||"",d=new Date(day),two=n=>String(n).padStart(2,"0");
   let pic="";const u=m("og:image","twitter:image");if(/^https?:/.test(u))try{const r=await fetch(u,{credentials:"omit",signal:AbortSignal.timeout(4000)}),b=await r.blob();if(r.ok&&/^image\/(jpeg|png|webp)$/.test(b.type)&&b.size<8e6)pic=await new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)})}catch(e){}
   const can=document.querySelector('link[rel="canonical"]')?.href||"";let link=location.href.split("#")[0];try{if(new URL(can).host===location.host&&new URL(can).pathname!=="/")link=can}catch(e){}
   const head=tidy(m("og:title")||document.title),body=long.startsWith(head)?long.slice(head.length).trim():long,text=said.length>20?said:body.length>200?body:m("og:description","description")||tidy(document.body.innerText).slice(0,4000);if(by&&/^https?:/.test(by))by="";
   return{site:(m("og:site_name")||location.hostname.replace(/^www\./,"")).slice(0,100),title:(m("og:title")||document.title).slice(0,300),text:((by?by.slice(0,150)+"\n\n":"")+text).slice(0,20000),date:isNaN(d)||!day||d>Date.now()+864e5?"":/^\d{4}-\d\d-\d\d/.test(day)?day.slice(0,10):`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`,link,pic};
  };
  t("#ph",repo?"GitHub project":"This page",repo?"GitHub প্রজেক্ট":"এই পেজ");q("#pt").textContent=repo?`${repo.o}/${repo.r}`:now.title||now.url;t("#psave","Save in Dossier","Dossier-এ সেভ");t("#pzip","Download zip","zip ডাউনলোড");q("#pzip").hidden=!repo;
  const said=(en,b)=>{t("#ps",en,b);q("#ps").hidden=false},busy=v=>q("#psave").disabled=q("#pzip").disabled=v,BAD=["This page could not be read.","পেজটি পড়া যায়নি।"];
  q("#pzip").onclick=async()=>{const r=await chrome.runtime.sendMessage({do:"repo",way:"down",...repo}).catch(()=>null);r?.ok?said("Downloading to Downloads, Dossier folder.","Downloads-এর Dossier ফোল্ডারে নামছে।"):said("The zip could not be downloaded.","zip নামানো যায়নি।")};
  q("#psave").onclick=async()=>{
   if(repo){let yes=false;try{yes=await chrome.permissions.request({origins:["https://github.com/*","https://codeload.github.com/*","https://api.github.com/*"]})}catch(e){}busy(true);said("Getting the project…","প্রজেক্ট আনা হচ্ছে…");const r=await chrome.runtime.sendMessage({do:"repo",...repo,about:now.title}).catch(()=>null);busy(false);
    if(!r?.ok)return said("The project could not be read. It may be private.","প্রজেক্টটি পড়া যায়নি। হয়তো এটি প্রাইভেট।");const l=r.state==="waiting";
    return r.zip?said(l?"Kept with its zip. It goes in when you open Dossier.":"Saved in Dossier with its zip.",l?"zip সহ রাখা হয়েছে। Dossier খুললে ঢুকবে।":"zip সহ Dossier-এ সেভ হয়েছে।"):said("The details are saved, but not the zip. Use Download zip."+(yes?"":" Dossier was not given leave for GitHub."),"বিস্তারিত সেভ হয়েছে, কিন্তু zip আসেনি। “zip ডাউনলোড” চাপুন।")}
   busy(true);said("Working…","কাজ চলছে…");let o=null,shot="";try{o=(await chrome.scripting.executeScript({target:{tabId:now.id},func:readPage}))[0]?.result}catch(e){}try{shot=await chrome.tabs.captureVisibleTab(now.windowId,{format:"png"})}catch(e){}
   if(!o){busy(false);return said(...BAD)}const r=await chrome.runtime.sendMessage({do:"page",page:o,shot}).catch(()=>null);busy(false);
   !r?.ok?said(...BAD):r.state==="waiting"?said("Kept. It goes in when you open Dossier.","রাখা হয়েছে। Dossier খুললে ঢুকবে।"):r.state==="old"?said("This page is already saved.","এই পেজ আগেই সেভ আছে।"):said("Saved in Dossier.","Dossier-এ সেভ হয়েছে।");
  };
 }
 if(plain)draw();
 // What is coming down now, and what came just before.
 const WHY=e=>/^helper/.test(e)?["Video download is not set up yet.","ভিডিও ডাউনলোড এখনো সেট করা হয়নি।"]:/DRM/i.test(e)?["This video is protected, so it cannot be downloaded.","ভিডিওটি সুরক্ষিত, তাই নামানো যাবে না।"]:/private|[Ll]og ?in|[Ss]ign in|members|cookies/i.test(e)?["This video is not public, or the site asks for a sign-in.","ভিডিওটি পাবলিক নয়, অথবা সাইটটি লগইন চায়।"]:/no subtitles/.test(e)?["This video has no subtitles in Bangla or English.","ভিডিওটির বাংলা বা ইংরেজি সাবটাইটেল নেই।"]:/Unsupported URL|[Nn]o video|nothing was/.test(e)?["No video was found on this page. Open the page of the video itself.","এই পেজে ভিডিও পাওয়া যায়নি। ভিডিওটির নিজের পেজ খুলুন।"]:["It did not work. Run the helper's INSTALL again to update it, then try once more.","কাজ হয়নি। সহকারীর INSTALL আবার চালিয়ে আপডেট করুন, তারপর আবার চেষ্টা করুন।"];
 async function jobs(){
  const{list=[]}=await chrome.runtime.sendMessage({do:"grabs"}).catch(()=>({}))||{},box=q("#jobs"),el=(k,x,p={})=>Object.assign(document.createElement(k),{textContent:x||"",...p});box.hidden=!list.length;
  box.replaceChildren(...list.slice(0,3).map(g=>{
   const c=el("div","",{className:"job"}),top=el("div"),run=g.state==="run",act=(en,b,d)=>el("button",bn?b:en,{type:"button",onclick:async()=>{await chrome.runtime.sendMessage({do:d,id:g.id});jobs()}});top.append(el("b",g.name,{dir:"auto",title:g.name}),run?act("Stop","থামান","grabStop"):g.state==="done"?act("Show file","ফাইল দেখুন","grabOpen"):act("Close","সরান","grabClear"));c.append(top);
   if(run){const bar=el("div","",{className:"bar"}),i=el("i");i.style.width=(g.joining?100:g.p||2)+"%";bar.append(i);c.append(bar)}
   const n=Math.floor(g.p||0),msg=run?g.joining?["Almost done","প্রায় শেষ"]:g.p?[`${n}%  ${g.speed||""}`,`${n.toLocaleString("bn")}%  ${g.speed||""}`]:["Looking for the video…","ভিডিও খোঁজা হচ্ছে…"]:g.state==="done"?g.big?["In Downloads, Dossier folder. Too large to keep in Dossier.","Downloads-এর Dossier ফোল্ডারে আছে। Dossier-এ রাখার জন্য বেশি বড়।"]:g.kept==="yes"?["In Downloads and in Dossier","Downloads ও Dossier দুই জায়গায় আছে"]:g.kept==="later"?["In Downloads. It goes into Dossier when you open it.","Downloads-এ আছে। Dossier খুললে সেখানেও ঢুকবে।"]:["In Downloads, Dossier folder","Downloads-এর Dossier ফোল্ডারে আছে"]:g.state==="stopped"?["Stopped","থামানো হয়েছে"]:WHY(g.error||"");c.append(el("small",bn?msg[1]:msg[0]));return c}));
  clearTimeout(jobs.t);if(list.some(g=>g.state==="run"))jobs.t=setTimeout(jobs,700);
 }
 jobs();
 if(docs.length){
  const list=q("#list"),said=(en,b)=>{t("#said",en,b);q("#said").hidden=false},picked=()=>[...list.querySelectorAll("input:checked")].map(i=>docs[+i.value]);
  list.append(...docs.map((d,i)=>{const l=document.createElement("label"),c=document.createElement("input"),s=document.createElement("span"),k=document.createElement("i");c.type="checkbox";c.value=i;c.checked=docs.length===1;s.textContent=d.label;s.title=d.name;s.dir="auto";k.textContent=d.kind;l.append(c,s,k);return l}));
  const count=()=>{const n=picked().length;q("#keep").disabled=q("#down").disabled=!n;t("#all",n===docs.length?"None":"All",n===docs.length?"কোনোটি না":"সব")};
  t("#dn",docs.length===1?"1 document here":docs.length+" documents here",`এখানে ${docs.length.toLocaleString("bn")}টি ডকুমেন্ট`);t("#keep","Save in Dossier","Dossier-এ সেভ");t("#down","Download","ডাউনলোড");list.onchange=count;count();
  q("#all").onclick=()=>{const all=picked().length!==docs.length;list.querySelectorAll("input").forEach(i=>i.checked=all);count()};
  const run=async way=>{
   const l=picked();
   // Reading a file into Dossier needs leave for the site that holds it. Only those sites are asked for.
   if(way==="keep"){const origins=[...new Set(l.map(d=>new URL(d.url).origin+"/*"))];let yes=false;try{yes=await chrome.permissions.request({origins})}catch(e){}if(!yes)return said("Dossier was not given leave for that site. Download still works.","ওই সাইটের অনুমতি দেওয়া হয়নি। ডাউনলোড করা যাবে।")}
   q("#keep").disabled=q("#down").disabled=true;said("Working…","কাজ চলছে…");const r=await chrome.runtime.sendMessage({do:"docs",way,list:l,page:now.url,title:now.title,host:new URL(now.url).hostname.replace(/^www\./,"")}).catch(()=>null),n=r?.ok||0,b=r?.bad||0;count();
   if(!n)return said("The site did not hand over the file. Try Download, or open it there first.","সাইটটি ফাইল দেয়নি। ডাউনলোড চেপে দেখুন, অথবা আগে সেখানে খুলুন।");
   const rest=b?[` ${b} could not be read.`,` ${b.toLocaleString("bn")}টি পড়া যায়নি।`]:["",""];
   way==="keep"?r.state==="waiting"?said(`${n} kept. They go in when you open Dossier.`+rest[0],`${n.toLocaleString("bn")}টি রাখা হয়েছে। Dossier খুললে ঢুকবে।`+rest[1]):said(`${n} saved in Dossier.`+rest[0],`${n.toLocaleString("bn")}টি Dossier-এ সেভ হয়েছে।`+rest[1]):said(`${n} downloading to Downloads, Dossier folder.`+rest[0],`${n.toLocaleString("bn")}টি Downloads-এর Dossier ফোল্ডারে নামছে।`+rest[1]);
  };q("#keep").onclick=()=>run("keep");q("#down").onclick=()=>run("down");draw();
 }

 q("#here").onclick=async()=>{await chrome.runtime.sendMessage({do:"pickHere"});close()};
 q("#app").onclick=async()=>{await chrome.runtime.sendMessage({do:"open"});close()};q("#set").onclick=async()=>{await chrome.runtime.openOptionsPage();close()};
 const r=await chrome.runtime.sendMessage({do:"count"}).catch(()=>null);if(r?.n){t("#wait",`${r.n} waiting`,`${r.n.toLocaleString("bn")}টি অপেক্ষায়`);q("#wait").hidden=false}
})();
