// Report desk. Turns judgements into one short paper: main point first, then why, what we do not know, and what to watch.
// The app writes the first draft from what is saved. A second person checks it before it is shared.
let writeSt={id:0,all:false,ev:false,last:"",fresh:true};
ICONS.writeAlert='<path d="M12 4.500l8.500 15h-17zM12 10.500v4M12 17h.01"/>';
const WRITE_KIND={flash:["writeAlert","Something needs attention now."],daily:["steps","What is new in the last 24 hours."],assess:["report","What we think, how likely it is, and why."],brief:["comment","Short points to say out loud."]};
const WRITE_STATE={draft:"Draft",check:"To check",ready:"Ready"},WRITE_FIELDS=["lead","body","gaps","next"];
const writeOf=id=>cy().papers.find(p=>p.id===+id),writeNow=()=>writeOf(writeSt.id);
// Text that is saved or copied is not swapped by the page, so it is put into Bangla here.
const writeTx=s=>lang==="bn"?bangla(s)??s:s;
const writeDot=s=>(s=s.trim())&&!/[.?!।…:]$/.test(s)?s+(/[\u0980-\u09ff]/.test(s.slice(-12))?"।":"."):s,writeBare=s=>s.trim().replace(/[.।]+$/,"");
const writeWords=s=>s.trim().split(/\s+/).filter(Boolean).length;
const writeLong=d=>{const x=new Date(d+"T12:00");return isNaN(x)?"":x.toLocaleDateString(LOC(),{day:"numeric",month:"long",year:"numeric"})};

// Hidden names. Every real name, and every username, of a masked person is replaced by the code name.
const writeEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function writeMasks(){
 const l=[];(db.cycle?.masks||[]).forEach(m=>{const w=profOf(m.id);if(w&&m.name)[w.name,...w.accounts.map(a=>a.handle)].forEach(n=>{n=(n||"").normalize("NFC").trim().replace(/^@/,"");if(n.length>1&&fold(n)!==fold(m.name))l.push({n,to:m.name,w})})});
 return l.sort((a,b)=>b.n.length-a.n.length);
}
// Bangla adds endings to a name without a space, so there only the start of the word has to match.
const writeFind=n=>`(?<![\\p{L}\\p{M}\\p{N}])@?${n.split(/\s+/).map(writeEsc).join("\\s+")}${/[\u0980-\u09ff]$/.test(n)?"":"(?![\\p{L}\\p{M}\\p{N}])"}`;
function writeHide(text){
 const s=String(text??""),l=writeMasks();if(!s||!l.length)return s;
 const key=x=>fold(x).replace(/^@/,"").replace(/\s+/g," "),to=new Map(l.map(m=>[key(m.n),m.to]));
 return s.normalize("NFC").replace(new RegExp(l.map(m=>writeFind(m.n)).join("|"),"giu"),x=>to.get(key(x))??x);
}
// Part of a hidden name, such as a surname on its own. It is not replaced, because others may share it.
function writeHalf(text){
 const s=writeHide(text);return writeMasks().filter(m=>m.w.type==="person").flatMap(m=>m.n.split(/\s+/).filter(x=>!fold(m.to).includes(fold(x)))).find(x=>x.length>3&&new RegExp(writeFind(x),"iu").test(s))||"";
}

// The first draft
const writeSay=j=>{if(typeof thinkSay==="function")try{const s=thinkSay(j);if(typeof s==="string"&&s.trim())return writeDot(s)}catch(e){console.warn(e)}const o=ODDS[j.odds]||ODDS[3];return`${writeTx(o[0])} (${writeTx(o[1])}): ${writeDot(j.text)} ${writeDot(writeTx(CONF[j.conf]))}`};
const writeRank=l=>[...l].sort((a,b)=>!!questOf(b.q)?.top-!!questOf(a.q)?.top||["low","mid","high"].indexOf(b.conf)-["low","mid","high"].indexOf(a.conf)||Math.abs(b.odds-3)-Math.abs(a.odds-3));
const writeUsed=()=>new Set(cy().papers.flatMap(p=>p.judg)),writeJudg=()=>cy().judg.filter(j=>j.text.trim());
// Judgements on the most important questions that no paper has told anyone about.
const writeLeft=()=>{const u=writeUsed();return writeJudg().filter(j=>questOf(j.q)?.top&&!u.has(j.id))};
function writeDraft(kind,qs){
 const c=cy(),now=new Date,day=new Date(now-864e5).toLocaleDateString("en-CA"),drop=new Set(c.drop),refs=[],good=id=>{const p=postOf(id);return p&&p.trust!=="no"&&!drop.has(id)};
 const cite=ids=>uniq(ids).filter(good).map(id=>{let i=refs.indexOf(id);if(i<0){if(refs.length>=10)return"";i=refs.push(id)-1}return`[${i+1}]`}).join(""),end=(s,n)=>n?s+" "+n:s,daily=kind==="daily";
 const mine=x=>daily||!qs.length||qs.includes(x.q),quests=qs.map(questOf).filter(Boolean),recent=x=>x.date&&x.date>=day;
 const js=writeRank(writeJudg().filter(j=>daily?recent(j):mine(j))).slice(0,kind==="flash"?2:5),seen=c.signs.filter(s=>s.state==="seen"&&s.text&&mine(s)&&(!daily||recent(s)));
 const body=[],gaps=[],next=[];let lead="";
 const signSay=s=>end(tx("Warning sign seen: ","সতর্কতার লক্ষণ দেখা গেছে: ")+writeDot(s.text)+(s.means?" "+tx("It points to this: ","এর মানে হতে পারে: ")+writeDot(s.means):""),cite(s.refs));
 const why=j=>[j.why&&writeDot(j.why)].filter(Boolean).join(" ");
 const reason=(j,first)=>{const pro=cite(j.refs.filter(r=>r.side==="for").map(r=>r.id)),con=cite(j.refs.filter(r=>r.side==="against").map(r=>r.id));
  const s=[first?"":writeSay(j),why(j)].filter(Boolean).join(" ");
  return[end(s||(pro?tx("This rests on","এর ভিত্তি"):""),pro),con?tx("Some evidence points the other way","কিছু প্রমাণ উল্টো কথা বলে")+" "+con+tx(".","।"):"",j.assume.length?tx("This holds only if: ","এটা ঠিক থাকবে যদি: ")+writeDot(j.assume.map(writeBare).join("; ")):""].filter(Boolean).join(" ")};
 if(daily){
  const fresh=db.posts.filter(p=>p.saved>=now-864e5&&good(p.id)),upd=db.posts.filter(p=>!(p.saved>=now-864e5)&&p.old?.some(o=>o.at>=now-864e5)&&good(p.id)),rank={yes:0,likely:1,maybe:3,doubt:4},on=new Set(db.plan.flatMap(x=>x.refs)),val=p=>(rank[p.trust]??2)-(on.has(p.id)?2:0);
  const l=[...fresh].sort((a,b)=>val(a)-val(b)||b.saved-a.saved),show=l.slice(0,5),name=p=>p.title||cut1(p.text.replace(/\s+/g," ").trim(),110)||p.files?.[0]?.name||nameOf(p),n=fresh.length;
  const count=n?tx(`${n} new ${n===1?"item was":"items were"} saved in the last 24 hours.`,`গত 24 ঘণ্টায় ${n}টি নতুন জিনিস সেভ হয়েছে।`):upd.length?"":tx("Nothing new was saved in the last 24 hours.","গত 24 ঘণ্টায় নতুন কিছু সেভ হয়নি।"),chg=upd.length?tx(`${upd.length} older ${upd.length===1?"item was":"items were"} changed.`,`${upd.length}টি পুরোনো জিনিস বদলেছে।`):"";
  lead=seen[0]?signSay(seen[0]):js[0]?writeSay(js[0]):[count,chg].filter(Boolean).join(" ");
  if(seen.length||js.length)body.push([count,chg].filter(Boolean).join(" "));
  if(js.length&&!seen.length){const r=reason(js[0],true);if(r)body.push(r)}(seen.length?js:js.slice(1)).forEach(j=>body.push(reason(j)));seen.slice(1).forEach(s=>body.push(signSay(s)));
  const pts=show.map(p=>"- "+end(writeDot(name(p)),cite([p.id])));if(n>show.length)pts.push("- "+tx(`And ${n-show.length} more.`,`আরও ${n-show.length}টি।`));upd.slice(0,3).forEach(p=>pts.push("- "+tx("Changed: ","বদলেছে: ")+end(writeDot(name(p)),cite([p.id]))));if(pts.length)body.push(pts.join("\n"));
 }else{
  const hot=kind==="flash"&&seen[0],said=quests.find(x=>x.note);lead=hot?signSay(hot):js[0]?writeSay(js[0]):said?writeDot(said.note):"";
  if(js.length&&!hot){const r=reason(js[0],true);if(r)body.push(r)}(hot?js:js.slice(1)).forEach(j=>body.push(reason(j)));
  quests.forEach(x=>{if(js.some(j=>j.q===x.id))return;if(x.note&&lead!==writeDot(x.note))body.push(end(writeDot(x.note),cite(x.refs)));else if(x.note)body.push(end(tx("This rests on","এর ভিত্তি"),cite(x.refs)))});
  if(kind!=="flash")seen.slice(0,3).forEach(s=>body.push(signSay(s)));
  if(!js.length&&!refs.length)cite(quests.flatMap(x=>x.refs));
 }
 // What we do not know: open questions, requests still out, and searches that found nothing.
 const answered=new Set(writeJudg().map(j=>j.q)),open=(daily?db.plan.filter(x=>x.top):quests).filter(x=>x.state!=="done"&&!answered.has(x.id)&&!x.note);
 open.forEach(x=>gaps.push(tx("No answer yet: ","এখনও উত্তর নেই: ")+writeDot(x.text)));
 c.tasks.filter(t=>t.text&&mine(t)&&t.state==="none"&&!daily).forEach(t=>gaps.push(tx("We looked and found nothing: ","খোঁজা হয়েছে, কিছু পাওয়া যায়নি: ")+writeDot(t.text)));
 c.tasks.filter(t=>t.text&&mine(t)&&t.state==="out").forEach(t=>gaps.push(tx("Asked, still waiting: ","চাওয়া হয়েছে, উত্তর আসেনি: ")+writeDot(t.text)));
 if(js[0]?.conf==="low"&&!daily)gaps.push(tx("Our confidence in the main point is low.","আসল কথাটির ওপর আমাদের আস্থা কম।"));
 c.signs.filter(s=>s.text&&s.state!=="seen"&&mine(s)).sort((a,b)=>(b.state==="watch")-(a.state==="watch")).slice(0,3).forEach(s=>next.push(tx("Watch for: ","খেয়াল রাখুন: ")+writeDot(s.text)+(s.means?" "+tx("It would mean: ","এর মানে হবে: ")+writeDot(s.means):"")));
 js.filter(j=>j.change).slice(0,2).forEach(j=>next.push(tx("We would think again if: ","আমরা আবার ভাবব যদি: ")+writeDot(j.change)));
 if(daily)c.tasks.filter(t=>t.text&&t.due&&/^(plan|out)$/.test(t.state)).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,2).forEach(t=>next.push(tx("Due ","শেষ তারিখ ")+writeLong(t.due)+": "+writeDot(t.text)));
 const q1=questOf(js[0]?.q)||quests[0],few=l=>uniq(l).slice(0,kind==="flash"?3:5).join("\n"),out={kind,title:daily?writeLong(isoToday()):q1?.text||cut1(js[0]?.text||"",90),lead,body:body.filter(Boolean).join("\n\n"),gaps:few(gaps),next:few(next)};
 for(const k of["title",...WRITE_FIELDS])out[k]=writeHide(out[k]);
 return{...out,q:daily?[]:quests.map(x=>x.id),judg:js.map(j=>j.id),refs};
}
function writeStart(kind,qs){
 const last=[...cy().papers].reverse().find(p=>p.by),p={id:uid(),...writeDraft(kind,qs),state:"draft",by:last?.by||db.report?.by||"",checker:"",level:"inside",date:isoToday(),time:new Date().toTimeString().slice(0,5)};
 writeSt={...writeSt,id:p.id,ev:false,last:"",at:null};cs.desk="write";change(()=>cy().papers.push(p));caseEl.scrollTop=0;toast("The first draft is ready to edit",["Undo",undo]);
}
function writeForm(){
 const left=new Set(writeLeft().map(j=>j.q)),has1=new Set(writeJudg().map(j=>j.q)),l=[...db.plan].sort((a,b)=>left.has(b.id)-left.has(a.id)||has1.has(b.id)-has1.has(a.id)||!!b.top-!!a.top),on=left.size?left:new Set(l.filter(x=>has1.has(x.id)).slice(0,1).map(x=>x.id)),row=x=>`<label class="chk"><input type="checkbox" name="q${x.id}"${on.has(x.id)?" checked":""}><span dir="auto">${esc(cut1(x.text,140))}</span></label>`;
 openDialog(`<h2>New report</h2><div class="write-kinds" role="radiogroup" aria-label="Kind">${Object.entries(PAPERS).map(([k,n])=>`<label><input type="radio" name="kind" value="${k}"${k==="assess"?" checked":""}><span>${icon(WRITE_KIND[k][0])}<b>${n}</b><small>${WRITE_KIND[k][1]}</small></span></label>`).join("")}</div>${l.length?`<fieldset class="write-qs"><legend>Which questions does it answer?</legend>${l.slice(0,6).map(row).join("")}${l.length>6?`<details><summary>Show more</summary>${l.slice(6).map(row).join("")}</details>`:""}</fieldset>`:""}<p>The app writes a first draft from your judgements and evidence. You can change every word.</p>${FOOT("Write the draft")}`,d=>{writeStart(pick1(d.kind,PAPERS,"assess"),db.plan.filter(x=>d["q"+x.id]).map(x=>x.id))});
}

// The paper as the reader sees it. Also used by other desks: writePaper(p) gives HTML, writeText(p) plain text.
const WRITE_HEAD={body:"Why we think so",gaps:"What we do not know",next:"What to watch or do next"},writeHead=(p,k)=>k==="body"&&p.kind==="daily"?"What is new":WRITE_HEAD[k];
const writeMark=p=>"Who may read this: "+LEVELS[p.level];
const writeWhen=p=>p.date?has("staff")?dtg(p.date,p.time):writeLong(p.date):"";
const writeRefs=p=>p.refs.map((id,i)=>({n:i+1,o:postOf(id)})).filter(x=>x.o),writeRef=o=>writeHide(`${nameOf(o)}: ${cut1((o.title||o.text||o.files?.[0]?.name||"").replace(/\s+/g," ").trim(),110)}`);
function writeProse(p,s){
 const line=x=>esc(x).replace(/\[(\d{1,2})\]/g,(m,n)=>+n>0&&+n<=p.refs.length?`<sup>${n}</sup>`:m).replace(/<\/sup><sup>/g,", ").replace(/\s+<sup>/g,"<sup>"),out=[];
 writeHide(s).split(/\n/).map(x=>x.trim()).filter(Boolean).forEach(x=>{const li=/^[-•*]\s+/.test(x),t=line(x.replace(/^[-•*]\s+/,"")),l=out.at(-1);li?l?.li?l.li.push(t):out.push({li:[t]}):out.push({t})});
 return out.map(x=>x.li?`<ul>${x.li.map(t=>`<li dir="auto">${t}</li>`).join("")}</ul>`:`<p dir="auto">${x.t}</p>`).join("");
}
// Short separate lines read better as points.
const writePoints=s=>s.trim().includes("\n")?s.split("\n").map(x=>x.trim()&&!/^[-•*]\s/.test(x.trim())?"- "+x.trim():x).join("\n"):s;
function writePaper(p){
 const refs=writeRefs(p),sec=k=>p[k].trim()?`<section><h2>${writeHead(p,k)}</h2>${writeProse(p,k==="body"?p[k]:writePoints(p[k]))}</section>`:"",who=(l,n)=>n?`<span><span>${l}</span> <span dir="auto">${esc(writeHide(n))}</span></span>`:"",mark=`<p class="mark">${writeMark(p)}</p>`;
 return`<article class="paper write-paper">${mark}<header><p class="write-kind"><b>${PAPERS[p.kind]}</b>${p.state==="ready"?"":"<em>Draft, not checked yet</em>"}</p><h1 dir="auto">${esc(writeHide(p.title||db.name))}</h1><p class="write-by">${who("Prepared by",p.by)}${p.state==="ready"?who("Checked by",p.checker):""}<span>${writeWhen(p)}</span></p></header>
 ${p.lead.trim()?`<div class="write-lead">${writeProse(p,p.lead)}</div>`:'<p class="write-none">The main point goes here.</p>'}${sec("body")}${sec("gaps")}${sec("next")}
 ${refs.length?`<section class="write-ev"><h2>What this rests on</h2><table><tbody>${refs.map(({n,o})=>`<tr><td>${n}</td><td dir="auto">${esc(writeRef(o))}</td><td>${o.date?has("staff")?dtg(o.date,o.time):writeLong(o.date):""}</td><td>${gradeCell(o)}</td></tr>`).join("")}</tbody></table></section>`:""}${mark}</article>`;
}
function writeText(p){
 const T=writeTx,h=writeHide,refs=writeRefs(p),mark=T(writeMark(p));
 return[mark,[T(PAPERS[p.kind])+(p.state==="ready"?"":", "+T("Draft, not checked yet")),h(p.title)||h(db.name),[p.by&&T("Prepared by")+" "+h(p.by),p.state==="ready"&&p.checker&&T("Checked by")+" "+h(p.checker),writeWhen(p)].filter(Boolean).join(", ")].join("\n"),h(p.lead).trim(),...["body","gaps","next"].filter(k=>p[k].trim()).map(k=>T(writeHead(p,k))+"\n"+h(k==="body"?p[k]:writePoints(p[k])).trim()),refs.length?T("What this rests on")+"\n"+refs.map(({n,o})=>`[${n}] ${writeRef(o)}${o.date?", "+writeLong(o.date):""}. ${T(TRUST[o.trust]||"Not checked")}`).join("\n"):"",mark].filter(Boolean).join("\n\n");
}
function writePrint(){
 const p=writeNow();if(!p)return;const st=document.createElement("style"),mk=JSON.stringify(writeTx(writeMark(p))).replace(/</g,""),t=document.title;
 st.textContent=`@media print{@page{@top-center{content:${mk};font:700 10pt Geist,"Anek Bangla",sans-serif}@bottom-center{content:${mk};font:700 10pt Geist,"Anek Bangla",sans-serif}}.write-paper .mark{display:none}}`;document.head.append(st);
 document.title=(writeHide(p.title)||writeHide(db.name)).replace(/[\\/:*?"<>|]/g," ");print();document.title=t;st.remove();
}

// Gentle checks. Only what needs a look is listed. Nothing here stops the work.
const WRITE_ODDS=/likely|about even|no chance|almost certain|সম্ভ|নিশ্চিত|অর্ধেক/i;
function writeLook(p){
 const l=[],all=[p.title,...WRITE_FIELDS.map(k=>p[k])].join("\n"),n=writeWords(p.lead),refs=writeRefs(p).map(x=>x.o),src=new Set(refs.map(o=>o.profile)),half=writeHalf(all),names=writeHide(all)!==all.normalize("NFC");
 if(names)l.push(["A hidden name is typed here. Readers will see the code name instead.",1]);
 if(half)l.push(["Part of a hidden name is still readable. Take it out.",1]);
 if(!n)l.push(["Write the main point."]);else if(n>40)l.push([`The main point has ${n} words. Under 40 is easier to read.`]);
 if(n&&p.kind!=="daily"&&!WRITE_ODDS.test(p.lead+" "+p.body))l.push(["Say how likely it is, for example Likely or Very unlikely."]);
 if(p.kind!=="daily"){if(!refs.length)l.push(["No evidence is added yet."]);else if(src.size===1)l.push(["Everything here comes from one source."])}
 if(refs.some(o=>o.trust==="no"))l.push(["One piece of evidence is marked false."]);
 if([...all.matchAll(/\[(\d{1,2})\]/g)].some(m=>!+m[1]||+m[1]>p.refs.length))l.push(["A number in the text points to no evidence."]);
 if(!p.gaps.trim())l.push(["Say what we do not know."]);
 const w=writeWords(all);if(w>450)l.push([`This is about ${w} words. One page holds about 450.`]);
 if(p.level==="open")l.push([refs.some(o=>cy().masks.some(m=>m.id===o.profile))?"Anyone may read this, and it uses a hidden source. Choose who may read it again.":"Anyone may read this report. Check that this is right."]);
 if(p.state==="check"&&writeSame(p.by,p.checker))l.push(["The writer and the checker are the same person."]);
 return l;
}
const writeSame=(a,b)=>!!a.trim()&&fold(a.trim())===fold(b.trim());
const writeLookHTML=p=>{const l=writeLook(p),loud=l.filter(x=>x[1]),calm=l.filter(x=>!x[1]),li=x=>`<li>${x[0]}</li>`;return(loud.length?`<ul class="write-loud" role="alert">${loud.map(li).join("")}</ul>`:"")+(calm.length?`<details${writeSt.look?" open":""} data-writelook><summary>${calm.length===1?"1 thing to look at":calm.length+" things to look at"}</summary><ul>${calm.map(li).join("")}</ul></details>`:"")};

// Pages: the list, and one paper
const writeRow=p=>`<button class="write-row" data-act="writeOpen" data-id="${p.id}">${icon(WRITE_KIND[p.kind][0])}<span><b dir="auto">${esc(writeHide(p.title||db.name))}</b><small><span>${PAPERS[p.kind]}</span><span>${writeLong(p.date)}</span></small></span>${p.state==="check"?`<em class="on"><span>To check</span>${p.checker?` <span dir="auto">${esc(writeHide(p.checker))}</span>`:""}</em>`:p.state==="draft"?"<em>Draft</em>":""}</button>`;
function writeList(){
 const l=cy().papers,late=(a,b)=>(b.date+b.time).localeCompare(a.date+a.time)||b.id-a.id,open=[...l.filter(p=>p.state==="draft").sort(late),...l.filter(p=>p.state==="check").sort(late)],done=l.filter(p=>p.state==="ready").sort(late),left=writeRank(writeLeft()),btn='<button class="solid" data-act="writeNew">New report</button>';
 if(!l.length&&!left.length)return deskEmpty("No reports yet.",writeJudg().length?"Choose a kind of report. The app writes the first draft from your judgements and evidence.":"Reports are written from judgements. Make one at the Analysis desk, or start with a daily summary.",btn+(writeJudg().length?"":'<button class="soft" data-act="desk" data-v="think">Open Analysis</button>'));
 const n=new Set(left.map(j=>j.q)).size,show=writeSt.all?open:open.slice(0,6);
 return`<div class="cbar"><span></span>${btn}</div>${left.length?`<section class="dcard write-hint"><div><small>${n===1?"An important question has an answer, but no report yet":n+" important questions have answers, but no report yet"}</small><b dir="auto">${esc(writeHide(questName(left[0].q)))}</b></div><button class="soft" data-act="writeHint">Write the draft</button></section>`:""}
 ${show.length?`<div class="write-list">${show.map(writeRow).join("")}</div>${open.length>show.length?`<button class="soft next" data-act="writeAll">Show more (${open.length-show.length} left)</button>`:""}`:left.length?"":'<p class="mute write-clear">No report is waiting.</p>'}
 ${done.length?`<details class="write-done"${writeSt.done?" open":""} data-writedone><summary>Finished reports</summary><div class="write-list">${done.slice(0,writeSt.old?999:6).map(writeRow).join("")}</div>${done.length>6&&!writeSt.old?`<button class="soft next" data-act="writeOld">Show more (${done.length-6} left)</button>`:""}</details>`:""}`;
}
function writeEvid(p){
 return`<details class="write-refs"${writeSt.ev?" open":""} data-writeev><summary>Evidence</summary>${p.refs.length?`<p class="mute">Tap a number to put it in the text.</p>`:""}${p.refs.map((id,i)=>{const o=postOf(id);return o?`<div class="ref"><button class="write-no" data-act="writeCite" data-v="${i+1}" aria-label="Put number ${i+1} in the text">${i+1}</button><button class="wrow" data-act="openPost" data-id="${id}"><b dir="auto">${esc(caseLabel(o))}</b>${o.trust==="yes"?"":trustTag(o)}</button><button class="ghost sq" data-act="writeUnref" data-v="${id}" aria-label="Remove">${icon("close")}</button></div>`:""}).join("")}<button class="soft" data-act="writeRef">Add evidence</button></details>`;
}
function writePage(p){
 const bar=(main,extra="")=>`<div class="cbar write-bar"><button class="ghost" data-act="writeBack">${icon("undo")}All reports</button><span></span>${extra}<button class="ghost" data-act="writeCopy">Copy as text</button><button class="ghost" data-act="writePrint">Save as PDF</button><button class="ghost sq" data-act="writeMore" aria-label="More" aria-haspopup="menu">${icon("more")}</button>${main}</div>`;
 if(p.state==="ready")return bar('<button class="solid" data-act="writeShare">Share it</button>','<button class="ghost" data-act="writeAgain">Edit again</button>')+`<div class="write-read" id="writePaper">${writePaper(p)}</div>`;
 const area=(k,l,ph,r)=>`<label>${l}<textarea data-write="${k}" rows="${r}" dir="auto" placeholder="${ph}">${esc(p[k])}</textarea></label>`,chk=p.state==="check";
 return bar(chk?'<button class="solid" data-act="writeReady">Mark as ready</button>':'<button class="solid" data-act="writeAsk">Ask for a check</button>',chk?'<button class="ghost" data-act="writeReturn">Send it back</button>':"")+`<div class="write-grid"><div class="write-edit">${chk?`<p class="write-with"><span>Read it as if you were the reader. Fix what is unclear, then mark it as ready.</span>${p.checker?`<small><span>Who checks it</span> <b dir="auto">${esc(p.checker)}</b></small>`:""}</p>`:p.back?`<p class="write-with"><span>The checker sent this report back.</span> <b class="pre" dir="auto">${esc(p.back)}</b></p>`:""}<div id="writeLook">${writeLookHTML(p)}</div>
 <label>Title<input data-write="title" value="${esc(p.title)}" dir="auto" autocomplete="off"></label>
 ${area("lead","Main point","What should the reader remember if they read only this?",3)}${area("body",writeHead(p,"body"),"The strongest reasons, in short sentences.",6)}${area("gaps",WRITE_HEAD.gaps,"What is still open, or could not be found?",3)}${area("next",WRITE_HEAD.next,"What would change this, and what should be done?",3)}
 <div class="two"><label>Prepared by<input data-write="by" value="${esc(p.by)}" dir="auto" autocomplete="off"></label><label>Who may read this<select data-write="level">${optsOf(LEVELS,p.level)}</select></label></div>${writeEvid(p)}</div><div class="write-view" id="writePaper">${writePaper(p)}</div></div>`;
}
// Takes evidence out and moves the numbers in the text along with it.
function writeCut(p,ids){ids.forEach(id=>{const i=p.refs.indexOf(id);if(i<0)return;p.refs.splice(i,1);WRITE_FIELDS.forEach(k=>p[k]=p[k].replace(/( ?)\[(\d{1,2})\](?=(\[?))/g,(m,sp,n,on)=>+n===i+1?on?sp:"":+n>i+1?m.replace(n,+n-1):m))})}
// For when posts are deleted: keeps the numbers in every paper right.
const writeDropRefs=ids=>(db.cycle?.papers||[]).forEach(p=>writeCut(p,ids.filter(i=>p.refs.includes(i))));
DESK.write={
 waiting(){const l=cy().papers,c=l.filter(p=>p.state==="check").length,d=l.filter(p=>p.state==="draft").length,q=new Set(writeLeft().map(j=>j.q)).size;return{n:c+d+q,say:c?c===1?"1 report to check":c+" reports to check":d?d===1?"1 draft to finish":d+" drafts to finish":q?q===1?"1 important answer is not in a report yet":q+" important answers are not in a report yet":""}},
 draw(){const p=writeNow();if(!p)return writeList();const gone=p.refs.filter(id=>!postOf(id));if(gone.length){writeCut(p,gone);save()}return writePage(p)}
};
const writePaint=()=>{const p=writeNow();if(!p)return;if($("writePaper"))$("writePaper").innerHTML=writePaper(p);if($("writeLook"))$("writeLook").innerHTML=writeLookHTML(p)};
// Typing changes the paper at once. One undo step is kept for each visit to a box.
caseEl.addEventListener("focusin",e=>{const k=e.target.dataset?.write;if(!k)return;writeSt.fresh=true;if(WRITE_FIELDS.includes(k))writeSt.last=k});
caseEl.addEventListener("focusout",e=>{if(WRITE_FIELDS.includes(e.target.dataset?.write))writeSt.at=e.target.selectionStart});
caseEl.addEventListener("input",e=>{const k=e.target.dataset?.write,p=k&&writeNow();if(!p)return;if(writeSt.fresh){remember();writeSt.fresh=false;drawBars()}p[k]=e.target.value;save();clearTimeout(writePaint.t);writePaint.t=setTimeout(writePaint,120)});
caseEl.addEventListener("toggle",e=>{const d=e.target.dataset;if(!d)return;if(d.writelook!==undefined)writeSt.look=e.target.open;if(d.writeev!==undefined)writeSt.ev=e.target.open;if(d.writedone!==undefined)writeSt.done=e.target.open},true);
const writeSet=(v,say)=>{const p=writeNow();if(!p)return;const id=p.id;change(()=>Object.assign(writeOf(id),v));caseEl.scrollTop=0;if(say)toast(say,["Undo",undo])};
function writeAskForm(){
 const p=writeNow();if(!p)return;clearTimeout(writePaint.t);const l=writeLook(p),names=uniq([...cy().papers.map(x=>x.checker),...cy().readers.map(x=>x.name)].filter(Boolean));
 openDialog(`<h2>Ask for a check</h2><p>A second person sees what the writer no longer sees.</p>${p.by.trim()?"":'<label>Who wrote it<input name="by" autocomplete="off" dir="auto"></label>'}<label>Who checks it<input name="who" value="${esc(p.checker)}" list="writeNames" autocomplete="off" dir="auto" autofocus></label>${dlist("writeNames",names)}<p class="err" hidden>Write the name of the checker.</p><p class="write-same" hidden>This is also the writer. Someone else will find more.</p>${l.length?`<div class="write-pre"><b>Worth a look first</b><ul>${l.slice(0,5).map(x=>`<li>${x[0]}</li>`).join("")}</ul><small>You can still send it.</small></div>`:""}${FOOT("Send to check")}`,d=>{if(!d.who.trim()){dlg.querySelector(".err").hidden=false;return false}writeSet({state:"check",back:"",checker:d.who.trim(),...(d.by?.trim()?{by:d.by.trim()}:{})},"Waiting for a check")});
 dlg.querySelector("form").addEventListener("input",()=>{const f=dlg.querySelector("form");dlg.querySelector(".write-same").hidden=!writeSame(f.elements.by?.value??p.by,f.elements.who.value)});
}
Object.assign(ACT,{writeNew:()=>writeForm(),writeOpen(e){writeSt.id=+e.dataset.id;writeSt.last="";writeSt.at=null;drawCase();caseEl.scrollTop=0},writeBack(){writeSt.id=0;drawCase();caseEl.scrollTop=0},writeAll(){writeSt.all=true;drawCase()},writeOld(){writeSt.old=true;drawCase()},
 writeHint(){writeStart("assess",uniq(writeRank(writeLeft()).map(j=>j.q)).slice(0,3))},writeAsk:writeAskForm,
 writeReady(){writeSet({state:"ready",back:"",date:isoToday(),time:new Date().toTimeString().slice(0,5)},"The report is ready to share")},writeAgain(){writeSet({state:"draft"},"Open for editing again")},writeReturn(){const id=writeSt.id;ask({title:"Send it back",label:"What should be fixed?",ok:"Send back"},t=>{if(writeOf(id))writeSet({state:"draft",back:t},"Sent back to the writer")})},writeShare(){cs.paper=writeSt.id;goDesk("act");caseEl.scrollTop=0},
 writeCopy(){const p=writeNow();if(p)copy(writeText(p))},writePrint,
 writeMore(e){const id=writeSt.id,p=writeNow();if(!p)return;under(e,[...(p.state==="draft"?[["Write the draft again",()=>writeSet(writeDraft(p.kind,p.q),"Written again from what is saved now")]]:[]),["Delete report",()=>{writeSt.id=0;change(()=>cy().papers=cy().papers.filter(x=>x.id!==id));toast("Report deleted",["Undo",undo])},"bad"]])},
 writeRef(){const id=writeSt.id;pickPost("Add evidence","",v=>{writeSt.ev=true;change(()=>{const p=writeOf(id);if(p&&!p.refs.includes(v))p.refs.push(v)})})},
 writeUnref(e){const id=writeSt.id,v=+e.dataset.v;writeSt.ev=true;change(()=>writeCut(writeOf(id),[v]));toast("Removed",["Undo",undo])},
 // Puts [2] where the cursor was last.
 writeCite(e){const t=caseEl.querySelector(`[data-write="${writeSt.last||"body"}"]`);if(!t)return;const at=Math.min(writeSt.at??1e9,t.value.length),s=`[${e.dataset.v}]`;t.focus();t.setRangeText((at&&!/[\s\]]$/.test(t.value.slice(0,at))?" ":"")+s,at,at,"end");t.dispatchEvent(new Event("input",{bubbles:true}))}});
