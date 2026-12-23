// Dialogs for adding and editing.
const dlg=$("dlg");
function openDialog(html,submit,cls=""){
 dlg.className=cls;dlg.onfiles=null;dlg.innerHTML=`<form method="dialog" novalidate>${html}</form>`;hydrate(dlg);
 dlg.querySelector("form").onsubmit=e=>{e.preventDefault();const again=e.submitter?.dataset.again;if(submit(Object.fromEntries(new FormData(e.target)))!==false){dlg.close();if(again)postForm(0,last)}};
 if(!dlg.open)dlg.showModal();
}
dlg.addEventListener("input",()=>{const e=dlg.querySelector(".err");if(e)e.hidden=true});
dlg.addEventListener("close",()=>{if(!dlg.open)at=null});
dlg.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();dlg.querySelector("footer .solid")?.click()}});
dlg.addEventListener("click",e=>{if(e.target===dlg&&dlg.className==="post-dlg"||e.target.closest("[data-close]"))dlg.close()});
const FOOT=(ok,extra="")=>`<footer><button type="button" class="soft" data-close>Cancel</button><button class="solid">${ok}</button>${extra}</footer>`;
const dlist=(id,l)=>`<datalist id="${id}">${l.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>`;
function ask({title,label,ok,value="",list=[]},fn){
 openDialog(`<h2>${title}</h2><label>${label}<input name="v" value="${esc(value)}" list="dl" autocomplete="off" autofocus></label>${dlist("dl",list)}${FOOT(ok)}`,d=>{if(!d.v.trim())return false;setTimeout(()=>fn(d.v.trim()))});
}
const sure=(title,text,ok,fn)=>openDialog(`<h2>${title}</h2><p>${text}</p>${FOOT(ok)}`,()=>{setTimeout(fn)});
let pickFn=null;
function pickImages(fn,many=true){pickFn=fn;$("imageFile").multiple=many;$("imageFile").click()}
$("imageFile").onchange=e=>{const f=[...e.target.files];e.target.value="";pickFn?.(f)};
const typeSeg=v=>`<div class="seg" role="radiogroup" aria-label="Type">${Object.entries(TYPE).map(([k,n])=>`<label><input type="radio" name="type" value="${k}"${(v||"company")===k?" checked":""}><span>${n}</span></label>`).join("")}</div>`;
const countrySel=v=>`<label>Country<select name="country">${opts(uniq([v,...COUNTRIES]),v,"Not set")}</select></label>`;
const fields=()=>uniq(db.profiles.map(p=>p.field));
const byName=n=>db.profiles.find(p=>fold(p.name)===fold(n.trim()));
const byHandle=l=>l.handle&&db.profiles.find(p=>p.accounts.some(a=>a.platform===l.platform&&fold(a.handle)===fold(l.handle)));
const webUrl=u=>!u?"":/^[a-z][\w+.-]*:/i.test(u)?u:"https://"+u;

// "Add and start another" keeps the profile, topic and platform.
let last={};
function postForm(id,preset={}){
 const p=id?postOf(id):{date:isoToday(),platform:"facebook",media:[],...preset},who=p.profile?profOf(p.profile)?.name:p.who||"";let media=[...p.media],plat=p.platform,touched=!!id||!!preset.platform,link={handle:"",profileUrl:""},seq=0;
 const f=(k,l,a="")=>`<label>${l}<input name="${k}" value="${esc(p[k]||"")}" autocomplete="off" ${a}></label>`;
 openDialog(`<h2>${id?"Edit post":"Save a post"}</h2>
 <label>Post link<input name="link" type="url" inputmode="url" value="${esc(p.link)}" placeholder="Paste the link and details fill in where possible" autocomplete="off"${who?"":" autofocus"}></label><p class="hint" hidden></p>
 <div class="plats" role="radiogroup" aria-label="Platform">${Object.keys(PLAT).map(k=>`<label title="${PLAT[k].n}"><input type="radio" name="platform" value="${k}"${k===plat?" checked":""}><span>${logo(k)}<b>${PLAT[k].n}</b></span></label>`).join("")}</div>
 <label>Who posted it<input name="who" value="${esc(who)}" list="dw" placeholder="Company or person" autocomplete="off"></label>${dlist("dw",db.profiles.map(x=>x.name))}<p class="err" hidden>Enter who posted this.</p>
 <div class="newp" hidden><small>New profile</small>${typeSeg()}<label>What they do<input name="field" list="df" placeholder="Fashion brand" autocomplete="off"></label>${countrySel("")}${dlist("df",fields())}</div>
 <label class="yt">Video title<input name="title" value="${esc(p.title)}" autocomplete="off"></label>
 <label>Post text<textarea name="text" rows="3"${who&&!p.text?" autofocus":""}>${esc(p.text)}</textarea></label>
 <div class="imgs"></div>
 <div class="two">${f("topic","Topic",'list="dt" placeholder="Winter fashion"')}${f("date","Date",'type="date"')}</div>${dlist("dt",topics())}
 <div class="four">${f("like","Likes",'inputmode="decimal" placeholder="1.2K"')}${f("com","Comments",'inputmode="decimal"')}${f("share","Shares",'inputmode="decimal"')}${f("views","Views",'inputmode="decimal"')}</div>
 <label class="bd">District in Bangladesh<select name="area">${opts(DISTRICTS.map(d=>d[0]).sort(),p.area,"Not set")}</select></label>
 ${FOOT(id?"Save changes":"Save post",id?"":'<button class="ghost again" data-again="1">Save and add another</button>')}`,d=>{
  Object.keys(d).forEach(k=>d[k]=d[k].trim());
  if(!d.who){q(".err").hidden=false;q("[name=who]").focus();return false}
  let n,pid=id;
  change(()=>{
   let w=byName(d.who);
   if(!w){w={id:uid(),name:d.who,type:d.type||"company",field:d.field||"",country:d.country||"",bio:"",avatar:null,accounts:[]};db.profiles.push(w)}
   const a=w.accounts.find(a=>a.platform===d.platform);
   if(!a)w.accounts.push({platform:d.platform,handle:link.handle,url:link.profileUrl,followers:0});else if(!a.handle&&link.handle)Object.assign(a,{handle:link.handle,url:link.profileUrl});
   const v={profile:w.id,platform:d.platform,title:d.title,text:d.text,topic:d.topic,area:w.country==="Bangladesh"?d.area:"",date:d.date,link:webUrl(d.link),media};["like","com","share","views"].forEach(k=>v[k]=num(d[k]));
   if(id){Object.assign(postOf(id),v);return}
   db.posts.push({id:pid=uid(),comments:[],...v});idx=null;
   if(page==="canvas"){n=place({pid});joinRoots(n)}
   last={who:w.name,topic:d.topic,platform:d.platform};
  });
  if(n)reveal(n.id);
  toast(id?"Post updated":n?"Post added":"Saved to library",id?undefined:n?["Undo",undo]:["View",()=>openPost(pid)]);
 },"form-dlg");
 const q=s=>dlg.querySelector(s),form=q("form"),el=n=>form.elements[n];
 const sync=()=>{const w=byName(el("who").value);q(".newp").hidden=!!w||!el("who").value.trim();q(".yt").hidden=plat!=="youtube";q(".bd").hidden=(w?w.country:el("country").value)!=="Bangladesh"};
 const draw=()=>{q(".imgs").innerHTML=media.map((m,i)=>`<figure>${img(m)}<button type="button" data-i="${i}" aria-label="Remove image">${icon("close")}</button></figure>`).join("")+`<button type="button" class="line-btn">${icon("plus")}${media.length?"Add":"Add images, or paste them"}</button>`;hydrate(q(".imgs"));
  q(".imgs>.line-btn").onclick=()=>pickImages(add);q(".imgs").querySelectorAll("figure button").forEach(b=>b.onclick=()=>{media.splice(+b.dataset.i,1);draw()})};
 const add=async files=>{const own=form,l=await shrinkAll(files);if(own.isConnected){media.push(...l);draw()}};dlg.onfiles=add;
 const setPlat=k=>{plat=k;el("platform").value=k;sync()};
 const read=async()=>{
  const u=webUrl(el("link").value.trim()),h=q(".hint"),me=++seq;link=parseLink(u);h.hidden=true;if(!u)return;
  if(link.platform!=="web"&&!id)setPlat(link.platform);
  const known=byHandle(link);if(!el("who").value||el("who").dataset.auto){if(known||link.handle){el("who").value=known?known.name:link.handle;el("who").dataset.auto=1}}sync();
  if(id||!["youtube","tiktok","x"].includes(link.platform))return;
  h.textContent="Reading the link…";h.hidden=false;const m=await readLink(u);if(me!==seq||!form.isConnected)return;
  h.textContent=m?"Details filled in from the link.":"This link could not be read. Add the details below.";if(!m)return;
  if(m.handle&&!link.handle)link={...link,handle:m.handle,profileUrl:PLAT[link.platform].url(m.handle)};
  const k=byHandle(link);if(!el("who").value||el("who").dataset.auto){el("who").value=k?k.name:m.author||el("who").value;el("who").dataset.auto=1}
  if(!el("title").value)el("title").value=m.title;if(!el("text").value&&link.platform!=="youtube")el("text").value=m.text;sync();
 };
 let lt;form.addEventListener("input",e=>{if(e.target.name==="link"){clearTimeout(lt);lt=setTimeout(read,350)}else if(e.target.name==="platform")setPlat(e.target.value);else{if(e.target.name==="who")delete e.target.dataset.auto;sync()}});
 draw();sync();if(p.link){id?link=parseLink(p.link):read()}
}

function profileForm(id,preset={},then){
 const p=id?profOf(id):{accounts:[],...preset};let av=p.avatar||null;const acc=p.accounts.map(a=>({...a}));if(!acc.length)acc.push({platform:"facebook",handle:"",url:"",followers:0});
 openDialog(`<h2>${id?"Edit profile":"New profile"}</h2>
 <div class="phead"><button type="button" class="pick" aria-label="Choose a photo"></button><div><label>Name<input name="name" value="${esc(p.name)}" autocomplete="off" autofocus></label><p class="err" hidden>Enter a name.</p>${typeSeg(p.type)}</div></div>
 <div class="two"><label>What they do<input name="field" value="${esc(p.field)}" list="df" placeholder="Fashion designer" autocomplete="off"></label>${countrySel(p.country)}</div>${dlist("df",fields())}
 <label>About<textarea name="bio" rows="2">${esc(p.bio)}</textarea></label>
 <h3>Social accounts</h3><div class="rows"></div><button type="button" class="line-btn addrow">${icon("plus")}Add account</button>${FOOT(id?"Save changes":"Create profile")}`,d=>{
  const name=d.name.trim(),dup=byName(name);
  if(!name||dup&&dup.id!==id){q(".err").textContent=name?"A profile with this name already exists.":"Enter a name.";q(".err").hidden=false;q("[name=name]").focus();return false}
  const v={name,type:d.type,field:d.field.trim(),country:d.country,bio:d.bio.trim(),avatar:av,accounts:acc.filter(a=>a.handle||a.url||a.followers||id&&db.posts.some(x=>x.profile===id&&x.platform===a.platform))};
  let w=id;change(()=>{if(id)Object.assign(profOf(id),v);else db.profiles.push({id:w=uid(),...v});idx=null});
  setTimeout(()=>then?then(w):page==="library"&&openProfile(w));toast(id?"Profile updated":"Profile created");
 },"form-dlg");
 const q=s=>dlg.querySelector(s),face=()=>{q(".pick").innerHTML=av?img(av):icon("plus")+"<span>Photo</span>";hydrate(q(".pick"))},setAv=async f=>{const own=q("form"),[m]=await shrinkAll(f.slice(0,1),320);if(m&&own.isConnected){av=m;face()}};
 q(".pick").onclick=()=>pickImages(setAv,false);dlg.onfiles=setAv;
 const rows=()=>{q(".rows").innerHTML=acc.map((a,i)=>`<div data-i="${i}">${logo(a.platform)}<select aria-label="Platform">${Object.entries(PLAT).map(([k,v])=>`<option value="${k}"${k===a.platform?" selected":""}>${v.n}</option>`).join("")}</select><input class="h" placeholder="Link or @name" aria-label="Link or name" value="${esc(a.url||a.handle)}" autocomplete="off"><input class="n" placeholder="Followers" aria-label="Followers" inputmode="decimal" value="${a.followers||""}"><button type="button" class="ghost sq" aria-label="Remove account">${icon("close")}</button></div>`).join("")};
 q(".rows").addEventListener("input",e=>{const r=e.target.closest("[data-i]"),a=acc[r.dataset.i];
  if(e.target.matches("select")){a.platform=e.target.value;if(a.handle&&parseLink(a.url).platform!==a.platform)a.url=PLAT[a.platform].url(a.handle);rows()}
  else if(e.target.matches(".n"))a.followers=num(e.target.value);
  else{const v=e.target.value.trim(),l=/[./]/.test(v)?parseLink(webUrl(v)):null;
   if(l&&l.platform!=="web"){a.handle=l.handle;a.url=l.profileUrl||webUrl(v);if(l.platform!==a.platform){a.platform=l.platform;r.querySelector("select").value=l.platform;r.querySelector(".lg").outerHTML=logo(l.platform)}}
   else if(/^https?:|\//i.test(v)||a.platform==="web"&&v){a.handle=host(webUrl(v)).split("/")[0];a.url=webUrl(v)}
   else{a.handle=v.replace(/^@/,"");a.url=a.handle?PLAT[a.platform].url(a.handle):""}}});
 q(".rows").addEventListener("click",e=>{if(e.target.closest("button")){acc.splice(+e.target.closest("[data-i]").dataset.i,1);rows()}});
 q(".addrow").onclick=()=>{const free=Object.keys(PLAT).find(k=>!acc.some(a=>a.platform===k))||"web";acc.push({platform:free,handle:"",url:"",followers:0});rows();q(".rows>:last-child .h").focus()};
 face();rows();
}
const without=(notes)=>{const gone=new Set(notes.map(n=>n.id));db.notes=db.notes.filter(n=>!gone.has(n.id));db.links=db.links.filter(l=>!l.some(x=>gone.has(x)))};
function deletePost(id){
 if(dlg.open)dlg.close();change(()=>{without(db.notes.filter(n=>n.pid===id));db.posts=db.posts.filter(p=>p.id!==id)});toast("Post deleted",["Undo",undo]);
}
function deleteProfile(id){
 const w=profOf(id),n=index().of.get(id).length;
 sure(`Delete ${esc(w.name)}?`,n?`This also deletes ${plural(n,"saved post")}.`:"This profile has no saved posts.","Delete profile",()=>{
  change(()=>{const ids=new Set(db.posts.filter(p=>p.profile===id).map(p=>p.id));without(db.notes.filter(n=>n.who===id||ids.has(n.pid)));db.posts=db.posts.filter(p=>p.profile!==id);db.profiles=db.profiles.filter(p=>p.id!==id);lib.who=0});
  toast("Profile deleted",["Undo",undo])});
}
