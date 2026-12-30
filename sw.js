// Lets the app open without internet. The newest files are used when there is a connection, the saved ones when there is not.
const BOX="canvas-atlas-1",MAP=/\/maps\/overview\.pmtiles$/;
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const c=await caches.open(BOX),base=self.registration.scope,page=await fetch(base,{cache:"no-cache"});if(!page.ok)throw new Error("No page");
 const html=await page.clone().text();await c.put(base,page);
 const l=[...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map(m=>m[1]);await c.addAll([...l,"manifest.json","docs/icon-192.png"].map(u=>new Request(new URL(u,base),{cache:"no-cache"})));
 const more=new Set;for(const u of l.filter(u=>u.endsWith(".css"))){const at=new URL(u,base),t=await(await c.match(at)).text();for(const m of t.matchAll(/url\(["']?([^"')]+)["']?\)/g))if(!m[1].startsWith("data:"))more.add(new URL(m[1],at).href)}
 for(const u of["js/demos.js","js/demo-midway.js","js/demo-storm.js","js/bangla.js"])more.add(new URL(u,base).href);const w=await c.match(new URL("js/world.js",base));if(w)for(const m of(await w.text()).matchAll(/["'`](js\/[\w-]+\.js)["'`]/g))more.add(new URL(m[1],base).href);
 await c.addAll([...more]);await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("canvas-atlas-")&&k!==BOX)await caches.delete(k);await self.clients.claim()})()));
const late=ms=>new Promise((_,no)=>setTimeout(()=>no(new Error("slow")),ms));
let mapJob=null;
// The map is read in small pieces. The whole file is saved once in the background, then pieces are cut from it.
async function mapPart(req){
 const c=await caches.open(BOX),url=req.url.split("?")[0],all=await c.match(url);if(!all){mapJob||=fetch(url).then(r=>r.ok&&r.status===200?c.put(url,r):0).catch(()=>{}).then(()=>{mapJob=null});return fetch(req)}
 const b=await all.blob(),m=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range")||"");if(!m)return new Response(b,{headers:{"Content-Type":"application/octet-stream"}});
 const a=+m[1],z=Math.min(m[2]?+m[2]:b.size-1,b.size-1);return new Response(b.slice(a,z+1),{status:206,headers:{"Content-Range":`bytes ${a}-${z}/${b.size}`,"Content-Length":z-a+1,"Accept-Ranges":"bytes"}});
}
self.addEventListener("fetch",e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==location.origin||!r.url.startsWith(self.registration.scope))return;
 if(MAP.test(u.pathname))return e.respondWith(mapPart(r));if(r.headers.has("range")||u.pathname.endsWith(".pmtiles"))return;
 e.respondWith((async()=>{const c=await caches.open(BOX),key=r.mode==="navigate"?self.registration.scope:r,old=()=>c.match(key,{ignoreSearch:true}),
  // Words that another app on a phone shares with Dossier stand in the address. They stay here: only the bare page is asked for.
  net=fetch(r.mode==="navigate"&&u.search?key:r).then(x=>{if(x.ok&&x.status===200)c.put(key,x.clone());return x});net.catch(()=>{});
  try{return await(await old()?Promise.race([net,late(4000)]):net)}catch(x){return await old()||net}})());
});
