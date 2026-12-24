// The intelligence cycle: six steps in a circle, each with its own desk, and one desk that protects sources and secrets.
// A desk lives in js/desk-<key>.js and registers itself with DESK.<key>. This file holds the data, the circle and what comes next.
const DESK={},STEPS=["lead","collect","sort","think","write","act"];
const DESK_INFO={
 lead:{n:"Direction",i:"topic",d:"Decide what we need to know, and why."},
 collect:{n:"Collection",i:"search",d:"Choose who or what can answer, and ask."},
 sort:{n:"Processing",i:"table",d:"Make each new item clear, graded and easy to find."},
 think:{n:"Analysis",i:"connect",d:"Work out what it means and how likely it is."},
 write:{n:"Report",i:"report",d:"Say it in one page, main point first."},
 act:{n:"Share and act",i:"share",d:"Get it to the right person, act, and learn from it."},
 guard:{n:"Protection",i:"lock",d:"Keep sources and secrets safe."}};
// Shared words. Desks and reports use these, so the same thing is always called the same.
const SRC_KINDS={open:"Open sources",people:"People",image:"Pictures from above",signal:"Signals",money:"Money trail",tech:"Instruments",record:"Documents",partner:"Partners"};
const ASKED={plan:"Planned",out:"Asked",back:"Came back",none:"Nothing found"};
const ODDS=[["Almost no chance","1 to 5%"],["Very unlikely","5 to 20%"],["Unlikely","20 to 45%"],["About even","45 to 55%"],["Likely","55 to 80%"],["Very likely","80 to 95%"],["Almost certain","95 to 99%"]];
const CONF={low:"Low confidence",mid:"Medium confidence",high:"High confidence"};
const PAPERS={flash:"Urgent warning",daily:"Daily summary",assess:"Assessment",brief:"Briefing"};
const LEVELS={open:"Anyone",inside:"Our team",close:"Named people only"};
const pick1=(v,o,d)=>Object.hasOwn(o,v)?v:d;
// Reads saved data of any age. Unknown things are left out, so old files always open.
function cleanCycle(c,pids,who){
 c=c&&typeof c==="object"?c:{};const A=x=>Array.isArray(x)?x.filter(v=>v&&typeof v==="object"):[],S=x=>typeof x==="string"?x:"",id=x=>+x.id||uid(),ids=x=>(Array.isArray(x)?x:[]).map(Number).filter(Boolean),posts=x=>ids(x).filter(i=>pids.has(i)),sides=x=>A(x).map(r=>({id:+r.id,side:r.side==="against"?"against":"for"})).filter(r=>pids.has(r.id));
 return{
  // Collection: one request to one source. q is the question it should answer.
  tasks:A(c.tasks).map(x=>({id:id(x),q:+x.q||0,text:S(x.text),kind:pick1(x.kind,SRC_KINDS,"open"),who:S(x.who),place:S(x.place),due:S(x.due),state:pick1(x.state,ASKED,"plan"),note:S(x.note),refs:posts(x.refs)})),
  // Processing: which saved posts are done, which are set aside, and translations.
  done:posts(c.done),drop:posts(c.drop),trans:A(c.trans).map(x=>({id:+x.id,text:S(x.text),by:S(x.by)})).filter(x=>pids.has(x.id)),
  // Analysis: what we think is true, and signs to watch for.
  judg:A(c.judg).map(x=>({id:id(x),q:+x.q||0,text:S(x.text),odds:Math.max(0,Math.min(6,Number.isFinite(+x.odds)?Math.round(+x.odds):3)),conf:pick1(x.conf,CONF,"low"),why:S(x.why),change:S(x.change),assume:(Array.isArray(x.assume)?x.assume:[]).map(S).filter(Boolean),refs:sides(x.refs),date:S(x.date)})),
  signs:A(c.signs).map(x=>({id:id(x),q:+x.q||0,text:S(x.text),means:S(x.means),state:/^(quiet|watch|seen)$/.test(x.state)?x.state:"quiet",date:S(x.date),refs:posts(x.refs)})),
  // Report: one paper, its main point first.
  papers:A(c.papers).map(x=>({id:id(x),kind:pick1(x.kind,PAPERS,"assess"),title:S(x.title),lead:S(x.lead),body:S(x.body),gaps:S(x.gaps),next:S(x.next),q:ids(x.q),judg:ids(x.judg),refs:posts(x.refs),state:/^(draft|check|ready)$/.test(x.state)?x.state:"draft",by:S(x.by),checker:S(x.checker),level:pick1(x.level,LEVELS,"inside"),date:S(x.date),time:S(x.time)})),
  // Share and act: who got which paper, what was done, and what the reader said.
  sends:A(c.sends).map(x=>({id:id(x),p:+x.p||0,to:S(x.to),how:S(x.how),state:/^(wait|sent|read)$/.test(x.state)?x.state:"wait",date:S(x.date),time:S(x.time)})),
  acts:A(c.acts).map(x=>({id:id(x),p:+x.p||0,text:S(x.text),who:S(x.who),due:S(x.due),state:/^(todo|doing|done|stop)$/.test(x.state)?x.state:"todo",result:S(x.result)})),
  feed:A(c.feed).map(x=>({id:id(x),p:+x.p||0,by:S(x.by),ok:/^(yes|part|no)$/.test(x.ok)?x.ok:"yes",text:S(x.text),date:S(x.date),q:+x.q||0})),
  // Protection: names that stay hidden in papers, who may read what, and regular checks (key: date last done).
  masks:A(c.masks).map(x=>({id:+x.id,name:S(x.name),why:S(x.why)})).filter(x=>who.has(x.id)&&x.name),
  readers:A(c.readers).map(x=>({id:id(x),name:S(x.name),role:S(x.role),level:pick1(x.level,LEVELS,"inside")})),
  checks:Object.fromEntries(Object.entries(c.checks&&typeof c.checks==="object"?c.checks:{}).filter(([,v])=>typeof v==="string"))};
}
// A deleted post leaves every desk. Papers renumber their evidence first.
function cycleDrop(l){
 const c=db.cycle,no=i=>!l.includes(i);if(typeof writeDropRefs==="function")writeDropRefs(l);for(const x of[...c.tasks,...c.signs,...c.papers])x.refs=x.refs.filter(no);
 c.judg.forEach(j=>j.refs=j.refs.filter(r=>no(r.id)));c.done=c.done.filter(no);c.drop=c.drop.filter(no);c.trans=c.trans.filter(t=>no(t.id));
}
const cy=()=>db.cycle,questOf=id=>db.plan.find(x=>x.id===+id),questName=id=>questOf(id)?.text||"";
// Shared parts for the desks.
const questSelect=(v,name="q",none="No question")=>`<select name="${name}"><option value="0">${none}</option>${db.plan.map(x=>`<option dir="auto" value="${x.id}"${x.id===+v?" selected":""}>${esc(cut1(x.text,90))}</option>`).join("")}</select>`;
const optsOf=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${k}"${k===String(v)?" selected":""}>${n}</option>`).join("");
const deskEmpty=(h,p,btn="")=>`<div class="zero"><h2>${h}</h2><p>${p}</p>${btn?`<div>${btn}</div>`:""}</div>`;
const lateDue=(d,done)=>!done&&!!d&&d<isoToday();
// What waits at a desk: {n: how many, say: "3 to chase"}. Zero means the desk is clear.
const waiting=k=>{try{return DESK[k]?.waiting?.()||{n:0,say:""}}catch(e){console.warn(k,e);return{n:0,say:""}}};
let myDesk=(()=>{try{return localStorage.getItem("canvasAtlasDesk")||""}catch(e){return""}})();if(myDesk&&!DESK_INFO[myDesk])myDesk="";
function ring(on,w){
 const R=118,C=170,at=i=>{const a=(i*60-90)*Math.PI/180;return[C+R*Math.cos(a),C+R*Math.sin(a)]},arc=i=>{const r=Math.PI/180,a=(i*60-90+19)*r,b=(i*60-30-(i===4?29:19))*r;return`<path d="M${C+R*Math.cos(a)} ${C+R*Math.sin(a)}A${R} ${R} 0 0 1 ${C+R*Math.cos(b)} ${C+R*Math.sin(b)}" marker-end="url(#cyA)"/>`};
 return`<div class="cyring"><svg viewBox="0 0 340 340" aria-hidden="true"><defs><marker id="cyA" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>${STEPS.map((k,i)=>arc(i)).join("")}</svg>${STEPS.map((k,i)=>{const[x,y]=at(i),n=w[k].n;return`<button data-act="desk" data-v="${k}" class="${k===on?"on":""}${n?" has":""}" style="left:${x/3.4}%;top:${y/3.4}%" aria-label="${DESK_INFO[k].n}">${icon(DESK_INFO[k].i)}${n?`<em>${n>99?"99+":n}</em>`:""}<small>${DESK_INFO[k].n}</small></button>`}).join("")}<button class="cyg" data-act="desk" data-v="guard" aria-label="${DESK_INFO.guard.n}">${icon("lock")}${w.guard.n?`<em>${w.guard.n}</em>`:""}<small>${DESK_INFO.guard.n}</small></button></div>`;
}
const deskBar=(k,w)=>`<nav class="cybar" aria-label="Steps">${STEPS.map((s,i)=>`${i?`<i>${icon("down")}</i>`:""}<button data-act="desk" data-v="${s}" class="${s===k?"on":""}" aria-current="${s===k?"step":"false"}">${DESK_INFO[s].n}${w[s].n?'<em class="cyd"></em>':""}</button>`).join("")}<span></span><button data-act="desk" data-v="guard" class="${k==="guard"?"on":""}">${icon("lock")}${DESK_INFO.guard.n}${w.guard.n?'<em class="cyd"></em>':""}</button></nav>`;
function cycleTab(){
 const w=Object.fromEntries(Object.keys(DESK_INFO).map(k=>[k,waiting(k)])),k=cs.desk??myDesk;
 if(k&&DESK[k]){const f=DESK_INFO[k];return`<div class="cyc">${deskBar(k,w)}<header class="cyh"><button class="ghost sq" data-act="desk" data-v="" aria-label="Whole cycle">${icon("undo")}</button><div><h2>${f.n}</h2><p>${f.d}</p></div><label class="chk cymine"><input type="checkbox" data-mydesk="${k}"${myDesk===k?" checked":""}>This is my desk</label></header><div class="desk desk-${k}">${DESK[k].draw()}</div></div>`}
 // The first step that has something waiting is what comes next.
 const next=[...STEPS,"guard"].find(k=>w[k].n)||(db.plan.length?"":"lead"),f=DESK_INFO[next];
 return`<div class="cyc cyall">${ring("",w)}<div class="cynext">${next?`<small>Next</small><h2>${f.n}</h2><p>${w[next].say||f.d}</p><button class="solid" data-act="desk" data-v="${next}">Open ${f.n}</button>`:`<h2>Nothing is waiting.</h2><p>Every question is answered, shared and followed up.</p><button class="soft" data-act="desk" data-v="lead">Ask something new</button>`}<p class="mute">Work goes round in this order. What readers say at the end becomes the next question.</p></div></div>`;
}
document.addEventListener("change",e=>{const k=e.target.dataset?.mydesk;if(!k)return;myDesk=e.target.checked?k:"";cs.desk=k;try{localStorage.setItem("canvasAtlasDesk",myDesk)}catch(x){}toast(myDesk?"This desk opens first from now on":"The whole cycle opens first from now on")});
Object.assign(ACT,{desk(e){cs.desk=e.dataset.v;drawCase();caseEl.scrollTop=0}});
const goDesk=k=>{cs.desk=k;cs.tab="cycle";go("case");drawCase()};
