(async()=>{
 const{lang}=await chrome.storage.local.get("lang"),bn=lang?lang==="bn":/^bn/i.test(navigator.language),t=(s,en,b)=>document.querySelector(s).textContent=bn?b:en;
 document.documentElement.lang=bn?"bn":"en";
 t("h1","This works on Facebook","এটি ফেসবুকে কাজ করে");t("#how","Open Facebook, click this button again or press Alt+S, then click the post you want.","ফেসবুক খুলুন, এই বাটনে আবার ক্লিক করুন বা Alt+S চাপুন, তারপর পছন্দের পোস্টে ক্লিক করুন।");t("#fb","Open Facebook","ফেসবুক খুলুন");t("#app","Open Dossier","Dossier খুলুন");
 const{n}=await chrome.runtime.sendMessage({do:"count"});if(n){t("#wait",`Waiting to go into Dossier: ${n}`,`Dossier-এ যাওয়ার অপেক্ষায়: ${n}টি`);document.querySelector("#wait").hidden=false}
 document.querySelector("#fb").onclick=()=>{chrome.tabs.create({url:"https://www.facebook.com/"});close()};
 document.querySelector("#app").onclick=async()=>{await chrome.runtime.sendMessage({do:"open"});close()};
})();
