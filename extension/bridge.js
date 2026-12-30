// Hands waiting posts to the app. It does nothing on a page that is not Dossier.
if(!window.dossierBridge?.()){
const live=()=>{try{return!!chrome.runtime?.id}catch(e){return false}};window.dossierBridge=live;
const isApp=()=>document.querySelector('meta[name="application-name"]')?.content==="Dossier";
const ask=async m=>{try{return await chrome.runtime.sendMessage(m)}catch(e){return null}};
// Videos are fetched from the extension in pieces and put together here.
async function whole(v){const parts=[];let at=0,size=1,type="";while(at<size){const r=await ask({do:"piece",id:v.id,at});if(!r?.data)return null;const s=atob(r.data),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);parts.push(a);at+=a.length;({size,type}=r)}return new Blob(parts,{type})}
let giving=false;
const give=async()=>{
 if(giving)return;giving=true;
 try{const r=await ask({do:"next"});if(r?.post){const all=async l=>{const o=[];for(const v of l||[]){const b=await whole(v);if(b)o.push(b)}return o},videos=await all(r.post.videos),images=await all(r.post.images),[shot]=await all(r.post.shot?[r.post.shot]:[]),docs=[],comments=[];for(const c of r.post.comments||[])comments.push(c.pics?.length?{...c,pics:await all(c.pics)}:c);for(const d of r.post.docs||[]){const b=await whole(d);if(b)docs.push(new File([b],d.name,{type:b.type}))}window.postMessage({dossier:"post",post:{...r.post,videos,images,docs,shot,comments}},"*")}}finally{giving=false}
};
addEventListener("message",async e=>{
 if(e.source!==window||!live()||!isApp())return;
 if(e.data?.dossier==="ready"){await ask({do:"hello",first:e.data.first,lang:e.data.lang,topics:e.data.topics,cases:e.data.cases,case:e.data.case,saved:e.data.saved});give()}
 if(e.data?.dossier==="got")ask({do:"done",id:e.data.id,state:e.data.state,added:e.data.added,video:e.data.video,other:e.data.other,film:e.data.film,post:e.data.post,board:e.data.board,topic:e.data.topic,case:e.data.case});
 if(["busy","bad","took"].includes(e.data?.dossier))ask({do:e.data.dossier,id:e.data.id});
});
const call=c=>new Promise(ok=>{const n=crypto.randomUUID(),end=v=>{removeEventListener("message",on);clearTimeout(t);ok(v)},on=e=>{if(e.source===window&&e.data?.dossier==="did"&&e.data.n===n)end(e.data.result)},t=setTimeout(()=>end({}),6000);addEventListener("message",on);window.postMessage({dossier:"do",n,...c},"*")});
chrome.runtime.onMessage.addListener((m,_,reply)=>{
 if(m.to==="dossier"&&m.call&&isApp()){call(m.call).then(reply);return true}
 if(m.to==="dossier"&&isApp()){m.show?window.postMessage({dossier:"show",id:m.show},"*"):give();reply({ok:true})}});
// Put here after the app was already open: ask it to say hello again.
if(document.readyState==="complete"&&isApp())window.postMessage({dossier:"hi"},"*");
}
