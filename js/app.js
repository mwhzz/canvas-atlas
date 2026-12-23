// Toolbar, menus, dialogs, shortcuts and start-up.
const TOOLS=[["select","Select","V"],["hand","Move around","H"],0,["post","New post","P"],["topic","Topic","T"],["note","Note","N"],["links","Links","L"],["board","Moodboard","M"],0,["connect","Connect cards","C"],["arrange","Arrange by topic","A"]];
function useTool(k){
 from=null;
 if(["select","hand","connect"].includes(k)){tool=k;if(k==="connect")toast("Choose the first card");drawBars()}
 else if(k==="post")postForm();
 else if(k==="arrange")arrange();
 else if(k==="topic")ask({title:"Add a topic",label:"Topic name",ok:"Add topic",list:topics()},v=>{
  const old=db.notes.find(n=>n.topic===v);if(old)return focusNode(old.id);
  change(()=>{const r=place({topic:v});db.notes.forEach(n=>{if(n.pid&&db.posts.find(p=>p.id===n.pid)?.topic===v)db.links.push([r.id,n.id])})})});
 else{let n;change(()=>n=place(k==="note"?{text:""}:{kind:k,items:[]}));reveal(n.id);elOf(n.id).querySelector("textarea,input")?.focus({preventScroll:true})}
}
function drawBars(){
 document.body.dataset.tool=tool;
 $("boardBtn").innerHTML=`<span>${esc(db.name)}</span>${icon("down")}`;
 $("panelBtn").innerHTML=icon("side");
 $("total").innerHTML=`<b class="orb"></b>${short(db.posts.reduce((a,p)=>a+score(p),0))} engagement`;
 $("tools").innerHTML=TOOLS.map(t=>t?`<button class="${t[0]===tool?"on":""}" data-act="tool" data-v="${t[0]}" aria-label="${t[1]}" data-hint="${t[1]}" data-key="${t[2]}">${icon(t[0])}</button>`:"<hr>").join("");
 $("zoom").innerHTML=`<button class="ghost" data-act="zoomMenu" aria-haspopup="menu" aria-label="Zoom"><span id="pc">${Math.round(view.z*100)}%</span>${icon("down")}</button><hr><button class="ghost sq" data-act="undo" aria-label="Undo" title="Undo (Ctrl+Z)"${past.length?"":" disabled"}>${icon("undo")}</button><button class="ghost sq" data-act="redo" aria-label="Redo" title="Redo (Ctrl+Y)"${future.length?"":" disabled"}>${icon("redo")}</button>`;
}
function render(){drawBars();drawCanvas();drawPanel()}

// Menu, toast and tooltip
let menuFns=[];
function showMenu(x,y,items){
 const m=$("menu");menuFns=items.map(i=>i&&i[1]);
 m.innerHTML=items.map((i,n)=>i?`<button role="menuitem" class="${i[2]||""}" data-m="${n}">${esc(i[0])}</button>`:"<hr>").join("");
 m.hidden=false;m.style.left=Math.max(8,Math.min(x,innerWidth-m.offsetWidth-8))+"px";m.style.top=Math.max(8,Math.min(y,innerHeight-m.offsetHeight-8))+"px";m.querySelector("button").focus({preventScroll:true});
}
const under=(el,items)=>{const r=el.getBoundingClientRect();showMenu(r.left,r.bottom+6,items)};
function hideMenu(){$("menu").hidden=true}
$("menu").onclick=e=>{const b=e.target.closest("[data-m]");if(b){hideMenu();menuFns[b.dataset.m]()}};
$("menu").onkeydown=e=>{const d={ArrowDown:1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const b=[...$("menu").querySelectorAll("button")];b[(b.indexOf(document.activeElement)+d+b.length)%b.length].focus()};
function toast(msg,act){
 const t=$("toast");t.innerHTML=`<span>${esc(msg)}</span>${act?`<button>${esc(act[0])}</button>`:""}`;t.hidden=false;t.style.animation="none";t.offsetWidth;t.style.animation="";
 if(act)t.querySelector("button").onclick=()=>{t.hidden=true;act[1]()};
 clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,act?6000:2800);
}
const tipFor=e=>{const el=e.target.closest?.("[data-tip]"),t=$("tip");t.hidden=!el;if(!el)return;t.textContent=el.dataset.tip;const r=el.getBoundingClientRect();
 t.style.left=Math.max(8,Math.min(r.left+r.width/2-t.offsetWidth/2,innerWidth-t.offsetWidth-8))+"px";t.style.top=Math.max(8,r.top-t.offsetHeight-8)+"px"};
addEventListener("pointerover",tipFor);addEventListener("focusin",tipFor);

// Dialogs
const dlg=$("dlg");
function openDialog(html,submit){
 dlg.innerHTML=`<form method="dialog" novalidate>${html}</form>`;
 dlg.querySelector("form").onsubmit=e=>{e.preventDefault();const again=e.submitter?.dataset.again;if(submit(Object.fromEntries(new FormData(e.target)))!==false){dlg.close();if(again)dlg.dispatchEvent(new Event("again"))}};
 dlg.showModal();
}
dlg.addEventListener("input",()=>{const e=dlg.querySelector(".err");if(e)e.hidden=true});
dlg.addEventListener("close",()=>at=null);
dlg.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();dlg.querySelector("footer .solid").click()}});
dlg.onclick=e=>{if(e.target.closest("[data-close]"))dlg.close()};
const FOOT=(ok,extra="")=>`<footer><button type="button" class="soft" data-close>Cancel</button><button class="solid">${ok}</button>${extra}</footer>`;
function ask({title,label,ok,value="",list=[]},fn){
 openDialog(`<h2>${title}</h2><label>${label}<input name="v" value="${esc(value)}" list="dl" autocomplete="off" autofocus></label><datalist id="dl">${list.map(x=>`<option value="${esc(x)}">`).join("")}</datalist>${FOOT(ok)}`,d=>{if(!d.v.trim())return false;fn(d.v.trim())});
}
const sure=(title,text,ok,fn)=>openDialog(`<h2>${title}</h2><p>${text}</p>${FOOT(ok)}`,fn);
// "Add and start another" keeps the topic and district.
let last={};
dlg.addEventListener("again",()=>postForm(0,last));
// Page name from a social link, when the address contains one.
function nameFrom(u){
 try{const x=new URL(u),s=decodeURIComponent(x.pathname.split("/")[1]||"");
  if(!/(^|\.)(facebook|instagram|tiktok|x|twitter|youtube|threads)\.(com|net)$/.test(x.hostname))return"";
  return/^(share|watch|groups|reel|reels|p|photo|photos|story\.php|permalink\.php|profile\.php|photo\.php|stories|shorts|playlist|i|t|tv|hashtag|explore|events|marketplace|search|v|video|live|channel|c|user)?$/i.test(s)?"":s.replace(/^@/,"");
 }catch(e){return""}
}
function postForm(id,preset={}){
 const p=db.posts.find(x=>x.id===id)||{date:new Date().toLocaleDateString("en-CA"),...preset};
 const f=(k,l,a="")=>`<label>${l}<input name="${k}" value="${esc(p[k])}" ${a}></label>`;
 openDialog(`<h2>${id?"Edit post":"New post"}</h2>
 ${f("name","Page or profile name",'autofocus autocomplete="off"')}<p class="err" hidden>Enter a page or profile name.</p>
 <label>Post text or your note<textarea name="text" rows="4">${esc(p.text)}</textarea></label>${f("link","Link",'type="url" inputmode="url" placeholder="https://"')}
 <div class="two">${f("topic","Topic",'list="dl" autocomplete="off"')}<label>District<select name="area">${opts(DISTRICTS.map(d=>d[0]).sort(),p.area,"None")}</select></label></div><datalist id="dl">${topics().map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
 <div class="four">${f("date","Date",'type="date"')}${f("like","Likes",'type="number" min="0"')}${f("com","Comments",'type="number" min="0"')}${f("share","Shares",'type="number" min="0"')}</div>${FOOT(id?"Save changes":"Add post",id?"":'<button class="ghost again" data-again="1">Add and start another</button>')}`,d=>{
  Object.keys(d).forEach(k=>d[k]=d[k].trim());
  if(!d.name){dlg.querySelector(".err").hidden=false;dlg.querySelector("[name=name]").focus();return false}
  if(d.link&&!/^[a-z][\w+.-]*:/i.test(d.link))d.link="https://"+d.link;
  ["like","com","share"].forEach(k=>d[k]=num(d[k]));
  let n;change(()=>{
   if(id){Object.assign(db.posts.find(x=>x.id===id),d);return}
   const np={id:uid(),...d};db.posts.push(np);const root=d.topic&&db.notes.find(x=>x.topic===d.topic);n=place({pid:np.id});
   if(root&&!linked(root.id,n.id))db.links.push([root.id,n.id]);
  });
  if(n)reveal(n.id);last={topic:d.topic,area:d.area};
  toast(id?"Post updated":"Post added",id?undefined:["Undo",undo]);
 });
}
function deletePost(id){
 change(()=>{const gone=db.notes.filter(n=>n.pid===id).map(n=>n.id);db.posts=db.posts.filter(p=>p.id!==id);db.notes=db.notes.filter(n=>n.pid!==id);db.links=db.links.filter(l=>!l.some(x=>gone.includes(x)))});
 toast("Post deleted",["Undo",undo]);
}
function loadSample(){change(()=>db=sampleBoard());layout();save();render();fit()}
const isDark=()=>document.documentElement.dataset.theme==="dark";
function paintTheme(t){
 document.documentElement.dataset.theme=t;
 const b=$("themeBtn"),l=isDark()?"Switch to light mode":"Switch to dark mode";b.innerHTML=icon(isDark()?"sun":"moon");b.title=l+" (D)";b.setAttribute("aria-label",l);
 document.querySelector('meta[name="theme-color"]').content=isDark()?"#09090b":"#e4e4e3";
}
function setTheme(t){paintTheme(t);try{localStorage.setItem("trendBookTheme",t)}catch(e){}}
// The new theme spreads out from the button where the browser supports it.
function toggleTheme(){
 const t=isDark()?"light":"dark";
 if(!document.startViewTransition||matchMedia("(prefers-reduced-motion:reduce)").matches)return setTheme(t);
 const r=$("themeBtn").getBoundingClientRect(),s=document.documentElement.style;s.setProperty("--tx",r.left+r.width/2+"px");s.setProperty("--ty",r.top+r.height/2+"px");
 document.startViewTransition(()=>setTheme(t));
}

const ACT={
 tool:e=>useTool(e.dataset.v),newPost:()=>postForm(),arrange,backup,undo,redo,sample:loadSample,
 theme:toggleTheme,
 togglePanel(){document.body.classList.toggle("no-side")},
 widen(){document.body.classList.toggle("wide")},
 tab(e){tab=e.dataset.v;drawPanel()},
 allTime(){range=0;drawPanel()},
 clearFilters(){range=0;showPosts({})},
 rangeMenu:e=>under(e,RANGES.map(([n,l])=>[l,()=>{range=n;drawPanel()},n===range?"cur":""])),
 zoomMenu(e){const r=e.getBoundingClientRect();showMenu(r.left,r.top-170,[["Fit everything",fit],0,...[.5,1,1.5].map(z=>[z*100+"%",()=>{glide();zoomTo(z)}])])},
 boardMenu:e=>under(e,[["Rename board",()=>ask({title:"Rename board",label:"Board name",ok:"Rename",value:db.name},v=>change(()=>db.name=v))],
  ["Download backup",backup],["Restore from backup",()=>$("restoreFile").click()],0,
  [isDark()?"Light mode":"Dark mode",toggleTheme],0,
  ["Clear board",()=>sure("Clear this board?","All posts and cards will be removed. You can undo this until you close the page.","Clear board",()=>{change(()=>{db=EMPTY();sel=null});toast("Board cleared",["Undo",undo])}),"bad"]]),
 nodeMenu(e,id){const n=nodeOf(id),p=n.pid&&db.posts.find(x=>x.id===n.pid);pick(id);
  under(e,[...(p?[["Edit post",()=>postForm(p.id)]]:[]),...(p&&safeUrl(p.link)?[["Open link",()=>open(p.link,"_blank","noopener")]]:[]),
  ["Connect to another card",()=>{tool="connect";from=id;drawBars();toast("Now choose the card to connect to")}],0,["Remove from canvas",()=>removeNode(id),"bad"]])},
 postIn:(e,id)=>postForm(0,{topic:nodeOf(id).topic}),
 viewTopic:(e,id)=>showPosts({t:nodeOf(id).topic}),
 viewTopicName:e=>showPosts({t:e.dataset.v}),viewArea:e=>showPosts({a:e.dataset.v}),
 dropItem:(e,id)=>change(()=>nodeOf(id).items.splice(+e.dataset.i,1)),
 addImage(e,id){$("imageFile").dataset.id=id;$("imageFile").click()},
 editPost:e=>postForm(+e.dataset.id),deletePost:e=>deletePost(+e.dataset.id),
 locate(e){const id=+e.dataset.id;let n=db.notes.find(n=>n.pid===id);if(!n)change(()=>n=place({pid:id}));if(innerWidth<760)document.body.classList.add("no-side");focusNode(n.id)}
};
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");
 if(!b){if(!e.target.closest("#menu,#stage"))hideMenu();return}
 const wasOpen=!$("menu").hidden&&hideMenu.by===b;hideMenu();if(wasOpen){hideMenu.by=null;return}hideMenu.by=b;
 const n=b.closest(".node");ACT[b.dataset.act](b,n&&+n.dataset.id);
});
$("imageFile").onchange=e=>{addImages([...e.target.files],+e.target.dataset.id);e.target.value=""};
$("restoreFile").onchange=async e=>{
 const file=e.target.files[0];e.target.value="";if(!file)return;
 try{const d=normalize(JSON.parse(await file.text()));
  sure("Restore this backup?",`It has ${plural(d.posts.length,"post")} and replaces what is on your board now.`,"Restore",()=>{change(()=>{db=d;sel=null});fit();toast("Backup restored",["Undo",undo])})}
 catch(x){toast("This file is not a Canvas Atlas backup")}
};
addEventListener("paste",e=>{const f=[...e.clipboardData.files].filter(f=>f.type.startsWith("image/"));if(dlg.open)return;if(f.length){e.preventDefault();addImages(f,sel);return}
 if(e.target.closest?.("input,textarea,select"))return;
 const t=e.clipboardData.getData("text/plain").trim();if(!t)return;e.preventDefault();hideMenu();
 postForm(0,/^https?:\/\/\S+$/i.test(t)?{link:t,name:nameFrom(t)}:{text:t})});
stage.addEventListener("dragover",e=>e.preventDefault());
stage.addEventListener("drop",e=>{e.preventDefault();const f=[...e.dataTransfer.files].filter(f=>f.type.startsWith("image/"));if(f.length)addImages(f,+e.target.closest(".node")?.dataset.id)});

let heldTool=null;
addEventListener("keydown",e=>{
 if(e.key==="Escape"){hideMenu();from=null;if(!dlg.open&&tool!=="select"){tool="select";drawBars()}}
 if(dlg.open||e.target.matches("input,textarea,select"))return;
 if((e.key==="Enter"||e.key===" ")&&e.target.matches("g[data-act]")){e.preventDefault();ACT[e.target.dataset.act](e.target);return}
 if(e.ctrlKey||e.metaKey){
  if(e.code==="KeyZ"){e.preventDefault();e.shiftKey?redo():undo()}else if(e.code==="KeyY"){e.preventDefault();redo()}
  else if(["Equal","NumpadAdd"].includes(e.code)){e.preventDefault();zoomTo(view.z*1.200)}else if(["Minus","NumpadSubtract"].includes(e.code)){e.preventDefault();zoomTo(view.z/1.200)}
  else if(e.code==="Digit0"){e.preventDefault();zoomTo(1)}return}
 if(e.altKey)return;
 if(e.code==="Space"&&!e.target.closest("button,a")){e.preventDefault();if(!heldTool&&tool!=="hand"){heldTool=tool;tool="hand";drawBars()}return}
 if((e.key==="Delete"||e.key==="Backspace")&&sel){e.preventDefault();removeNode(sel);return}
 if(e.code==="KeyD"&&!e.repeat){toggleTheme();return}
 const t=!e.repeat&&TOOLS.find(t=>t&&"Key"+t[2]===e.code);if(t){e.preventDefault();hideMenu();useTool(t[0])}
});
addEventListener("keyup",e=>{if(e.code==="Space"&&heldTool){tool=heldTool;heldTool=null;drawBars()}});
// Another tab saved the same board.
addEventListener("storage",e=>{if(e.key===KEY&&e.newValue)try{db=normalize(JSON.parse(e.newValue));past=[];future=[];render()}catch(x){}});

let hadView=false;
paintTheme(document.documentElement.dataset.theme);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",e=>{let s;try{s=localStorage.getItem("trendBookTheme")}catch(x){}if(!s)paintTheme(e.matches?"dark":"light")});
try{const v=JSON.parse(localStorage.getItem(PREF));if(v&&[v.x,v.y,v.z].every(Number.isFinite)){view=v;hadView=true}}catch(e){}
if(innerWidth<760)document.body.classList.add("no-side");
render();drawView();if(!hadView)fit();
document.fonts?.ready.then(()=>document.querySelectorAll("textarea.in").forEach(grow));
