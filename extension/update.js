// Brings the extension up to date by itself. Chrome updates only what comes from its store, so the person shows once where the folder of the
// extension is, and from then on one press puts the new files there and restarts it. Nothing is changed without that press.
(async()=>{
 const q=s=>document.querySelector(s),{lang}=await chrome.storage.local.get("lang"),bn=lang?lang==="bn":/^bn/i.test(navigator.language),say=(en,b)=>bn?b:en,me=chrome.runtime.getManifest();
 const self=await chrome.management.getSelf().catch(()=>null);if(self&&self.installType!=="development")return;
 const tell=(s,good)=>{q("#un").textContent=s;q("#un").className=good?"ok":""},btn=q("#ugo");
 const idb=(mode,f)=>new Promise((ok,no)=>{const o=indexedDB.open("dossier-update",1);o.onupgradeneeded=()=>o.result.createObjectStore("kv");o.onerror=()=>no(o.error);o.onsuccess=()=>{let t,r;try{t=o.result.transaction("kv",mode);r=f(t.objectStore("kv"))}catch(e){o.result.close();return no(e)}t.oncomplete=()=>{ok(r.result);o.result.close()};t.onerror=t.onabort=()=>{no(t.error);o.result.close()}}});
 let dir=await idb("readonly",s=>s.get("dir")).catch(()=>null),now=null;
 q("#upd").hidden=false;q("#upd h2").textContent=say("Updates","আপডেট");

 const draw=()=>{
  const v=now?.version;q("#uw").textContent=v?say(`Version ${v} is ready. You have ${me.version}. What you saved stays as it is.`,`ভার্সন ${v} এসেছে। আপনার আছে ${me.version}। সেভ করা সবকিছু যেমন আছে তেমনই থাকবে।`):say(`You have version ${me.version}.`,`আপনার ভার্সন ${me.version}।`);
  btn.textContent=v?dir?say("Update now","এখনই আপডেট করুন"):say("Choose the folder and update","ফোল্ডার দেখিয়ে আপডেট করুন"):say("Look for an update","আপডেট আছে কি না দেখুন");btn.className=v?"":"soft";
  q("#uh").hidden=!v||!!dir;q("#uh").textContent=say("Only this once: choose the save-to-dossier folder that you loaded in Chrome. To see where it is, open the page of the extension and look beside “Loaded from”.","শুধু এই একবার: Chrome-এ যে save-to-dossier ফোল্ডারটি লোড করেছিলেন সেটি বাছুন। কোথায় আছে মনে না থাকলে এক্সটেনশনের পেজে “Loaded from” লেখার পাশে দেখুন।");
  q("#uwhere").hidden=!v||!!dir;q("#uwhere").textContent=say("Show me where it is","কোথায় আছে দেখান");
 };
 const look=async ask=>{const r=await chrome.runtime.sendMessage({do:"fresh",now:!!ask}).catch(()=>null);now=r?.version?r:null;draw();return r};

 // The files of a zip, unpacked here.
 async function unzip(buf){
  const v=new DataView(buf),d=new TextDecoder,out=new Map;let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error("zip");
  let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n--;){
   if(v.getUint32(p,true)!==0x02014b50)throw new Error("zip");const how=v.getUint16(p+10,true),small=v.getUint32(p+20,true),full=v.getUint32(p+24,true),a=v.getUint16(p+28,true),at=v.getUint32(p+42,true),name=d.decode(new Uint8Array(buf,p+46,a));p+=46+a+v.getUint16(p+30,true)+v.getUint16(p+32,true);
   const from=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),raw=new Blob([new Uint8Array(buf,from,small)]),b=how===8?await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer():how?null:await raw.arrayBuffer();
   if(!b||b.byteLength!==full)throw new Error("zip");const m=/^save-to-dossier\/((?:helper\/)?[\w][\w .-]*)$/.exec(name);if(m&&!/\.\.|\.txt$/.test(m[1]))out.set(m[1],new Uint8Array(b))}
  return out;
 }
 const place=async(root,name,create)=>{const l=name.split("/"),f=l.pop();let d=root;for(const x of l)d=await d.getDirectoryHandle(x,{create});return d.getFileHandle(f,{create})};
 const read=async(root,name)=>{try{return new Uint8Array(await(await(await place(root,name)).getFile()).arrayBuffer())}catch(e){return null}};
 const write=async(root,name,data)=>{const w=await(await place(root,name,true)).createWritable();try{await w.write(data);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}};
 const alike=(a,b)=>!!a&&a.length===b.length&&a.every((x,i)=>x===b[i]);
 // Only the folder this extension really runs from: a mark written there must be readable from inside the extension.
 async function mine(root){
  try{if(JSON.parse(new TextDecoder().decode(await read(root,"manifest.json"))).key!==me.key)return false}catch(e){return false}
  const mark=crypto.randomUUID(),name="update-check.txt";await write(root,name,new TextEncoder().encode(mark));
  try{return await(await fetch(chrome.runtime.getURL(name),{cache:"no-store"})).text()===mark}catch(e){return false}finally{await root.removeEntry(name).catch(()=>{})}
 }
 async function update(){
  let root=dir;
  if(!root){if(!window.showDirectoryPicker)return tell(say("This browser cannot do that. Download the new zip from the Dossier page and put its files in the folder.","এই ব্রাউজারে এটা হয় না। Dossier-এর পেজ থেকে নতুন zip নামিয়ে ফাইলগুলো ফোল্ডারে রাখুন।"));try{root=await showDirectoryPicker({id:"dossier-extension",mode:"readwrite"})}catch(e){return e.name==="AbortError"?0:tell(say("That folder could not be opened.","ফোল্ডারটি খোলা যায়নি।"))}}
  else if(await root.queryPermission({mode:"readwrite"})!=="granted"&&await root.requestPermission({mode:"readwrite"})!=="granted")return tell(say("Chrome needs your permission for the folder.","ফোল্ডারটির জন্য Chrome-এ আপনার অনুমতি লাগবে।"));
  tell(say("Updating…","আপডেট হচ্ছে…"));
  if(!await mine(root).catch(()=>false)){dir=null;await idb("readwrite",s=>s.delete("dir")).catch(()=>{});draw();return tell(say("This is not the folder the extension runs from. Choose the one beside “Loaded from”.","এক্সটেনশনটি এই ফোল্ডার থেকে চলছে না। “Loaded from” লেখার পাশের ফোল্ডারটি বাছুন।"))}
  dir=root;await idb("readwrite",s=>s.put(root,"dir")).catch(()=>{});draw();
  // Everything is fetched and looked at before the first file is touched.
  // The number may be from hours ago, and another version may have come out since.
  const got=await look(true);let files,m;try{if(!got?.version)throw new Error("net");const r=await fetch(now.from+"docs/save-to-dossier.zip?v="+now.version,{cache:"no-store"});if(!r.ok)throw new Error("net");files=await unzip(await r.arrayBuffer());m=JSON.parse(new TextDecoder().decode(files.get("manifest.json")));
   // Every file that the new manifest names must be there. Chrome turns an extension off when one is missing.
   const need=["pick.js","update.js","setup.js","help.js",m.background?.service_worker,m.action?.default_popup,m.options_ui?.page,...Object.values(m.icons||{}),...(m.content_scripts||[]).flatMap(c=>[...(c.js||[]),...(c.css||[])])];if(m.key!==me.key||m.version!==now.version||!need.every(f=>files.has(f)))throw new Error("zip")}
  catch(e){return tell(say("The new version could not be downloaded. Nothing was changed. Try again a little later.","নতুন ভার্সন নামানো যায়নি। কিছুই বদলায়নি। একটু পরে আবার চেষ্টা করুন।"))}
  if(parseInt(m.minimum_chrome_version||0)>+(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1]||1e9))return tell(say("The new version needs a newer Chrome. Update Chrome first. Nothing was changed.","নতুন ভার্সনটির জন্য আরও নতুন Chrome লাগবে। আগে Chrome আপডেট করুন। কিছুই বদলায়নি।"));
  // The manifest goes last: until it is there the old version stays the one that counts. A helper file that Chrome will not write does not stop the rest.
  let left=false;try{for(const[n,b]of[...files].sort(([a],[z])=>(a==="manifest.json")-(z==="manifest.json"))){if(alike(await read(root,n),b))continue;try{await write(root,n,b)}catch(e){if(!n.startsWith("helper/"))throw e;left=true}}}
  catch(e){return tell(say("The files could not all be written. Press Update again before you restart Chrome.","সব ফাইল লেখা যায়নি। Chrome বন্ধ করার আগে আবার আপডেট চাপুন।"))}
  await chrome.storage.local.set({updated:{version:now.version,helper:left}});tell(say("Done. Restarting…","হয়েছে। আবার চালু হচ্ছে…"),true);setTimeout(()=>chrome.runtime.reload(),500);
 }
 btn.onclick=async()=>{btn.disabled=true;try{if(now)await update();else{tell("");const r=await look(true);if(!now)tell(r?.ok?say("You have the newest version.","আপনার ভার্সনই সবচেয়ে নতুন।"):say("Could not look. Check the internet connection.","দেখা যায়নি। ইন্টারনেট সংযোগ দেখুন।"),!!r?.ok)}}finally{btn.disabled=false}};
 q("#uwhere").onclick=()=>chrome.tabs.create({url:"chrome://extensions/?id="+chrome.runtime.id});
 draw();const{updated}=await chrome.storage.local.get("updated");if(updated){await chrome.storage.local.remove("updated");if(updated.version===me.version)tell(updated.helper?say("Updated. The helper for videos could not be updated; get it from the new zip.","আপডেট হয়েছে। ভিডিওর সহকারীটি আপডেট করা যায়নি, সেটি নতুন zip থেকে নিন।"):say("Updated ✓","আপডেট হয়েছে ✓"),true)}
 await look();if(location.hash==="#update"){q("#upd").scrollIntoView({block:"center"});btn.focus()}
})();
