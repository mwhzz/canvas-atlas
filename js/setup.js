// What this person uses the app for, and which features are on. Turning a feature off hides it and never deletes anything.
const PAGE_LIST=[["library","Library","posts"],["canvas","Canvas","connect"],["world","World","globe"],["case","Case","folder"]];
const FEATURES={library:["Library","Profiles and saved posts"],canvas:["Canvas","Arrange and connect everything by hand"],world:["World","A map that works without internet"],case:["Case","Timeline, matches and PDF report"],
 evidence:["Evidence","Original files, fingerprints and how sure you are"],types:["More types","Phones, emails, vehicles, places and events"],numbers:["Popularity","Engagement totals and what works"],cases:["Separate cases","Keep each subject in its own space"],
 lookup:["Look up","Public pages for a username, number, email or website"],cycle:["Cycle","The intelligence cycle, from the question to the action"],plan:["Plan","Questions, who finds out, and by when"],claims:["Claims","Evidence for and against, then a verdict"],exhibits:["Exhibits","Numbered files, fingerprint checks and history"],patterns:["Patterns","When, where and in what order things keep happening"],staff:["Staff grades and grids","Grades such as B2, grid positions and date-time groups"]};
// These only make sense when the library is there.
const NEEDS_LIB=["cycle","canvas","case","evidence","types","numbers","cases","lookup","plan","claims","exhibits","staff","patterns"],NEEDS_CASE=["cycle","lookup","plan","claims","exhibits","patterns"];
const CASE_ON=["library","canvas","world","case","evidence","types","cases"];
const USES={
 osint:{n:"OSINT",i:"search",d:"Look up a username, number or website, and see where it turns up again.",tab:"lookup",on:[...CASE_ON,"lookup"]},
 investigate:{n:"Investigation",i:"connect",d:"Plan the questions, connect people and events, build the timeline.",tab:"timeline",on:[...CASE_ON,"plan","lookup","patterns"]},
 forensic:{n:"Forensics",i:"folder",d:"Number every file, prove it has not changed, log who had it.",tab:"exhibits",on:[...CASE_ON,"exhibits"]},
 news:{n:"Journalism",i:"post",d:"Test each claim against evidence for and against it.",tab:"claims",on:[...CASE_ON,"claims","lookup"]},
 intel:{n:"Intelligence",i:"globe",d:"The whole cycle: ask, collect, sort, analyse, report and act.",tab:"cycle",on:[...CASE_ON,"cycle","patterns","plan","claims","staff"]},
 social:{n:"Social media research",i:"report",d:"Save posts from every platform and see what works.",on:["library","canvas","world","numbers"]},
 all:{n:"A bit of everything",i:"arrange",d:"Every feature on. Hide what you do not need.",tab:"timeline",on:Object.keys(FEATURES)}};
const SETUP="canvasAtlasSetup";
let setup=(()=>{try{const s=JSON.parse(localStorage.getItem(SETUP));if(s&&Array.isArray(s.on)){const on=s.on.filter(k=>FEATURES[k]);if(s.v!==2&&/^(intel|all)$/.test(s.use)&&!on.includes("cycle"))on.push("cycle");if(!s.v&&/^(investigate|intel|all)$/.test(s.use)&&!on.includes("patterns"))on.push("patterns");if(PAGE_LIST.some(p=>on.includes(p[0])))return{use:USES[s.use]?s.use:"",on}}}catch(e){}return null})();
const has=k=>!setup||setup.on.includes(k);
const pagesOn=()=>PAGE_LIST.filter(p=>has(p[0]));
const sameUse=on=>Object.keys(USES).find(k=>USES[k].on.length===on.length&&USES[k].on.every(x=>on.includes(x)))||"";
function markSetup(){const d=document.body.dataset;d.off=Object.keys(FEATURES).filter(k=>!has(k)).join(" ");d.pages=pagesOn().length}
// Small changes keep the line of work, so its main tab stays first.
function keepSetup(on,use){setup={v:2,use:use||setup?.use||sameUse(on),on};markSetup();try{localStorage.setItem(SETUP,JSON.stringify(setup))}catch(e){}}
function setFeature(k,yes){
 const s=new Set(setup?setup.on:Object.keys(FEATURES));yes?s.add(k):s.delete(k);
 if(yes&&NEEDS_LIB.includes(k))s.add("library");if(yes&&NEEDS_CASE.includes(k))s.add("case");if(!yes&&k==="case")NEEDS_CASE.forEach(x=>s.delete(x));if(!yes&&k==="library")NEEDS_LIB.forEach(x=>s.delete(x));
 if(!PAGE_LIST.some(p=>s.has(p[0])))return false;keepSetup(Object.keys(FEATURES).filter(x=>s.has(x)));return true;
}
// Anything that leads to a page that is off turns that page on, so no button is a dead end.
function allow(v){if(!has(v)){setFeature(v,true);setTimeout(()=>toast(`${FEATURES[v][0]} is now on. You can hide it in Settings.`))}return v}
function refit(){if(!has(page))go(pagesOn()[0][0]);render()}
markSetup();

const useCard=([k,u])=>`<button type="button" data-use="${k}">${icon(u.i)}<b>${u.n}</b><span>${u.d}</span></button>`;
// First visit only. Someone who already has saved things keeps everything on and is not asked.
function chooseUse(k){keepSetup([...USES[k].on],k);if(typeof cs!=="undefined")cs.tab=USES[k].tab||""}
function welcome(){
 if(setup)return;
 if(db.posts.length||db.profiles.length||db.notes.length||cases.list.length>1)return;
 return new Promise(done=>{
  const el=document.createElement("section");el.id="hello";el.setAttribute("aria-label","Set up Dossier");
  el.innerHTML=`<div><span class="logo">${$("brand").querySelector("svg").outerHTML}Dossier</span>${langPick()}<h1 tabindex="-1">What will you use it for?</h1><p>The app sets itself up around your answer. You can change it any time in Settings.</p><div class="uses">${Object.entries(USES).map(useCard).join("")}</div><div class="other">${canFold()?`<button type="button" class="soft" data-fold-open>${icon("folder")}Open my folder</button>`:""}${canBox()?`<button type="button" class="soft" data-box-open>${icon("lock")}Open a locked file</button>`:""}<p>For a college or university, open <a href="${WISDOM}">Wisdom Atlas</a>.</p></div></div>`;
  const rest=[...document.body.children].filter(x=>!/^(SCRIPT|DIALOG)$/.test(x.tagName)&&!x.inert);rest.forEach(x=>x.inert=true);document.body.append(el);el.querySelector("h1").focus();
  el.onclick=async e=>{if(e.target.closest("[data-box-open]"))return boxOpen();const own=e.target.closest("[data-fold-open]");if(own&&!await pickFold())return;const b=own||e.target.closest("[data-use]");if(!b)return;chooseUse(own?"all":b.dataset.use);rest.forEach(x=>x.inert=false);go(has("case")&&setup.use!=="all"?"case":pagesOn()[0][0]);render();if(own&&db.notes.length)home();el.classList.add("bye");setTimeout(()=>el.remove(),320);done()};
 });
}

// Four short parts, so nothing has to be scrolled and only one question is on screen at a time.
const SET_PARTS=[["work","Your work","folder"],["tools","Tools","arrange"],["look","Language and colours","sun"],["safe","Backup and lock","lock"]];
let setPart="work";
function settings(part){
 if(SET_PARTS.some(p=>p[0]===part))setPart=part;
 const say="Turning something off only hides it. Nothing is deleted.",group=(name,l)=>`<fieldset><legend>${name}</legend><div class="chips1">${l.map(k=>`<label title="${FEATURES[k][1]}"><input type="checkbox" data-ft="${k}"><span>${icon("check")}${FEATURES[k][0]}</span></label>`).join("")}</div></fieldset>`,
  row=(name,d,b,x="")=>`<div class="srow"><div><b>${name}</b>${d?`<small${x}>${d}</small>`:""}</div>${b}</div>`,btn=(k,t,c="soft")=>`<button type="button" class="${c}" data-do="${k}">${t}</button>`;
 const plain=!boxOn()&&!!fold1,LOCKED=row("Locked files",boxOn()?esc(foldText()):"The whole case in one encrypted file",canBox()?`<span>${boxOn()?btn("boxclose","Close","ghost")+(fold1.pocket?btn("boxsend","Send"):""):btn("boxnew","Lock this case")}${btn("boxopen",boxOn()?"Open another":"Open")}</span>`:"",boxOn()?" data-fold":""),
  FOLD=row("My folder",esc(foldText()),canFold()?`<span>${fold1?btn("nofold","Stop","ghost")+(plainFold()&&foldState==="on"?btn("foldread","Read changes"):""):""}${btn("fold",fold1?"Change":"Choose folder")}</span>`:""," data-fold");
 openDialog(`<h2>Settings</h2><div class="set1"><div class="snav" role="group" aria-label="Settings">${SET_PARTS.map(([k,t,i])=>`<button type="button" data-part="${k}">${icon(i)}<span>${t}</span></button>`).join("")}</div>
 <section data-sec="work"><h3>What do you use it for?</h3><div class="uses1">${Object.entries(USES).map(([k,u])=>`<button type="button" data-use="${k}">${icon(u.i)}<span>${u.n}</span></button>`).join("")}</div><p class="sinfo" data-usetext></p></section>
 <section data-sec="tools">${group("Pages",PAGE_LIST.map(p=>p[0]))}${group("Case tools",NEEDS_CASE)}${group("Extras",["evidence","types","numbers","cases","staff"])}<p class="sinfo" role="status"></p></section>
 <section data-sec="look">${row("Language","",langPick())}${row("Colours","",`<div class="seg" role="group" aria-label="Colours"><button type="button" data-tone="light">${icon("sun")}Light</button><button type="button" data-tone="dark">${icon("moon")}Dark</button></div>`)}</section>
 <section data-sec="safe">${boxOn()?LOCKED:""}${plain?FOLD:""}
 ${boxOn()?"":`<div data-tgrow hidden>${row("Telegram","&nbsp;","<span data-tgb></span>")}</div>`}
 ${row("Backup file",vault?.write?"This case in one file, locked with your password":"This case in one file, not locked",`<span>${btn("open","Open or join")}${btn("backup","Download")}</span>`)}
 ${row("Password lock",vault?"On. The password is asked when the app opens.":"Off. Anyone who uses this computer can open the app.",btn("lock",vault?"Change":"Set a password"))}
 <details class="smore"><summary>More ways to keep it safe</summary>${boxOn()?"":LOCKED}${boxOn()||plain?"":FOLD}
 ${canKey()?row("My key","To sign your work and open files locked just for you",`<span>${boxOn()?btn("boxwho","Who can open this"):""}${btn("mykey","Open")}</span>`):""}
 ${canFold()&&!boxOn()?row("Bring back","Cases saved in a backup folder",btn("from","Choose folder")):""}</details><div data-room hidden>${row("Space","&nbsp;","")}</div><div data-old hidden>${row("University work",`Saved here earlier. It opens in <a href="${WISDOM}" target="_blank" rel="noopener">Wisdom Atlas</a>.`,btn("move","Download"))}</div></section></div>
 <footer><button class="solid">Done</button></footer>`,()=>{},"set-dlg");
 const q=s=>[...dlg.querySelectorAll(s)],press=(b,on)=>{b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)},note=dlg.querySelector("[role=status]"),tell=k=>note.textContent=k?FEATURES[k][1]:say,
  show=()=>{const u=setup?.use||"all";q("[data-part]").forEach(b=>press(b,b.dataset.part===setPart));q("[data-sec]").forEach(s=>s.classList.toggle("off",s.dataset.sec!==setPart));q("[data-ft]").forEach(i=>i.checked=has(i.dataset.ft));q("[data-use]").forEach(b=>press(b,b.dataset.use===u));q("[data-tone]").forEach(b=>press(b,(b.dataset.tone==="dark")===isDark()));dlg.querySelector("[data-usetext]").textContent=USES[u].d};
 tell();show();roomText().then(t=>{const o=dlg.querySelector("[data-room]");if(o&&t){o.querySelector("small").textContent=t;o.hidden=false}});oldWork().then(d=>{const o=dlg.querySelector("[data-old]");if(o)o.hidden=!d}).catch(()=>{});
 tgRow(dlg.querySelector("[data-tgrow]")).catch(()=>{});
 const f=dlg.querySelector("form");
 f.addEventListener("change",e=>{const k=e.target.dataset.ft;if(!k)return;if(setFeature(k,e.target.checked))tell(k);else note.textContent="Keep at least one page on.";show();refit()});
 // The line below the tools says what the one under the pointer does.
 f.addEventListener("mouseover",e=>{const i=e.target.closest(".chips1 label")?.querySelector("input");if(i)tell(i.dataset.ft)});
 f.addEventListener("focusin",e=>{if(e.target.dataset.ft)tell(e.target.dataset.ft)});
 f.addEventListener("click",e=>{const b=e.target.closest("[data-use],[data-do],[data-part],[data-tone]");if(!b)return;const d=b.dataset;
  if(d.part){setPart=d.part;tell();return show()}if(d.tone){setTheme(d.tone);return show()}if(d.use){chooseUse(d.use);show();return refit()}
  const k=d.do;if(k==="backup")return backup();if(k==="move")return moveOldWork();dlg.close();if(TGDO[k])return TGDO[k]();if(k==="boxnew")return boxNew(true);if(k==="boxopen")return boxOpen();if(k==="boxclose")return boxClose();if(k==="boxsend")return boxSend();if(k==="foldread")return foldEdits();if(k==="boxwho")return boxPeople();if(k==="mykey")return myKey();if(k==="fold")return pickFold();if(k==="nofold")return stopFold();if(k==="from")return fromFolder();if(k==="open")$("restoreFile").click();else if(vault){const r=$("setBtn").getBoundingClientRect();setTimeout(()=>lockMenu({getBoundingClientRect:()=>r}))}else lockForm()});
}
