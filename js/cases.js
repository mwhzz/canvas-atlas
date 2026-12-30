// Cases. Each one is its own library, canvas and report.
let caseId=0,cases={now:0,list:[]};
const caseKey=(id=caseId)=>id?"case:"+id:"board";
const keepCases=()=>kvSet("cases",JSON.stringify(cases)).then(()=>channel?.postMessage({cases:1})).catch(failed);
async function readCases(){try{const c=JSON.parse(await kvGet("cases")||"null");if(Array.isArray(c?.list)&&c.list.length)cases=c}catch(e){}if(!cases.list.length)cases={now:0,list:[{id:0,name:"",n:0}]};if(!cases.list.some(c=>c.id===cases.now))cases.now=cases.list[0].id}
// Called after each save, so the list always shows the right name and size.
function noteCase(k){const c=cases.list.find(c=>caseKey(c.id)===k);if(c&&k===caseKey()&&(c.name!==db.name||c.n!==db.posts.length+db.profiles.length)){c.name=db.name;c.n=db.posts.length+db.profiles.length;keepCases()}}
function showCase(d,id){
 db=d;caseId=id;cases.now=id;idx=null;past=[];future=[];sel=null;from=null;wsel=null;lib={...lib,who:0,q:"",f:noFilters(),plat:""};flt={q:"",t:"",p:"",a:""};last={at:0};if(typeof cs!=="undefined")Object.assign(cs,{shown:200,about:""});
 save();keepCases();go(page);render();if(db.notes.length)home();
}
// A first case that was never changed has nothing on disk yet, so it is written before leaving it.
// A post that is just being taken in still belongs to the case that is open.
async function leaveCase(){while(taking)await new Promise(r=>setTimeout(r,40));if(!await kvGet(caseKey()).catch(()=>1))save();await flush();await saving}
async function openCase(id){
 if(id===caseId)return;if(dlg.open)dlg.close();let d,s;
 try{do{await leaveCase();s=await kvGet(caseKey(id))}while(taking);d=normalize(JSON.parse(s));keepOlder(caseKey(id),s)}catch(e){return toast("That case could not be opened. Nothing was changed.")}showCase(d,id);toast(`Opened ${db.name}`);
}
async function newCase(d){if(mySpace){toast("This file holds one case. Go back to your own work for another one.");return false}await leaveCase();const id=uid();cases.list.push({id,name:d.name,n:0});showCase({...EMPTY(),...d},id);toast(`${d.name} is open`)}
function newCaseForm(){
 if(mySpace)return boxNew();if(!canBox())return ask({title:"New case",label:"Case name",ok:"Create case"},v=>newCase({name:v}));
 openDialog(`<h2>New case</h2><label>Case name<input name="v" autocomplete="off" dir="auto" autofocus></label><p class="mute">A locked file has a password and can be sent to others.</p><footer><button type="button" class="soft ncf">In a locked file</button><button class="solid">Create case</button></footer>`,d=>{if(!d.v.trim())return false;setTimeout(()=>newCase({name:d.v.trim()}))});
 dlg.querySelector(".ncf").onclick=()=>boxNew(false,dlg.querySelector("[name=v]").value.trim());
}
async function dropCase(id){
 const c=cases.list.find(c=>c.id===id);
 sure(`Delete ${esc(c.name)}?`,`${c.n?`Its ${plural(c.n,"post and profile").replace("post and profiles","posts and profiles")} go too.`:"It is empty."} Download a backup first if you may need it.`,"Delete case",async()=>{
  await flush();await saving;if(id===caseId){const o=cases.list.find(x=>x.id!==id);await openCase(o.id);if(caseId===id)return;await flush();await saving}
  const s=await kvGet(caseKey(id));cases.list=cases.list.filter(x=>x.id!==id);await kvSet(caseKey(id),null);await olderDrop(caseKey(id));await keepCases();if(plainFold()||boxOn()){(fold1.gone??={})[caseKey(id)]=Date.now();foldDue.add(caseKey(id));foldSoon()}
  toast("Case deleted",["Undo",async()=>{await kvSet(caseKey(id),s);cases.list.push(c);keepCases();if(fold1?.gone)delete fold1.gone[caseKey(id)];toast("Case is back")}]);
 });
}
function caseList(){
 openDialog(`<h2>Cases</h2><div class="alist cases">${cases.list.map(c=>`<div><button type="button" class="wrow" data-case="${c.id}"${c.id===caseId?' aria-current="true"':""}><b dir="auto">${esc(caseName(c.id===caseId?db.name:c.name))}</b><small>${c.id===caseId?"Open now":plural(c.n||0,"item")}</small></button>${cases.list.length>1?`<button type="button" class="ghost sq" data-gone="${c.id}" aria-label="Delete ${esc(c.name)}">${icon("close")}</button>`:""}</div>`).join("")}${mySpace?`<div><button type="button" class="wrow" data-box=""><b>My own work</b><small>In this browser</small></button></div>`:""}${Object.values(spaces().files).filter(f=>f.space!==mySpace).map(f=>`<div><button type="button" class="wrow" data-box="${esc(f.space)}"><b dir="auto">${esc(f.name)}</b><small>Locked file</small></button></div>`).join("")}</div><footer>${canBox()?`<button type="button" class="ghost bxo">Open a locked file</button>`:""}${cases.list.length>1?`<button type="button" class="ghost jc">Join cases</button>`:""}<button type="button" class="soft" data-close>Close</button><button type="button" class="solid nc">New case</button></footer>`,()=>{});
 dlg.querySelector(".nc").onclick=newCaseForm;const jc=dlg.querySelector(".jc");if(jc)jc.onclick=joinCases;const bo=dlg.querySelector(".bxo");if(bo)bo.onclick=()=>boxOpen();dlg.querySelector(".alist").onclick=e=>{const b=e.target.closest("[data-box]");if(b)return boxGo(b.dataset.box);const o=e.target.closest("[data-case]"),x=e.target.closest("[data-gone]");if(o){dlg.close();openCase(+o.dataset.case)}else if(x)dropCase(+x.dataset.gone)};
}
// Removes pictures and files that no case uses any more. It waits while files are being saved, because a restored backup brings back old files before its case is written. If any case cannot be read, nothing is removed.
async function sweep(){
 const used=new Set(mediaRefs(db).map(m=>m.id)),old=Date.now()-864e5;
 try{for(const k of await idb("kv","readonly",o=>o.getAllKeys())){if(k!=="board"&&k!=="research"&&!String(k).startsWith("case:"))continue;const d=JSON.parse(await kvGet(k));if(k==="research"){fileRefs(d).forEach(m=>used.add(m.id));continue}mediaRefs({posts:[],profiles:[],notes:[],...d}).forEach(m=>used.add(m.id))}
  (await olderMedia()).forEach(i=>used.add(i));const x=(await idb("media","readonly",o=>o.getAllKeys())).filter(i=>i<old&&!used.has(i));// Looked at again just before removing: what is open now, and every step that Undo can bring back.
  if(!x.length)return;if(dirty||dlg.open||performance.now()-mediaAt<6e4)return void setTimeout(sweep,3e4);mediaRefs(db).forEach(m=>used.add(m.id));const back=[...past,...future].join(),gone=x.filter(i=>!used.has(i)&&!back.includes(i));if(gone.length)await idb("media","readwrite",o=>{gone.forEach(i=>o.delete(i))})}catch(e){}
}
