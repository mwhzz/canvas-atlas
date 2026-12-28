// Hands waiting posts to the app. It does nothing on a page that is not Dossier.
const isApp=()=>document.querySelector('meta[name="application-name"]')?.content==="Dossier";
const ask=m=>chrome.runtime.sendMessage(m).catch(()=>null);
// Videos are fetched from the extension in pieces and put together here.
async function whole(v){const parts=[];let at=0,size=1,type="";while(at<size){const r=await ask({do:"piece",id:v.id,at});if(!r?.data)return null;const s=atob(r.data),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);parts.push(a);at+=a.length;({size,type}=r)}return new Blob(parts,{type})}
let giving=false;
const give=async()=>{
 if(giving)return;giving=true;
 try{const r=await ask({do:"next"});if(r?.post){const videos=[];for(const v of r.post.videos||[]){const b=await whole(v);if(b)videos.push(b)}window.postMessage({dossier:"post",post:{...r.post,videos}},"*")}}finally{giving=false}
};
addEventListener("message",async e=>{
 if(e.source!==window||!isApp())return;
 if(e.data?.dossier==="ready"){await ask({do:"hello",lang:e.data.lang,topics:e.data.topics});give()}
 if(e.data?.dossier==="got")ask({do:"done",id:e.data.id,state:e.data.state,added:e.data.added,video:e.data.video});
});
chrome.runtime.onMessage.addListener((m,_,reply)=>{if(m.to==="dossier"&&isApp()){give();reply({ok:true})}});
