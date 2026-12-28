// Hands waiting posts to the app. It does nothing on a page that is not Dossier.
const isApp=()=>document.querySelector('meta[name="application-name"]')?.content==="Dossier";
const ask=m=>chrome.runtime.sendMessage(m).catch(()=>null);
const give=async()=>{const r=await ask({do:"next"});if(r?.post)window.postMessage({dossier:"post",post:r.post},"*")};
addEventListener("message",async e=>{
 if(e.source!==window||!isApp())return;
 if(e.data?.dossier==="ready"){await ask({do:"hello",lang:e.data.lang,topics:e.data.topics});give()}
 if(e.data?.dossier==="got")ask({do:"done",id:e.data.id,state:e.data.state,added:e.data.added});
});
chrome.runtime.onMessage.addListener((m,_,reply)=>{if(m.to==="dossier"&&isApp()){give();reply({ok:true})}});
