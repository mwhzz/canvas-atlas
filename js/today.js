// What to do next, worked out the way an office does it: urgent things jump the queue, then dates, then the most important question.
// Every job names the real thing it is about and opens it. What other people owe us is kept apart.
let jobSt={all:false,wait:false};
const JOB_LATER="canvasAtlasLater";
const jobLater=()=>{try{const o=JSON.parse(localStorage.getItem(JOB_LATER))||{};for(const k in o)if(!(o[k]>isoToday()))delete o[k];return o}catch(e){return{}}},jobKey=k=>caseId+"/"+k;
const jobPut=(k,day)=>{const o=jobLater();day?o[jobKey(k)]=day:delete o[jobKey(k)];try{localStorage.setItem(JOB_LATER,JSON.stringify(o))}catch(e){}};
const jobIn=n=>{const d=new Date;d.setDate(d.getDate()+n);return d.toLocaleDateString("en-CA")};
// A close date lifts a job. A date that has passed lifts it most.
const jobDue=d=>{if(!d||dayNo(d)===null)return 0;const n=dayNo(d)-today();return n<0?30:n<3?20:n<8?8:0};
function cycleJobs(){
 const c=cy(),l=[],open=db.plan.filter(x=>x.state!=="done"),busy=new Set;
 // q is the question a job belongs to. Its importance and its date count for the job too.
 const add=(key,desk,base,title,why,btn,run,o={})=>{const q=questOf(o.q);if(q)busy.add(q.id);const due=[o.due,q?.state!=="done"&&q?.due].filter(Boolean).sort()[0]||"";l.push({key,desk,title,why,btn,run,due,who:o.who||"",own:!!o.own,score:base+(q?.top?15:0)+jobDue(due)})};
 const paper=p=>{writeSt.id=p.id;goDesk("write");caseEl.scrollTop=0},pq=p=>p.q.find(i=>questOf(i)?.top)||p.q[0]||0,say=x=>x.text||SRC_KINDS[x.kind],atDesk=(k,fn)=>()=>{goDesk(k);caseEl.scrollTop=0;fn?.()};

 const share=new Set(actToShare().map(p=>p.id));
 for(const p of c.papers){const o={q:pq(p)},hot=p.kind==="flash";
  if(share.has(p.id))add("p"+p.id,"act",hot?100:75,actName(p),c.sends.some(s=>s.p===p.id&&actGone(s))?"The report is ready, but some readers do not have it.":"The report is ready, but nobody has it.","Share it",()=>{cs.paper=p.id;goDesk("act");caseEl.scrollTop=0},o);
  else if(p.state==="check")add("p"+p.id,"write",hot?95:65,actName(p),"The report waits for a second pair of eyes.","Check it",()=>paper(p),{...o,who:p.checker});
  else if(p.state==="draft")add("p"+p.id,"write",hot?90:p.back?72:50,actName(p),p.back?"The checker sent this report back.":"The report is not finished.",p.back?"Fix it":"Finish it",()=>paper(p),{...o,who:p.by})}
 const g=guardTrouble();
 if(g.send)add("gs","guard",100,"Someone may have a report that is not meant for them","","Check who got it",atDesk("guard"),{own:1});
 for(const a of actLive())if(a.state==="todo"||lateDue(a.due))add("a"+a.id,"act",lateDue(a.due)?50:40,a.text||"Action",a.state==="todo"?"The action has not started.":"The action is not finished.","Update it",atDesk("act",()=>actForm(a.id)),{due:a.due,who:a.who});
 for(const f of leadFeed())add("f"+f.id,"lead",60,f.text,"A reader still needs to know this.","Make it a question",atDesk("lead",()=>leadForm(0,{text:f.text,by:f.by},f.id)),{who:""});
 // One job for each question: the furthest one along that a person can do now.
 const rows=new Map(thinkState().rows.map(r=>[r.q.id,r])),left=new Set(writeLeft().map(j=>j.q));
 for(const t of c.tasks)if(collectLate(t)&&t.state==="out")add("t"+t.id,"collect",45,say(t),"The answer has not come.","Chase it",atDesk("collect"),{q:t.q,due:t.due,who:t.who});
 for(const q of db.plan){const r=rows.get(q.id),ts=c.tasks.filter(t=>t.q===q.id),o={q:q.id},k="q"+q.id;
  if(r?.fresh){add(k+"n","think",r.news.signs.length?85:58,q.text,r.news.signs.length?"A warning sign was seen after the last judgement.":"New evidence came in after the last judgement.","Look at it again",atDesk("think",()=>thinkForm(r.j.id)),o);continue}
  if(q.state==="done")continue;
  const sent=c.papers.some(p=>(p.q.includes(q.id)||r?.j&&p.judg.includes(r.j.id))&&c.sends.some(s=>s.p===p.id&&actGone(s))),plan=ts.find(t=>t.state==="plan");
  if(sent)add(k+"c","lead",42,q.text,"The report was shared, but the question is still open.","Write the answer",atDesk("lead",()=>leadAnswerForm(q.id)),o);
  else if(left.has(q.id))add(k+"w","write",52,q.text,"There is a judgement, but no report yet.","Write the draft",()=>writeStart("assess",[q.id]),o);
  else if(r?.rank===1)add(k+"j","think",55,q.text,"The evidence is ready to be weighed.","Work out the answer",()=>leadTo("think",q.id),o);
  if(plan)add("t"+plan.id,"collect",45,say(plan),"The request is written, but not sent.","Send the request",()=>{collectView.v="";collectView.q=q.id;goDesk("collect");caseEl.scrollTop=0},{...o,due:plan.due,who:plan.who});
  else if(!ts.length&&!r?.ev.length&&!r?.j&&!c.papers.some(p=>p.q.includes(q.id)))add(k+"a","collect",40,q.text,"Nobody has been asked yet.","Ask a source",()=>leadTo("collect",q.id),{...o,who:q.who});
  else if(ts.length&&ts.every(t=>t.state==="none")&&!r?.ev.length)add(k+"e","collect",44,q.text,"Nobody found anything.","Ask another source",atDesk("collect",()=>collectForm(0,{q:q.id,like:true})),o)}
 for(const t of c.tasks)if(t.state==="plan"&&!questOf(t.q))add("t"+t.id,"collect",35,say(t),"The request is written, but not sent.","Send the request",atDesk("collect"),{due:t.due,who:t.who});
 for(const q of open)if(lateDue(q.due)&&!busy.has(q.id)&&!c.tasks.some(t=>t.q===q.id&&t.state==="out"))add("q"+q.id+"l","lead",45,q.text,"The question is still open.","Open the question",atDesk("lead",()=>{leadSt.open=q.id;drawCase()}),{q:q.id});
 const news=sortLeft();if(news.length){const asked=new Set(collectFresh());add("s","sort",asked.size?48:30,plural(news.length,"new item")+" to go through",asked.size?"Some of them came back from a request.":"Until then, the other desks may miss something.","Start",atDesk("sort"),{own:1})}
 if(g.lock)add("gl","guard",35,"Names are hidden, but there is no password lock","","Open Protection",atDesk("guard"),{own:1});
 if(g.late)add("gc","guard",20,"Safety checks are late","","Open Protection",atDesk("guard"),{own:1});
 const off=jobLater();l.sort((a,b)=>b.score-a.score||(a.due||"9").localeCompare(b.due||"9"));
 return{now:l.filter(j=>!off[jobKey(j.key)]),later:l.filter(j=>off[jobKey(j.key)]).map(j=>({...j,till:off[jobKey(j.key)]}))};
}
// The numbers on the ring count the same jobs. Processing shows how many items are left.
const jobCount=now=>Object.fromEntries(Object.keys(DESK_INFO).map(k=>{const n=now.filter(j=>j.desk===k).length;return[k,{n:n&&k==="sort"?sortLeft().length:n}]}));
// What we are waiting for from somebody else.
function cycleOwed(){
 const c=cy(),l=[];
 for(const t of c.tasks)if(t.state==="out"&&!collectLate(t))l.push({who:t.who,text:t.text||SRC_KINDS[t.kind],due:t.due,desk:"collect"});
 for(const a of c.acts)if(a.state==="doing"&&!lateDue(a.due))l.push({who:a.who,text:a.text,due:a.due,desk:"act"});
 for(const s of c.sends){const p=actPaper(s.p);if(p&&actGone(s)&&!actAnswered(s)&&!c.acts.some(a=>a.p===p.id))l.push({who:s.to,text:actName(p),due:"",desk:"act",read:true})}
 return l.sort((a,b)=>(a.due||"9").localeCompare(b.due||"9"));
}
const jobText=j=>j.own?`<span>${j.title}</span>`:`<span dir="auto">${esc(j.title)}</span>`;
const jobWhen=j=>j.due?`<span${lateDue(j.due)?' class="late"':""}>${lateDue(j.due)?"Was due ":"By "}${when(j.due)}</span>`:"",jobWho=j=>j.who?`<span dir="auto">${esc(j.who)}</span>`:"";
const jobMeta=j=>[`<span>${DESK_INFO[j.desk].n}</span>`,jobWho(j),jobWhen(j)].filter(Boolean).join("<i></i>");
function jobsHTML({now,later}=cycleJobs(),owed=cycleOwed()){
 const[a,...rest]=now,show=jobSt.all?rest:rest.slice(0,2),note=[...cy().hand].reverse().find(h=>!h.seen&&h.note);
 const hand=note?`<section class="jobnote"><small><span>Note from the last shift</span>${note.from?`<i></i><span dir="auto">${esc(note.from)}</span>`:""}</small><p class="pre" dir="auto">${esc(note.note)}</p><button class="ghost" data-act="handSeen" data-id="${note.id}">Got it</button></section>`:"";
 const none=!db.plan.length?`<small>Next</small><h2>Direction</h2><p>${DESK_INFO.lead.d}</p><div class="jobgo"><button class="solid" data-act="desk" data-v="lead">Open Direction</button></div>`:`<h2>${owed.length?"Nothing for you right now.":"Nothing is waiting."}</h2><p>${owed.length?"The next step is with other people.":db.plan.some(x=>x.state!=="done")?"No job is open. Some questions still need an answer.":"Every question is answered."}</p><div class="jobgo"><button class="soft" data-act="desk" data-v="lead">Ask something new</button></div>`;
 return`${hand}${a?`<small>Do this first</small><h2 class="jobt">${jobText(a)}</h2><p class="jobm">${jobMeta(a)}</p>${a.why?`<p>${a.why}</p>`:""}<div class="jobgo"><button class="solid" data-act="jobDo" data-v="${a.key}">${a.btn}</button><button class="ghost" data-act="jobLater" data-v="${a.key}" aria-haspopup="menu">Not now</button></div>`:none}
 ${show.length?`<div class="jobs"><small>After that</small>${show.map(j=>`<button data-act="jobDo" data-v="${j.key}"><b>${jobText(j)}</b><small>${j.why?`<span>${j.why}</span>`:jobMeta(j)}${j.why&&j.due?`<i></i>${jobWhen(j)}`:""}</small></button>`).join("")}${rest.length>2?`<button class="ghost jobmore" data-act="jobAll">${jobSt.all?"Show less":`Show ${rest.length-2} more`}</button>`:""}</div>`:""}
 <div class="jobend">${owed.length||later.length?`<button class="ghost" data-act="jobWait" aria-expanded="${jobSt.wait}">${icon("clock")}${[owed.length&&`<span>Waiting for others: ${owed.length}</span>`,later.length&&`<span>Put off: ${later.length}</span>`].filter(Boolean).join("<i></i>")}</button>`:""}${db.plan.length?`<button class="ghost" data-act="handOver">Hand over</button>`:""}</div>
 ${jobSt.wait&&(owed.length||later.length)?`<div class="jobs jobowed">${owed.slice(0,8).map(o=>`<button data-act="desk" data-v="${o.desk}"><b dir="auto">${esc(o.text)}</b><small>${o.who?`<span dir="auto">${esc(o.who)}</span><i></i>`:""}${o.read?"<span>No word back yet</span>":jobWhen(o)||`<span>${DESK_INFO[o.desk].n}</span>`}</small></button>`).join("")}${owed.length>8?`<p class="mute">${owed.length-8} more</p>`:""}${later.map(j=>`<button data-act="jobBack" data-v="${j.key}"><b>${jobText(j)}</b><small><span>Put off until ${when(j.till)}</span><i></i><span>Bring back</span></small></button>`).join("")}</div>`:""}`;
}

// The end of a shift. The app writes down where things stand, and the person adds what only they know.
const handLine=(t,...x)=>"- "+[t,...x.filter(Boolean)].join(" · ");
function handText(){
 const{now}=cycleJobs(),c=cy(),day=jobIn(-1),bn=writeTx,due=d=>d?bn((lateDue(d)?"Was due ":"By ")+when(d)):"",own=j=>j.own?bn(j.title):j.title;
 const part=(h,l)=>l.length?h+"\n"+l.join("\n"):"",fresh=[...c.judg.filter(j=>j.date>=day).map(j=>handLine(j.text,bn("Judgement"))),...c.papers.filter(p=>p.date>=day&&p.state==="ready").map(p=>handLine(actName(p),bn("Report"))),...db.posts.filter(p=>p.saved>Date.now()-864e5).slice(-6).map(p=>handLine(caseLabel(p),bn("New item")))].slice(0,10);
 return writeHide([db.name,part(tx("Do first","আগে যা করতে হবে"),now.slice(0,6).map(j=>handLine(own(j),bn(j.why),j.who,due(j.due)))),part(tx("Waiting for others","অন্যদের কাছে যা আটকে আছে"),cycleOwed().slice(0,8).map(o=>handLine(o.text,o.who,due(o.due)))),part(tx("New in the last day","গত এক দিনে যা নতুন"),fresh)].filter(Boolean).join("\n\n"));
}
function handForm(){
 const text=handText(),old=cy().hand.at(-1),names=uniq(cy().hand.flatMap(h=>[h.from,h.to]).filter(Boolean));
 openDialog(`<h2>Hand over</h2><p>For the next person at this work. The list below is written from what is saved now.</p><textarea class="handt" rows="9" readonly dir="auto" aria-label="Where things stand">${esc(text)}</textarea><label>What should they know that is not on the list?<textarea name="note" rows="3" dir="auto" autofocus></textarea></label><div class="two"><label>From<input name="from" value="${esc(old?.to||"")}" list="handNames" autocomplete="off" dir="auto"></label><label>To<input name="to" list="handNames" autocomplete="off" dir="auto"></label></div>${dlist("handNames",names)}<footer><button type="button" class="soft" data-close>Cancel</button><button type="button" class="soft handc">Copy as text</button><button class="solid">Hand over</button></footer>`,d=>{
  change(()=>{cy().hand.forEach(h=>h.seen=true);cy().hand.push({id:uid(),...actNow(),from:d.from.trim(),to:d.to.trim(),note:d.note.trim(),seen:false})});toast(d.note.trim()?"Handed over. Your note is on the first page.":"Handed over",["Undo",undo])},"form-dlg");
 dlg.querySelector(".handc").onclick=()=>{const n=dlg.querySelector("[name=note]").value.trim();copy(text+(n?"\n\n"+tx("Note","নোট")+"\n"+writeHide(n):""))};
}
Object.assign(ACT,{
 jobDo(e){cycleJobs().now.find(j=>j.key===e.dataset.v)?.run()},jobAll(){jobSt.all=!jobSt.all;drawCase()},jobWait(){jobSt.wait=!jobSt.wait;drawCase()},jobBack(e){jobPut(e.dataset.v);drawCase()},
 jobLater(e){const k=e.dataset.v,put=n=>()=>{jobPut(k,jobIn(n));drawCase();toast("Put off",["Undo",()=>{jobPut(k);drawCase()}])};under(e,[["Until tomorrow",put(1)],["For 3 days",put(3)],["For a week",put(7)]])},
 handOver:handForm,handSeen(e){const h=cy().hand.find(h=>h.id===+e.dataset.id);if(h)change(()=>h.seen=true)}
});
