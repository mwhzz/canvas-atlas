// Collection desk: which source is asked for what, what is late, and which questions rest on too few kinds of source.
// It keeps the list of requests. It never goes and gets anything by itself.
const COLLECT_ICON={
 open:"globe",people:"profile",record:"note",
 image:'<path d="M9 9l6 6M7.500 4L4 7.500 8 11.500 11.500 8zM16.500 12.500L13 16l3.500 3.500L20 16zM4.500 15.500a5 5 0 004 4"/>',
 signal:'<path d="M12 11.500V20M8.500 15a5 5 0 010-7M15.500 15a5 5 0 000-7M6 17.500a8.500 8.500 0 010-12M18 17.500a8.500 8.500 0 000-12"/><circle cx="12" cy="11.500" r="1"/>',
 money:'<rect x="3.500" y="6.500" width="17" height="11" rx="2.500"/><circle cx="12" cy="12" r="2.300"/><path d="M6.500 12h.01M17.500 12h.01"/>',
 tech:'<path d="M4 16.500a8 8 0 1116 0M12 16.500l3.500-5M4 16.500h2M18 16.500h2M12 8.500V10"/>',
 partner:'<circle cx="8.500" cy="9" r="3"/><circle cx="16" cy="10" r="2.400"/><path d="M3 18.500c.6-3 2.700-4.500 5.500-4.500s4.900 1.500 5.500 4.500M15.500 14.500c2.900-.2 4.800 1.200 5.500 4"/>'};
const collectIcon=k=>{const v=COLLECT_ICON[k];return v[0]==="<"?`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`:icon(v)};
// What each kind of source is, one example, and hints for the form.
const COLLECT_KIND={
 open:["Anything the public can already see: news, posts, maps, company pages.","Example: news reports from the week it happened.","News sites, official pages"],
 people:["Someone who was there, or who knows.","Example: ask the gate guard who came on Monday.","Gate guard"],
 image:["Satellite, drone or aircraft pictures of a place.","Example: a satellite picture of the yard from early March.","Satellite picture archive"],
 signal:["Radio, phone or network records that you are allowed to hold.","Example: the ship's own public position signal.","Radio log keeper"],
 money:["Payments, accounts and who owns what.","Example: who paid the rent, from records the bank gave lawfully.","Bank, company register"],
 tech:["Readings from a machine or a lab.","Example: a weather station, a weighbridge or a lab test.","Weather office"],
 record:["Papers and files that already exist.","Example: the lease, a visitor book or a ship's log.","Land office"],
 partner:["Another team or office that may already know.","Example: ask the port police for their log.","Port police"]};
let collectView={v:"",q:0,open:{},n:{}};
const collectTask=id=>cy().tasks.find(t=>t.id===+id),collectOver=t=>t.state==="back"||t.state==="none",collectLate=t=>lateDue(t.due,collectOver(t));
const collectWeek=()=>{const d=new Date;d.setDate(d.getDate()+7);return d.toLocaleDateString("en-CA")};
const collectTop=t=>questOf(t.q)?.top?0:1,collectSort=(a,b)=>collectTop(a)-collectTop(b)||(a.due||"9").localeCompare(b.due||"9")||a.id-b.id;
// Open questions, the weakest first. gap: "ask" no request yet, "none" nobody found anything, "one" only one kind of source.
function collectCover(){
 const by=new Map(db.plan.map(x=>[x.id,[]]));cy().tasks.forEach(t=>by.get(t.q)?.push(t));const order={ask:0,none:1,one:2,"":3};
 return db.plan.filter(x=>x.state!=="done").map(x=>{const l=by.get(x.id),kinds=uniq(l.filter(t=>t.state!=="none").map(t=>t.kind));return{x,l,gap:!l.length?"ask":!kinds.length?"none":kinds.length===1?"one":""}}).sort((a,b)=>order[a.gap]-order[b.gap]||!!b.x.top-!!a.x.top||(a.x.due||"9").localeCompare(b.x.due||"9"));
}
// Saved posts that came back and still wait at the Processing desk.
const collectFresh=()=>{const c=cy(),seen=new Set([...c.done,...c.drop]);return uniq(c.tasks.filter(t=>t.state==="back").flatMap(t=>t.refs)).filter(id=>!seen.has(id)&&postOf(id))};
const collectIs=(n,w,one,many)=>`${plural(n,w)} ${n===1?one:many}`;
function collectWaiting(){
 const c=cy(),late=c.tasks.filter(collectLate).length,plan=c.tasks.filter(t=>t.state==="plan"&&!collectLate(t)).length,ask=collectCover().filter(r=>r.gap==="ask").length;
 return{n:late+plan+ask,say:[late&&collectIs(late,"request","is late","are late"),plan&&collectIs(plan,"request","is not sent yet","are not sent yet"),ask&&collectIs(ask,"question","has no request yet","have no request yet")].filter(Boolean).slice(0,2).join(", ")};
}

const collectBtn=(act,t,label,cls="ghost")=>`<button class="${cls}" data-act="${act}" data-id="${t.id}">${label}</button>`;
function collectRow(t){
 const late=collectLate(t),q=questName(t.q),over=collectOver(t),refs=t.refs.filter(postOf);
 const acts=t.state==="plan"?collectBtn("collectAsk",t,"Mark as asked","soft"):t.state==="out"?(late?collectBtn("collectMore",t,"One more week"):"")+collectBtn("collectNone",t,"Nothing found")+collectBtn("collectGot",t,"Came back","soft"):t.state==="back"?collectBtn("collectGot",t,"Add more"):t.q&&q?`<button class="ghost" data-act="collectNew" data-q="${t.q}">Ask another source</button>`:collectBtn("collectAsk",t,"Ask again");
 return`<article class="collect-row"><i>${collectIcon(t.kind)}</i><div><button class="collect-t" data-act="collectEdit" data-id="${t.id}" dir="auto">${esc(t.text||SRC_KINDS[t.kind])}</button><p class="mute"><span>${SRC_KINDS[t.kind]}</span>${[t.who,t.place].filter(Boolean).map(s=>`, <span dir="auto">${esc(s)}</span>`).join("")}${t.due&&!over?`, <span${late?' class="late"':""}>${late?"was due ":"by "}${when(t.due)}</span>`:""}</p>${q&&db.plan.length>1&&!collectView.q?`<p class="mute collect-q"><span>To answer:</span> <span dir="auto">${esc(q)}</span></p>`:""}${over&&t.note?`<p class="pre collect-note" dir="auto">${esc(t.note)}</p>`:""}${refs.map(id=>refRow(id,"collectUn",`data-id="${t.id}"`)).join("")}</div><footer>${t.kind==="open"&&!over&&has("lookup")?`<button class="ghost" data-act="collectLook">Look up</button>`:""}${acts}</footer></article>`;
}
function collectPart(k,title,l,fold){
 if(!l.length)return"";const n=collectView.n[k]||6,open=!fold||collectView.open[k],rows=open?`<div class="dcard collect-list">${l.slice(0,n).map(collectRow).join("")}</div>${l.length>n?`<button class="soft" data-act="collectShow" data-v="${k}">Show more (${l.length-n} left)</button>`:""}`:"";
 return`<section class="collect-part">${fold?`<button class="tg" data-act="collectFold" data-v="${k}" aria-expanded="${!!open}">${icon("down")}<b>${title}</b><small>${l.length}</small></button>`:`<h3${k==="late"?' class="late"':""}>${title}</h3>`}${rows}</section>`;
}
const collectTell=(text,btn)=>`<div class="collect-tell"><p>${text}</p>${btn}</div>`;
function collectList(){
 const q=collectView.q,l=cy().tasks.filter(t=>!q||t.q===q).sort(collectSort),of=s=>l.filter(t=>t.state===s&&!collectLate(t)),fresh=q?[]:collectFresh(),bare=q||fresh.length||l.some(collectLate)?[]:collectCover().filter(r=>r.gap==="ask"),live=l.some(t=>!collectOver(t));
 return`${q?`<div class="collect-tell"><p><span>To answer:</span> <b dir="auto">${esc(questName(q))}</b></p><button class="ghost" data-act="collectAll">Show all requests</button></div>`:""}${fresh.length?collectTell(collectIs(fresh.length,"item","came back and waits for Processing.","came back and wait for Processing."),`<button class="soft" data-act="desk" data-v="sort">Open Processing</button>`):""}${bare.length?collectTell(collectIs(bare.length,"question","has no request yet.","have no request yet."),`<button class="soft" data-act="collectSee" data-v="gaps">See gaps</button>`):""}
 ${collectPart("late","Late",l.filter(collectLate))}${collectPart("out","Waiting for an answer",of("out"))}${collectPart("plan","Ready to ask",of("plan"))}${live||q?"":'<p class="mute collect-idle">No request is open now.</p>'}${collectPart("back","Came back",[...of("back")].reverse(),!q)}${collectPart("none","Nothing found",[...of("none")].reverse(),!q)}`;
}
// Question by kind of source. Only kinds that were used get a column, and a mark stands only where something was asked.
const COLLECT_BEST=["back","out","plan","none"];
function collectGaps(){
 const all=collectCover(),n=collectView.n.gaps||8,used=Object.keys(SRC_KINDS).filter(k=>all.some(r=>r.l.some(t=>t.kind===k))),seen=new Set,GAP={ask:"No request yet",none:"Nothing found so far",one:"Only one kind of source"};
 if(!all.length)return deskEmpty(db.plan.length?"Every question is answered.":"No questions yet.","A new question shows up here until enough different sources were asked.",'<button class="soft" data-act="desk" data-v="lead">Open Direction</button>');
 const rows=all.slice(0,n).map(({x,l,gap})=>`<div class="collect-gr" role="row"><div role="cell"><button class="collect-t" data-act="${l.length?"collectOnly":"collectNew"}" data-q="${x.id}" dir="auto">${esc(x.text)}</button>${x.top?'<small class="pr">Most important</small>':""}</div>${used.map(k=>{const t=l.filter(t=>t.kind===k),s=COLLECT_BEST.find(s=>t.some(x=>x.state===s));if(!s)return'<div role="cell" class="collect-no"></div>';seen.add(s);return`<div role="cell"><button class="collect-m" data-act="collectOnly" data-q="${x.id}" aria-label="${ASKED[s]}: ${SRC_KINDS[k]}" data-tip="${ASKED[s]}: ${SRC_KINDS[k]}"><i class="collect-${s}"></i><span>${SRC_KINDS[k]}</span></button></div>`}).join("")}<div role="cell" class="collect-gap">${gap?`<small>${GAP[gap]}</small><button class="soft" data-act="collectNew" data-q="${x.id}">${gap==="ask"?"Ask a source":"Ask another source"}</button>`:""}</div></div>`).join("");
 return`<p class="mute collect-lead">${used.length?"Two different kinds of source are safer than one. Weak questions come first.":"Choose a question and ask a source."}</p><div class="dcard collect-grid" role="table" aria-label="Questions and sources" style="--n:${used.length}">${used.length?`<div class="collect-gr collect-gh" role="row"><span role="columnheader">Question</span>${used.map(k=>`<span role="columnheader">${collectIcon(k)}<small>${SRC_KINDS[k]}</small></span>`).join("")}<span></span></div>`:""}${rows}</div>${all.length>n?`<button class="soft" data-act="collectShow" data-v="gaps">Show more (${all.length-n} left)</button>`:""}${seen.size?`<p class="collect-key mute">${COLLECT_BEST.filter(s=>seen.has(s)).map(s=>`<span><i class="collect-${s}"></i><span>${ASKED[s]}</span></span>`).join("")}</p>`:""}`;
}
function collectDraw(){
 const any=cy().tasks.length;if(collectView.q&&!questOf(collectView.q))collectView.q=0;
 if(!any&&!db.plan.length)return deskEmpty("Start with a question.","A request asks one source for one thing, so a question can be answered.",'<button class="solid" data-act="desk" data-v="lead">Open Direction</button><button class="soft" data-act="collectNew">Add request</button>');
 const gaps=any?collectView.v==="gaps":true,weak=collectCover().filter(r=>r.gap).length;
 return`<div class="cbar">${any?`<div class="seg"><button data-act="collectSee" data-v="" class="${gaps?"":"on"}" aria-pressed="${!gaps}">Requests</button><button data-act="collectSee" data-v="gaps" class="${gaps?"on":""}" aria-pressed="${gaps}">Gaps${weak?`<small>${weak}</small>`:""}</button></div>`:""}<span></span><button class="solid" data-act="collectNew">Add request</button></div>${gaps?collectGaps():collectList()}`;
}

// One request. A kind that was not used yet for the question is chosen first.
const COLLECT_ORDER=["open","people","record","image","money","partner","signal","tech"];
function collectForm(id,o={}){
 const old=collectTask(id),free=q=>{const u=new Set(cy().tasks.filter(t=>t.q===q&&t.id!==id).map(t=>t.kind));return{used:u,next:COLLECT_ORDER.find(k=>!u.has(k))}};
 const q0=old?old.q:o.q??(collectView.q||collectCover()[0]?.x.id||0),same=o.like?[...cy().tasks].reverse().find(t=>t.q===q0):null,qd=questOf(q0)?.due||"";
 const t=old||{q:q0,text:same?.text||"",kind:o.kind||(q0?free(q0).next:"")||"open",who:"",place:o.place??same?.place??"",due:qd>=isoToday()?qd:"",state:"plan",note:""};let own=!!old;
 openDialog(`<h2>${id?"Edit request":"New request"}</h2>${db.plan.length?`<label>Question to answer${questSelect(t.q)}</label>`:""}<label>What exactly to look for<textarea name="text" rows="2" dir="auto" placeholder="Who signed the lease, and on what date"${id?"":" autofocus"}>${esc(t.text)}</textarea></label><p class="err" hidden>Write what to look for.</p>
 <div class="collect-kf"><small>Kind of source</small><div class="plats" role="radiogroup" aria-label="Kind of source">${Object.entries(SRC_KINDS).map(([k,n])=>`<label><input type="radio" name="kind" value="${k}"${k===t.kind?" checked":""}><span>${collectIcon(k)}<b>${n}</b></span></label>`).join("")}</div><div class="collect-ex"></div></div>
 <div class="two"><label>Who to ask<input name="who" value="${esc(t.who)}" list="collectWho" autocomplete="off" dir="auto"></label><label>Where<input name="place" value="${esc(t.place)}" list="collectPlace" autocomplete="off" dir="auto"></label></div>${dlist("collectWho",uniq([...cy().tasks.map(x=>x.who),...db.plan.map(x=>x.who)]))}${dlist("collectPlace",uniq([...cy().tasks.map(x=>x.place),...db.profiles.filter(p=>p.type==="place").map(p=>p.name)]))}
 <div class="two"><label>Answer needed by<input type="date" name="due" value="${esc(t.due)}"></label>${id?`<label>Where it stands<select name="state">${optsOf(ASKED,t.state)}</select></label>`:'<label class="chk collect-sent"><input type="checkbox" name="sent">I have already asked</label>'}</div>${id?`<label>What came back, or notes<textarea name="note" rows="2" dir="auto">${esc(t.note)}</textarea></label>`:""}
 ${FOOT(id?"Save changes":"Add request",id?'<button type="button" class="bad ghost del">Delete</button>':'<button type="button" class="ghost again">Add and write another</button>')}`,d=>{
  const next=again;again=false;if(!d.text.trim()){f(".err").hidden=false;f("[name=text]").focus();return false}
  const v={q:+d.q||0,text:d.text.trim(),kind:d.kind,who:d.who.trim(),place:d.place.trim(),due:d.due,state:id?d.state:d.sent?"out":"plan",note:id?d.note.trim():""};
  change(()=>{const x=collectTask(id);x?Object.assign(x,v):cy().tasks.push({id:uid(),refs:[],...v})});
  if(!id){toast("Request added",["Undo",undo]);if(next)setTimeout(()=>collectForm(0,{q:v.q,place:v.place}))}
 },"form-dlg");
 let again=false;const f=s=>dlg.querySelector(s),q=()=>+(f("[name=q]")?.value||0),kind=()=>f("[name=kind]:checked").value;
 const show=()=>{const k=kind(),[what,ex,who]=COLLECT_KIND[k],{used}=q()?free(q()):{used:new Set};f(".collect-ex").innerHTML=`<p>${what}</p><p>${ex}</p>${used.size&&!id?`<p class="collect-hint">${used.has(k)?"You already asked this kind. Another kind makes the answer safer.":"This kind was not asked yet for this question."}</p>`:""}`;f("[name=who]").placeholder=who;dlg.querySelectorAll("[name=kind]").forEach(r=>r.parentElement.classList.toggle("used",used.has(r.value)))};
 dlg.querySelectorAll("[name=kind]").forEach(r=>r.onchange=()=>{own=true;show()});if(f("[name=q]"))f("[name=q]").onchange=()=>{if(!own&&q())f(`[name=kind][value=${free(q()).next||"open"}]`).checked=true;show()};show();
 if(f(".again"))f(".again").onclick=()=>{again=true;f("form").requestSubmit()};
 if(f(".del"))f(".del").onclick=()=>{dlg.close();change(()=>cy().tasks=cy().tasks.filter(x=>x.id!==id));toast("Request deleted",["Undo",undo])};
}
// What came back: a short note, saved posts, or a new post that is attached by itself once it is saved.
function collectBack(id){
 const t=collectTask(id);if(!t)return;const on=new Set(t.refs.filter(postOf)),had=on.size;
 openDialog(`<h2>What came back?</h2><p dir="auto">${esc(t.text)}</p><label>In short<textarea name="note" rows="2" dir="auto" autofocus>${esc(t.note)}</textarea></label><p class="err" hidden>Write what came back, or attach it.</p><div class="collect-att"><h3>Attach it</h3><button type="button" class="soft collect-np">${icon("plus")}Save a new post</button></div>${db.posts.length?`<label class="find">${icon("search")}<input name="s" placeholder="Search saved posts" aria-label="Search saved posts" autocomplete="off"></label><div class="alist picks"></div>`:""}${FOOT("Save")}`,d=>{
  if(!d.note.trim()&&!on.size){dlg.querySelector(".err").hidden=false;return false}
  change(()=>Object.assign(collectTask(id),{note:d.note.trim(),refs:[...on],state:"back"}));toast(on.size>had?"Saved. Processing is next.":"Saved",["Undo",undo]);
 });
 const box=dlg.querySelector(".picks"),show=s=>{const k=fold(s),l=[...db.posts].reverse().filter(p=>k?fold(caseLabel(p)+" "+p.text).includes(k):!on.has(p.id)).slice(0,k?20:5),mine=k?[]:[...on].map(postOf);box.innerHTML=[...mine,...l].map(p=>`<label class="wrow"><input type="checkbox" value="${p.id}"${on.has(p.id)?" checked":""}>${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b></label>`).join("")||'<p class="mute">Nothing saved matches.</p>'};
 if(box){show("");box.onchange=e=>{const v=+e.target.value;e.target.checked?on.add(v):on.delete(v)};dlg.querySelector("[name=s]").oninput=e=>show(e.target.value)}
 dlg.querySelector(".collect-np").onclick=()=>{
  const note=dlg.querySelector("[name=note]").value.trim(),at=caseId,seen=new Set(db.posts.map(p=>p.id));
  // The new post and the request change in one step, so one Undo takes both back.
  const done=()=>{const x=caseId===at&&collectTask(id),made=x?db.posts.filter(p=>!seen.has(p.id)).map(p=>p.id):[];if(made.length){made.forEach(p=>seen.add(p));Object.assign(x,{state:"back",note:x.note||note,refs:uniq([...x.refs,...on,...made])});save();if(page==="case")drawCase()}if(!dlg.open)dlg.removeEventListener("close",done)};
  postForm(0,{who:t.who,text:note,auto:true,...(t.kind==="open"?{}:{platform:"report"})});dlg.addEventListener("close",done);const one=t.kind==="people"&&dlg.querySelector(".newp [value=person]");if(one)one.checked=true;
 };
}
// On paper: what was asked and what came of it. Names of sources stay out of the report.
function collectPaper(no){
 const l=cy().tasks.filter(t=>t.state!=="plan");if(!l.length)return"";const order=new Map([...db.plan].sort((a,b)=>!!b.top-!!a.top).map((x,i)=>[x.id,i])),at=t=>order.get(t.q)??1e6;let last=null;
 return`<section><h2>What was asked for</h2><table><thead><tr><th>Question</th><th>Asked for</th><th>Kind of source</th><th>Result</th></tr></thead><tbody>${[...l].sort((a,b)=>at(a)-at(b)||a.id-b.id).map(t=>{const q=t.q===last?"":questName(t.q);last=t.q;const e=t.refs.map(id=>no?.get(id)).filter(Boolean);return`<tr><td dir="auto">${esc(q)}</td><td dir="auto">${esc(t.text)}</td><td>${SRC_KINDS[t.kind]}</td><td><b class="st st-${t.state==="back"?"yes":"un"}">${ASKED[t.state]}</b>${e.length?`<br>${e.join(", ")}`:""}</td></tr>`}).join("")}</tbody></table><p class="meta">Names of sources are left out to protect them.</p></section>`;
}
const collectSet=(e,v,msg)=>{const id=+e.dataset.id;if(!collectTask(id))return;change(()=>Object.assign(collectTask(id),v));toast(msg,["Undo",undo])};
Object.assign(ACT,{
 collectNew:e=>collectForm(0,e.dataset.q?{q:+e.dataset.q,like:true}:{}),collectEdit:e=>collectForm(+e.dataset.id),collectGot:e=>collectBack(+e.dataset.id),
 // A request without a future date gets one week, so a silent source shows up as late by itself.
 collectAsk(e){const t=collectTask(e.dataset.id);if(!t)return;const due=t.due&&t.due>=isoToday()?t.due:collectWeek();collectSet(e,{state:"out",due},`Asked. Answer expected by ${when(due)}`)},
 collectNone:e=>collectSet(e,{state:"none"},"Moved to Nothing found"),
 collectMore(e){const due=collectWeek();collectSet(e,{due},`New date: ${when(due)}`)},
 collectUn:e=>collectSet(e,{refs:(collectTask(e.dataset.id)?.refs||[]).filter(r=>r!==+e.dataset.v)},"Removed"),
 collectSee(e){collectView.v=e.dataset.v;collectView.q=0;drawCase()},collectOnly(e){collectView.v="";collectView.q=+e.dataset.q;drawCase()},collectAll(){collectView.q=0;drawCase()},
 collectFold(e){const k=e.dataset.v;collectView.open[k]=!collectView.open[k];drawCase()},collectShow(e){const k=e.dataset.v;collectView.n[k]=(collectView.n[k]||(k==="gaps"?8:6))+12;drawCase()},
 collectLook(){cs.tab="lookup";drawCase()}});
DESK.collect={waiting:collectWaiting,draw:collectDraw,paper:collectPaper};
