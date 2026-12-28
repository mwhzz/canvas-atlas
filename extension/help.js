(async()=>{
 const{lang,button}=await chrome.storage.local.get(["lang","button"]),bn=lang?lang==="bn":/^bn/i.test(navigator.language),q=s=>document.querySelector(s),t=(s,en,b)=>q(s).textContent=bn?b:en;let on=button!==false,docs=[];
 const SITES={fb:["https://www.facebook.com/*","https://web.facebook.com/*"],x:["https://x.com/*","https://twitter.com/*"],yt:["https://www.youtube.com/*"]};
 document.documentElement.lang=bn?"bn":"en";const[now]=await chrome.tabs.query({active:true,currentWindow:true}).catch(()=>[]),onSite=/^https:\/\/((www|web)\.facebook|x|twitter|www\.youtube)\.com\//.test(now?.url||"");
 t(".n","Save","সেভ");t(".y","Saved ✓","সেভ আছে ✓");t("#here","Choose a post on this page","এই পেজের পোস্ট বাছুন");t("#app","Open Dossier","Dossier খুলুন");t("#set","Settings","সেটিংস");
 const draw=()=>{
  document.body.classList.toggle("off",!on);q("#on").setAttribute("aria-checked",String(on));t("#on span",on?"On":"Off",on?"চালু":"বন্ধ");q("#on").title=bn?"এক্সটেনশন চালু বা বন্ধ করুন":"Turn the extension on or off";
  if(on){t("h1","Save a post in one click","এক ক্লিকে পোস্ট সেভ");t("#how","On Facebook, X or YouTube, move the mouse over a post and press Save.","ফেসবুক, X বা YouTube-এ পোস্টের ওপর মাউস নিন, তারপর সেভ চাপুন।")}
  else{t("h1","It is off","এখন বন্ধ আছে");t("#how","No Save button is shown. Turn it on again at the top.","সেভ বাটন দেখাবে না। আবার চালু করতে ওপরের সুইচ চাপুন।")}
  q("#here").hidden=!on||!onSite;q("#go").hidden=!on||onSite;q("#docs").hidden=!on||!docs.length;for(const s of["h1","#how",".scene"])q(s).hidden=on&&!!docs.length&&!onSite;q("#go").hidden||=!!docs.length;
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
