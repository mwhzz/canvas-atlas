(async()=>{
 const{lang}=await chrome.storage.local.get("lang"),bn=lang?lang==="bn":/^bn/i.test(navigator.language),q=s=>document.querySelector(s),t=(s,en,b)=>q(s).textContent=bn?b:en,FB={url:["https://www.facebook.com/*","https://web.facebook.com/*"]};
 document.documentElement.lang=bn?"bn":"en";const[tab]=await chrome.tabs.query(FB).catch(()=>[]);
 t("h1","Save a post in one click","এক ক্লিকে পোস্ট সেভ");t("#how","On Facebook, move the mouse over a post and press Save.","ফেসবুকে পোস্টের ওপর মাউস নিন, তারপর সেভ চাপুন।");
 t(".n","Save","সেভ");t(".y","Saved ✓","সেভ আছে ✓");t("#fb",tab?"Go to Facebook":"Open Facebook",tab?"ফেসবুকে যান":"ফেসবুক খুলুন");t("#app","Open Dossier","Dossier খুলুন");t("#set","Settings","সেটিংস");
 // Go to the Facebook page that is already open instead of opening another.
 q("#fb").onclick=async()=>{if(tab){await chrome.tabs.update(tab.id,{active:true});await chrome.windows.update(tab.windowId,{focused:true})}else await chrome.tabs.create({url:"https://www.facebook.com/"});close()};
 q("#app").onclick=async()=>{await chrome.runtime.sendMessage({do:"open"});close()};q("#set").onclick=async()=>{await chrome.runtime.openOptionsPage();close()};
 const r=await chrome.runtime.sendMessage({do:"count"}).catch(()=>null);if(r?.n){t("#wait",`${r.n} waiting`,`${r.n.toLocaleString("bn")}টি অপেক্ষায়`);q("#wait").hidden=false}
})();
