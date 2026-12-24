// Analysis desk: for each question one judgement, how likely it is, how sure we are of it, and signs that would change it.
let thinkView={open:0,all:false,fold:"",side:{},signs:false};
const thinkLc=s=>s[0].toLowerCase()+s.slice(1),thinkDayOf=ms=>new Date(ms).toLocaleDateString("en-CA"),thinkIs=(a,b)=>fold(a.trim())===fold(b.trim());
// One judgement as a plain sentence, text only. Other desks may use it.
const thinkSay=j=>{const[o,p]=ODDS[j?.odds]||ODDS[3];return j?.text?`${bangla2(o)} (${bangla2(p)}): ${stop1(j.text.trim())}${bangla2((CONF[j.conf]||CONF.low)+".")}`:""};
// Evidence for a question: attached to it, brought back by a request, seen as a warning sign, or marked on one of its explanations.
const thinkClaims=q=>q?db.claims.filter(c=>c.q&&thinkIs(c.q,q.text)):[];
function thinkEv(q){
 if(!q)return[];const c=cy(),off=new Set(c.drop);
 return uniq([...q.refs,...c.tasks.filter(t=>t.q===q.id).flatMap(t=>t.refs),...c.signs.filter(s=>s.q===q.id).flatMap(s=>s.refs),...thinkClaims(q).flatMap(x=>x.refs.map(r=>r.id))]).filter(i=>!off.has(i)&&postOf(i)&&postOf(i).trust!=="no");
}
const thinkOf=q=>cy().judg.filter(j=>j.q===q).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
// Dates have no time, so a sign seen on the day of the judgement itself is remembered here until the judgement is looked at again.
const thinkPend=new Set((()=>{try{return JSON.parse(localStorage.getItem("canvasAtlasThink"))||[]}catch(e){return[]}})()),thinkPendSave=()=>{try{localStorage.setItem("canvasAtlasThink",JSON.stringify([...thinkPend]))}catch(e){}};
// What came in after a judgement. A post counts by its own date, or by the day it was saved when that was clearly after the judgement was written.
function thinkNews(j){
 const q=questOf(j.q);if(!q||!j.date)return{posts:[],signs:[]};const used=new Set(j.refs.map(r=>r.id));
 return{posts:thinkEv(q).filter(i=>{const p=postOf(i);return!used.has(i)&&(p.date>j.date||j.id>1e12&&p.saved>j.id+6e4&&thinkDayOf(p.saved)>j.date)}),signs:cy().signs.filter(s=>s.q===j.q&&s.state==="seen"&&(s.date>j.date||s.date===j.date&&thinkPend.has(s.id)))};
}
// How much confidence the evidence itself allows. Two pages of the same owner count as one source.
const thinkOwner=p=>{const w=profOf(p.profile);return w?.who&&profOf(w.who)?w.who:p.profile};
const thinkGood=p=>{const s=p.source||profOf(p.profile)?.source||"";return p.trust!=="doubt"&&p.trust!=="no"&&(p.trust==="yes"||s==="a"||s==="b"||p.trust==="likely"&&s!=="d"&&s!=="e")};
function thinkWeigh(refs,odds){
 const on=s=>refs.filter(r=>r.side===s).map(r=>postOf(r.id)).filter(p=>p&&p.trust!=="no"),f=on("for"),a=on("against"),even=odds===3,flip=odds===undefined?a.length>f.length:odds<3,sup=even?[...f,...a]:flip?a:f,con=even?[]:flip?f:a;
 const src=uniq(sup.map(thinkOwner)).length,good=uniq(sup.filter(thinkGood).map(thinkOwner)).length,n=sup.length+con.length,bad=n?con.length/n:0;
 return{level:src>2&&good>1&&bad<=.2?"high":src>1&&good>0&&bad<=.4?"mid":"low",src,good,con:con.length,n,wrong:con.length>sup.length};
}
const THINK_RANK={low:0,mid:1,high:2};
// Older odds are kept as the last lines of "why", one line for each change: [2026-12-24] Unlikely → Likely. Reason
function thinkWhy(s){const l=s.split("\n"),past=[];let m;while(l.length&&(m=/^\[(\d{4}-\d\d-\d\d)\] ([^→]+) → ([^.]+)\.?\s*(.*)$/.exec(l.at(-1)))){past.push({d:m[1],a:m[2],b:m[3],r:m[4]});l.pop()}return{why:l.join("\n").trim(),past}}
const thinkWord=w=>{const o=ODDS.find(o=>o[0]===w||bangla2(o[0])===w);return o?o[0]:w};

// The desk
function thinkState(){
 const rows=db.plan.map(q=>{const l=thinkOf(q.id),j=l[0],ev=thinkEv(q),news=j?thinkNews(j):null,fresh=!!news&&(news.posts.length+news.signs.length>0);return{q,l,j,ev,news,fresh,rank:fresh?0:q.state==="done"?4:!j?(ev.length?1:3):2}}).sort((a,b)=>a.rank-b.rank||!!b.q.top-!!a.q.top||(a.q.due||"9").localeCompare(b.q.due||"9"));
 return{rows,loose:cy().judg.filter(j=>!questOf(j.q))};
}
function thinkWaiting(){
 const{rows}=thinkState(),sign=rows.filter(r=>r.fresh&&r.news.signs.length).length,fresh=rows.filter(r=>r.fresh).length,ready=rows.filter(r=>r.rank===1).length;
 return{n:fresh+ready,say:sign?"A warning sign was seen since the last judgement":fresh?fresh===1?"1 judgement has newer evidence":`${fresh} judgements have newer evidence`:ready?ready===1?"1 question has evidence but no judgement":`${ready} questions have evidence but no judgement`:""};
}
const thinkLine=j=>`<b><span>${ODDS[j.odds][0]}</span> (<span>${ODDS[j.odds][1]}</span>):</b> <span dir="auto">${esc(stop1(j.text.trim()).trim())}</span> <span class="think-conf">${CONF[j.conf]}.</span>`;
const thinkScale=n=>`<div class="think-scale" aria-hidden="true">${ODDS.map((_,i)=>`<i${i===n?' class="on"':""}></i>`).join("")}</div>`;
function thinkBalance(j){const l=j.refs.filter(r=>postOf(r.id)),f=l.filter(r=>r.side==="for").length,a=l.length-f;return`${f?`<span>${f} for it</span>`:""}${a?`<span>${a} against it</span>`:""}`}
// The one thing to do next: [note, button, action, urgent]
function thinkNext(r){
 const{j,q,ev,news}=r;if(!j)return ev.length?[`<span>${plural(ev.length,"piece")} of evidence ready to weigh.</span>`,"Write a judgement","thinkNew",true]:["","Ask for evidence","thinkAsk"];
 if(news?.signs.length)return[`<span>A warning sign was seen:</span> <span dir="auto">${esc(news.signs[0].text)}</span>`,"Look at it again","thinkEdit",true];
 if(news?.posts.length)return[`<span>${plural(news.posts.length,"new piece")} of evidence since this was written.</span>`,"Look at it again","thinkEdit",true];
 if(!j.refs.some(r=>postOf(r.id)))return["<span>No evidence is marked for or against it yet.</span>","Weigh the evidence","thinkEdit"];
 if(!thinkWhy(j.why).why&&THINK_RANK[j.conf]>THINK_RANK[thinkWeigh(j.refs,j.odds).level])return["<span>The confidence is higher than the evidence supports.</span>","Check it","thinkEdit"];
 return cy().papers.some(p=>p.judg.includes(j.id))||q?.state==="done"?null:["","Write the report","thinkWrite"];
}
function thinkMore(r){
 const{j,q}=r,w=thinkWhy(j.why),cl=has("claims")?thinkClaims(q).filter(c=>!thinkIs(c.text,j.text)):[],loose=r.ev.filter(i=>!j.refs.some(x=>x.id===i)).length,side=(k,n)=>{const l=j.refs.filter(x=>x.side===k&&postOf(x.id)),all=thinkView.side[k];return l.length?`<div><h3>${n}</h3>${(all?l:l.slice(0,5)).map(x=>refRow(x.id,"thinkUn",`data-id="${j.id}"`)).join("")}${l.length>5&&!all?`<button class="ghost" data-act="thinkSide" data-v="${k}">Show more</button>`:""}</div>`:""};
 return`<div class="think-more">${w.why?`<div><h3>Why</h3><p class="pre" dir="auto">${esc(w.why)}</p></div>`:""}${j.assume.length?`<div><h3>It rests on this being true</h3><ul>${j.assume.map(a=>`<li dir="auto">${esc(a)}</li>`).join("")}</ul></div>`:""}${j.change?`<div><h3>What would change our mind</h3><p class="pre" dir="auto">${esc(j.change)}</p></div>`:""}${w.past.length?`<div><h3>How it changed</h3><ul class="think-past">${w.past.map(x=>`<li><time>${when(x.d,"full")}</time><span><span>From ${esc(thinkWord(x.a))} to ${esc(thinkWord(x.b))}</span>${x.r?`<small dir="auto">${esc(x.r)}</small>`:""}</span></li>`).join("")}</ul></div>`:""}${j.refs.length?`<div class="sides">${side("for","Supports it")}${side("against","Goes against it")}</div>`:""}${loose?`<p class="mute">${plural(loose,"more piece")} of evidence not weighed.</p>`:""}${cl.length?`<div><h3>Other explanations</h3><ul>${cl.slice(0,5).map(c=>`<li dir="auto">${esc(c.text)}</li>`).join("")}</ul></div>`:""}<div class="think-btns"><button class="soft" data-act="thinkEdit" data-id="${j.id}">Edit</button>${q&&has("claims")?`<button class="ghost" data-act="thinkElse" data-id="${j.id}">Add another explanation</button>${cl.length?`<button class="ghost" data-act="thinkDoor" data-v="claims">Compare them</button>`:""}`:""}</div></div>`;
}
function thinkCard(r,first){
 const{q,j,l=[]}=r,nx=thinkNext(r),on=j&&thinkView.open===j.id,was=j&&thinkWhy(j.why).past[0];
 return`<article class="dcard think-card">${q?.top?'<b class="pr">Most important</b>':""}${q?`<p class="${j?"think-q":"think-ask"}" dir="auto">${esc(q.text)}</p>`:""}${j?`<p class="think-say">${thinkLine(j)}</p><div class="think-meta">${thinkScale(j.odds)}${thinkBalance(j)}${was?`<span>Before: ${esc(thinkWord(was.a))}</span>`:""}</div>`:""}${nx?.[0]?`<p class="think-note${nx[3]&&j?" hot":""}">${nx[0]}</p>`:""}<footer>${nx?`<button class="${first?"solid":"soft"}" data-act="${nx[2]}" data-id="${nx[2]==="thinkNew"?q.id:j?.id||0}">${nx[1]}</button>`:""}${j?`<button class="ghost" data-act="thinkOpen" data-id="${j.id}" aria-expanded="${!!on}">${on?"Hide details":"Details"}</button>`:""}</footer>${on?thinkMore({ev:[],...r}):""}${l.length>1?`<div class="think-alt"><h3>Other judgements</h3>${l.slice(1,4).map(x=>`<button class="wrow" data-act="thinkEdit" data-id="${x.id}"><b dir="auto">${esc(x.text)}</b><small>${ODDS[x.odds][0]}</small></button>`).join("")}</div>`:""}</article>`;
}
const thinkFold=(k,n,l,row)=>l.length?`<section class="think-fold"><button class="ghost" data-act="thinkFold" data-v="${k}" aria-expanded="${thinkView.fold===k}">${icon("down")}<span>${n}</span><small>${l.length}</small></button>${thinkView.fold===k?`<div class="dcard">${l.map(row).join("")}</div>`:""}</section>`:"";
function thinkDoors(){
 const l=[has("claims")&&cmpGroups().length&&["claims","Compare explanations","table"],has("patterns")&&moments().length>4&&["patterns","Patterns","report"],moments().length&&["timeline","Timeline","clock"],has("canvas")&&(db.posts.length||db.profiles.length)&&["canvas","Canvas","connect"]].filter(Boolean);
 return l.length?`<div class="think-doors"><span class="mute">Look closer</span>${l.map(([k,n,i])=>`<button class="ghost" data-act="thinkDoor" data-v="${k}">${icon(i)}${n}</button>`).join("")}</div>`:"";
}

// Warning signs: things we would see if we were wrong, or if it was about to happen.
const THINK_SIGN={seen:"Seen",watch:"Starting to show",quiet:"Not seen"};
function thinkSigns(){
 const k=Object.keys(THINK_SIGN),l=[...cy().signs].sort((a,b)=>k.indexOf(a.state)-k.indexOf(b.state)||b.date.localeCompare(a.date)),show=thinkView.signs?l:l.slice(0,5);
 return`<aside class="think-signs"><header><h2>Warning signs</h2>${l.length?'<button class="ghost" data-act="thinkSign">Add sign</button>':""}</header>${l.length?`<div class="dcard">${show.map(s=>`<div class="think-sign ${s.state}"><button class="think-st" data-act="thinkTurn" data-id="${s.id}" aria-haspopup="menu"><span>${THINK_SIGN[s.state]}</span>${icon("down")}</button><button class="think-sg" data-act="thinkSign" data-id="${s.id}"><b dir="auto">${esc(s.text)}</b>${s.state!=="quiet"&&s.means?`<small dir="auto">${esc(s.means)}</small>`:""}</button>${s.state==="seen"&&!s.refs.length?`<button class="ghost think-late" data-act="thinkProve" data-id="${s.id}">Add the evidence</button>`:""}</div>`).join("")}${l.length>show.length?`<button class="ghost" data-act="thinkAllSigns">Show more</button>`:""}</div>`:`<div class="think-none"><p class="mute">Write down what you would see first if things were about to change. Then keep an eye on it here.</p><button class="soft" data-act="thinkSign">Add a warning sign</button></div>`}</aside>`;
}
function thinkDraw(){
 const{rows,loose}=thinkState(),c=cy();
 if(!db.plan.length&&!c.judg.length&&!c.signs.length)return deskEmpty("Start with a question.","A judgement answers a question. Ask one first, then come back here to weigh the evidence.",'<button class="solid" data-act="desk" data-v="lead">Ask a question</button><button class="soft" data-act="thinkNew">Write a judgement now</button>');
 const live=[...rows.filter(r=>r.rank<3),...loose.map(j=>({j,l:[j],ev:[]}))],past=live.length?[]:rows.filter(r=>r.rank===4&&r.j),main=live.length?live:past,show=thinkView.all?main:main.slice(0,5),hot=show.findIndex(r=>thinkNext(r)?.[3]),bare=rows.filter(r=>r.rank===3),done=rows.filter(r=>r.rank===4&&!past.includes(r));
 return`<div class="think"><div class="think-main">${show.map((r,i)=>thinkCard(r,i===Math.max(0,hot))).join("")||deskEmpty(bare.length?"Nothing to weigh yet.":"No open questions.",bare.length?"When evidence is attached to a question, it shows here ready for a judgement.":"When a new question comes in, it shows here.",bare.length?'<button class="solid" data-act="thinkAsk">Ask for evidence</button>':"")}${main.length>show.length?`<button class="soft next" data-act="thinkAll">Show more (${main.length-show.length} left)</button>`:""}
 ${thinkFold("bare","Waiting for evidence",bare,({q})=>`<div class="think-row"><span dir="auto">${esc(q.text)}</span><button class="ghost" data-act="thinkNew" data-id="${q.id}">Judge anyway</button></div>`)}${thinkFold("done","Answered",done,({q,j})=>`<div class="think-row"><span><small dir="auto">${esc(q.text)}</small>${j?`<span class="think-old">${thinkLine(j)}</span>`:""}</span><button class="ghost" data-act="${j?"thinkEdit":"thinkNew"}" data-id="${j?j.id:q.id}">${j?"Open":"Write a judgement"}</button></div>`)}${thinkDoors()}</div>${thinkSigns()}</div>`;
}

// Writing a judgement, in three short steps.
const THINK_STEPS=["What you think","How sure","Why"];
function thinkForm(id,qid){
 const x=cy().judg.find(j=>j.id===id),q0=questOf(x?x.q:qid),old=x?thinkWhy(x.why):{why:"",past:[]},sides=new Map((x?.refs||[]).map(r=>[r.id,r.side])),added=[],fresh=new Set(x?thinkNews(x).posts:[]);let step=0,all=false,touched=!!x;
 const usable=thinkClaims(q0).filter(c=>!/^(false|mislead)$/.test(c.verdict)),from=x?[]:cmpOrder(usable).slice(0,3);
 openDialog(`<h2>${x?"Look at it again":"Write a judgement"}</h2>${q0?`<p class="think-fq" dir="auto">${esc(q0.text)}</p>`:""}<div class="seg think-steps">${THINK_STEPS.map((s,i)=>`<button type="button" data-ts="${i}">${s}</button>`).join("")}</div>
 <section data-tp="0">${q0||!db.plan.length?"":`<label>Question it answers${questSelect(0)}</label>`}<label>Your answer, in one sentence<textarea name="text" rows="2" dir="auto" autofocus placeholder="The ships are going home">${esc(x?.text||"")}</textarea></label><p class="err" hidden>Write what you think is true.</p>${from.length?`<div class="think-from"><small>Start from an explanation you already wrote</small>${from.map(c=>`<button type="button" class="soft" data-tc="${c.id}"><span dir="auto">${esc(cut1(c.text,90))}</span></button>`).join("")}</div>`:""}<div><h3>What does each piece of evidence say?</h3><div class="think-evs"></div></div><details class="think-find"><summary>Add other evidence</summary><label class="find">${icon("search")}<input name="find" placeholder="Search saved posts" aria-label="Search saved posts" autocomplete="off"></label><div class="think-hits"></div></details></section>
 <section data-tp="1" hidden><fieldset><legend>How likely is it?</legend><output class="think-read"></output><div class="think-pick">${ODDS.map(([n,p],i)=>`<label title="${n}, ${p}"><input type="radio" name="odds" value="${i}" aria-label="${n}, ${p}"${x?.odds===i?" checked":""}><i></i></label>`).join("")}</div><div class="think-ends"><span>${ODDS[0][0]}</span><span>${ODDS[6][0]}</span></div></fieldset><p class="err" hidden>Choose how likely it is.</p><fieldset><legend>How sure are you of that?</legend><div class="seg think-cf">${[["low","Low"],["mid","Medium"],["high","High"]].map(([k,n])=>`<label><input type="radio" name="conf" value="${k}"${x?.conf===k?" checked":""}><span>${n}</span></label>`).join("")}</div></fieldset><div class="think-hint" aria-live="polite"></div></section>
 <section data-tp="2" hidden><p class="think-prev"></p><label class="think-moved" hidden>What changed your mind?<input name="moved" autocomplete="off" dir="auto"></label><label>Why do you think so?<textarea name="why" rows="3" dir="auto">${esc(old.why)}</textarea></label><label>What are you taking for granted? One on each line<textarea name="assume" rows="2" dir="auto" placeholder="The photos were not changed">${esc((x?.assume||[]).join("\n"))}</textarea></label><label>What would change your mind?<textarea name="change" rows="2" dir="auto" placeholder="A ship that keeps going">${esc(x?.change||"")}</textarea></label><details class="think-check"><summary>Quick check before you save</summary><dl></dl></details></section>
 <footer><button type="button" class="soft" data-close>Cancel</button><button type="button" class="soft think-back" hidden>Back</button><button class="solid think-ok">Next</button>${x?'<button type="button" class="bad ghost del">Delete</button>':""}</footer>`,d=>{
  if(!d.text.trim())return miss(0);if(step===0){to(1);return false}if(d.odds===undefined)return miss(1);if(step===1){to(2);return false}
  const now=isoToday(),odds=+d.odds,past=[...old.past].reverse().map(p=>`[${p.d}] ${p.a} → ${p.b}. ${p.r}`.trim());if(x&&x.odds!==odds)past.push(`[${now}] ${bangla2(ODDS[x.odds][0])} → ${bangla2(ODDS[odds][0])}. ${d.moved.trim()}`.trim());
  const v={q:q0?.id||+d.q||0,text:d.text.trim(),odds,conf:d.conf||"low",why:[d.why.trim(),...past].filter(Boolean).join("\n"),change:d.change.trim(),assume:d.assume.split("\n").map(s=>s.trim()).filter(Boolean),refs:refs(),date:now};cy().signs.forEach(s=>s.q===v.q&&thinkPend.delete(s.id));thinkPendSave();
  change(()=>x?Object.assign(cy().judg.find(j=>j.id===id),v):cy().judg.push({id:uid(),...v}));toast("Judgement saved",["Write the report",()=>goDesk("write")]);
 },"form-dlg think-dlg");
 const $1=s=>dlg.querySelector(s),val=n=>dlg.querySelector("form").elements[n].value,refs=()=>[...sides].filter(([i,s])=>s&&postOf(i)).map(([id,side])=>({id,side})),odds=()=>{const v=$1("[name=odds]:checked");return v?+v.value:undefined},quest=()=>q0||questOf(dlg.querySelector("[name=q]")?.value);
 const miss=i=>{to(i);$1(`[data-tp="${i}"] .err`).hidden=false;return false};
 function to(i){step=i;dlg.querySelectorAll("[data-tp]").forEach(s=>s.hidden=+s.dataset.tp!==i);dlg.querySelectorAll("[data-ts]").forEach(b=>{const on=+b.dataset.ts===i;b.classList.toggle("on",on);b.setAttribute("aria-current",on?"step":"false")});$1(".think-back").hidden=!i;$1(".think-ok").textContent=i<2?"Next":x?"Save changes":"Save judgement";paint();dlg.scrollTop=0;(i===1?$1("[name=odds]:checked")||$1("[name=odds]"):$1(`[data-tp="${i}"] textarea`))?.focus({preventScroll:true})}
 const list=()=>uniq([...fresh,...added,...sides.keys(),...thinkEv(quest())]).filter(postOf);
 function evs(){
  const l=list(),show=all?l:l.slice(0,5);
  $1(".think-evs").innerHTML=show.map(i=>{const p=postOf(i),s=sides.get(i)||"";return`<div class="think-ev"><div>${fresh.has(i)?'<b class="pr">New</b>':""}<b dir="auto">${esc(caseLabel(p))}</b></div>${trustTag(p)}<div class="seg" role="group" aria-label="What it says">${[["for","For"],["against","Against"],["","Neither"]].map(([k,n])=>`<button type="button" data-tv="${k}" data-id="${i}" class="${s===k?"on":""}" aria-pressed="${s===k}">${n}</button>`).join("")}</div></div>`}).join("")+(l.length>show.length?`<button type="button" class="ghost" data-tall>Show more (${l.length-show.length} left)</button>`:"")||'<p class="mute">Nothing is attached to this question yet. Add some below, or go on without it.</p>';
 }
 function paint(){
  const o=odds(),w=thinkWeigh(refs(),o);if(!touched)$1(`[name=conf][value=${w.level}]`).checked=true;const cf=$1("[name=conf]:checked")?.value||"low";
  $1(".think-read").innerHTML=o===undefined?'<span class="mute">Choose a step on the scale</span>':`<b>${ODDS[o][0]}</b><span>${ODDS[o][1]}</span>`;dlg.querySelectorAll(".think-pick label").forEach((l,i)=>l.className=i===o?"on":"");
  $1(".think-hint").innerHTML=`<p>${w.n?`<b>The evidence supports ${thinkLc(CONF[w.level])}.</b> <span>${[w.src?plural(w.src,"separate source"):"",w.good?`${w.good} well graded`:w.src?"none well graded":"",w.con?`${w.con} pointing the other way`:""].filter(Boolean).map(s=>`<span>${s}</span>`).join(", ")}</span>`:"<b>No evidence is marked, so only low confidence is fair.</b>"}</p>${w.wrong&&o!==undefined?'<p class="think-warn">Most of the evidence points the other way. Check how likely you said it is.</p>':""}${THINK_RANK[cf]>THINK_RANK[w.level]?`<p class="think-warn">You chose more confidence than the evidence supports. Choose a lower one, or explain why in the next step.</p>`:""}`;
  $1(".think-moved").hidden=!x||o===undefined||o===x.odds;$1(".think-prev").innerHTML=o===undefined||!val("text").trim()?"":thinkLine({text:val("text"),odds:o,conf:cf});
  const q=quest(),me=val("text"),alt=[...thinkClaims(q).filter(c=>!thinkIs(c.text,me)),...(q?thinkOf(q.id).filter(j=>j.id!==id&&!thinkIs(j.text,me)):[])],weak=refs().map(r=>postOf(r.id)).filter(p=>p&&(p.trust==="doubt"||p.trust==="no"||/[de]/.test(p.source||profOf(p.profile)?.source||""))).length,out=q?cy().tasks.filter(t=>t.q===q.id&&t.state==="out").length:0;
  $1(".think-check dl").innerHTML=[["Does it rest on one source?",w.src>1?`No, there are ${w.src} separate sources.`:w.src?"Yes. Try to find a second one that did not copy the first.":"It has no source yet."],["Is there another explanation?",alt.length?`Yes, you wrote down ${alt.length}. Make sure the evidence fits yours best.`:"You have not written one down. Think of one, even if it seems unlikely."],["Is anyone trying to fool us?",weak?`${plural(weak,"piece")} of evidence ${weak===1?"comes":"come"} from a weak or doubtful source.`:"No source is marked as weak. Still ask who gains if we believe this."],...(out?[["Are we still waiting for something?",`Yes, ${plural(out,"request")} ${out===1?"has":"have"} not come back yet.`]]:[])].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join("");
 }
 function hitsOf(s){const k=words(s),have=new Set(list()),l=[...db.posts].reverse().filter(p=>!have.has(p.id)&&(!k.length||hits(p.id,k))).slice(0,6);$1(".think-hits").innerHTML=l.map(p=>`<button type="button" class="wrow" data-tadd="${p.id}">${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b>${icon("plus")}</button>`).join("")||'<p class="mute">Nothing else saved matches.</p>'}
 const form=dlg.querySelector("form");
 form.onclick=e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset;
  if(t.ts!==undefined)to(+t.ts);else if(b.classList.contains("think-back"))to(step-1);else if(t.tv!==undefined){sides.set(+t.id,t.tv);b.parentElement.querySelectorAll("button").forEach(o=>{o.classList.toggle("on",o===b);o.setAttribute("aria-pressed",o===b)})}else if(t.tall!==undefined){all=true;evs()}
  else if(t.tadd){added.unshift(+t.tadd);evs();hitsOf(val("find"))}else if(t.tc){const c=db.claims.find(c=>c.id===+t.tc);form.elements.text.value=c.text;sides.clear();c.refs.forEach(r=>sides.set(r.id,r.side));evs()}
  else if(b.classList.contains("del")){dlg.close();change(()=>cy().judg=cy().judg.filter(j=>j.id!==id));toast("Judgement deleted",["Undo",undo])}};
 form.oninput=e=>{const n=e.target.name;if(n==="find")hitsOf(e.target.value);else if(n==="q"){evs();hitsOf(val("find"))}else if(n==="conf"||n==="odds"){if(n==="conf")touched=true;paint()}};
 form.onkeydown=e=>{if(e.key==="Enter"&&e.target.name==="find")e.preventDefault()};
 evs();hitsOf("");to(0);
}

function thinkSignForm(id){
 const s=cy().signs.find(s=>s.id===id),open=db.plan.filter(q=>q.state!=="done");
 openDialog(`<h2>${s?"Edit warning sign":"New warning sign"}</h2><label>What would you see?<textarea name="text" rows="2" dir="auto" autofocus placeholder="The ships stop or turn around">${esc(s?.text||"")}</textarea></label><p class="err" hidden>Write what you would see.</p><label>What would it mean?<input name="means" value="${esc(s?.means||"")}" autocomplete="off" dir="auto" placeholder="They are backing down"></label>${db.plan.length?`<label>Question it belongs to${questSelect(s?s.q:open.length===1?open[0].id:0)}</label>`:""}${s?.refs.some(postOf)?`<div><h3>Evidence</h3>${s.refs.map(postOf).filter(Boolean).map(p=>`<div class="think-ev"><div><b dir="auto">${esc(caseLabel(p))}</b></div>${trustTag(p)}</div>`).join("")}</div>`:""}${FOOT(s?"Save changes":"Add sign",s?'<button type="button" class="bad ghost del">Delete</button>':"")}`,d=>{
  if(!d.text.trim()){dlg.querySelector(".err").hidden=false;return false}const v={text:d.text.trim(),means:d.means.trim(),q:+d.q||0};change(()=>s?Object.assign(cy().signs.find(x=>x.id===id),v):cy().signs.push({id:uid(),state:"quiet",date:isoToday(),refs:[],...v}))});
 const b=dlg.querySelector(".del");if(b)b.onclick=()=>{dlg.close();change(()=>cy().signs=cy().signs.filter(x=>x.id!==id));toast("Sign deleted",["Undo",undo])};
}
// "Seen" asks for the evidence, then points to the judgement it touches.
function thinkSeen(id){
 const s=cy().signs.find(s=>s.id===id),was=s.state==="seen";
 openDialog(`<h2>What shows it?</h2><p dir="auto">${esc(s.text)}</p><label class="find">${icon("search")}<input name="s" placeholder="Search saved posts" aria-label="Search saved posts" autocomplete="off" autofocus></label><div class="alist picks"></div><p class="err" hidden>Choose the evidence, or tick that you will add it later.</p>${was?"":'<label class="chk"><input type="checkbox" name="later">I will add the evidence later</label>'}<label>When was it seen?<input type="date" name="date" value="${was&&s.date||isoToday()}"></label>${FOOT(was?"Add evidence":"Mark as seen")}`,d=>{
  if(!d.pick&&!d.later){dlg.querySelector(".err").hidden=false;return false}if(!was){thinkPend.add(id);thinkPendSave()}change(()=>{const x=cy().signs.find(x=>x.id===id);x.state="seen";x.date=d.date||isoToday();if(d.pick)x.refs=uniq([...x.refs,+d.pick])});
  const j=s.q&&thinkOf(s.q)[0];if(j)toast("A judgement may need another look",["Look at it again",()=>thinkForm(j.id)]);else toast("Marked as seen")});
 const box=dlg.querySelector(".picks"),show=q=>{const k=words(q),l=[...db.posts].reverse().filter(p=>!k.length||hits(p.id,k)).slice(0,8);box.innerHTML=l.map(p=>`<label class="wrow"><input type="radio" name="pick" value="${p.id}">${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b>${trustTag(p)}</label>`).join("")||'<p class="mute">Nothing saved matches. Add the post first, then come back.</p>'};show("");dlg.querySelector("[name=s]").oninput=e=>show(e.target.value);
}
// Another explanation becomes a claim for the same question. The judgement goes beside it the first time, so they can be compared at once.
function thinkElse(id){
 const j=cy().judg.find(j=>j.id===id),q=questOf(j?.q);if(!q)return;ask({title:"Another explanation",label:"What else could be true?",ok:"Add explanation"},t=>{change(()=>{if(!thinkClaims(q).some(c=>thinkIs(c.text,j.text)))db.claims.push({id:uid(),text:j.text,by:"",q:q.text,verdict:"",note:"",refs:j.refs.map(r=>({...r}))});db.claims.push({id:uid(),text:t,by:"",q:q.text,verdict:"",note:"",refs:[]})});toast("Explanation added",["Compare them",()=>thinkDoor("claims")])});
}
function thinkDoor(k){if(k==="canvas")return go("canvas");if(k==="claims")cs.cmp=cmpGroups().length>0;cs.tab=k;go("case");drawCase()}

// The same on paper: the newest judgement for each question, then any without a question.
function thinkPaper(no){
 const l=[...db.plan].sort((a,b)=>!!b.top-!!a.top).map(q=>thinkOf(q.id)[0]).filter(Boolean).concat(cy().judg.filter(j=>!questOf(j.q)));if(!l.length)return"";
 const refs=(j,s)=>{const a=j.refs.filter(r=>r.side===s&&postOf(r.id)),n=a.map(r=>no.get(r.id)).filter(Boolean),m=a.length-n.length;return n.join(", ")+(m?`${n.length?" and ":""}${m} not in this report`:"")},row=(h,t)=>t?`<br><span>${h}</span> <span dir="auto">${esc(t)}</span>`:"";
 return`<section><h2>Judgements</h2><table class="think-paper"><thead><tr><th>Judgement</th><th>How likely</th><th>Confidence</th></tr></thead><tbody>${l.map(j=>{const q=questName(j.q),f=refs(j,"for"),a=refs(j,"against");return`<tr><td>${q?`<span class="meta" dir="auto">${esc(q)}</span><br>`:""}<b dir="auto">${esc(j.text)}</b>${row("Why:",thinkWhy(j.why).why)}${row("It rests on:",j.assume.join("; "))}${row("What would change our mind:",j.change)}${f?`<br><span>Supports it: ${f}</span>`:""}${a?`<br><span>Goes against it: ${a}</span>`:""}</td><td><b>${ODDS[j.odds][0]}</b><br><span>${ODDS[j.odds][1]}</span></td><td>${CONF[j.conf]}</td></tr>`}).join("")}</tbody></table></section>`;
}
DESK.think={waiting:thinkWaiting,draw:thinkDraw,paper:thinkPaper};
Object.assign(ACT,{
 thinkNew:e=>thinkForm(0,+e.dataset.id||0),thinkEdit:e=>thinkForm(+e.dataset.id),thinkAsk:()=>goDesk("collect"),thinkWrite:()=>goDesk("write"),
 thinkOpen(e){const id=+e.dataset.id;thinkView.open=thinkView.open===id?0:id;thinkView.side={};drawCase()},thinkSide(e){thinkView.side[e.dataset.v]=true;drawCase()},thinkAll(){thinkView.all=true;drawCase()},thinkAllSigns(){thinkView.signs=true;drawCase()},thinkFold(e){const k=e.dataset.v;thinkView.fold=thinkView.fold===k?"":k;drawCase()},
 thinkUn:e=>change(()=>{const j=cy().judg.find(j=>j.id===+e.dataset.id);j.refs=j.refs.filter(r=>r.id!==+e.dataset.v)}),thinkElse:e=>thinkElse(+e.dataset.id),thinkDoor:e=>thinkDoor(e.dataset.v),
 thinkSign:e=>thinkSignForm(+e.dataset.id||0),thinkProve:e=>thinkSeen(+e.dataset.id),
 thinkTurn(e){const id=+e.dataset.id,now=cy().signs.find(s=>s.id===id).state;under(e,["quiet","watch","seen"].map(k=>[THINK_SIGN[k],()=>k==="seen"?now!=="seen"&&thinkSeen(id):change(()=>{const s=cy().signs.find(s=>s.id===id);if(s.state!==k){s.state=k;s.date=isoToday()}}),k===now?"cur":""]))}
});
