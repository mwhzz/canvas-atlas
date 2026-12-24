// Direction desk: what we need to know, which decision it helps, how important it is, and where each question stands in the cycle.
let leadSt={shown:5,open:0,done:false,ask:2};
const leadOpen=()=>db.plan.filter(x=>x.state!=="done").sort((a,b)=>!!b.top-!!a.top);
// Everything the other desks hold about one question.
function leadHas(x){
 const c=cy(),tasks=c.tasks.filter(t=>t.q===x.id),judg=c.judg.filter(j=>j.q===x.id),js=new Set(judg.map(j=>j.id)),papers=c.papers.filter(p=>p.q.includes(x.id)||p.judg.some(i=>js.has(i)));
 return{tasks,judg,papers,refs:uniq([...x.refs,...tasks.flatMap(t=>t.refs)]).filter(postOf)};
}
// One plain sentence, how far it has come (0 to 5), and the next button: [label, desk].
function leadStand(x,h=leadHas(x)){
 const n=s=>h.tasks.filter(t=>t.state===s).length,out=n("out"),back=n("back"),none=n("none"),plan=n("plan"),asked=out+back+none,late=h.tasks.some(t=>t.state==="out"&&lateDue(t.due)),pap=h.papers.find(p=>cy().sends.some(s=>s.p===p.id&&s.state!=="wait"))||h.papers.find(p=>p.state==="ready")||h.papers.at(-1);
 if(pap){if(cy().sends.some(s=>s.p===pap.id&&s.state!=="wait"))return["The report has been sent",5,["Write the answer",""]];return pap.state==="ready"?["The report is ready to share",4,["Share it","act"]]:pap.state==="check"?["The report is waiting for a check",4,["Open the report","write"]]:["The report is being written",4,["Open the report","write"]]}
 if(h.judg.length)return[h.judg.length>1?`Has ${h.judg.length} assessments`:`Has an assessment: ${ODDS[h.judg[0].odds][0].toLowerCase()}`,3,["Write the report","write"]];
 if(asked){const s=plural(asked,"source")+" asked";
  if(back)return[`${s}, ${back===asked?asked>1?"all came back":"it came back":back+" came back"}`,2,["Work out the answer","think"]];
  if(h.refs.length)return[`${s}, ${plural(h.refs.length,"piece")} of evidence so far`,2,["Work out the answer","think"]];
  return out?[`${s}, ${late?"the answer is late":"no answer yet"}`,1,[late?"Chase it":"See the requests","collect"]]:[`${s}, nothing found`,1,["Ask another source","collect"]]}
 if(h.refs.length)return[`${plural(h.refs.length,"piece")} of evidence, no assessment yet`,2,["Work out the answer","think"]];
 if(plan)return[plan>1?`${plan} requests planned, none sent yet`:"1 request planned, not sent yet",0,["Send the request","collect"]];
 return["Nobody has been asked yet",0,["Ask a source","collect"]];
}
// Feedback that asks for more and is not a question yet. The ones waved away are remembered on this device only.
const leadSkip=(()=>{try{return new Set(JSON.parse(localStorage.getItem("canvasAtlasLeadSkip"))||[])}catch(e){return new Set}})();
const leadAsks=f=>/[?？]|\b(needs?|wants?|missing|find out|tell (me|us)|more (about|on|details?|info\w*))\b|জানতে|দরকার|লাগবে|চাই/i.test(f.text)||f.ok!=="yes"&&/\b(who|what|where|when|why|which|whether|how|unclear)\b|কোথায়|কখন|কত|কেন|কীভাবে|আরও|পরিষ্কার নয়/i.test(f.text);
const leadFeed=()=>cy().feed.filter(f=>!f.q&&f.text.trim()&&!leadSkip.has(f.id)&&leadAsks(f));
const leadAlone=x=>{const h=leadHas(x);return!x.who&&!h.tasks.length&&!h.refs.length&&!h.judg.length&&!h.papers.length};
function leadWait(){
 const l=leadOpen(),late=l.filter(x=>lateDue(x.due)),feed=leadFeed().length,alone=l.filter(leadAlone),n=new Set([...late,...alone]).size+feed;
 return{n,say:[late.length?late.length>1?`${late.length} questions are late`:"1 question is late":"",feed?plural(feed,"question")+" came from readers":"",alone.length?alone.length>1?`${alone.length} questions have nobody working on them`:"1 question has nobody working on it":""].filter(Boolean).slice(0,2).join(", ")};
}

// Page
const leadFact=(k,v)=>v?`<p class="lead-f"><span>${k}</span> <span dir="auto">${esc(v)}</span></p>`:"";
function leadCard(x,i,noWhy){
 const h=leadHas(x),[say,far,[btn,to]]=leadStand(x,h),on=leadSt.open===x.id,late=lateDue(x.due);
 return`<article class="dcard lead-q${on?" on":""}"><div class="lead-no"><b${i?"":' class="one"'}>${i+1}</b>${i?`<button class="ghost sq" data-act="leadUp" data-id="${x.id}" aria-label="Move up" data-tip="Move up">${icon("down")}</button>`:""}</div>
 <div class="lead-m"><button class="lead-t" data-act="leadOpen" data-id="${x.id}" aria-expanded="${on}"><span dir="auto">${esc(x.text)}</span>${icon("down")}</button>${x.why?`<p class="lead-why"><span>To decide</span> <span dir="auto">${esc(x.why)}</span></p>`:noWhy?`<button class="lnk lead-add" data-act="leadEdit" data-id="${x.id}" data-v="why">Say what it helps you decide</button>`:""}
 <div class="lead-s"><i aria-hidden="true">${[1,2,3,4,5].map(n=>`<u${n<=far?' class="on"':""}></u>`).join("")}</i><span>${say}</span>${x.due?`<span class="${late?"late":"mute"}">${late?"Was due ":"By "}${when(x.due)}</span>`:""}</div>
 ${on?`<div class="lead-d">${leadFact("Asked by",x.by)}${leadFact("Who finds out",x.who)}${h.judg.map(j=>leadFact("Assessment",j.text)).join("")}${leadFact("Notes",x.note)}${h.refs.length?`<div class="lead-ev"><h3>Evidence</h3>${h.refs.slice(0,6).map(r=>x.refs.includes(r)?refRow(r,"planUn",`data-id="${x.id}"`):leadRef(r)).join("")}${h.refs.length>6?`<p class="mute">${h.refs.length-6} more</p>`:""}</div>`:""}<footer>${to?`<button class="soft" data-act="leadAnswer" data-id="${x.id}">Write the answer</button>`:""}<button class="soft" data-act="leadEdit" data-id="${x.id}">Edit</button><button class="ghost" data-act="planRef" data-id="${x.id}">Add evidence</button><button class="ghost" data-act="leadBreak" data-id="${x.id}">Break into smaller questions</button></footer></div>`:""}</div>
 <button class="soft lead-go" data-act="${to?"leadGo":"leadAnswer"}" data-id="${x.id}" data-v="${to}">${btn}</button></article>`;
}
// Evidence that came in through a request is taken off at that desk, so it has no remove button here.
const leadRef=id=>{const p=postOf(id);return p?`<div class="ref"><button class="wrow" data-act="openPost" data-id="${id}">${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b>${trustTag(p)}</button></div>`:""};
function leadFeedBox(){
 const l=leadFeed();if(!l.length)return"";
 return`<section class="lead-new"><h3>Readers want to know more</h3>${l.slice(0,leadSt.ask).map(f=>`<div class="lead-r"><div><p dir="auto">${esc(f.text)}</p>${f.by?`<small dir="auto">${esc(f.by)}</small>`:""}</div><button class="soft" data-act="leadTake" data-id="${f.id}">Make it a question</button><button class="ghost sq" data-act="leadMore" data-id="${f.id}" aria-label="More options" aria-haspopup="menu">${icon("more")}</button></div>`).join("")}${l.length>leadSt.ask?`<button class="ghost" data-act="leadAskMore">Show more (${l.length-leadSt.ask} left)</button>`:""}</section>`;
}
function leadDraw(){
 const l=leadOpen(),done=db.plan.filter(x=>x.state==="done").reverse(),feed=leadFeedBox(),noWhy=l.find(x=>!x.why)?.id;
 if(!db.plan.length)return feed+deskEmpty("What do you need to know?","Write one question at a time. Everything else in the cycle starts from it. Not sure how to begin? Pick a word.",leadChips())+`<p class="lead-multi"><button class="ghost" data-act="leadMany">Add several</button><button class="solid" data-act="leadNew">Add question</button></p>`;
 return`${feed}<div class="cbar"><p class="mute">${l.length>1?"The most important question comes first.":""}</p><span></span><button class="ghost" data-act="leadMany">Add several</button><button class="solid" data-act="leadNew">Add question</button></div>
 ${l.length?`<div class="lead-l">${l.slice(0,leadSt.shown).map((x,i)=>leadCard(x,i,x.id===noWhy)).join("")}</div>${l.length>leadSt.shown?`<button class="ghost lead-more" data-act="leadShow">Show more (${l.length-leadSt.shown} left)</button>`:""}`:deskEmpty("Every question has an answer.","What do you need to know next?")}
 ${done.length?`<div class="tgs"><button class="tg" data-act="leadDone" aria-expanded="${leadSt.done}"><b>Answered</b><small>${plural(done.length,"question")}</small>${icon("down")}</button>${leadSt.done?`<div class="lead-a">${done.slice(0,leadSt.old||6).map(x=>{const on=leadSt.open===x.id;return`<article><button class="lead-t" data-act="leadOpen" data-id="${x.id}" aria-expanded="${on}"><span dir="auto">${esc(x.text)}</span>${icon("down")}</button>${x.note?`<p dir="auto">${esc(x.note)}</p>`:""}${on?`<div class="lead-d">${leadFact("To decide",x.why)}${leadFact("Asked by",x.by)}${leadFact("Who finds out",x.who)}${x.refs.length?`<div class="lead-ev"><h3>Evidence</h3>${x.refs.map(r=>refRow(r,"planUn",`data-id="${x.id}"`)).join("")}</div>`:""}<footer><button class="soft" data-act="planGo" data-id="${x.id}" data-v="doing">Open again</button><button class="soft" data-act="leadEdit" data-id="${x.id}">Edit</button><button class="ghost" data-act="planRef" data-id="${x.id}">Add evidence</button></footer></div>`:""}</article>`}).join("")}${done.length>(leadSt.old||6)?`<button class="ghost" data-act="leadOld">Show more (${done.length-(leadSt.old||6)} left)</button>`:""}</div>`:""}</div>`:""}`;
}

// Help with writing a good question
const LEAD_START=[["Who","Who is ","কে "],["What","What is ","কী "],["Where","Where is ","কোথায় "],["When","When will ","কখন "],["How many","How many ","কতগুলো "],["What next","What will happen next if ","এরপর কী হবে, যদি "]];
const leadChips=()=>`<div class="lead-chips" role="group" aria-label="Start with">${LEAD_START.map(([n],i)=>`<button type="button" class="soft" data-act="leadNew" data-start="${i}">${n}</button>`).join("")}</div>`;
const LEAD_ASK="who|whose|whom|what|where|when|why|which|how",LEAD_ASK_BN="কে|কার|কারা|কাকে|কী|কি|কোথায়|কখন|কবে|কত|কতজন|কতগুলো|কেন|কোন|কীভাবে|কিভাবে";
// At most one gentle remark: {say, parts?}. Parts are the smaller questions found inside.
function leadCheck(t){
 t=t.trim().replace(/\s+/g," ");if(t.length<12)return null;
 const up=s=>s.charAt(0).toUpperCase()+s.slice(1),marks=t.split(/[?？]+/).map(s=>s.trim()).filter(Boolean),two=marks.length>1&&/[?？].*[?？]/.test(t)?marks:t.replace(/[?？]$/,"").split(new RegExp(`,? (?:and|or) (?=(?:${LEAD_ASK}) )|,? (?:এবং|আর) (?=(?:${LEAD_ASK_BN}) )`,"i"));
 if(two.length>1)return{say:"This looks like more than one question. One at a time is easier to answer.",parts:two.map(s=>up(s.trim())+"?")};
 if(/\b(everything|anything|all about)\b|সবকিছু|সব কিছু/i.test(t))return{say:"This is very wide. What do you need to know first?"};
 if(t.length>160)return{say:"This is long. A short question gets a clear answer."};
 if(!/[?？]/.test(t)&&/[a-zঀ-৿]/i.test(t)&&!new RegExp(`\\b(${LEAD_ASK}|is|are|was|were|do|does|did|will|can|has|have)\\b|(^|\\s)(${LEAD_ASK_BN})(?=\\s|$)`,"i").test(t))return{say:"Try to start with who, what, where, when or how many."};
 return null;
}
const leadNames=()=>uniq([...db.plan.map(x=>x.by),...cy().readers.map(r=>r.name),...cy().sends.map(s=>s.to)]);
const leadPeople=()=>uniq([...db.plan.map(x=>x.who),...cy().tasks.map(t=>t.who)]);
const leadExtra=(v={})=>`<label>What will you decide with the answer?<input name="why" value="${esc(v.why||"")}" autocomplete="off" dir="auto" placeholder="Whether to search the warehouse"></label><div class="two"><label>Who asked<input name="by" value="${esc(v.by||"")}" list="leadby" autocomplete="off" dir="auto"></label><label>Needed by<input type="date" name="due" value="${esc(v.due||"")}"></label></div>${dlist("leadby",leadNames())}`;
// take: the feedback this question comes from.
function leadForm(id,pre={},take=0){
 const old=id?questOf(id):null;if(id&&!old)return;const x={text:"",why:"",by:"",who:"",due:"",state:"todo",note:"",top:false,...pre,...(old||{})};
 openDialog(`<h2>${id?"Edit question":"New question"}</h2><div class="lead-w"><label>What do you need to know?<textarea name="text" rows="2" dir="auto" placeholder="Who rents the warehouse?"${pre.focus?"":" autofocus"}>${esc(x.text)}</textarea></label><p class="err" hidden>Write the question.</p>${id||take?"":leadChips()}<p class="lead-hint" hidden><span></span> <button type="button" class="lnk" hidden>Make them separate</button></p></div>${leadExtra(x)}<details class="lead-x"${id&&(x.who||x.note||x.state!=="todo")&&!pre.focus?" open":""}><summary>More details</summary><div><label>Who finds out<input name="who" value="${esc(x.who)}" list="leadwho" autocomplete="off" dir="auto"></label>${dlist("leadwho",leadPeople())}${id?`<label>Where it stands<select name="state">${optsOf(STATE,x.state)}</select></label><label>Answer or notes<textarea name="note" rows="3" dir="auto">${esc(x.note)}</textarea></label>`:""}<label class="chk"><input type="checkbox" name="top"${x.top?" checked":""}>Most important</label></div></details>${FOOT(id?"Save changes":"Add question",id?'<button type="button" class="bad ghost del">Delete</button>':"")}`,d=>{
  if(!d.text.trim()){dlg.querySelector(".err").hidden=false;return false}
  const v={text:d.text.trim(),why:d.why.trim(),by:d.by.trim(),who:d.who.trim(),due:d.due,top:!!d.top,...(id?{state:d.state,note:d.note.trim()}:{})},nid=id||uid();
  change(()=>{if(id)Object.assign(questOf(id),v);else db.plan.push({id:nid,state:"todo",note:"",refs:[],...v});const f=take&&cy().feed.find(f=>f.id===take);if(f)f.q=nid});
  if(!id)toast("Question added",["Ask a source",()=>leadTo("collect",nid)])});
 const t=dlg.querySelector("[name=text]"),box=dlg.querySelector(".lead-hint"),split=box.querySelector("button"),look=()=>{const c=leadCheck(t.value);box.hidden=!c;if(c){box.firstElementChild.textContent=c.say;split.hidden=!c.parts||!!id;split.onclick=()=>{const g=n=>dlg.querySelector(`[name=${n}]`).value;leadManyForm({text:c.parts.join("\n"),why:g("why"),by:g("by"),due:g("due")},0,take)}}};
 // The remark waits until the person stops typing.
 let wait1;t.addEventListener("input",()=>{clearTimeout(wait1);wait1=setTimeout(look,500)});if(x.text)look();
 dlg.querySelectorAll("[data-start]").forEach(b=>{b.removeAttribute("data-act");b.onclick=()=>{const[,en,bn]=LEAD_START[+b.dataset.start],s=tx(en,bn);let r=t.value;for(const[,a,c]of LEAD_START)for(const w of[a,c])if(r.startsWith(w)){r=r.slice(w.length);break}t.value=s+r;t.focus();t.setSelectionRange(t.value.length,t.value.length);t.dispatchEvent(new Event("input",{bubbles:true}))}});
 if(pre.focus)dlg.querySelector(`[name=${pre.focus}]`)?.focus();else if(!id)t.setSelectionRange(t.value.length,t.value.length);
 const del=dlg.querySelector(".del");if(del)del.onclick=()=>{dlg.close();change(()=>db.plan=db.plan.filter(p=>p.id!==id));toast("Question deleted",["Undo",undo])};
}
// Several questions at once, or one big question in smaller parts.
function leadManyForm(pre={},from=0,take=0){
 const big=questOf(from),v=big?{why:big.why,by:big.by,due:big.due}:pre;
 openDialog(`<h2>${big?"Break into smaller questions":"Add several questions"}</h2>${big?`<p dir="auto">${esc(big.text)}</p>`:""}<label>One question on each line<textarea name="text" rows="5" dir="auto" autofocus placeholder="${big?"What do you need to know first to answer this?":"Who rents the warehouse?"}">${esc(pre.text||"")}</textarea></label><p class="err" hidden>Write at least one question.</p>${big?"":leadExtra(v)}${big?'<p>The big question stays on the list. The small ones go right under it.</p>':""}${FOOT("Add questions")}`,d=>{
  const has=new Set(db.plan.map(x=>fold(x.text))),l=[];for(const s of d.text.split("\n")){const t=s.replace(/^\s*(?:[-*•]|[\d০-৯]{1,2}[.)।])\s+/,"").trim(),k=fold(t);if(t&&!has.has(k)){has.add(k);l.push(t)}}
  if(!l.length){dlg.querySelector(".err").hidden=false;return false}
  const e=big?v:{why:d.why.trim(),by:d.by.trim(),due:d.due},add=l.map(text=>({id:uid(),text,who:"",state:"todo",note:"",refs:[],top:!!big?.top,...e}));
  change(()=>{const i=big?db.plan.findIndex(x=>x.id===from)+1:0;db.plan.splice(i||db.plan.length,0,...add);const f=take&&cy().feed.find(f=>f.id===take);if(f)f.q=add[0].id});leadSt.open=0;leadSt.shown=Math.max(leadSt.shown,Math.min(8,leadOpen().length));drawCase();toast(`${plural(add.length,"question")} added`,["Undo",undo])});
}
function leadAnswerForm(id){
 const x=questOf(id);if(!x)return;const j=leadHas(x).judg,from=!x.note&&j.length?j.map(j=>`${stop1(j.text).trim()} (${bangla2(ODDS[j.odds][0])})`).join("\n"):"";
 openDialog(`<h2>Write the answer</h2><p dir="auto">${esc(x.text)}</p><label>Answer<textarea name="note" rows="4" dir="auto" autofocus>${esc(x.note||from)}</textarea></label><p class="err" hidden>Write the answer.</p>${from?"<p>Filled in from the assessment. Change it if you need to.</p>":""}${FOOT("Save as answered")}`,d=>{
  if(!d.note.trim()){dlg.querySelector(".err").hidden=false;return false}change(()=>Object.assign(questOf(id),{note:d.note.trim(),state:"done"}));toast("Question answered",["Undo",undo])});
}
// Moves an open question one place up. The mark for most important goes along, so the order always holds.
function leadUp(id){
 const l=leadOpen(),i=l.findIndex(x=>x.id===id);if(i<1)return;
 change(()=>{const m=l[i],over=l[i-1];if(over.top)m.top=true;l.splice(i,1);l.splice(i-1,0,m);const at=db.plan.map((x,k)=>x.state!=="done"?k:-1).filter(k=>k>=0);at.forEach((k,n)=>db.plan[k]=l[n])});
 caseEl.querySelector(`.lead-no [data-id="${id}"]`)?.focus();
}
// The next desk opens with this question already filled in when nothing was started for it there.
const leadTo=(k,id)=>{goDesk(k);caseEl.scrollTop=0;if(k==="collect"&&!cy().tasks.some(t=>t.q===id))collectForm(0,{q:id,like:true});else if(k==="think"&&!cy().judg.some(j=>j.q===id))thinkForm(0,id)};
Object.assign(ACT,{
 leadNew(e){const s=LEAD_START[+e.dataset.start];leadForm(0,e.dataset.start&&s?{text:tx(s[1],s[2])}:{})},leadEdit:e=>leadForm(+e.dataset.id,e.dataset.v?{focus:e.dataset.v}:{}),leadAnswer:e=>leadAnswerForm(+e.dataset.id),leadMany:()=>leadManyForm(),leadBreak:e=>leadManyForm({},+e.dataset.id),
 leadOpen(e){const id=+e.dataset.id;leadSt.open=leadSt.open===id?0:id;drawCase();caseEl.querySelector(`.lead-t[data-id="${id}"]`)?.focus()},leadUp:e=>leadUp(+e.dataset.id),leadGo:e=>leadTo(e.dataset.v,+e.dataset.id),
 leadShow(){leadSt.shown+=5;drawCase()},leadAskMore(){leadSt.ask+=5;drawCase()},leadOld(){leadSt.old=(leadSt.old||6)+10;drawCase()},leadDone(){leadSt.done=!leadSt.done;drawCase()},
 leadTake(e){const id=+e.dataset.id,f=cy().feed.find(f=>f.id===id);if(f)leadForm(0,{text:f.text,by:f.by},id)},
 leadMore(e){const id=+e.dataset.id;under(e,[...(db.plan.length?[["Already on the list",()=>openDialog(`<h2>Which question is it?</h2><label>Question<select name="q">${db.plan.map(x=>`<option value="${x.id}">${esc(cut1(x.text,90))}</option>`).join("")}</select></label>${FOOT("Save")}`,d=>change(()=>{const f=cy().feed.find(f=>f.id===id);if(f)f.q=+d.q}))]]:[]),["Not a question",()=>{leadSkip.add(id);const keep=()=>{try{localStorage.setItem("canvasAtlasLeadSkip",JSON.stringify([...leadSkip].slice(-300)))}catch(x){}};keep();drawCase();toast("Hidden",["Undo",()=>{leadSkip.delete(id);keep();drawCase()}])}]])}
});
DESK.lead={waiting:leadWait,draw:leadDraw};
