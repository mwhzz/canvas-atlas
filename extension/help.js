(async()=>{
 const{lang,button}=await chrome.storage.local.get(["lang","button"]),bn=lang?lang==="bn":/^bn/i.test(navigator.language),q=s=>document.querySelector(s),t=(s,en,b)=>q(s).textContent=bn?b:en;let on=button!==false;
 const SITES={fb:["https://www.facebook.com/*","https://web.facebook.com/*"],x:["https://x.com/*","https://twitter.com/*"]};
 document.documentElement.lang=bn?"bn":"en";const[now]=await chrome.tabs.query({active:true,currentWindow:true}).catch(()=>[]),onSite=/^https:\/\/((www|web)\.facebook|x|twitter)\.com\//.test(now?.url||"");
 t(".n","Save","সেভ");t(".y","Saved ✓","সেভ আছে ✓");t("#here","Choose a post on this page","এই পেজের পোস্ট বাছুন");t("#app","Open Dossier","Dossier খুলুন");t("#set","Settings","সেটিংস");
 const draw=()=>{
  document.body.classList.toggle("off",!on);q("#on").setAttribute("aria-checked",String(on));t("#on span",on?"On":"Off",on?"চালু":"বন্ধ");q("#on").title=bn?"এক্সটেনশন চালু বা বন্ধ করুন":"Turn the extension on or off";
  if(on){t("h1","Save a post in one click","এক ক্লিকে পোস্ট সেভ");t("#how","On Facebook or X, move the mouse over a post and press Save.","ফেসবুক বা X-এ পোস্টের ওপর মাউস নিন, তারপর সেভ চাপুন।")}
  else{t("h1","It is off","এখন বন্ধ আছে");t("#how","No Save button is shown. Turn it on again at the top.","সেভ বাটন দেখাবে না। আবার চালু করতে ওপরের সুইচ চাপুন।")}
  q("#here").hidden=!on||!onSite;q(".sites").hidden=!on||onSite;
 };draw();
 q("#on").onclick=async()=>{on=!on;draw();await chrome.storage.local.set({button:on})};
 // Go to the page that is already open instead of opening another.
 const go=(id,home)=>q(id).onclick=async()=>{const[tab]=await chrome.tabs.query({url:SITES[id.slice(1)]}).catch(()=>[]);if(tab){await chrome.tabs.update(tab.id,{active:true});await chrome.windows.update(tab.windowId,{focused:true})}else await chrome.tabs.create({url:home});close()};go("#fb","https://www.facebook.com/");go("#x","https://x.com/");
 q("#here").onclick=async()=>{await chrome.runtime.sendMessage({do:"pickHere"});close()};
 q("#app").onclick=async()=>{await chrome.runtime.sendMessage({do:"open"});close()};q("#set").onclick=async()=>{await chrome.runtime.openOptionsPage();close()};
 const r=await chrome.runtime.sendMessage({do:"count"}).catch(()=>null);if(r?.n){t("#wait",`${r.n} waiting`,`${r.n.toLocaleString("bn")}টি অপেক্ষায়`);q("#wait").hidden=false}
})();
