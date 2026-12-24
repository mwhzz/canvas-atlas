// Protection: hide names in papers, say who may read what, look for one source posing as many, and keep a few regular checks.
let guardView={open:"",row:"",all:false};
const GUARD_RANK={open:0,inside:1,close:2},GUARD_MAY={open:"Reports for anyone",inside:"Also reports for our team",close:"Also reports for named people"};
const GUARD_WORDS={
 en:["Amber Azure Brisk Calm Cedar Copper Coral Early Gentle Grey Hazel Indigo Ivory Late Maple Mellow Misty Olive Pale Plain Quiet Round Silver Simple Slow Soft Steady Still Tall Velvet Violet Warm Wide Windy".split(" "),
  "Anchor Basket Bell Bench Bottle Button Candle Carpet Chair Cloud Comet Compass Cup Curtain Drum Feather Fern Kettle Ladder Lamp Lantern Meadow Mirror Needle Pebble Pencil Pillow Planet Ribbon Shelf Spoon Table Teapot Thimble Umbrella Window".split(" ")],
 bn:["নীল সবুজ হলুদ সাদা ধূসর বেগুনি কমলা রুপালি শান্ত ধীর নরম গোল লম্বা ছোট হালকা উষ্ণ শীতল সরল মৃদু নতুন পুরোনো উজ্জ্বল".split(" "),
  "জানালা বোতাম চামচ কলসি পেয়ালা আয়না বালিশ পর্দা ছাতা ঘণ্টা মই ঝুড়ি পেনসিল চেয়ার টেবিল প্রদীপ পাতা পালক মেঘ তারা নুড়ি সুতা কেটলি তাক".split(" ")]};
const guardMasks=()=>cy().masks.filter(m=>profOf(m.id));
// Words that could point at the person: from the name, the usernames and what is written about them.
const guardWordsOf=s=>fold(String(s||"")).match(/[\p{L}\p{M}\p{N}]{3,}/gu)||[];
const guardHints=(code,w)=>{const c=fold(code);return!!w&&([w.name,...w.accounts.map(a=>a.handle)].flatMap(guardWordsOf).some(x=>c.includes(x))||guardWordsOf([w.field,w.country,w.bio].join(" ")).some(x=>guardWordsOf(code).includes(x)))};
const guardTaken=(code,id)=>guardMasks().some(m=>m.id!==id&&fold(m.name)===fold(code.trim()))||db.profiles.some(p=>fold(p.name)===fold(code.trim()));
function guardSuggest(w){
 const[a,b]=GUARD_WORDS[lang==="bn"?"bn":"en"],one=l=>l[crypto.getRandomValues(new Uint32Array(1))[0]%l.length],used=new Set(guardMasks().flatMap(m=>guardWordsOf(m.name)));let s="";
 for(let i=0;i<60;i++){s=one(a)+" "+one(b);if(!guardTaken(s,0)&&!guardHints(s,w)&&(i>30||!guardWordsOf(s).some(x=>used.has(x))))break}return s;
}
const guardLocked=()=>!!vault?.write;

// Who got which paper. A name is matched with the list, then a role. Two people with one role count as the one who may read less.
function guardReader(to){const k=fold(to.trim()),l=cy().readers;return l.find(r=>fold(r.name.trim())===k)||l.filter(r=>r.role&&fold(r.role.trim())===k).sort((a,b)=>GUARD_RANK[a.level]-GUARD_RANK[b.level])[0]}
const guardNames=to=>guardReader(to)?[to.trim()]:to.split(/[,;&\n]/).map(x=>x.trim()).filter(Boolean);
const guardSeen=k=>Object.hasOwn(cy().checks,"seen-"+k);
function guardSends(){
 const c=cy(),out=[];for(const s of c.sends){const p=c.papers.find(p=>p.id===s.p);if(!p||p.level==="open")continue;
  for(const to of guardNames(s.to)){const r=guardReader(to),key=mark([s.id,p.level,fold(to)].join("|"));if(r&&GUARD_RANK[r.level]>=GUARD_RANK[p.level]||guardSeen(key))continue;out.push({s,p,to,r,key,real:!!r||p.level==="close"||c.readers.length>0})}}
 return out;
}

// Things that lead back to one origin. Worked out once and kept until something changes.
function guardLink(u){try{const x=new URL(u.replace(/[).,;:!?\]।]+$/,""));for(const k of[...x.searchParams.keys()])if(/^(utm_|fbclid|gclid|igsh|si$|ref$)/.test(k))x.searchParams.delete(k);const s=x.hostname.replace(/^(www|m)\./,"").toLowerCase()+x.pathname.replace(/\/+$/,"")+x.search;return x.pathname.length>1||x.search?s:""}catch(e){return""}}
function guardOrigins(){
 const X=index();if(X.guard)return X.guard;const away=new Set(cy().drop),posts=db.posts.filter(p=>p.trust!=="no"&&!away.has(p.id)),by={link:new Map,text:new Map,file:new Map},add=(k,v,id)=>{if(v){const m=by[k];m.has(v)?m.get(v).add(id):m.set(v,new Set([id]))}};
 posts.forEach(p=>{[p.link,...(p.text.match(URL_RE)||[])].forEach(u=>u&&add("link",guardLink(u),p.id));(p.files||[]).forEach(f=>add("file",f.sha,p.id))});
 // Two texts count as the same when most runs of five words are in both.
 const runs=new Map,size=new Map;posts.forEach(p=>{const w=fold(p.text.replace(URL_RE," ")).match(/[\p{L}\p{M}\p{N}]+/gu)||[];if(w.length<12)return;const s=new Set;for(let i=0;i+5<=w.length;i++)s.add(w.slice(i,i+5).join(" "));size.set(p.id,s.size);s.forEach(x=>runs.has(x)?runs.get(x).push(p.id):runs.set(x,[p.id]))});
 const both=new Map;runs.forEach(l=>{if(l.length<2||l.length>40)return;for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const k=l[i]+"|"+l[j];both.set(k,(both.get(k)||0)+1)}});
 const up=new Map,top=x=>{while(up.has(x))x=up.get(x);return x},tie=(a,b)=>{a=top(a);b=top(b);if(a!==b)up.set(a,b)};
 both.forEach((n,k)=>{const[a,b]=k.split("|").map(Number);if(n/Math.min(size.get(a),size.get(b))>=.6)tie(a,b)});posts.forEach(p=>{if(size.has(p.id))add("text",top(p.id),p.id)});
 const ok=new Set(posts.map(p=>p.id)),groups=["link","text","file"].flatMap(k=>[...by[k].values()].map(s=>({k,ids:[...s]}))).concat(openMatches().filter(m=>m.kind==="picture").map(m=>({k:"picture",ids:m.items.map(o=>o.id).filter(i=>ok.has(i))}))).filter(g=>g.ids.length>1);
 return X.guard={posts,groups};
}
const guardSite=p=>{if(p.platform!=="web")return"";try{const h=new URL(p.link).hostname.replace(/^www\./,"").toLowerCase();return SHARED.test(h)?"":h}catch(e){return""}};
// What all of these have in common: "" when they come from at least two separate places.
function guardOne(ids){
 if(ids.length===1)return"one";const l=ids.map(postOf),same=f=>{const v=f(l[0]);return!!v&&l.every(p=>f(p)===v)};
 if(same(p=>nameOf(p)==="Unknown"?0:p.profile))return"source";if(same(guardSite))return"site";
 // Two items are joined by a shared source, site, link, text or picture. If the joins reach all of them, there is one origin.
 const g=guardOrigins().groups,near=(a,b)=>nameOf(a)!=="Unknown"&&a.profile===b.profile||guardSite(a)&&guardSite(a)===guardSite(b)||g.some(x=>x.ids.includes(a.id)&&x.ids.includes(b.id)),got=[l[0]],left=l.slice(1);
 for(let i=0;i<got.length;i++)for(let j=left.length-1;j>=0;j--)if(near(got[i],left[j]))got.push(...left.splice(j,1));return left.length?"":"origin";
}
const GUARD_SAME={link:"lead back to the same page",text:"carry the same text",picture:"show the same picture",file:"hold the same file"};
function guardFinds(){
 const c=cy(),out=[],add=(kind,say,what,ids,go)=>{const key=mark(kind+what+[...ids].sort().join());out.push({key,say,what,ids,go})},live=l=>uniq(l).filter(i=>postOf(i)&&postOf(i).trust!=="no"&&!c.drop.includes(i));
 const lean=(kind,noun,what,ids,go)=>{ids=live(ids);const o=ids.length&&guardOne(ids);if(o)add(kind,o==="one"?`This ${noun} rests on one item.`:`${ids.length===2?"Both":`All ${ids.length}`} items behind this ${noun} ${{source:"come from the same source",site:"come from the same website",origin:"lead back to one origin"}[o]}.`,what,ids,go)};
 const pro=l=>l.filter(r=>r.side==="for").map(r=>r.id);
 c.judg.forEach(j=>lean("j","judgement",j.text,pro(j.refs),"think"));
 db.claims.forEach(x=>{if(x.verdict==="true"||x.verdict==="mostly")lean("c","claim",x.text,pro(x.refs),"claims")});
 db.plan.forEach(x=>{if(x.state==="done"&&!c.judg.some(j=>j.q===x.id))lean("q","answer",x.text,x.refs,"lead")});
 const{posts,groups}=guardOrigins(),told=new Set;
 // Copies that already explain a finding above are told there, not a second time.
 const lump=out.filter(f=>f.ids.length>1);lump.forEach(f=>f.because=uniq(groups.map(g=>[g.k,g.ids.filter(i=>f.ids.includes(i)).length]).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${n<f.ids.length?n:n===2?"Both":"All "+n} of them ${GUARD_SAME[k]}.`)));
 groups.filter(g=>!lump.some(f=>g.ids.every(i=>f.ids.includes(i)))).filter(g=>uniq(g.ids.map(i=>postOf(i).profile)).length>1).sort((a,b)=>b.ids.length-a.ids.length).forEach(g=>{const k=[...g.ids].sort().join();if(told.has(k))return;told.add(k);const p=postOf(g.ids[0]);add("g",`${g.ids.length} items from different sources ${GUARD_SAME[g.k]}.`,p.title||p.text||caseLabel(p),g.ids)});
 const used=new Set([...c.judg.flatMap(j=>pro(j.refs)),...db.claims.flatMap(x=>pro(x.refs)),...db.plan.flatMap(x=>x.refs)]),bad=new Map;db.posts.forEach(p=>{if(p.trust==="no"&&nameOf(p)!=="Unknown")bad.set(p.profile,[...(bad.get(p.profile)||[]),p.id])});
 bad.forEach((l,w)=>{const rest=posts.filter(p=>p.profile===w&&used.has(p.id)).map(p=>p.id);if(rest.length)add("s",`${plural(l.length,"item")} from this source ${l.length===1?"was":"were"} found false. ${rest.length===1?"Another is":`${rest.length} others are`} used as evidence.`,nameOf(postOf(l[0])),[...rest,...l])});
 return out;
}

// Regular checks. The app looks for itself where it can. "late" is only true for something that was done once and is now overdue.
const guardAge=d=>dayNo(d)===null?0:dayNo(isoToday())-dayNo(d);
function guardChecks(){
 const c=cy(),l=[],t=lastBackup(),age=t?Math.floor((Date.now()-t)/DAY):null,auto=fold1&&foldState==="on",hid=guardMasks().length;
 l.push({k:"lock",n:"Password lock",how:"Always",due:!guardLocked(),done:"On",late:false,say:"Anyone who can use this device can open the case.",btn:"Lock with a password"});
 // Before the first backup the app itself writes a date six days old, so from six days on it is only called due.
 l.push({k:"backup",n:"Backup",how:"Every week",due:!auto&&(age===null||age>=6),done:auto?"Saved by itself":"Done "+when(new Date(t).toLocaleDateString("en-CA")),late:!auto&&age>7,say:"There is no backup from this week.",btn:"Back up now"});
 const review=(k,n,how,days)=>{const d=c.checks[k];l.push({k,n,how,due:!d||guardAge(d)>=days,done:"Done "+when(d||""),late:!!d&&guardAge(d)>=days,say:"See if the list is still right.",btn:"Look at the list"})};
 if(c.readers.length)review("readers","Who may read","Every month",30);if(hid)review("names","Hidden names","Every 3 months",90);return l;
}
const guardUsed=()=>{const c=cy();return!!(c.masks.length||c.readers.length||Object.keys(c.checks).length)};
const guardTrouble=()=>{const used=guardUsed();return{send:uniq(guardSends().filter(x=>x.real).map(x=>x.p.id)).length,lock:guardMasks().length&&!guardLocked()&&canLock()?1:0,late:used?guardChecks().filter(x=>x.late).length:0}};

const guardRow=(id,head,body)=>{const on=guardView.row===id;return`<li class="guard-row${on?" on":""}"><button class="guard-tap" data-act="guardRow" data-v="${id}" aria-expanded="${on}">${head}${icon("down")}</button>${on?`<div class="guard-in">${body}</div>`:""}</li>`};
const guardAsk=k=>{const x=guardChecks().find(x=>x.k===k);return x?.due?`<div class="guard-ask"><span>Is this list still right?</span><button class="soft" data-act="guardDone" data-v="${k}">Yes, still right</button></div>`:""};
function guardHidden(){
 const l=guardMasks(),n=guardView.all?l.length:6;
 return`${l.length?`<ul class="guard-list">${l.slice(0,n).map(m=>{const w=profOf(m.id);return`<li class="guard-row"><button class="guard-tap" data-act="guardMask" data-id="${m.id}">${avatar(w)}<span><b dir="auto">${esc(m.name)}</b><small><span>Real name</span> <span dir="auto">${esc(w.name)}</span></small></span>${m.why?`<small class="guard-why" dir="auto">${esc(m.why)}</small>`:""}<em>Change</em></button></li>`}).join("")}</ul>${guardMore(l.length,n)}`:""}
 <p class="guard-note">Every report uses the code name. The case itself still holds the real name, and so do its backups. Pictures are not changed. ${guardLocked()?"A password protects the case.":"Only a password lock protects them."}</p>
 <div class="guard-do"><button class="solid" data-act="guardMask">Hide a name</button>${l.length&&!guardLocked()?'<button class="soft" data-act="guardLock">Lock with a password</button>':""}</div>${guardAsk("names")}`;
}
const guardMore=(all,n)=>all>n?`<button class="ghost" data-act="guardAll">Show more (${all-n} left)</button>`:"";
const GUARD_SENT={wait:"Not sent yet",sent:"Sent",read:"Read"};
function guardReaders(){
 const c=cy(),l=[...c.readers].sort((a,b)=>GUARD_RANK[b.level]-GUARD_RANK[a.level]||a.name.localeCompare(b.name)),warn=guardSends(),n=guardView.all?l.length:6;
 const got=r=>c.sends.filter(s=>guardNames(s.to).some(to=>guardReader(to)===r)).map(s=>({s,p:c.papers.find(p=>p.id===s.p)})).filter(x=>x.p);
 return`${warn.slice(0,3).map(x=>`<div class="guard-warn"><div><b>${x.r?x.s.state==="wait"?"This report is about to go to someone who may not read it.":"This report went to someone who may not read it.":"This reader is not on the list."}</b><p><span dir="auto">${esc(x.to)}</span><i></i>${x.p.title||x.p.lead?`<span dir="auto">${esc(cut1(x.p.title||x.p.lead,80))}</span>`:`<span>${PAPERS[x.p.kind]}</span>`}<i></i><span>${LEVELS[x.p.level]}</span></p></div><button class="soft" data-act="guardReader" data-id="${x.r?.id||0}" data-v="${esc(x.to)}" data-l="${x.p.level}">${x.r?"Change what they may read":"Add to the list"}</button><button class="ghost" data-act="guardFine" data-v="${x.key}">It is fine</button></div>`).join("")}${warn.length>3?`<p class="guard-note">${plural(warn.length-3,"more report")} to check after these.</p>`:""}
 ${l.length?`<ul class="guard-list">${l.slice(0,n).map(r=>{const g=got(r);return guardRow("r"+r.id,`<span><b dir="auto">${esc(r.name)}</b>${r.role?`<small dir="auto">${esc(r.role)}</small>`:""}</span><small class="guard-why">${GUARD_MAY[r.level]}</small>`,`${g.length?g.slice(-6).reverse().map(({s,p})=>`<div class="guard-got">${p.title||p.lead?`<b dir="auto">${esc(cut1(p.title||p.lead,80))}</b>`:`<b>${PAPERS[p.kind]}</b>`}<small>${GUARD_SENT[s.state]}${s.date?" "+when(s.date):""}</small></div>`).join(""):'<p class="mute">No reports received yet.</p>'}<button class="soft" data-act="guardReader" data-id="${r.id}">Edit</button>`)}).join("")}</ul>${guardMore(l.length,n)}`:'<p class="guard-note">Write down each reader and what they may see. The app then tells you when a report goes to the wrong person.</p>'}
 <div class="guard-do"><button class="solid" data-act="guardReader">Add reader</button></div>${guardAsk("readers")}`;
}
function guardFooled(){
 const all=guardFinds(),l=all.filter(f=>!guardSeen(f.key)),gone=all.length-l.length,n=guardView.all?l.length:5;
 return`${l.length?`<p class="guard-note">Each of these is a reason to look again. It does not mean anyone lied.</p><ul class="guard-list">${l.slice(0,n).map(f=>{const it=f.ids.map(postOf).filter(Boolean),first=[...it].filter(p=>dayNo(p.date)!==null).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0];
  return guardRow("f"+f.key,`<span><b>${f.say}</b><small dir="auto">${esc(cut1(f.what,110))}</small></span><em>Look</em>`,`${it.slice(0,6).map(p=>`<button class="wrow" data-act="openPost" data-id="${p.id}">${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b>${p.date?`<small>${when(p.date)}${it.length>1&&p===first?", earliest":""}</small>`:""}${trustTag(p)}</button>`).join("")}${(f.because||[]).slice(0,3).map(x=>`<p class="mute">${x}</p>`).join("")}${it.length>6?`<p class="mute">and ${it.length-6} more</p>`:""}<div class="guard-do">${f.go==="claims"?'<button class="soft" data-act="caseTab" data-v="claims">Open Claims</button>':f.go?`<button class="soft" data-act="desk" data-v="${f.go}">Open ${DESK_INFO[f.go].n}</button>`:""}<button class="ghost" data-act="guardFine" data-v="${f.key}">I looked, it is fine</button></div>`)}).join("")}</ul>${guardMore(l.length,n)}`:`<p class="guard-note">${db.posts.length?"Nothing to look at again right now.":"Nothing is saved yet."} The app looks for many items with one origin, answers that rest on one source, and sources that were wrong before.</p>`}${gone?`<p class="guard-note">${gone} put away. <button class="lnk" data-act="guardBack">Show again</button></p>`:""}`;
}
const guardSafety=()=>`<ul class="guard-list">${guardChecks().map(x=>`<li class="guard-row guard-chk${x.due?" due":""}"><i>${x.due?"":icon("check")}</i><span><b>${x.n}</b><small>${x.due?x.say:x.how}</small></span>${x.due?`<button class="soft" data-act="guardDo" data-v="${x.k}">${x.btn}</button>`:`<small>${x.done}</small>`}</li>`).join("")}</ul>`;

function guardDraw(){
 const c=cy(),t=guardTrouble(),hid=guardMasks().length,finds=guardFinds().filter(f=>!guardSeen(f.key)).length,due=guardChecks().filter(x=>x.due).length,used=guardUsed();
 const parts=[
  ["names","profile","Hidden names",hid?t.lock?`${plural(hid,"name")} hidden, but there is no password lock`:`${plural(hid,"name")} hidden`:"Use a code name in reports instead of a real name.",t.lock,guardHidden],
  ["readers","book","Who may read",t.send?`Check who got ${plural(t.send,"report")}`:c.readers.length?`${plural(c.readers.length,"reader")} on the list`:"List the readers and what each may see.",t.send,guardReaders],
  ["fooled","search","Are we being fooled?",finds?`${plural(finds,"reason")} to look again`:"Find out when many items come from one source.",0,guardFooled],
  ["checks","check","Safety checks",used&&due?`${plural(due,"check")} to do`:used?"All done for now":"A password, a backup and a short review.",t.late,guardSafety]];
 return`<div class="guard">${parts.map(([k,i,n,s,hot,body])=>{const on=guardView.open===k;return`<section class="guard-part${on?" on":""}"><h3><button data-act="guardOpen" data-v="${k}" aria-expanded="${on}"><i>${icon(i)}</i><span><b>${n}</b><small>${hot?'<em class="cyd"></em>':""}<span>${s}</span></small></span>${icon("down")}</button></h3>${on?`<div class="guard-body">${body()}</div>`:""}</section>`}).join("")}</div>`;
}

function guardMaskForm(id){
 const old=id&&cy().masks.find(m=>m.id===id),w0=id?profOf(id):null,taken=new Set(guardMasks().map(m=>m.id));let own=!!old,who=w0;
 const people=db.profiles.filter(w=>isPoster(w)&&!taken.has(w.id)).sort((a,b)=>(b.type==="person")-(a.type==="person")||a.name.localeCompare(b.name));
 if(!id&&!people.length)return openDialog(`<h2>Hide a name</h2><p>${db.profiles.some(isPoster)?"Everyone in this case is hidden already.":"Add the person or company to the case first. Then you can hide the name here."}</p>${FOOT("Add a person")}`,()=>{setTimeout(()=>profileForm(0,{type:"person"},()=>drawCase()))});
 openDialog(`<h2>${id?"Change a hidden name":"Hide a name"}</h2>${id?`<div class="guard-who">${avatar(w0)}<b dir="auto">${esc(w0.name)}</b></div>`:`<div><label class="find">${icon("search")}<input name="s" placeholder="Search people and companies" aria-label="Search people and companies" autocomplete="off" dir="auto"></label><div class="alist picks guard-picks"></div></div>`}
 <div class="guard-code"><label>Code name<input name="name" value="${esc(old?.name||guardSuggest(w0))}" autocomplete="off" dir="auto"></label><button type="button" class="soft guard-new">Another</button></div><p class="err" role="alert" hidden></p>
 <label>Why it stays hidden<input name="why" value="${esc(old?.why||"")}" placeholder="Could be harmed if named" autocomplete="off" dir="auto"></label>${FOOT(id?"Save changes":"Hide the name",id?'<button type="button" class="bad ghost del">Stop hiding</button>':"")}`,d=>{
  const code=d.name.trim(),pick=id||+d.pick,w=profOf(pick),m=!w?"Choose who to hide.":!code?"Write a code name.":guardHints(code,w)?"This gives a hint about who it is. Choose another.":guardTaken(code,pick)?"This name is in use already. Choose another.":"";
  if(m){const e=dlg.querySelector(".err");e.textContent=m;e.hidden=false;return false}
  guardView.open="names";change(()=>{const c=cy(),v={id:pick,name:code,why:d.why.trim()},i=c.masks.findIndex(x=>x.id===pick);i<0?c.masks.push(v):c.masks[i]=v;c.checks.names||=isoToday()})});
 const inp=dlg.querySelector("[name=name]"),box=dlg.querySelector(".guard-picks");inp.addEventListener("input",()=>own=true);
 dlg.querySelector(".guard-new").onclick=()=>{inp.value=guardSuggest(who);own=false;dlg.querySelector(".err").hidden=true};
 if(box){const show=q=>{const k=fold(q);box.innerHTML=people.filter(w=>!k||fold(w.name).includes(k)||w===who).slice(0,30).map(w=>`<label class="wrow"><input type="radio" name="pick" value="${w.id}"${w===who?" checked":""}>${avatar(w)}<b dir="auto">${esc(w.name)}</b><small>${TYPE[w.type]}</small></label>`).join("")||'<p class="mute">No one matches.</p>';hydrate(box)};show("");
  dlg.querySelector("[name=s]").oninput=e=>show(e.target.value);box.onchange=e=>{who=profOf(+e.target.value);if(!own&&guardHints(inp.value,who))inp.value=guardSuggest(who)}}
 const b=dlg.querySelector(".del");if(b)b.onclick=()=>{dlg.close();change(()=>cy().masks=cy().masks.filter(m=>m.id!==id));toast("The real name shows in reports again",["Undo",undo])};
}
function guardReaderForm(id,name="",level="inside"){
 const r=cy().readers.find(r=>r.id===id)||{name,role:"",level},c=cy();
 openDialog(`<h2>${id?"Edit reader":"Add reader"}</h2><label>Name<input name="name" value="${esc(r.name)}" list="guardL" autocomplete="off" dir="auto"${id?"":" autofocus"}></label>${dlist("guardL",uniq([...c.sends.flatMap(s=>guardNames(s.to)),...db.plan.map(p=>p.who),...c.papers.flatMap(p=>[p.by,p.checker])]).filter(n=>!guardReader(n)))}<p class="err" role="alert" hidden></p><label>What they do<input name="role" value="${esc(r.role)}" placeholder="Editor, team lead, partner" autocomplete="off" dir="auto"></label><label>What they may read<select name="level">${optsOf(GUARD_MAY,r.level)}</select></label>${FOOT(id?"Save changes":"Add reader",id?'<button type="button" class="bad ghost del">Delete</button>':"")}`,d=>{
  const n=d.name.trim(),m=!n?"Write a name.":cy().readers.some(x=>x.id!==id&&fold(x.name)===fold(n))?"This name is on the list already.":"";if(m){const e=dlg.querySelector(".err");e.textContent=m;e.hidden=false;return false}
  const v={name:n,role:d.role.trim(),level:d.level};guardView.open="readers";change(()=>{const c=cy();id?Object.assign(c.readers.find(x=>x.id===id),v):c.readers.push({id:uid(),...v});c.checks.readers||=isoToday()})});
 const b=dlg.querySelector(".del");if(b)b.onclick=()=>{dlg.close();change(()=>cy().readers=cy().readers.filter(x=>x.id!==id));toast("Reader deleted",["Undo",undo])};
}
const guardHere=()=>page==="case"&&cs.tab==="cycle"&&(cs.desk??myDesk)==="guard";
// Redraws and keeps the keyboard where it was.
function guardShow(act,v){drawCase();caseEl.querySelector(`[data-act="${act}"][data-v="${v}"]`)?.focus({preventScroll:true})}
// The lock is turned on in a window that this page does not own, so the page looks again when any window closes.
dlg.addEventListener("close",()=>{if(guardHere())setTimeout(()=>{if(!dlg.open&&guardHere())drawCase()},50)});
Object.assign(ACT,{
 guardOpen(e){const v=e.dataset.v;guardView={open:guardView.open===v?"":v,row:"",all:false};guardShow("guardOpen",v)},
 guardRow(e){const v=e.dataset.v;guardView.row=guardView.row===v?"":v;guardShow("guardRow",v)},
 guardAll(){guardView.all=true;drawCase()},
 guardMask:e=>guardMaskForm(+e.dataset.id||0),guardReader:e=>guardReaderForm(+e.dataset.id||0,e.dataset.v||"",e.dataset.l||"inside"),guardLock:()=>lockForm(),
 guardFine(e){const k="seen-"+e.dataset.v;change(()=>cy().checks[k]=isoToday());toast("Put away",["Undo",undo])},
 guardBack(){const keys=guardFinds().map(f=>"seen-"+f.key);change(()=>keys.forEach(k=>delete cy().checks[k]))},
 guardDone(e){const k=e.dataset.v;change(()=>cy().checks[k]=isoToday());toast("Marked as checked today",["Undo",undo])},
 async guardDo(e){const k=e.dataset.v;if(k==="lock")return lockForm();if(k==="backup"){await backup();return guardHere()&&drawCase()}guardView={open:k,row:"",all:false};guardShow("guardOpen",k)}
});
DESK.guard={draw:guardDraw,waiting(){
 const t=guardTrouble(),n=t.send+t.lock+t.late;return{n,say:t.send?`Check who got ${plural(t.send,"report")}.`:t.lock?"Names are hidden, but there is no password lock.":t.late?`${plural(t.late,"safety check")} ${t.late===1?"is":"are"} late.`:""};
}};
