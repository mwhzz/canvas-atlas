// Evidence: the untouched original of every file, its fingerprint (SHA-256), and when it was saved.
const sha256=async b=>globalThis.crypto?.subtle?[...new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer()))].map(x=>x.toString(16).padStart(2,"0")).join(""):"";
const stamp=n=>n?new Date(n).toLocaleString(LOC(),{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"",fbytes=n=>n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB";
// Date, camera and position written into a JPEG by the camera.
function exif(buf){
 try{const v=new DataView(buf);if(v.getUint16(0)!==0xffd8)return null;let p=2;while(p<v.byteLength-10){const m=v.getUint16(p),n=v.getUint16(p+2);if(m===0xffe1&&v.getUint32(p+4)===0x45786966)break;if((m&0xff00)!==0xff00||m===0xffda)return null;p+=2+n}
  const t=p+10,le=v.getUint16(t)===0x4949,u16=o=>v.getUint16(t+o,le),u32=o=>v.getUint32(t+o,le),SZ=[0,1,1,2,4,8,1,1,2,4,8];
  const dir=o=>{const r={},n=u16(o);for(let i=0;i<n;i++){const e=o+2+i*12,k=u16(e),ty=u16(e+2),c=u32(e+4),at=c*(SZ[ty]||1)>4?u32(e+8):e+8;r[k]=ty===2?Array.from({length:Math.min(c,200)},(_,j)=>String.fromCharCode(v.getUint8(t+at+j))).join("").replace(/\0[\s\S]*$/,"").trim():ty===5?Array.from({length:Math.min(c,4)},(_,j)=>u32(at+j*8)/(u32(at+j*8+4)||1)):ty===3?u16(at):ty===4?u32(at):null}return r};
  const a=dir(u32(4)),x=a[0x8769]?dir(a[0x8769]):{},g=a[0x8825]?dir(a[0x8825]):{},deg=(d,r)=>Array.isArray(d)&&d.length>2?(d[0]+d[1]/60+d[2]/3600)*(/[SW]/.test(r)?-1:1):null,lat=deg(g[2],g[1]),lon=deg(g[4],g[3]);
  const taken=/^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(x[0x9003]||a[0x132]||""),o={taken:taken?`${taken[1]}-${taken[2]}-${taken[3]} ${taken[4]}`:"",camera:[a[0x10f],a[0x110]].filter(Boolean).join(" ")};if(lat!==null&&lon!==null&&(lat||lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180)Object.assign(o,{lat:+lat.toFixed(6),lon:+lon.toFixed(6)});return o.taken||o.camera||o.lat!=null?o:null}catch(e){return null}
}
async function keepFile(f,from=""){
 if(f.size>5e8){toast(`${f.name} is over 500 MB, which is too large to keep here`);return null}
 const id=uid();try{const[sha,meta]=[await sha256(f),f.type==="image/jpeg"?exif(await f.slice(0,262144).arrayBuffer()):null];await mediaSet(id,f);return{id,name:f.name||"pasted image",type:f.type,size:f.size,sha,at:Date.now(),from,...(meta?{meta}:{})}}catch(e){toast(`There is not enough space in this browser for ${f.name||"that file"}`);return null}
}
// Images get a small copy for viewing that points to the untouched original.
async function keepImages(files){const media=[],kept=[];for(const f of files){const[m]=await shrinkAll([f]);if(!m)continue;const k=await keepFile(f);if(k){m.f=k.id;kept.push(k)}media.push(m)}return{media,files:kept}}

// A page saved from the browser with Ctrl+S. Chrome and Edge write the address and time into .mhtml files.
const isPage=f=>/\.(mhtml?|html?)$/i.test(f.name||"");
async function readPage(f){
 const o={u:"",t:"",s:""},pic={};let html="",day="";
 if(/\.mht(ml)?$/i.test(f.name)){
  const raw=new TextDecoder("latin1").decode(await f.arrayBuffer()),cut=raw.search(/\r?\n\r?\n/),head=raw.slice(0,cut).replace(/\r?\n[ \t]+/g," "),h=(s,k)=>new RegExp(`^${k}:\\s*(.+)$`,"im").exec(s)?.[1].trim()||"",bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
  const body=(s,enc)=>/base64/i.test(enc)?bytes(atob(s.replace(/[^A-Za-z0-9+/=]/g,""))):bytes(/quoted/i.test(enc)?s.replace(/=\r?\n/g,"").replace(/=([0-9A-F]{2})/gi,(_,x)=>String.fromCharCode(parseInt(x,16))):s);
  o.u=h(head,"Snapshot-Content-Location");const d=new Date(h(head,"Date"));if(!isNaN(d))day=d.getTime();o.t=h(head,"Subject").replace(/\?=\s+=\?/g,"?==?").replace(/=\?utf-8\?([QB])\?(.*?)\?=/gi,(_,k,s)=>new TextDecoder().decode(body(k.toUpperCase()==="Q"?s.replace(/_/g," "):s,k.toUpperCase()==="Q"?"quoted":"base64")));
  const b=/boundary="?([^";]+)"?/i.exec(head)?.[1];if(b)for(const part of raw.split("--"+b).slice(1)){const c=part.search(/\r?\n\r?\n/);if(c<0)continue;const ph=part.slice(0,c).replace(/\r?\n[ \t]+/g," "),ty=h(ph,"Content-Type"),data=()=>body(part.slice(c).replace(/^\r?\n\r?\n/,""),h(ph,"Content-Transfer-Encoding"));if(!html&&/text\/html/i.test(ty))html=new TextDecoder().decode(data());else if(/^image\/(jpeg|png|webp)/i.test(ty))pic[h(ph,"Content-Location")]=()=>new Blob([data()],{type:ty.split(";")[0]})}
 }else{html=await f.text();o.u=/saved from url=\(\d+\)(\S+)/i.exec(html.slice(0,3000))?.[1]||""}
 const d=new DOMParser().parseFromString(html,"text/html"),m=p=>d.querySelector(`meta[property="${p}"],meta[name="${p}"]`)?.content||"";
 o.u||=d.querySelector('link[rel="canonical"]')?.href||m("og:url");if(!/^https?:/i.test(o.u))o.u="";o.t||=d.title;o.h=m("og:title");o.d=m("og:description")||m("description");o.n=m("og:site_name");
 return{o,at:day,image:pic[m("og:image")]?.()||null};
}
// Any files dropped or pasted: saved pages, images, PDFs or anything else.
async function takeFiles(list){
 if(list.length===1&&isList(list[0])&&page!=="case")return bringList(list[0]);
 const pages=list.filter(isPage),pics=list.filter(f=>f.type.startsWith("image/")),rest=list.filter(f=>!pages.includes(f)&&!pics.includes(f));if(list.length)toast("Saving the original…");
 const kept=await keepImages(pics);for(const f of[...pages,...rest]){const k=await keepFile(f);if(k)kept.files.push(k)}if(!kept.files.length&&!kept.media.length)return;
 if(pages.length){try{const r=await readPage(pages[0]),k=kept.files.find(k=>k.name===pages[0].name);if(k){k.from=r.o.u;if(r.at)k.captured=r.at}if(r.image&&!kept.media.length){const[m]=await shrinkAll([r.image]);if(m)kept.media.push(m)}return ingestPage(r.o,kept)}catch(e){}}
 postForm(0,{...kept,...(rest.length&&!pics.length?{title:rest[0].name,platform:"report"}:{}),...(page==="library"&&lib.who&&isPoster(profOf(lib.who))?{who:profOf(lib.who).name}:{})});
}

// How sure, and how good the source is
const trustTag=(o,all)=>o?.trust?`<span class="tt tt-${o.trust}" title="${TRUST[o.trust]}">${has("staff")&&"source"in o?`<b>${gradeOf(o)}</b>`:""}${TRUST[o.trust]}</span>`:all||has("staff")&&o?.source?`<span class="tt">${has("staff")?`<b>${gradeOf(o)}</b>`:""}Not checked</span>`:"";
const sel1=(n,l,v,first,a="")=>`<select ${n} ${a}><option value="">${first}</option>${Object.entries(l).map(([k,t])=>`<option value="${k}"${k===v?" selected":""}>${t}</option>`).join("")}</select>`;
const factFields=p=>`<div class="f-ev"><div class="two"><label>How sure are you${sel1('name="trust"',trustList(p.trust),p.trust,"Not checked")}</label><label>Source${sel1('name="source"',SOURCE,p.source,"Not rated")}</label></div><label>How you know<input name="why" value="${esc(p.why||"")}" autocomplete="off" dir="auto"></label></div>`;
const fileOf=(p,id)=>(p.files||[]).find(f=>f.id===id);
const placeLine=p=>p.lat!=null?`<button type="button" class="soft" data-act="onMap" data-id="${p.id}">${icon("map")}${posText(p)}</button><button type="button" class="ghost" data-act="setPlace" data-id="${p.id}">Move</button>`:`<button type="button" class="soft" data-act="setPlace" data-id="${p.id}">${icon("map")}Put on the map</button>`;
// A small look at a kept file: the picture, a moment of the film, or the kind of file. The small copy is used where there is one.
const SEES=f=>/^image\/(png|jpeg|webp|gif)$/.test(f.type);
function fileThumb(p,f){
 if(SEES(f)){const m=[...p.media,...p.comments.flatMap(c=>c.media||[])].find(m=>m.f===f.id);return`<button type="button" class="ev-th" data-act="seeFile" data-id="${p.id}" data-f="${f.id}" tabindex="-1" aria-hidden="true"><img data-m="${m?m.id:f.id}" alt="" loading="lazy"></button>`}
 return`<div class="ev-th" aria-hidden="true">${/^video\//.test(f.type)?`<video data-th="${f.id}" muted playsinline preload="metadata"></video>`:esc((/\.([a-z0-9]{1,5})$/i.exec(f.name)?.[1]||"file").toUpperCase())}</div>`;
}
function proofHTML(p){
 const o=p.old?.[0];
 return`<div class="f-ev"><h3>How sure are you</h3><div class="seg sure" role="group">${[["","Not checked"],...Object.entries(trustList(p.trust))].map(([k,n])=>`<button type="button" data-act="setTrust" data-id="${p.id}" data-v="${k}" class="${p.trust===k||!k&&!p.trust?"on":""}" aria-pressed="${(p.trust||"")===k}">${n}</button>`).join("")}</div>
 <div class="two why"><label>Source${sel1(`data-fact="source" data-id="${p.id}"`,SOURCE,p.source,"Not rated")}</label><label>How you know<input data-fact="why" data-id="${p.id}" value="${esc(p.why||"")}" autocomplete="off" dir="auto"></label></div>
 <h3>Evidence</h3><div class="ev">${(p.files||[]).map(f=>`<div>${fileThumb(p,f)}<span><b>${esc(f.name)}</b><small>${fbytes(f.size)}, kept ${stamp(f.at)}${f.captured?`, page saved ${stamp(f.captured)}`:""}</small>${f.sha?`<small class="sha" title="SHA-256 fingerprint">${f.sha}</small>`:""}${f.meta?`<small>${[f.meta.taken?"Photo taken "+f.meta.taken:"",f.meta.camera].filter(Boolean).map(esc).join(", ")}</small>`:""}${f.meta?.lat!=null&&p.lat==null?`<button type="button" class="soft" data-act="usePhotoPlace" data-id="${p.id}" data-f="${f.id}">Use the photo's position</button>`:""}<div class="ev-do">${SEES(f)?`<button type="button" class="ghost" data-act="seeFile" data-id="${p.id}" data-f="${f.id}">See</button>`:""}<button type="button" class="ghost" data-act="checkFile" data-id="${p.id}" data-f="${f.id}">Check</button><button type="button" class="ghost" data-act="getFile" data-id="${p.id}" data-f="${f.id}">Download</button></div></span></div>`).join("")||'<p class="mute">No original file kept. Save the page with Ctrl+S in your browser, then add that file here.</p>'}</div>
 <div class="tags"><button type="button" class="soft" data-act="addProof" data-id="${p.id}">${icon("plus")}Add a file</button>${placeLine(p)}</div>
 ${p.saved?`<p class="mute">Saved here ${stamp(p.saved)}.${p.by?` From <b dir="auto">${esc(p.by)}</b>.`:""}${o?` Changed ${plural(p.old.length,"time")} since.`:""}</p>`:""}${o?`<details class="first"><summary>First saved version</summary><p dir="auto">${esc([o.title,o.text].filter(Boolean).join("\n"))||"No text"}</p>${o.link?`<small>${rich(o.link)}</small>`:""}</details>`:""}</div>`;
}
const itemOf=id=>postOf(id)||profOf(id);
Object.assign(ACT,{
 setTrust(e){const id=+e.dataset.id,v=e.dataset.v;change(()=>postOf(id).trust=v);openPost(id)},
 async checkFile(e){const f=fileOf(postOf(+e.dataset.id),+e.dataset.f),b=await mediaGet(f.id).catch(()=>null);if(!b)return toast("This file is not on this device");if(!f.sha)return toast("No fingerprint was made when this was saved. That needs HTTPS.");toast(await sha256(b)===f.sha?"The file has not changed since it was saved":"This file does not match its fingerprint. Do not rely on it.")},
 async getFile(e){const f=fileOf(postOf(+e.dataset.id),+e.dataset.f),b=await mediaGet(f.id).catch(()=>null);if(!b)return toast("This file is not on this device");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([b],{type:"application/octet-stream"}));a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)},
 addProof(e){const id=+e.dataset.id,i=$("anyFile");i.accept="";i.onchange=async()=>{const f=i.files[0];i.value="";if(!f)return;const im=f.type.startsWith("image/"),r=im?await keepImages([f]):{media:[],files:[await keepFile(f,postOf(id).link)].filter(Boolean)};if(!r.files.length)return;change(()=>{const p=postOf(id);(p.files||=[]).push(...r.files);p.media.push(...r.media)});openPost(id);toast("Original kept")};i.click()},
 usePhotoPlace(e){const id=+e.dataset.id,m=fileOf(postOf(id),+e.dataset.f).meta;change(()=>Object.assign(postOf(id),{lat:m.lat,lon:m.lon}));openPost(id)},
 setPlace(e){const id=+e.dataset.id,post=!!postOf(id);if(dlg.open)dlg.close();pickOnMap(at=>{change(()=>Object.assign(itemOf(id),{lat:at.lat,lon:at.lon}));if(post)openPost(id);else toast("Place set",["Undo",undo])})},
 onMap(e){if(dlg.open)dlg.close();showPin(+e.dataset.id)}
});
dlg.addEventListener("change",e=>{const k=e.target.dataset.fact;if(k){const id=+e.target.dataset.id,v=e.target.value.trim();change(()=>postOf(id)[k]=v)}});
