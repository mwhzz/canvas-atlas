// Toolbar, menus, dialogs, shortcuts and start-up.
const TOOLS=[["select","Select","V"],["hand","Move around","H"],0,["post","New post","P"],["profile","Profile","U"],["topic","Topic","T"],["note","Note","N"],["links","Links","L"],["board","Moodboard","M"],0,["connect","Connect cards","C"],["arrange","Arrange","A"]];
function useTool(k){
 from=null;useTool.at=at;
 if(["select","hand","connect"].includes(k)){tool=k;if(k==="connect")toast("Choose the first card");drawBars()}
 else if(k==="post")postForm();
 else if(k==="arrange")under(document.querySelector('[data-v=arrange]'),[["Arrange by topic",()=>arrange()],["Arrange by profile",()=>arrange("who")]]);
 else if(k==="profile")ask({title:"Put a profile on the canvas",label:"Company or person",ok:"Continue",list:db.profiles.map(p=>p.name)},v=>{
  const w=byName(v),spotAt=useTool.at,put=id=>{const old=db.notes.find(n=>n.who===id);if(old)return focusNode(old.id);let r;change(()=>{at=spotAt;r=place({who:id});at=null;db.notes.filter(n=>n.pid).forEach(joinRoots)});reveal(r.id)};
  w?put(w.id):profileForm(0,{name:v},put)});
 else if(k==="topic")ask({title:"Add a topic",label:"Topic name",ok:"Add topic",list:topics()},v=>{
  const old=db.notes.find(n=>n.topic===v),spotAt=useTool.at;if(old)return focusNode(old.id);let r;
  change(()=>{at=spotAt;r=place({topic:v});at=null;db.notes.filter(n=>n.pid).forEach(joinRoots)});reveal(r.id)});
 else{let n;change(()=>n=place(k==="note"?{text:""}:{kind:k,items:[]}));reveal(n.id);elOf(n.id).querySelector("textarea,input")?.focus({preventScroll:true})}
}
function drawBars(){
 document.body.dataset.tool=tool;
 $("pages").innerHTML=pagesOn().map(([k,n,i])=>`<button class="${k===page?"on":""}" data-act="page" data-v="${k}" aria-pressed="${k===page}" title="${n}">${icon(i)}<span>${n}</span></button>`).join("");
 $("boardBtn").innerHTML=`<span>${esc(db.name)}</span>${icon("down")}`;
 $("panelBtn").innerHTML=icon("side");$("setBtn").innerHTML=icon("gear");
 const n=db.posts.reduce((a,p)=>a+score(p),0);$("total").innerHTML=n?`<b class="orb"></b>${short(n)} ${MEAS()}`:"";
 $("tools").innerHTML=TOOLS.map(t=>t?`<button class="${t[0]===tool?"on":""}" data-act="tool" data-v="${t[0]}" aria-label="${t[1]}" data-hint="${t[1]}" data-key="${t[2]}">${icon(t[0])}</button>`:"<hr>").join("");
 $("zoom").innerHTML=`<button class="ghost" data-act="zoomMenu" aria-haspopup="menu" aria-label="Zoom"><span id="pc">${Math.round(view.z*100)}%</span>${icon("down")}</button><hr><button class="ghost" data-act="find" title="Find a card (F)">${icon("search")}<span>Find</span></button><hr><button class="ghost sq" data-act="undo" aria-label="Undo" title="Undo (Ctrl+Z)"${past.length?"":" disabled"}>${icon("undo")}</button><button class="ghost sq" data-act="redo" aria-label="Redo" title="Redo (Ctrl+Y)"${future.length?"":" disabled"}>${icon("redo")}</button>`;
}
function render(){drawBars();drawCanvas();if(page!=="canvas")findBox(false);else if(find.open)findRows();lost();page==="library"?drawLibrary():page==="world"?openWorld():page==="case"?drawCase():drawPanel()}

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
// It shows inside the window that is open, because everything behind a window is out of reach.
const toastEl=$("toast");
function toast(msg,act){
 const t=toastEl,home1=viewEl.open?viewEl:dlg.open?dlg:document.body;if(t.parentNode!==home1)home1.append(t);
 t.innerHTML=`<span>${esc(msg)}</span>${act?`<button>${esc(act[0])}</button>`:""}`;t.hidden=false;t.style.animation="none";t.offsetWidth;t.style.animation="";
 if(act)t.querySelector("button").onclick=()=>{t.hidden=true;act[1]()};
 clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,act?6000:2800);
}
const tipFor=e=>{const el=e.target.closest?.("[data-tip]"),t=$("tip");t.hidden=!el;if(!el)return;t.textContent=el.dataset.tip;const r=el.getBoundingClientRect();
 t.style.left=Math.max(8,Math.min(r.left+r.width/2-t.offsetWidth/2,innerWidth-t.offsetWidth-8))+"px";t.style.top=Math.max(8,r.top-t.offsetHeight-8)+"px"};
addEventListener("pointerover",tipFor);addEventListener("focusin",tipFor);

function loadSample(){change(()=>{db={...EMPTY(),...sampleBoard()}});layout();save();render();home()}
function newMenu(e){under(e,[...(page==="world"?[["Place on the map",()=>putting({})]]:[]),["Post",()=>postForm()],["Company or person",()=>profileForm()],...(has("types")?[["Phone, vehicle, event and more",()=>profileForm(0,{type:page==="case"?"event":"phone"})]]:[]),["List from Excel",bringForm],0,["Save faster",helpers],["Example projects",()=>ACT.example()]])}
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
 tool:e=>useTool(e.dataset.v),newPost:()=>postForm(),newProfile:()=>profileForm(),newMenu,
 page:e=>{if(e.dataset.v==="library"&&page==="library")lib.who=0;go(e.dataset.v)},goLibrary:()=>openLibrary(),libMode(e){lib.mode=e.dataset.v;lib.shown=48;drawLibrary()},
 facet(e){if(e.dataset.k==="when"){lib.f.when=[];lib.shown=48;return results()}const l=lib.f[e.dataset.k],i=l.indexOf(e.dataset.v);i<0?l.push(e.dataset.v):l.splice(i,1);lib.shown=48;results()},facetAll(e){lib.open[e.dataset.k]=true;results()},
 clearLib(){lib.q="";lib.f=noFilters();drawLibrary()},showMore(){lib.shown+=48;drawLibrary()},showRail(){document.body.classList.toggle("rail-on")},
 repMore(){report.all=!report.all;drawPanel()},
 sortMenu:e=>under(e,Object.entries(SORTS).filter(([k])=>k!=="top"||has("numbers")).map(([k,n])=>[n,()=>{lib.sort=k;results()},k===lib.sort?"cur":""])),
 putAll(){const l=sorted(found().list),n=l.slice(0,40).map(x=>x.id);if(l.length>40)toast("Adding the first 40");isPosts()?putOnCanvas(n,"topic"):putOnCanvas([],"who",n)},
 openProfile(e){if(dlg.open)dlg.close();openProfile(+e.dataset.id)},backLib(){lib.who=0;go("library")},platTab(e){lib.plat=e.dataset.v;drawLibrary()},
 putProfile:e=>putOnCanvas(index().of.get(+e.dataset.id).filter(p=>!lib.plat||p.platform===lib.plat||page!=="library").slice(0,40).map(p=>p.id),"who",[+e.dataset.id]),
 postFor:e=>postForm(0,{who:profOf(+e.dataset.id).name,...(page==="library"&&lib.plat?{platform:lib.plat}:profOf(+e.dataset.id).accounts[0]?{platform:profOf(+e.dataset.id).accounts[0].platform}:{})}),
 editProfile:e=>profileForm(+e.dataset.id),profileMenu:e=>under(e,[["Delete profile",()=>deleteProfile(+e.dataset.id),"bad"]]),
 openPost:e=>openPost(+e.dataset.id),allNotes:e=>{allFor=+e.dataset.id;const t=dlg.querySelector(".cl")?.scrollTop;openPost(allFor);const n=dlg.querySelector(".cl");if(n&&t)n.scrollTop=t},dropComment(e){const id=+e.dataset.id;change(()=>{const p=postOf(id);p.comments=p.comments.filter(c=>c.id!==+e.dataset.c)});openPost(id)},
 postMenu(e,node){if(node)return ACT.nodeMenu(e,node);if(dlg.open)return;const id=+e.dataset.id;under(e,[["Open",()=>openPost(id)],["Edit",()=>postForm(id)],[index().on.has(id)?"Find on canvas":"Put on canvas",()=>ACT.locate(e)],0,["Delete",()=>deletePost(id),"bad"]])},
 topicLib(e){if(dlg.open)dlg.close();openLibrary({topic:[e.dataset.v]})},countryLib:e=>openLibrary({country:[e.dataset.v]}),platLib:e=>openLibrary({platform:[e.dataset.v]}),
 arrange,backup,undo,redo,sample:loadSample,
 theme:toggleTheme,settings,
 togglePanel(){document.body.classList.toggle("no-side")},
 widen(){document.body.classList.toggle("wide")},
 tab(e){tab=e.dataset.v;drawPanel()},
 allTime(){range=0;drawPanel()},
 clearFilters(){range=0;showPosts({})},
 rangeMenu:e=>under(e,RANGES.map(([n,l])=>[l,()=>{range=n;drawPanel()},n===range?"cur":""])),
 zoomMenu(e){const r=e.getBoundingClientRect();showMenu(r.left,r.top-170,[["Fit everything",fit],0,...[.5,1,1.5].map(z=>[z*100+"%",()=>{glide();zoomTo(z)}])])},
 savedBy:()=>boxPeople(),boxSend:()=>boxSend(),
 boardMenu:e=>under(e,[...(has("cases")||cases.list.length>1||mySpace||Object.keys(spaces().files).length?[["All cases",caseList]]:[]),...(has("cases")?[["New case",newCaseForm],0]:[]),["Rename",()=>ask({title:"Rename",label:"Name",ok:"Rename",value:db.name},v=>change(()=>db.name=v))],
  ...(boxOn()?[...(fold1.pocket?[["Send this file",()=>boxSend()]]:[]),["Who can open this file",boxPeople],["Older versions",olderList],["Close this file",boxClose]]:canBox()?[["Older versions",olderList],["Lock this case in a file",()=>boxNew(true)]]:[["Older versions",olderList]]),["Download backup",backup],["Open or join backups",()=>$("restoreFile").click()],...(cases.list.length>1?[["Join cases",joinCases]]:[]),...(openDiffs().length?[["See differences",diffList]]:[]),vault?["Password lock",()=>lockMenu(e)]:["Lock with a password",lockForm],0,
  ["Settings",settings],["Example projects",()=>ACT.example()],0,
  [has("cases")?"Empty this case":"Empty library",()=>sure(has("cases")?"Empty this case?":"Empty this library?","Its profiles, posts and cards will be removed. You can undo this until you close the page.",has("cases")?"Empty case":"Empty library",()=>{change(()=>{db={...EMPTY(),name:db.name};sel=null;lib.who=0});toast("Emptied",["Undo",undo])}),"bad"]]),
 nodeMenu(e,id){const n=nodeOf(id),p=n.pid&&postOf(n.pid);pick(id);
  under(e,[...(p?[["Open with comments",()=>openPost(p.id)],["Edit post",()=>postForm(p.id)],["See profile",()=>openProfile(p.profile)]]:[]),...(n.who?[["See profile",()=>openProfile(n.who)],["Edit profile",()=>profileForm(n.who)],["Bring in all posts",()=>putOnCanvas(index().of.get(n.who).slice(0,40).map(p=>p.id),"who",[n.who])]]:[]),...(p&&safeUrl(p.link)?[["Open link",()=>open(p.link,"_blank","noopener")]]:[]),
  ["Connect to another card",()=>{tool="connect";from=id;drawBars();toast("Now choose the card to connect to")}],0,["Remove from canvas",()=>removeNode(id),"bad"]])},
 postIn:(e,id)=>postForm(0,{topic:nodeOf(id).topic}),
 viewTopic:(e,id)=>openLibrary({topic:[nodeOf(id).topic]}),
 renew:()=>renew(),viewArea:e=>showPosts({a:e.dataset.v}),
 dropItem:(e,id)=>change(()=>nodeOf(id).items.splice(+e.dataset.i,1)),
 addImage(e,id){pickImages(f=>addImages(f,id))},
 editPost:e=>postForm(+e.dataset.id),deletePost:e=>deletePost(+e.dataset.id),
 locate(e){const id=+e.dataset.id;if(dlg.open)dlg.close();if(page!=="canvas")go("canvas");let n=db.notes.find(n=>n.pid===id);if(!n)change(()=>{n=place({pid:id});joinRoots(n)});if(innerWidth<760)document.body.classList.add("no-side");focusNode(n.id);flash(n.id)}
};
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-act]");
 if(!b){if(!e.target.closest("#menu,#stage"))hideMenu();return}
 const wasOpen=!$("menu").hidden&&hideMenu.by===b;hideMenu();if(wasOpen){hideMenu.by=null;return}hideMenu.by=b;
 const n=b.closest(".node");ACT[b.dataset.act](b,n&&+n.dataset.id);
});
$("restoreFile").onchange=e=>{const l=[...e.target.files];e.target.value="";if(l.length)openBackups(l)};
addEventListener("paste",e=>{const all=[...e.clipboardData.files],f=all.filter(f=>f.type.startsWith("image/"));if(dlg.open){if(f.length&&dlg.onfiles){e.preventDefault();dlg.onfiles(f)}return}if(all.length){e.preventDefault();page==="canvas"&&f.length?addImages(f,sel):takeFiles(all);return}
 if(e.target.closest?.("input,textarea,select"))return;
 const t=e.clipboardData.getData("text/plain").trim();if(!t)return;e.preventDefault();hideMenu();
 ingest(t)});
stage.addEventListener("dragover",e=>e.preventDefault());
stage.addEventListener("drop",e=>{const f=[...e.dataTransfer.files].filter(f=>f.type.startsWith("image/"));if(f.length)e.preventDefault(),addImages(f,+e.target.closest(".node")?.dataset.id)});

let heldTool=null;
addEventListener("keydown",e=>{
 if(e.key==="Escape"){hideMenu();from=null;if(!dlg.open&&tool!=="select"){tool="select";drawBars()}}
 if((e.ctrlKey||e.metaKey)&&e.code==="KeyK"&&!dlg.open){e.preventDefault();focusSearch();return}
 if(dlg.open&&(e.key==="ArrowLeft"||e.key==="ArrowRight")&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches("input,textarea,select,video,audio")){const b=dlg.querySelector(`[data-act="turnPost"][data-v="${e.key==="ArrowLeft"?-1:1}"]`);if(b&&!b.disabled){e.preventDefault();ACT.turnPost(b)}return}
 if(dlg.open||e.target.matches("input,textarea,select"))return;
 if(e.key==="/"){e.preventDefault();focusSearch();return}
 if((e.key==="Enter"||e.key===" ")&&e.target.matches("g[data-act],article[data-act]")){e.preventDefault();ACT[e.target.dataset.act](e.target);return}
 if(e.ctrlKey||e.metaKey){
  if(e.code==="KeyZ"){e.preventDefault();e.shiftKey?redo():undo()}else if(e.code==="KeyY"){e.preventDefault();redo()}
  else if(["Equal","NumpadAdd"].includes(e.code)){e.preventDefault();zoomTo(view.z*1.200)}else if(["Minus","NumpadSubtract"].includes(e.code)){e.preventDefault();zoomTo(view.z/1.200)}
  else if(e.code==="Digit0"){e.preventDefault();zoomTo(1)}return}
 if(e.altKey)return;
 if(page==="world"||page==="case"){if(e.code==="KeyD"&&!e.repeat)toggleTheme();return}
 if(page==="library"){if(e.repeat)return;if(e.code==="KeyD")toggleTheme();else if(e.code==="KeyP"){e.preventDefault();postForm()}else if(e.code==="KeyU"){e.preventDefault();profileForm()}else if(e.key==="Escape"&&chosen)ACT.chooseMany();else if(e.key==="Escape"&&lib.who)ACT.backLib();return}
 if(e.code==="Space"&&!e.target.closest("button,a")){e.preventDefault();if(!heldTool&&tool!=="hand"){heldTool=tool;tool="hand";drawBars()}return}
 if((e.key==="Delete"||e.key==="Backspace")&&sel){e.preventDefault();removeNode(sel);return}
 if(e.code==="KeyD"&&!e.repeat){toggleTheme();return}
 if(e.code==="KeyF"&&!e.repeat){e.preventDefault();findBox(true);return}
 const t=!e.repeat&&TOOLS.find(t=>t&&"Key"+t[2]===e.code);if(t){e.preventDefault();hideMenu();useTool(t[0])}
});
addEventListener("keyup",e=>{if(e.code==="Space"&&heldTool){tool=heldTool;heldTool=null;drawBars()}});

let hadView=false;
paintTheme(document.documentElement.dataset.theme);
matchMedia("(prefers-color-scheme:dark)").addEventListener("change",e=>{let s;try{s=localStorage.getItem("trendBookTheme")}catch(x){}if(!s)paintTheme(e.matches?"dark":"light")});
try{const v=JSON.parse(localStorage.getItem(PREF));if(v&&[v.x,v.y,v.z].every(Number.isFinite)){view=v;hadView=true}}catch(e){}
if(innerWidth<760)document.body.classList.add("no-side");
try{const v=localStorage.getItem("canvasAtlasPage");page=["canvas","world","case"].includes(v)?v:"library"}catch(e){}
const ready=new Promise(r=>addEventListener("DOMContentLoaded",r)).then(load).then(async()=>{go(has(page)?page:pagesOn()[0][0]);render();drawView();if(!hadView)home();document.body.classList.add("ready");startFold();await welcome();arrivals();appReady=true;callExt(true);setTimeout(holdWork,5000)});
document.fonts?.ready.then(()=>document.querySelectorAll("textarea.in").forEach(grow));
