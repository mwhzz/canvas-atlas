// What this person uses the app for, and which features are on. Turning a feature off hides it and never deletes anything.
const PAGE_LIST=[["library","Library","posts"],["canvas","Canvas","connect"],["world","World","globe"],["case","Case","folder"],["research","Research","book"]];
const FEATURES={library:["Library","Profiles and saved posts"],canvas:["Canvas","Arrange and connect everything by hand"],world:["World","A map that works without internet"],case:["Case","Timeline, matches and PDF report"],research:["Research","Papers, videos and projects by topic"],
 evidence:["Evidence","Original files, fingerprints and how sure you are"],types:["More types","Phones, emails, vehicles, places and events"],numbers:["Popularity","Engagement totals and what works"],cases:["Separate cases","Keep each subject in its own space"],
 lookup:["Look up","Public pages for a username, number, email or website"],plan:["Plan","Questions, who finds out, and by when"],claims:["Claims","Evidence for and against, then a verdict"],exhibits:["Exhibits","Numbered files, fingerprint checks and history"],patterns:["Patterns","When, where and in what order things keep happening"],staff:["Staff grades and grids","Grades such as B2, grid positions and date-time groups"]};
// These only make sense when the library is there.
const NEEDS_LIB=["canvas","case","evidence","types","numbers","cases","lookup","plan","claims","exhibits","staff","patterns"],NEEDS_CASE=["lookup","plan","claims","exhibits","patterns"];
const CASE_ON=["library","canvas","world","case","evidence","types","cases"];
const USES={
 college:{n:"College or university",i:"book",d:"Papers, videos and projects by topic. Teachers mark work as verified.",on:["research"]},
 osint:{n:"OSINT",i:"search",d:"Look up a username, number or website, and see where it turns up again.",tab:"lookup",on:[...CASE_ON,"lookup"]},
 investigate:{n:"Investigation",i:"connect",d:"Plan the questions, connect people and events, build the timeline.",tab:"timeline",on:[...CASE_ON,"plan","lookup","patterns"]},
 forensic:{n:"Forensics",i:"folder",d:"Number every file, prove it has not changed, log who had it.",tab:"exhibits",on:[...CASE_ON,"exhibits"]},
 news:{n:"Journalism",i:"post",d:"Test each claim against evidence for and against it.",tab:"claims",on:[...CASE_ON,"claims","lookup"]},
 intel:{n:"Intelligence",i:"globe",d:"Set what you need to know, who finds out, and weigh the answers.",tab:"plan",on:[...CASE_ON,"patterns","plan","claims","staff"]},
 social:{n:"Social media research",i:"report",d:"Save posts from every platform and see what works.",on:["library","canvas","world","numbers"]},
 all:{n:"A bit of everything",i:"arrange",d:"Every feature on. Hide what you do not need.",tab:"timeline",on:Object.keys(FEATURES)}};
const SETUP="canvasAtlasSetup";
let setup=(()=>{try{const s=JSON.parse(localStorage.getItem(SETUP));if(s&&Array.isArray(s.on)){const on=s.on.filter(k=>FEATURES[k]);if(!s.v&&/^(investigate|intel|all)$/.test(s.use)&&!on.includes("patterns"))on.push("patterns");if(PAGE_LIST.some(p=>on.includes(p[0])))return{use:USES[s.use]?s.use:"",on}}}catch(e){}return null})();
const has=k=>!setup||setup.on.includes(k);
const pagesOn=()=>PAGE_LIST.filter(p=>has(p[0]));
const sameUse=on=>Object.keys(USES).find(k=>USES[k].on.length===on.length&&USES[k].on.every(x=>on.includes(x)))||"";
function markSetup(){const d=document.body.dataset;d.off=Object.keys(FEATURES).filter(k=>!has(k)).join(" ");d.pages=pagesOn().length}
// Small changes keep the line of work, so its main tab stays first.
function keepSetup(on,use){setup={v:1,use:use||setup?.use||sameUse(on),on};markSetup();try{localStorage.setItem(SETUP,JSON.stringify(setup))}catch(e){}}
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
 if(setup)return;if(net){chooseUse("college");return refit()}
 if(db.posts.length||db.profiles.length||db.notes.length||db.research.topics.length||db.research.works.length||cases.list.length>1)return;
 return new Promise(done=>{
  const el=document.createElement("section");el.id="hello";el.setAttribute("aria-label","Set up Canvas Atlas");
  el.innerHTML=`<div><span class="logo">${$("brand").querySelector("svg").outerHTML}Canvas Atlas</span>${langPick()}<h1 tabindex="-1">What will you use it for?</h1><p>The app sets itself up around your answer. You can change it any time in Settings.</p><div class="uses">${Object.entries(USES).map(useCard).join("")}</div></div>`;
  const rest=[...document.body.children].filter(x=>!/^(SCRIPT|DIALOG)$/.test(x.tagName)&&!x.inert);rest.forEach(x=>x.inert=true);document.body.append(el);el.querySelector("h1").focus();
  el.onclick=e=>{const b=e.target.closest("[data-use]");if(!b)return;chooseUse(b.dataset.use);rest.forEach(x=>x.inert=false);go(has("case")&&setup.use!=="all"?"case":pagesOn()[0][0]);render();el.classList.add("bye");setTimeout(()=>el.remove(),320);done()};
 });
}

function settings(){
 const sw=k=>`<label class="sw"><span><b>${FEATURES[k][0]}</b><small>${FEATURES[k][1]}</small></span><input type="checkbox" role="switch" data-ft="${k}"></label>`;
 openDialog(`<h2>Settings</h2><h3>Set up for</h3><div class="uses1" role="group" aria-label="Set up for">${Object.entries(USES).map(([k,u])=>`<button type="button" class="soft" data-use="${k}">${icon(u.i)}${u.n}</button>`).join("")}</div>
 <h3>Pages</h3><div class="sws">${PAGE_LIST.map(p=>sw(p[0])).join("")}</div>
 <h3>Case tools</h3><div class="sws">${NEEDS_CASE.map(sw).join("")}</div>
 <h3>Extras</h3><div class="sws">${["evidence","types","numbers","cases","staff"].map(sw).join("")}</div><p class="mute" role="status">Turning something off only hides it. Nothing is deleted.</p>
 <h3>This device</h3><div class="sws"><div class="sw"><span><b>Language</b></span>${langPick()}</div><label class="sw"><span><b>Dark mode</b></span><input type="checkbox" role="switch" data-dark></label></div>
 <div class="sws"><div class="sw"><span><b>Automatic backup</b><small data-fold>${esc(foldText())}</small></span>${canFold()?`<button type="button" class="soft fb" data-do="fold">${fold1?"Change":"Choose folder"}</button>${fold1?'<button type="button" class="ghost fb" data-do="nofold">Stop</button>':""}`:""}</div></div>
 <div class="tags"><button type="button" class="soft" data-do="backup">Download backup</button><button type="button" class="soft" data-do="open">Open a backup</button>${canFold()?'<button type="button" class="soft" data-do="from">Bring back from a folder</button>':""}<button type="button" class="soft" data-do="lock">${vault?"Password lock":"Lock with a password"}</button></div>
 <footer><button class="solid">Done</button></footer>`,()=>{},"set-dlg");
 const note=dlg.querySelector("[role=status]"),say=note.textContent,show=()=>{dlg.querySelectorAll("[data-ft]").forEach(i=>i.checked=has(i.dataset.ft));const u=setup?.use||"all";dlg.querySelectorAll("[data-use]").forEach(b=>{b.classList.toggle("on",b.dataset.use===u);b.setAttribute("aria-pressed",b.dataset.use===u)});dlg.querySelector("[data-dark]").checked=isDark()};show();
 const f=dlg.querySelector("form");
 f.addEventListener("change",e=>{const t=e.target;if(t.dataset.dark!==undefined)return setTheme(t.checked?"dark":"light");if(!t.dataset.ft)return;note.textContent=setFeature(t.dataset.ft,t.checked)?say:"Keep at least one page on.";show();refit()});
 f.addEventListener("click",e=>{const b=e.target.closest("[data-use],[data-do]");if(!b)return;if(b.dataset.use){chooseUse(b.dataset.use);note.textContent=say;show();return refit()}
  const k=b.dataset.do;if(k==="backup")return backup();dlg.close();if(k==="fold")return pickFold();if(k==="nofold")return stopFold();if(k==="from")return fromFolder();if(b.dataset.do==="open")$("restoreFile").click();else if(vault){const r=$("setBtn").getBoundingClientRect();setTimeout(()=>lockMenu({getBoundingClientRect:()=>r}))}else lockForm()});
}
