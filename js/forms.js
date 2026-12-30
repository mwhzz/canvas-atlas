// Dialogs for adding and editing.
const dlg=$("dlg");
const hush=()=>dlg.querySelectorAll("audio,video").forEach(m=>m.pause());
function openDialog(html,submit,cls=""){
 hush();if(dlg.contains(toastEl))document.body.append(toastEl);dlg.className=cls;dlg.touched=false;dlg.onfiles=dlg.onlink=null;dlg.innerHTML=`<form method="dialog" novalidate>${html}${/aria-label="Close"/.test(html)?"":`<button type="button" class="ghost sq dx" data-close aria-label="Close" title="Close">${icon("close")}</button>`}</form>`;hydrate(dlg);
 dlg.querySelector("form").onsubmit=e=>{e.preventDefault();const again=e.submitter?.dataset.again;if(submit(Object.fromEntries(new FormData(e.target)))!==false){dlg.close();if(again)postForm(0,{who:last.who,topic:last.topic,platform:last.platform,auto:true})}};
 if(!dlg.open){dlg.showModal();if(cls==="post-dlg")[dlg,dlg.querySelector(".pv")].forEach(e=>e.scrollTop=0)}if(!toastEl.hidden)setTimeout(()=>{if(dlg.open&&!toastEl.hidden&&!viewEl.open)dlg.append(toastEl)},240);
}
dlg.addEventListener("input",()=>{dlg.touched=true;const e=dlg.querySelector(".err");if(e)e.hidden=true});
dlg.addEventListener("close",()=>{if(!dlg.open){at=null;hush();if(dlg.contains(toastEl))document.body.append(toastEl);if(behind){behind=false;render()}}});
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
const typeSeg=(v,all)=>`<div class="seg types" role="radiogroup" aria-label="Type">${Object.entries(TYPE).filter(([k])=>all&&(has("types")||!isPoster({type:v||"company"}))||k==="company"||k==="person").map(([k,n])=>`<label><input type="radio" name="type" value="${k}"${(v||"company")===k?" checked":""}><span>${n}</span></label>`).join("")}</div>`;
const countrySel=v=>`<label>Country<select name="country">${opts(uniq([v,...Object.entries(db.profiles.reduce((o,p)=>{if(p.country)o[p.country]=(o[p.country]||0)+1;return o},{})).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]),...COUNTRIES]),v,"Not set")}</select></label>`;
const fields=()=>uniq(db.profiles.map(p=>p.field));
const byName=n=>{const l=db.profiles.filter(p=>fold(p.name)===fold(n.trim()));return l.find(isPoster)||l[0]},posters=()=>db.profiles.filter(isPoster),byPoster=n=>{const w=byName(n);return w&&isPoster(w)?w:undefined};
const byHandle=l=>l.handle&&db.profiles.find(p=>p.accounts.some(a=>a.platform===l.platform&&fold(a.handle)===fold(l.handle)));
const webUrl=u=>!u?"":/^[a-z][\w+.-]*:/i.test(u)?u:"https://"+u;

// What was used last, so repeated saving needs less typing.
let last={at:0};
const recent=()=>uniq([...db.posts].sort((a,b)=>b.id-a.id).slice(0,40).map(p=>p.profile)).slice(0,5).map(profOf).filter(Boolean);
function postForm(id,preset={}){
 const byName=byPoster;let files=[...((id?postOf(id):preset).files||[])];
 const p=id?postOf(id):{date:isoToday(),media:[],text:"",...preset},own=p.profile?profOf(p.profile)?.name:p.who||"";
 let media=[...(p.media||[])],plat=p.platform||(own&&byName(own)?.accounts[0]?.platform)||last.platform||"facebook",link=id?p.link:"",info=parseLink(link),bulk=[],seq=0,busy=0,wait=null,meta={},cmts=id?[]:[...(preset.comments||[])];
 const f=(k,l,a="")=>`<label>${l}<input name="${k}" value="${esc(p[k]||"")}" autocomplete="off" ${a}></label>`;
 openDialog(`<div class="qf"><h2>${id?"Edit post":"Save a post"}</h2>
 <div class="qbox"><div class="smart"><textarea name="text" rows="3" aria-label="Post link or text" autofocus>${esc(p.text)}</textarea><div class="got"></div>
 <div class="smart-bar"><button type="button" class="soft paste">Paste</button><button type="button" class="soft addimg">${icon("board")}Image</button><button type="button" class="soft addfile">${icon("folder")}File</button><small class="hint" role="status"></small>${id?"":'<small class="keys">Enter for next, Shift+Enter for a new line</small>'}</div></div>
 <div class="bulk" hidden></div>
 <div class="fld"><label><span>Who posted it</span><input name="who" value="${esc(own)}" placeholder="Company or person" autocomplete="off" enterkeyhint="next" dir="auto"></label><div class="newp" hidden><small>New profile</small>${typeSeg()}</div><div class="sug who-s"></div></div>
 <div class="fld"><label><span>Topic</span><input name="topic" value="${esc(p.topic||"")}" placeholder="Optional" autocomplete="off" enterkeyhint="done" dir="auto"></label><div class="sug top-s"></div></div></div>
 <p class="err" hidden>Add who posted this.</p>
 <details class="more-d"${id?" open":""}><summary>Details<small></small></summary><div>
 <div class="two newf" hidden><label>What they do<input name="field" list="df" placeholder="Fashion brand" autocomplete="off"></label>${countrySel("")}${dlist("df",fields())}</div>
 <div class="four">${f("like","Likes",'inputmode="decimal" placeholder="1.2K"')}${f("com","Comments",'inputmode="decimal"')}${f("share","Shares",'inputmode="decimal"')}${f("views","Views",'inputmode="decimal"')}</div>
 <div class="plats" role="radiogroup" aria-label="Platform">${Object.keys(PLAT).map(k=>`<label title="${PLAT[k].n}"><input type="radio" name="platform" value="${k}"${k===plat?" checked":""}><span>${logo(k)}<b>${PLAT[k].n}</b></span></label>`).join("")}</div>
 <label class="yt">Video title<input name="title" value="${esc(p.title)}" autocomplete="off"></label>
 <div class="two">${f("date","Date",'type="date"')}${f("time","Time",'type="time"')}</div>${factFields(p)}<div><label class="bd">District in Bangladesh<select name="area">${opts(DISTRICTS.map(d=>d[0]).sort(),p.area,"Not set")}</select></label></div></div></details>
 ${FOOT(id?"Save changes":"Save",id?"":'<button class="ghost again" data-again="1">Save and add another</button>')}</div><div class="live" aria-hidden="true"></div>`,d=>{
  if(busy){wait=q(".again:focus")||q("footer .solid");hint("Saving the original…");return false}
  absorb();Object.keys(d).forEach(k=>d[k]=form.elements[k]?.value.trim()??d[k]);d.platform=plat;d.type=q(".newp [name=type]:checked").value;
  const jobs=bulk.length?bulk.filter(b=>!b.dup):[{link,info,meta,who:d.who}];
  if(bulk.length&&!jobs.length){toast("All of these are already saved");return false}
  if(jobs.some(b=>!(b.who||d.who))){q(".err").hidden=false;el("who").focus();return false}
  if(!bulk.length&&!link&&!d.text&&!media.length&&!files.length&&!d.title&&!id){q(".err").textContent="Paste a link or some text first.";q(".err").hidden=false;el("text").focus();return false}
  let made=[],w,area=d.area;
  change(()=>jobs.forEach(b=>{
   const name=b.who||d.who,k=bulk.length?b.info.platform:d.platform,m=b.meta||{};
   w=(bulk.length&&byHandle(b.info))||byName(name);if(!w){w={id:uid(),name,type:d.type||"company",field:d.field||"",country:d.country||"",bio:"",avatar:null,accounts:[]};db.profiles.push(w)}
   const h=b.info.handle||m.handle||"",url=b.info.profileUrl||(h?PLAT[k].url(h):""),a=w.accounts.find(a=>a.platform===k);
   if(!a)w.accounts.push({platform:k,handle:h,url,followers:0});else if(!a.handle&&h)Object.assign(a,{handle:h,url});
   const v={profile:w.id,platform:k,topic:d.topic,area,date:d.date,link:b.link,...(bulk.length?{title:m.title||"",text:k==="youtube"?"":m.text||"",media:[],like:0,com:0,share:0,views:0,files:[]}:{title:d.title,text:d.text,media,files,trust:d.trust,source:d.source,why:d.why,time:d.time,like:num(d.like),com:num(d.com),share:num(d.share),views:num(d.views)})};
   if(id){const o=postOf(id);if(["text","title","link","date"].some(k=>o[k]!==v[k]))o.old=[...(o.old||[]),{at:Date.now(),text:o.text,title:o.title,link:o.link,date:o.date}].slice(-30);Object.assign(o,v);return}
   const pid=uid();db.posts.push({id:pid,comments:bulk.length?[]:cmts.map(c=>({id:uid(),name:c.name||"Someone",text:c.text,like:num(c.like),...(c.pk?{pk:c.pk}:{}),...(c.re?{re:c.re}:{}),...(c.rn?{rn:c.rn}:{}),...(c.media?{media:c.media}:{})})),saved:Date.now(),old:[],trust:"",source:"",why:"",time:"",...v});made.push(pid);idx=null;
   if(page==="canvas"&&!bulk.length)joinRoots(place({pid}));
  }));
  if(!id)last={at:Date.now(),who:w.name,topic:d.topic,platform:plat};
  if(id)return void toast("Post updated");
  if(page==="canvas"){if(bulk.length)setTimeout(()=>putOnCanvas(made,"topic"));else reveal(db.notes.at(-1).id)}
  else if(!lib.who&&!isPosts()){lib.mode="posts";lib.sort="new";drawLibrary()}
  toast(made.length>1?`${made.length} posts saved`:"Saved",["Undo",undo]);
 },"form-dlg quick");
 const q=s=>dlg.querySelector(s),form=q("form"),el=n=>form.elements[n],auto=n=>!el(n).value.trim()||!!el(n).dataset.auto;
 const fill=(n,v)=>{if(v&&auto(n)){el(n).value=v;el(n).dataset.auto=1}};
 const chip=(v,h)=>`<button type="button" data-v="${esc(v)}">${h}</button>`;
 // Finishes a known name while it is typed, like the address bar of a browser. Typing on replaces the marked part.
 const typed=i=>i.selectionEnd===i.value.length&&i.selectionStart<i.value.length&&i.selectionStart?i.value.slice(0,i.selectionStart):i.value;
 const finish=(i,e,l)=>{if(e.inputType!=="insertText"||e.isComposing)return;const v=i.value;if(v.trim().length<2||i.selectionEnd!==v.length)return;const k=l.find(x=>x.length>v.length&&x.toLowerCase().startsWith(v.toLowerCase()));if(k){i.value=v+k.slice(v.length);i.setSelectionRange(v.length,k.length)}};
 const mouse=matchMedia("(pointer:fine)").matches,write=()=>{const t=el("text");if(mouse&&!q(".smart").hidden){t.focus();t.setSelectionRange(t.value.length,t.value.length)}};
 const sync=()=>{
  const name=el("who").value.trim(),w=byName(name),many=bulk.length>0,need=many&&bulk.some(b=>!b.dup&&!b.who);
  q(".newp").hidden=many?!bulk.some(b=>!b.dup&&!(b.who&&(byHandle(b.info)||byName(b.who)))&&!(!b.who&&w)):!!w||!name;q(".newf").hidden=many||q(".newp").hidden;q(".yt").hidden=plat!=="youtube";
  el("who").closest(".fld").hidden=many&&!need;q(".more-d").hidden=many;q(".live").hidden=many;q(".smart").hidden=many;q(".bulk").hidden=!many;
  q("footer .solid").textContent=id?"Save changes":many?`Save ${plural(bulk.filter(b=>!b.dup).length,"post")}`:"Save";
  const near=(n,l)=>{const i=el(n),v=fold(typed(i));return v&&!i.dataset.auto&&i===document.activeElement?l.filter(x=>fold(x).includes(v)&&fold(x)!==fold(i.value)).slice(0,3):[]};
  q(".who-s").innerHTML=id?"":(name?near("who",uniq(posters().map(x=>x.name))).map(byName):recent()).map(x=>chip(x.name,avatar(x)+esc(x.name))).join("");
  q(".top-s").innerHTML=id?"":(el("topic").value.trim()?near("topic",topics()):uniq([last.topic,...group(db.posts,"topic").map(x=>x.name)]).filter(Boolean).slice(0,4)).map(x=>chip(x,esc(x))).join("");
  const n=["like","com","share","views"].map((k,i)=>num(el(k).value)?short(num(el(k).value))+" "+["likes","comments","shares","views"][i]:"").filter(Boolean);q("summary small").textContent=[PLAT[plat].n,el("date").value?when(el("date").value):"",...n].filter(Boolean).join(" · ");
  el("text").placeholder=link||media.length?"Add the post text if you want it":"Paste a link, the post text or a screenshot";
  if(many)return;
  const acc=w?.accounts.find(a=>a.platform===plat)||{platform:plat,handle:info.handle||meta.handle||"",followers:0};
  q(".live").innerHTML=social({id:0,platform:plat,title:el("title").value,text:el("text").value,topic:"",area:"",date:el("date").value,link,like:num(el("like").value),com:num(el("com").value),share:num(el("share").value),views:num(el("views").value),media,comments:[]},false,{...(w||{name:name||tx("Who posted it","কে পোস্ট করেছে"),field:""}),accounts:[acc]});hydrate(q(".live"));
 };
 const got=()=>{q(".got").innerHTML=(link?`<span class="lchip">${logo(info.platform)}${safeUrl(link)?`<a class="tl" href="${esc(link)}" target="_blank" rel="noopener noreferrer" title="Open the page">${esc(host(link))}</a>`:`<span>${esc(host(link))}</span>`}<button type="button" data-unlink aria-label="Remove link">${icon("close")}</button></span>`:"")+media.map((m,i)=>`<figure>${img(m)}<button type="button" data-i="${i}" aria-label="Remove image">${icon("close")}</button></figure>`).join("")+files.filter(f=>!media.some(m=>m.f===f.id)).map(f=>`<span class="lchip">${icon("folder")}<span>${esc(f.name)}</span><button type="button" data-file1="${f.id}" aria-label="Remove file">${icon("close")}</button></span>`).join("")+(cmts.length?`<details class="cmts"${q(".cmts")?.open?" open":""}><summary>${plural(cmts.length,"comment")}</summary>${cmts.map((c,i)=>`<div><span dir="auto"><b>${esc(c.name)}</b> ${esc(c.text)}</span><button type="button" class="ghost sq" data-cm="${i}" aria-label="Delete comment">${icon("close")}</button></div>`).join("")}</details>`:"");hydrate(q(".got"))};
 const setPlat=k=>{plat=k;el("platform").value=k};
 const hint=(t,dup)=>{q(".hint").innerHTML=esc(t)+(dup?` <button type="button" class="soft" data-act="openPost" data-id="${dup.id}">Open it</button>`:"")};
 const add=async l=>{const mine=form;busy++;dlg.touched=true;try{await add1(l,mine)}finally{busy--;if(wait&&!busy){const b=wait;wait=null;hint("");if(mine.isConnected&&dlg.open)mine.requestSubmit(b)}}},add1=async(l,mine)=>{const r=await keepImages(l.filter(f=>f.type.startsWith("image/")));for(const f of l.filter(f=>!f.type.startsWith("image/"))){const k=await keepFile(f,link);if(k)r.files.push(k)}if(mine.isConnected){media.push(...r.media);files.push(...r.files);got();sync();if(!document.activeElement?.matches("input,textarea,select"))write()}};dlg.onfiles=add;dlg.onlink=u=>{if(!link&&!bulk.length)setLink(u)};
 const topicNow=()=>{if(!id&&auto("topic")){el("topic").value=guessTopic([el("text").value,el("title").value,...bulk.map(b=>b.meta?.text||"")].join(" "),byName(el("who").value));el("topic").dataset.auto=1}};
 async function setLink(u){
  link=u;info=parseLink(u);meta={};const me=++seq,dup=savedAs(u);setPlat(info.platform);const w=byHandle(info);if(w||info.handle)fill("who",w?w.name:info.handle);
  if(dup&&dup.id!==id)hint("You already saved this one.",dup);else hint("");got();topicNow();sync();
  if(info.platform==="facebook"&&!dup&&!id&&!el("text").value.trim()&&!media.length)hint("Facebook does not give text or pictures from a link. Drag the picture here, or use the Save to Dossier extension.");
  if(!/^(youtube|tiktok|x)$/.test(info.platform))return;
  if(!dup)hint("Reading the link…");const m=await readLink(u);if(me!==seq||!form.isConnected)return;if(!dup)hint(m?"Filled in from the link.":"");if(!m)return;
  meta=m;const k=byHandle({platform:info.platform,handle:m.handle||info.handle});fill("who",k?k.name:m.author);if(!el("title").value)el("title").value=m.title;if(!el("text").value.trim()&&info.platform!=="youtube")el("text").value=m.text;topicNow();sync();
 }
 function drawBulk(){
  const fresh=bulk.filter(b=>!b.dup).length;q(".bulk").innerHTML=`<p>${plural(bulk.length,"link")} found${fresh<bulk.length?`, ${bulk.length-fresh} already saved`:""}</p>`+bulk.map((b,i)=>`<div class="${b.dup?"dup":""}">${logo(b.info.platform)}<span><b>${esc(b.who||"No name in this link")}</b><small>${esc(b.dup?"Already saved":b.meta?.title||b.meta?.text||host(b.link))}</small></span><button type="button" class="ghost sq" data-b="${i}" aria-label="Remove">${icon("close")}</button></div>`).join("");
 }
 async function setBulk(l){
  bulk=l.filter((u,i)=>l.findIndex(x=>postKey(x)===postKey(u))===i).map(u=>{const info=parseLink(u);return{link:u,info,who:byHandle(info)?.name||info.handle,dup:!!savedAs(u)}});drawBulk();topicNow();sync();const mine=bulk;let n=0;
  const work=async()=>{while(n<mine.length){const b=mine[n++];if(b.dup)continue;const m=await readLink(b.link);if(!form.isConnected||bulk!==mine)return;if(m){b.meta=m;const k=byHandle({platform:b.info.platform,handle:m.handle||b.info.handle});b.who=k?.name||m.author||b.who;drawBulk();topicNow();sync()}}};
  [1,2,3,4].forEach(work);
 }
 // Pulls links and counts out of the box and leaves the words.
 function absorb(){
  const box=el("text");if(bulk.length||id&&p.text||link&&box.value===box.defaultValue)return;const raw=box.value,all=uniq((raw.match(URL_RE)||[]).map(cleanUrl)),bare=!raw.replace(URL_RE,"").trim(),take=bare?all:all.filter(u=>parseLink(u).platform!=="web");
  if(!id&&take.length>1&&raw.replace(URL_RE,"").trim().split(/\s+/).filter(Boolean).length<take.length*2){box.value="";return void setBulk(take)}
  let rest=raw;if(take.length&&!(link&&!bare)){rest=raw.replace(URL_RE,m=>cleanUrl(m)===take[0]?"":m).trim()}
  const r=readText(rest);if(r.text!==raw.trim())box.value=r.text;
  const c=Object.entries(r.counts);c.forEach(([k,v])=>el(k).value=v>=1e4?short(v):v);if(take.length&&!(link&&!bare)&&take[0]!==link)setLink(take[0]);else if(c.length)hint("Counts moved to details.");
 }
 form.addEventListener("input",e=>{
  const n=e.target.name;if(n==="who"||n==="topic"){delete e.target.dataset.auto;finish(e.target,e,n==="who"?uniq([...recent(),...posters()].map(x=>x.name)):topics())}if(n==="platform")plat=e.target.value;
  if(n==="text"&&(!e.inputType||/paste|drop/i.test(e.inputType)||(e.data||"").length>8||/https?:\/\/\S+\s$/i.test(e.target.value)))absorb();
  if(n==="text"||n==="who")topicNow();sync();
 });
 // The whole form can be filled in without the mouse: Enter goes to the next empty box, and saves at the end.
 const save=()=>form.requestSubmit(q("footer .solid"));
 form.addEventListener("keydown",e=>{
  const t=e.target,n=t.name;if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.keyCode===229)return;
  if(e.key!=="Enter"){if(e.key.length===1&&e.key!==" "&&t.matches("button,summary"))write();return}
  if(n==="text"&&(id||e.shiftKey||!mouse)||!/^(text|who|topic)$/.test(n))return;e.preventDefault();
  if(n==="text"){absorb();if(bulk.length)return void(el("who").closest(".fld").hidden?q("footer .solid"):el("who")).focus();const at=["who","topic"].find(k=>!el(k).value.trim());return void(at?el(at):q("footer .solid")).focus()}
  if(n==="who"&&el("who").value.trim()&&!el("topic").value.trim())return el("topic").focus();save();
 });
 // A click beside a box does not take the cursor out of it.
 form.addEventListener("mousedown",e=>{if(!e.target.closest("input,textarea,select,button,a,summary,label"))e.preventDefault()});
 form.addEventListener("focusin",e=>{if(/^(who|topic)$/.test(e.target.name))sync()});
 form.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;if(b.matches("[data-unlink],[data-i],[data-file1]"))setTimeout(write);
  if(b.matches(".sug button")){const n=b.closest(".who-s")?"who":"topic";el(n).value=b.dataset.v;if(n==="who"){const a=byName(b.dataset.v)?.accounts[0];if(a&&!link)setPlat(a.platform);topicNow()}sync();(!el("who").value?el("who"):!el("topic").value?el("topic"):q("footer .solid")).focus()}
  else if(b.matches(".addimg"))pickImages(add);else if(b.matches(".addfile")){const i=$("anyFile");i.accept="";i.onchange=()=>{const l=[...i.files];i.value="";if(l.length)add(l)};i.click()}else if(b.dataset.file1){files=files.filter(f=>f.id!==+b.dataset.file1);got();sync()}else if(b.matches("[data-unlink]")){link="";info=parseLink("");seq++;hint("");got();sync()}
  else if(b.dataset.cm){cmts.splice(+b.dataset.cm,1);got()}
  else if(b.dataset.i){const[m]=media.splice(+b.dataset.i,1);files=files.filter(f=>f.id!==m.f);got();sync()}else if(b.dataset.b){bulk=bulk.filter((_,i)=>i!==+b.dataset.b);if(!bulk.length)el("text").value="";drawBulk();sync()}
  else if(b.matches(".paste"))pasteNow();
 });
 async function pasteNow(){
  const mine=form;try{
   const files=[];let t="";for(const it of await navigator.clipboard.read()){const k=it.types.find(x=>x.startsWith("image/"));if(k)files.push(await it.getType(k));else if(it.types.includes("text/plain"))t+=await(await it.getType("text/plain")).text()}
   if(!mine.isConnected)return;if(files.length)add(files);if(t){el("text").value=[el("text").value.trim(),t].filter(Boolean).join("\n");absorb();topicNow();sync()}if(!files.length&&!t)toast("The clipboard is empty");write()
  }catch(e){el("text").focus();toast("Press Ctrl+V to paste here")}
 }
 if(!navigator.clipboard?.read)q(".paste").hidden=true;
 if(own&&!id&&preset.auto)el("who").dataset.auto=1;
 got();if(p.url)setLink(p.url);if(p.guess&&!byHandle(info))fill("who",byName(p.guess)?.name||p.guess);if(p.smart){el("text").value=p.smart;absorb()}if(!bulk.length)topicNow();sync();
}

// What each kind of thing asks for. Anything not listed is hidden for that kind.
const KINDS={company:{f:"What they do",e:"Fashion brand"},person:{f:"What they do",e:"Fashion designer"},unit:{f:"What it is",e:"Reconnaissance company"},phone:{n:"Phone number",e1:"+880 1712 345678",f:"Kind",e:"Mobile, office"},email:{n:"Email address",e1:"name@example.com",f:"Kind",e:"Work, personal"},website:{n:"Website address",e1:"example.com",f:"What it is",e:"Online shop"},vehicle:{n:"Number plate or name",f:"Make and colour",e:"White Toyota Axio"},place:{n:"Name",f:"Kind of place",e:"Factory"},event:{n:"What happened",f:"Kind of event",e:"Meeting"},other:{n:"Name",f:"What it is",e:"Bank account"}};
function profileForm(id,preset={},then){
 const p=id?profOf(id):{accounts:[],...preset};let av=p.avatar||null,pos=p.lat!=null?{lat:p.lat,lon:p.lon}:null;const acc=p.accounts.map(a=>({...a}));if(!acc.length)acc.push({platform:"facebook",handle:"",url:"",followers:0});
 openDialog(`<h2>${id?tx('Edit <span class="tn"></span>','<span class="tn"></span> বদলান'):'New <span class="tn"></span>'}</h2>
 ${typeSeg(p.type,true)}
 <div class="phead"><button type="button" class="pick" aria-label="Choose a photo"></button><div><label><span class="nl">Name</span><input name="name" value="${esc(p.name)}" autocomplete="off" dir="auto" autofocus></label><p class="err" hidden>Enter a name.</p></div></div>
 <div class="two" data-for="event other vehicle"><label>Date<input name="date" type="date" value="${esc(p.date||"")}"></label><label>Time<input name="time" type="time" value="${esc(p.time||"")}"></label></div>
 <div class="two"><label><span class="fl1">What they do</span><input name="field" value="${esc(p.field)}" list="df" autocomplete="off"></label>${countrySel(p.country)}</div>${dlist("df",fields())}
 <label>${"Notes"}<textarea name="bio" rows="2" dir="auto">${esc(p.bio)}</textarea></label>
 <label data-for="company unit phone email website vehicle place event other">Belongs to<input name="owner" list="dwo" value="${esc(profOf(p.who)?.name||"")}" placeholder="Company, person or unit, if known" autocomplete="off"></label>${dlist("dwo",posters().map(x=>x.name))}
 <div class="two" data-for="unit place event vehicle phone other"><label>Position<input name="pos" value="${pos?has("staff")&&toGrid(pos.lat,pos.lon,5)||pos.lat+", "+pos.lon:""}" placeholder="${has("staff")?"45Q ZG 3345 1290":"23.8103, 90.4125"}" autocomplete="off"></label><label data-for="place event">Radius in metres<input name="r" inputmode="numeric" value="${p.r||""}" placeholder="For an area" autocomplete="off"></label></div>
 <div class="inks" data-for="place event unit" role="radiogroup" aria-label="Colour">${PINS.map((c,i)=>`<label><input type="radio" name="color" value="${c}" aria-label="${["Orange","Green","Blue","Pink","Purple","Black"][i]}"${c===(p.color||(p.type==="event"?PINS[2]:PINS[0]))?" checked":""}><i style="background:${pinInk(c)}"></i></label>`).join("")}</div>
 <details class="more-d"${has("evidence")?"":" hidden"}${p.trust||p.source||p.why?" open":""}><summary>How sure are you</summary><div>${factFields(p)}</div></details>
 <div data-for="company person website"><h3>Social accounts</h3><div class="rows"></div><button type="button" class="line-btn addrow">${icon("plus")}Add account</button></div>${FOOT(id?"Save changes":"Create profile")}`,d=>{
  const name=d.name.trim(),dup=db.profiles.find(x=>x.id!==id&&fold(x.name)===fold(name)&&(x.type===d.type||isPoster(x)&&/^(company|person|unit)$/.test(d.type))),bad=t=>{q(".err").textContent=t;q(".err").hidden=false;q("[name=name]").focus();return false};
  if(!name)return bad("Enter a name.");if(dup&&d.type!=="event")return bad("A profile with this name already exists.");
  const same=pos&&d.pos===q("[name=pos]").defaultValue,at=same?pos:readPos(d.pos);if(d.pos.trim()&&!at)return bad("Write the position as two numbers, such as 23.8103, 90.4125, or as a grid.");
  const v={name,type:d.type,field:d.field.trim(),country:d.country,bio:d.bio.trim(),avatar:av,trust:d.trust,source:d.source,why:d.why.trim(),date:d.date,time:d.time,who:(o=>o&&o.id!==id?o.id:0)(byPoster(d.owner)),color:d.color,accounts:/^(company|person|website)$/.test(d.type)?acc.filter(a=>a.handle||a.url||a.followers||id&&db.posts.some(x=>x.profile===id&&x.platform===a.platform)):[]};
  let w=id;change(()=>{if(id){const o=profOf(id);delete o.lat;delete o.lon;delete o.r;Object.assign(o,v)}else db.profiles.push({id:w=uid(),...v});if(at)Object.assign(profOf(w)||db.profiles.at(-1),{lat:at.lat,lon:at.lon});if(num(d.r)>0&&/^(place|event)$/.test(d.type))(profOf(w)||db.profiles.at(-1)).r=num(d.r);idx=null});
  setTimeout(()=>then?then(w):page==="library"&&openProfile(w));toast(id?"Saved":isPoster(v)?"Profile created":TYPE[v.type]+" added");
 },"form-dlg");
 const kind=()=>{const t=q("[name=type]:checked").value,k=KINDS[t];q(".tn").textContent=isPoster({type:t})?"profile":TYPE[t].toLowerCase();q(".nl").textContent=k.n||"Name";q("[name=name]").placeholder=k.e1||"";q(".fl1").textContent=k.f;q("[name=field]").placeholder=k.e;dlg.querySelectorAll("[data-for]").forEach(e=>e.hidden=!e.dataset.for.split(" ").includes(t));q("footer .solid").textContent=id?"Save changes":isPoster({type:t})?"Create profile":"Add "+TYPE[t].toLowerCase()};
 const q=s=>dlg.querySelector(s),face=()=>{q(".pick").innerHTML=av?img(av):icon("plus")+"<span>Photo</span>";hydrate(q(".pick"))},setAv=async f=>{const own=q("form"),[m]=await shrinkAll(f.slice(0,1),320);if(m&&own.isConnected){av=m;face()}};
 q(".types").addEventListener("change",kind);
 q(".pick").onclick=()=>pickImages(setAv,false);dlg.onfiles=setAv;
 const rows=()=>{q(".rows").innerHTML=acc.map((a,i)=>`<div data-i="${i}">${logo(a.platform)}<select aria-label="Platform">${Object.entries(PLAT).filter(([k])=>k!=="report").map(([k,v])=>`<option value="${k}"${k===a.platform?" selected":""}>${v.n}</option>`).join("")}</select><input class="h" placeholder="Link or @name" aria-label="Link or name" value="${esc(a.url||a.handle)}" autocomplete="off"><input class="n" placeholder="Followers" aria-label="Followers" inputmode="decimal" value="${a.followers||""}"><button type="button" class="ghost sq" aria-label="Remove account">${icon("close")}</button></div>`).join("")};
 q(".rows").addEventListener("input",e=>{const r=e.target.closest("[data-i]"),a=acc[r.dataset.i];
  if(e.target.matches("select")){a.platform=e.target.value;if(a.handle&&parseLink(a.url).platform!==a.platform)a.url=PLAT[a.platform].url(a.handle);rows()}
  else if(e.target.matches(".n"))a.followers=num(e.target.value);
  else{const v=e.target.value.trim(),l=/[./]/.test(v)?parseLink(webUrl(v)):null;
   if(l&&l.platform!=="web"){a.handle=l.handle;a.url=l.profileUrl||webUrl(v);if(l.platform!==a.platform){a.platform=l.platform;r.querySelector("select").value=l.platform;r.querySelector(".lg").outerHTML=logo(l.platform)}}
   else if(/^https?:|\//i.test(v)||a.platform==="web"&&v){a.handle=host(webUrl(v)).split("/")[0];a.url=webUrl(v)}
   else{a.handle=v.replace(/^@/,"");a.url=a.handle?PLAT[a.platform].url(a.handle):""}}});
 q(".rows").addEventListener("click",e=>{if(e.target.closest("button")){acc.splice(+e.target.closest("[data-i]").dataset.i,1);rows()}});
 q(".addrow").onclick=()=>{const free=Object.keys(PLAT).find(k=>k!=="report"&&!acc.some(a=>a.platform===k))||"web";acc.push({platform:free,handle:"",url:"",followers:0});rows();q(".rows>:last-child .h").focus()};
 face();rows();kind();
}
const without=(notes)=>{const gone=new Set(notes.map(n=>n.id));db.notes=db.notes.filter(n=>!gone.has(n.id));db.links=db.links.filter(l=>!l.some(x=>gone.has(x)))};
// Plans and claims must not point at posts that are gone.
const dropRefs=l=>{db.plan.forEach(x=>x.refs=x.refs.filter(r=>!l.includes(r)));db.claims.forEach(c=>c.refs=c.refs.filter(r=>!l.includes(r.id)));if(db.cycle)cycleDrop(l)};
function deletePost(id){
 if(dlg.open)dlg.close();change(()=>{without(db.notes.filter(n=>n.pid===id));db.posts=db.posts.filter(p=>p.id!==id);dropRefs([id])});toast("Post deleted",["Undo",undo]);
}
function deleteProfile(id){
 const w=profOf(id),n=index().of.get(id).length;
 sure(`Delete ${esc(w.name)}?`,n?`This also deletes ${plural(n,"saved post")}.`:isPoster(w)?"This profile has no saved posts.":"It is removed from the canvas and the map too.",isPoster(w)?"Delete profile":"Delete",()=>{
  change(()=>{const ids=new Set(db.posts.filter(p=>p.profile===id).map(p=>p.id));without(db.notes.filter(n=>n.who===id||ids.has(n.pid)));db.posts=db.posts.filter(p=>p.profile!==id);dropRefs([...ids]);db.profiles=db.profiles.filter(p=>p.id!==id);lib.who=0});
  toast(isPoster(w)?"Profile deleted":"Deleted",["Undo",undo])});
}
