// Share and act: who gets which report, what was done because of it, and whether it answered the question.
// The app never sends anything. It prepares the message, and the person sends it.
const ACT_HOW=["Email","Message","By hand","Meeting","Phone call","Printed copy"],ACT_STATE={todo:"To do",doing:"Under way",done:"Finished",stop:"Stopped"},ACT_OK={yes:"Yes, answered",part:"Partly",no:"No"},ACT_QUIET=3;
let actV={more:{},open:{}};
const actPaper=id=>cy().papers.find(p=>p.id===+id),actName=p=>p.title||cut1(p.lead||p.body,70)||PAPERS[p.kind],actRank=k=>Object.keys(LEVELS).indexOf(k),actSame=(a,b)=>fold(a.trim())===fold(b.trim());
const actGone=s=>s.state!=="wait",actDays=s=>{const n=dayNo(s.date);return n===null?0:today()-n},actNow=()=>({date:isoToday(),time:new Date().toTimeString().slice(0,5)});
// Ready reports that nobody has, or that still have a chosen reader without a copy. The one just handed over comes first, then urgent warnings.
const actToShare=()=>cy().papers.filter(p=>p.state==="ready"&&(!cy().sends.some(s=>s.p===p.id)||cy().sends.some(s=>s.p===p.id&&!actGone(s)))).sort((a,b)=>(b.id===cs.paper)-(a.id===cs.paper)||(b.kind==="flash")-(a.kind==="flash")||(a.date||"9").localeCompare(b.date||"9"));
const actLive=()=>cy().acts.filter(a=>a.state==="todo"||a.state==="doing").sort((a,b)=>(a.due||"9").localeCompare(b.due||"9"));
const actAnswered=s=>cy().feed.some(f=>f.p===s.p&&actSame(f.by,s.to));
const actQuiet=()=>cy().papers.filter(p=>!cy().feed.some(f=>f.p===p.id)&&!cy().acts.some(a=>a.p===p.id)&&cy().sends.some(s=>s.p===p.id&&actGone(s)&&actDays(s)>ACT_QUIET));
// Why this person should perhaps not get this report. Empty when all is well.
function actWarn(p,name){
 if(!p||p.level==="open")return"";const all=cy().readers,by=k=>all.filter(r=>r[k]&&actSame(r[k],name)),n=by("name"),l=n.length?n:by("role");if(!l.length)return all.length||p.level==="close"?"Not on the reader list":"";
 return actRank(p.level)>Math.min(...l.map(r=>actRank(r.level)))?"This report is above their level":"";
}
// Names that Protection hides stay hidden in anything copied out of the app.
function actHide(t){
 if(typeof writeHide==="function")return writeHide(t);
 for(const m of cy().masks){const n=profOf(m.id)?.name;if(n)t=t.replace(new RegExp("(?<![\\p{L}\\p{N}])"+n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?!\\p{Script=Latin})","giu"),()=>m.name)}return t;
}
function actText(p,s){
 const part=(h,t)=>t.trim()?`${h}\n${t.trim()}`:"";
 return[tx("Hello ","প্রিয় ")+s.to+",",actHide([p.title,part(tx("Main point:","মূল কথা:"),p.lead),part(tx("What we suggest next:","এরপর যা করা যায়:"),p.next),part(tx("What we do not know yet:","যা এখনো জানা যায়নি:"),p.gaps)].filter(Boolean).join("\n\n")),tx("Did this answer your question? Please tell me what is still missing.","এতে কি আপনার প্রশ্নের উত্তর পেয়েছেন? কী বাকি আছে জানাবেন।"),p.level==="open"?"":tx("Please do not pass this on.","অনুগ্রহ করে এটি অন্য কাউকে দেবেন না।"),p.by].filter(Boolean).join("\n\n");
}
const actNudge=(p,s)=>tx(`Hello ${s.to},\n\nDid you have time to read "${actHide(actName(p))}"? Did it answer your question, and what is still missing?`,`প্রিয় ${s.to},\n\n"${actHide(actName(p))}" কি পড়ার সময় পেয়েছেন? এতে কি আপনার প্রশ্নের উত্তর আছে, আর কী বাকি?`);
const actHow=h=>h?`<span${ACT_HOW.includes(h)?"":' dir="auto"'}>${esc(h)}</span>`:"";
const actAgo=s=>{const r=s.state==="read";if(dayNo(s.date)===null)return r?"Read":"Sent";return actDays(s)<1?r?"Read, sent today":"Sent today":(r?"Read, sent ":"Sent ")+when(s.date,"ago")};
const actCap=(k,l,n=5)=>actV.more[k]?l:l.slice(0,n),actMore=(k,l,n=5)=>l.length>n&&!actV.more[k]?`<button class="ghost act-more" data-act="actMore" data-v="${k}">Show ${l.length-n} more</button>`:"";
const actFold=(k,label,n,body)=>`<button class="ghost act-fold" data-act="actFold" data-v="${k}" aria-expanded="${!!actV.open[k]}">${icon("down")}<span>${label}</span><small>${n}</small></button>${actV.open[k]?`<div class="act-old">${body()}</div>`:""}`;
const actPart=(h,p,body,btn="")=>`<section class="act-part"><header><div><h3>${h}</h3>${p?`<p>${p}</p>`:""}</div>${btn}</header>${body}</section>`;

function actDraw(){
 const c=cy(),share=actToShare(),live=actLive(),old=c.acts.filter(a=>!live.includes(a)).reverse(),sent=c.sends.filter(s=>actGone(s)&&actPaper(s.p)),late=live.find(a=>lateDue(a.due)),again=c.papers.filter(p=>p.state==="ready"&&!share.includes(p)&&c.sends.some(s=>s.p===p.id));
 if(!share.length&&!sent.length&&!c.acts.length&&!c.feed.length){const n=c.papers.length;return deskEmpty("Nothing is ready to share yet.",n?"Mark a report as ready, and it appears here with the people who should get it.":"Write a report first. When it is ready, it appears here with the people who should get it.",'<button class="solid" data-act="desk" data-v="write">Open Report</button>')}
 const open=c.feed.filter(f=>f.ok!=="yes"&&!questOf(f.q)).reverse(),closed=c.feed.filter(f=>!open.includes(f)).reverse();
 // One main button: the first thing in the order of work.
 const main=share.length?"share":late?"late":open.length?"open":"",btn=on=>on?"solid":"soft";
 const p1=share.length?actPart("To share","",actCap("share",share).map((p,i)=>{
  const l=c.sends.filter(s=>s.p===p.id&&!actGone(s)),got=c.sends.filter(s=>s.p===p.id&&actGone(s)).length;
  return`<article class="dcard act-card"><p class="act-kind"><span${p.kind==="flash"?' class="late"':""}>${PAPERS[p.kind]}</span><span class="act-lv">${icon(p.level==="open"?"share":"lock")}${LEVELS[p.level]}</span></p><h4 dir="auto">${esc(actName(p))}</h4>${p.lead&&p.title?`<p class="act-lead" dir="auto">${esc(p.lead)}</p>`:""}${l.length?`<div class="act-rows">${actCap("p"+p.id,l).map(s=>{const w=actWarn(p,s.to);return`<div class="act-row"><div class="act-who"><b dir="auto">${esc(s.to)}</b><small>${actHow(s.how)}</small>${w?`<small class="late">${w}</small>`:""}</div><div class="act-do">${/^(Email|Message)$/.test(s.how)?`<button class="ghost" data-act="actCopy" data-id="${s.id}">Copy message</button>`:""}<button class="${l.length===1?btn(!i):"soft"}" data-act="actSent" data-id="${s.id}">Mark as sent</button><button class="ghost sq" data-act="actDrop" data-id="${s.id}" aria-label="Remove">${icon("close")}</button></div></div>`}).join("")}${actMore("p"+p.id,l)}</div>`:""}<footer>${l.length>1?`<button class="${btn(!i)}" data-act="actAll" data-id="${p.id}">Mark all as sent</button>`:""}<button class="${l.length?"ghost":btn(!i)}" data-act="actSend" data-id="${p.id}">${l.length||got?"Add a reader":"Choose readers"}</button></footer></article>`}).join("")+actMore("share",share)):"";
 // What the report itself suggested, offered once while it is fresh.
 const hint=c.papers.find(p=>p.next.trim()&&!c.acts.some(a=>a.p===p.id)&&sent.some(s=>s.p===p.id&&actDays(s)<15));
 const p2=sent.length||c.acts.length?actPart("Actions",live.length||hint?"":"What was decided or done because of a report? Write it here, with a name and a date.",`${live.length?`<div class="dcard act-rows">${actCap("acts",live).map(a=>{const l=lateDue(a.due),meta=[a.who?`<span dir="auto">${esc(a.who)}</span>`:"",a.due?`<span${l?' class="late"':""}>${l?"Was due":"By"} ${when(a.due)}</span>`:"",a.state==="doing"?"<span>Under way</span>":""].join("");return`<div class="act-row"><div class="act-who"><button class="pt" data-act="actEdit" data-id="${a.id}" dir="auto">${esc(a.text)}</button>${meta?`<small>${meta}</small>`:""}</div><div class="act-do">${a.state==="todo"?`<button class="ghost" data-act="actStart" data-id="${a.id}">Start</button>`:""}<button class="${btn(main==="late"&&a===late)}" data-act="actEnd" data-id="${a.id}">Finish</button></div></div>`}).join("")}${actMore("acts",live)}</div>`:""}${hint?`<div class="act-hint"><div class="act-who"><small>The report suggests</small><b dir="auto">${esc(cut1(hint.next,180))}</b></div><button class="soft" data-act="actHint" data-id="${hint.id}">Add as action</button></div>`:""}${old.length?actFold("acts","Finished actions",old.length,()=>actCap("old",old).map(a=>`<div class="act-row"><div class="act-who"><button class="pt" data-act="actEdit" data-id="${a.id}" dir="auto">${esc(a.text)}</button>${a.result?`<p dir="auto">${esc(a.result)}</p>`:""}<small>${a.state==="stop"?"<span>Stopped</span>":""}${a.who?`<span dir="auto">${esc(a.who)}</span>`:""}</small></div></div>`).join("")+actMore("old",old)):""}`,'<button class="soft" data-act="actNew">Add action</button>'):"";
 const wait=c.papers.map(p=>[p,sent.filter(s=>s.p===p.id&&!actAnswered(s))]).filter(x=>x[1].length).sort((a,b)=>Math.max(...b[1].map(actDays))-Math.max(...a[1].map(actDays))),yes=c.feed.filter(f=>f.ok==="yes").length;
 const said=f=>`<div class="act-who"><b dir="auto">${esc(f.by||"?")}</b><small><span>${{yes:"Answered",part:"Partly answered",no:"Not answered"}[f.ok]}</span></small>${f.text?`<p dir="auto">${esc(f.text)}</p>`:""}</div>`;
 const p3=sent.length||c.feed.length?actPart("What readers said",wait.length?"Did the report answer the question? Ask each reader.":"",`${open.length?`<div class="dcard act-rows">${actCap("open",open).map((f,i)=>`<div class="act-row">${said(f)}<div class="act-do"><button class="ghost" data-act="actFeed" data-id="${f.id}">Edit</button>${f.text?`<button class="${btn(main==="open"&&!i)}" data-act="actAsk" data-id="${f.id}">Make it the next question</button>`:`<button class="${btn(main==="open"&&!i)}" data-act="actFeed" data-id="${f.id}">Write what is missing</button>`}</div></div>`).join("")}${actMore("open",open)}</div>`:""}${actCap("wait",wait,3).map(([p,l])=>{const q=p.q.map(questName).filter(Boolean);return`<article class="dcard act-card"><h4 dir="auto">${esc(actName(p))}</h4>${q.length?`<p class="act-lead" dir="auto">${q.slice(0,2).map(esc).join("<br>")}</p>`:""}<div class="act-rows">${actCap("w"+p.id,l).map(s=>`<div class="act-row"><div class="act-who"><b dir="auto">${esc(s.to)}</b><small>${actHow(s.how)}<span>${actAgo(s)}</span></small></div><div class="act-do">${s.state==="sent"?`<button class="ghost" data-act="actRead" data-id="${s.id}">Mark as read</button>`:""}${actDays(s)>ACT_QUIET?`<button class="ghost" data-act="actNudge" data-id="${s.id}">Copy a reminder</button>`:""}<div class="seg act-seg" role="group" aria-label="Did it answer the question?">${Object.entries(ACT_OK).map(([k,n])=>`<button data-act="actSaid" data-id="${s.id}" data-v="${k}">${n}</button>`).join("")}</div></div></div>`).join("")}${actMore("w"+p.id,l)}</div></article>`}).join("")}${actMore("wait",wait,3)}${closed.length?actFold("feed","Earlier answers",closed.length,()=>actCap("closed",closed).map(f=>{const p=actPaper(f.p);return`<div class="act-row">${said(f)}<div class="act-do">${f.ok!=="yes"?'<button class="ghost" data-act="desk" data-v="lead">Now a question</button>':""}<button class="ghost" data-act="actFeed" data-id="${f.id}">Edit</button></div>${p?`<small class="act-of" dir="auto">${esc(actName(p))}</small>`:""}</div>`}).join("")+actMore("closed",closed)):""}${c.feed.length>=3?`<p class="mute act-help">Did it help? ${yes} of ${c.feed.length} answers say yes.</p>`:""}`,'<button class="ghost" data-act="actFeedNew">Add an answer</button>'):"";
 return p1+p2+p3+(again.length?`<p class="act-again"><button class="ghost" data-act="actAgain">${icon("share")}Share an earlier report with someone else</button></p>`:"");
}

// Who should get it. People who got the last report of this kind are already ticked, if they may read this one.
function actSendForm(id){
 const c=cy(),l=c.papers.filter(p=>p.state==="ready"),many=!id;let p=actPaper(id)||l.at(-1);if(!p)return;
 const how=c.sends.at(-1)?.how,box=()=>{
  const has1=n=>c.sends.some(s=>s.p===p.id&&actSame(s.to,n)),prev=c.papers.filter(x=>x!==p&&x.kind===p.kind&&c.sends.some(s=>s.p===x.id)).at(-1),fresh=!c.sends.some(s=>s.p===p.id),r=c.readers.filter(r=>r.name&&!has1(r.name));
  return r.map(r=>{const w=actWarn(p,r.name);return`<label class="wrow act-pick"><input type="checkbox" name="r${r.id}" value="${esc(r.name)}"${!w&&fresh&&prev&&c.sends.some(s=>s.p===prev.id&&actSame(s.to,r.name))?" checked":""}><span class="act-who"><b dir="auto">${esc(r.name)}</b>${r.role?`<small dir="auto">${esc(r.role)}</small>`:""}${w?`<small class="late">${w}</small>`:""}</span></label>`}).join("")};
 openDialog(`<h2>Who should get it?</h2>${many&&l.length>1?`<label>Report<select name="p" dir="auto">${l.map(x=>`<option value="${x.id}"${x===p?" selected":""}>${esc(cut1(actName(x),80))}</option>`).join("")}</select></label>`:`<p dir="auto">${esc(actName(p))}</p>`}<div class="alist act-list">${box()}</div><label>${c.readers.length?"Someone else":"Name"}<input name="other" autocomplete="off" dir="auto"${c.readers.length?"":" autofocus"}><small>For more than one, put a comma between names.</small></label><label>How<select name="how">${uniq([...ACT_HOW,how].filter(Boolean)).map(h=>`<option value="${esc(h)}"${h===(how||"Email")?" selected":""}>${esc(h)}</option>`).join("")}</select></label><div class="act-stop" role="status" hidden><b>Check before you share</b><span></span><ul dir="auto"></ul></div><p class="err" hidden>Choose at least one reader.</p>${FOOT("Add readers")}`,d=>{
  const names=pick();if(!names.length){dlg.querySelector(".err").hidden=false;return false}
  const h=d.how.trim();change(()=>names.forEach(to=>cy().sends.push({id:uid(),p:p.id,to,how:h,state:"wait",date:"",time:""})));
 });
 const list=dlg.querySelector(".act-list"),pick=()=>{const o=[];[...[...list.querySelectorAll("input:checked")].map(i=>i.value),...dlg.querySelector("[name=other]").value.split(/[,،\n]/)].map(x=>x.trim()).filter(Boolean).forEach(n=>{if(!o.some(x=>actSame(x,n))&&!c.sends.some(s=>s.p===p.id&&actSame(s.to,n)))o.push(n)});return o};
 const look=()=>{const bad=pick().filter(n=>actWarn(p,n)),s=dlg.querySelector(".act-stop");s.hidden=!bad.length;s.querySelector("span").textContent=p.level==="close"?"This report is only for named people. These readers are not cleared for it:":"This report is only for our team. These readers are not cleared for it:";s.querySelector("ul").innerHTML=bad.map(n=>`<li>${esc(n)}</li>`).join("");dlg.querySelector("footer .solid").textContent=bad.length?"Add anyway":"Add readers"};
 dlg.querySelector("form").addEventListener("input",e=>{if(e.target.name==="p"){p=actPaper(e.target.value);list.innerHTML=box()}look()});look();
}
const actPaperPick=(l,v)=>l.length?`<label>Because of this report<select name="p" dir="auto"><option value="0">${tx("No report","কোনো রিপোর্ট নয়")}</option>${l.map(p=>`<option value="${p.id}"${p.id===+v?" selected":""}>${esc(cut1(actName(p),80))}</option>`).join("")}</select></label>`:"";
const actShared=()=>cy().papers.filter(p=>cy().sends.some(s=>s.p===p.id&&actGone(s)));
const actPeople=()=>uniq([...cy().readers.map(r=>r.name),...cy().acts.map(a=>a.who),...cy().sends.map(s=>s.to),...db.plan.map(x=>x.who||"")].filter(Boolean));
function actForm(id,state,pre={}){
 const last1=cy().sends.filter(actGone).at(-1)?.p||0,x=cy().acts.find(a=>a.id===id)||{p:last1,text:"",who:"",due:"",state:"todo",result:"",...pre},st=state||x.state,l=cy().papers.filter(p=>p.id===x.p||actShared().includes(p));
 openDialog(`<h2>${state==="done"?"Finish action":id?"Edit action":"New action"}</h2>${state==="done"?`<p dir="auto">${esc(x.text)}</p>`:`<label>What was decided or done?<textarea name="text" rows="2" dir="auto"${id?"":" autofocus"}>${esc(x.text)}</textarea></label><p class="err" hidden>Write the action.</p><div class="two"><label>Who does it<input name="who" value="${esc(x.who)}" list="actw" autocomplete="off" dir="auto"></label><label>By<input type="date" name="due" value="${esc(x.due)}"></label></div>${dlist("actw",actPeople())}${actPaperPick(l,x.p)}<label>Where it stands<select name="state">${optsOf(ACT_STATE,st)}</select></label>`}<label class="act-res"${/done|stop/.test(st)?"":" hidden"}>What came of it?<textarea name="result" rows="3" dir="auto"${state==="done"?" autofocus":""}>${esc(x.result)}</textarea></label>${FOOT(state==="done"?"Finish":id?"Save changes":"Add action",id&&state!=="done"?'<button type="button" class="bad ghost del">Delete</button>':"")}`,d=>{
  if(state==="done")return void change(()=>Object.assign(cy().acts.find(a=>a.id===id),{state:"done",result:d.result.trim()}));
  if(!d.text.trim()){dlg.querySelector(".err").hidden=false;return false}
  const v={p:d.p===undefined?x.p:+d.p,text:d.text.trim(),who:d.who.trim(),due:d.due,state:d.state,result:d.result.trim()};change(()=>{id?Object.assign(cy().acts.find(a=>a.id===id),v):cy().acts.push({id:uid(),...v})});
 });
 const s=dlg.querySelector("[name=state]");if(s)s.onchange=()=>dlg.querySelector(".act-res").hidden=!/done|stop/.test(s.value);
 const b=dlg.querySelector(".del");if(b)b.onclick=()=>{dlg.close();change(()=>cy().acts=cy().acts.filter(a=>a.id!==id));toast("Action deleted",["Undo",undo])};
}
// One reader's answer. A send is marked as read, because nobody can judge what they have not read.
function actSaveFeed(v,id){change(()=>{const c=cy();id?Object.assign(c.feed.find(f=>f.id===id),v):c.feed.push({id:uid(),q:0,date:isoToday(),...v});c.sends.filter(s=>s.p===v.p&&s.state==="sent"&&actSame(s.to,v.by)).forEach(s=>s.state="read")})}
function actFeedForm(id,pre={}){
 const l=actShared(),x=cy().feed.find(f=>f.id===id)||{p:l.at(-1)?.id||0,by:"",ok:"yes",text:"",...pre},quick=!!pre.by,all=cy().papers.filter(p=>l.includes(p)||p.id===x.p);
 openDialog(`<h2>${quick?"What is still missing?":"What the reader said"}</h2>${quick?`<p dir="auto">${esc(x.by)}</p>`:`${all.length>1?`<label>Report<select name="p" dir="auto">${all.map(p=>`<option value="${p.id}"${p.id===x.p?" selected":""}>${esc(cut1(actName(p),80))}</option>`).join("")}</select></label>`:""}<label>Who said it<input name="by" value="${esc(x.by)}" list="actr" autocomplete="off" dir="auto"${id?"":" autofocus"}></label><p class="err" hidden>Write who said it.</p>${dlist("actr",uniq(cy().sends.map(s=>s.to)))}`}<div class="seg act-ok" role="radiogroup" aria-label="Did it answer the question?">${Object.entries(ACT_OK).map(([k,n])=>`<label><input type="radio" name="ok" value="${k}"${x.ok===k?" checked":""}><span>${n}</span></label>`).join("")}</div><label>${quick?"Write it as a question if you can":"What is still missing, in their words"}<textarea name="text" rows="3" dir="auto"${quick||id?" autofocus":""}>${esc(x.text)}</textarea></label>${FOOT("Save answer",id?'<button type="button" class="bad ghost del">Delete</button>':"")}`,d=>{
  const by=quick?x.by:d.by.trim();if(!by){dlg.querySelector(".err").hidden=false;return false}actSaveFeed({p:d.p===undefined?x.p:+d.p,by,ok:d.ok,text:d.text.trim()},id);
 });
 const b=dlg.querySelector(".del");if(b)b.onclick=()=>{dlg.close();change(()=>cy().feed=cy().feed.filter(f=>f.id!==id));toast("Answer deleted",["Undo",undo])};
}
// The text is shown before it is copied, so nothing leaves by accident.
function actCopyForm(s,nudge){
 const p=actPaper(s.p);if(!p)return;const w=actWarn(p,s.to);openDialog(`<h2>${nudge?"Reminder":"Message"}</h2>${w?`<p class="late">${w}</p>`:""}<label>Copy it, then send it yourself<textarea name="t" rows="${nudge?5:12}" dir="auto">${esc(nudge?actNudge(p,s):actText(p,s))}</textarea></label>${FOOT("Copy")}`,d=>{copy(d.t)});
}

DESK.act={
 waiting(){
  const a=actToShare().length,b=actLive().filter(x=>lateDue(x.due)).length,c=actQuiet().length,one=(n,s,p)=>n?`${n} ${n===1?s:p}`:"";
  return{n:a+b+c,say:[one(a,"report not shared yet","reports not shared yet"),one(b,"late action","late actions"),one(c,"report with no answer yet","reports with no answer yet")].filter(Boolean).join(", ")};
 },
 draw:actDraw,
 paper(){
  const c=cy(),T=(h,b)=>`<table class="act-tab"><thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${b.join("")}</tbody></table>`,n=id=>{const p=actPaper(id);return p?actName(p):""},u=t=>`<td dir="auto">${esc(actHide(t))}</td>`,sent=c.sends.filter(actGone),acts=c.acts.filter(a=>a.text);
  return(sent.length?`<section><h2>Who received it</h2>${T(["Reader","Report","How","Date"],sent.map(s=>`<tr>${u(s.to)}${u(n(s.p))}<td>${actHow(s.how)}</td><td>${s.date?when(s.date,"full"):""}</td></tr>`))}</section>`:"")
  +(acts.length?`<section><h2>What was done</h2>${T(["Action","Who and when","Outcome","Status"],acts.map(a=>`<tr>${u(a.text)}<td>${a.who?`<span dir="auto">${esc(actHide(a.who))}</span>`:""}${a.who&&a.due?"<br>":""}${a.due?when(a.due,"full"):""}</td>${u(a.result)}<td><b class="st st-${a.state==="done"?"yes":"un"}">${ACT_STATE[a.state]}</b></td></tr>`))}</section>`:"")
  +(c.feed.length?`<section><h2>What readers said</h2>${T(["Reader","Report","Still missing","Did it answer the question?"],c.feed.map(f=>`<tr>${u(f.by)}${u(n(f.p))}${u(f.ok==="yes"?"":f.text)}<td>${ACT_OK[f.ok]}</td></tr>`))}</section>`:"");
 }
};
const actSendOf=e=>cy().sends.find(s=>s.id===+e.dataset.id),actGive=l=>{change(()=>l.forEach(s=>Object.assign(s,{state:"sent",...actNow()})));toast("Marked as sent",["Undo",undo])};
Object.assign(ACT,{
 actMore(e){actV.more[e.dataset.v]=true;drawCase()},actFold(e){const k=e.dataset.v;actV.open[k]=!actV.open[k];drawCase();caseEl.querySelector(`[data-act=actFold][data-v="${k}"]`)?.focus()},
 actSend:e=>actSendForm(+e.dataset.id),actAgain:()=>actSendForm(0),actCopy(e){const s=actSendOf(e);if(s)actCopyForm(s)},actNudge(e){const s=actSendOf(e);if(s)actCopyForm(s,true)},
 actSent(e){const s=actSendOf(e);if(s)actGive([s])},actAll(e){const l=cy().sends.filter(s=>s.p===+e.dataset.id&&!actGone(s));if(l.length)actGive(l)},actRead(e){const s=actSendOf(e);if(s)change(()=>s.state="read")},
 actDrop(e){const s=actSendOf(e);if(!s)return;change(()=>cy().sends=cy().sends.filter(x=>x!==s));toast("Reader removed",["Undo",undo])},
 actNew:()=>actForm(),actEdit:e=>actForm(+e.dataset.id),actEnd:e=>actForm(+e.dataset.id,"done"),actStart(e){const a=cy().acts.find(x=>x.id===+e.dataset.id);if(a)change(()=>a.state="doing")},actHint(e){const p=actPaper(e.dataset.id);if(p)actForm(0,"",{p:p.id,text:p.next.trim()})},
 actSaid(e){const s=actSendOf(e),ok=e.dataset.v;if(!s)return;if(ok!=="yes")return actFeedForm(0,{p:s.p,by:s.to,ok});actSaveFeed({p:s.p,by:s.to,ok,text:""});toast("Answer saved",["Undo",undo])},
 actFeed:e=>actFeedForm(+e.dataset.id),actFeedNew:()=>actFeedForm(),
 // The circle closes here: what is missing becomes a question for Direction.
 actAsk(e){const f=cy().feed.find(x=>x.id===+e.dataset.id);if(!f)return;change(()=>{let q=db.plan.find(x=>x.state!=="done"&&actSame(x.text,f.text));if(!q){q={id:uid(),text:f.text,who:"",due:"",state:"todo",note:"",why:"",by:f.by,top:false,refs:[]};db.plan.push(q)}f.q=q.id});toast("Added as the next question",["Open Direction",()=>goDesk("lead")])}
});
