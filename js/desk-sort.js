// Processing: one saved item at a time. Read it, fill in what is missing, file it, next.
// so holds what is on the screen: the item, what was skipped, and which suggestions the person turned down.
let so={},sortKeep=(()=>{try{return localStorage.getItem("canvasAtlasSortKeep")||""}catch(e){return""}})();
const sortFresh=()=>({key:caseId,id:0,look:0,prev:0,skip:[],hist:[],run:0,at:0,ask:null,all:0,tr:0,sug:{},no:new Set,both:new Set,mark:"",aside:0});
const sortSeen=()=>new Set([...cy().done,...cy().drop]),sortLeft=()=>{const s=sortSeen();return db.posts.filter(p=>!s.has(p.id))};
const sortOld=l=>{const d=new Date().setHours(0,0,0,0);return l.filter(p=>(p.saved||0)<d)};
const sortTop=l=>{const m=new Map;l.forEach(x=>x&&m.set(x,(m.get(x)||0)+1));return[...m].sort((a,b)=>b[1]-a[1])[0]?.[0]||""};
const sortLinked=id=>db.plan.find(x=>x.refs.includes(id));

// The script most of the letters are written in. This only looks at letters. It does not know languages.
function sortScript(s){const n={latin:0,bangla:0,other:0};for(const c of s.replace(URL_RE," ").match(/\p{L}/gu)||[])n[/\p{Script=Latin}/u.test(c)?"latin":/\p{Script=Bengali}/u.test(c)?"bangla":"other"]++;const t=n.latin+n.bangla+n.other;return t<12?"":Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0]}
const sortForeign=p=>{const s=sortScript(p.title+" "+p.text);return!!s&&s!==(lang==="bn"?"bangla":"latin")};

// Suggestions come from earlier work in this case.
const SORT_DULL=new Set("about after again also and any are because been before being could does down each from have here how into just many more most much only other over same should some such than that the their them then there these they this those through very was were what when where which while who whom whose why will with would your".split(" "));
const sortWords=s=>uniq((fold(s).match(/[\p{L}\p{M}\p{N}]+/gu)||[]).filter(w=>w.length>2&&!SORT_DULL.has(w)));
function sortQuestion(p){
 const t=cy().tasks.find(t=>t.refs.includes(p.id)&&questOf(t.q));if(t)return{v:t.q,say:"It was asked for this question"};
 const near=(a,b)=>a===b||a.length>4&&b.length>4&&a.slice(0,5)===b.slice(0,5),w=sortWords([p.title,p.text,p.topic,cy().trans.find(t=>t.id===p.id)?.text].join(" "));let best=0,at=0;
 db.plan.filter(q=>q.state!=="done").forEach(q=>{const k=sortWords(q.text),n=k.filter(x=>w.some(y=>near(x,y))).length,s=n/Math.max(3,k.length);if(n>1&&s>=.34&&s>best){best=s;at=q.id}});return at?{v:at,say:"The words match best"}:null;
}
function sortGuess(p){
 const mine=(index().of.get(p.profile)||[]).filter(x=>x.id!==p.id),g={},t=sortTop(mine.map(x=>x.topic)),s=[...mine].reverse().find(x=>x.source)?.source||profOf(p.profile)?.source,m=(p.files||[]).map(f=>f.meta).filter(Boolean),d=m.map(x=>x.taken?.slice(0,10)).find(x=>dayNo(x)!==null),q=!sortLinked(p.id)&&sortQuestion(p);
 if(!p.topic&&t)g.topic={v:t,say:"Used most for this source"};if(!p.source&&s)g.source={v:s,say:"Same as last time for this source"};if(dayNo(p.date)===null&&d)g.date={v:d,say:"From the photo"};if(q)g.q=q;
 for(const k in g)if(so.no.has(p.id+k))delete g[k];return g;
}
const sortSpot=p=>p.lat==null&&(p.files||[]).map(f=>f.meta).find(m=>m?.lat!=null);
const sortMissing=p=>[!p.title&&p.platform!=="youtube"&&(p.text.length>400||!p.text)&&"title",dayNo(p.date)===null&&"date",!p.topic&&"topic",!p.source&&"source",!p.trust&&"trust",db.plan.length&&!sortLinked(p.id)&&"q",sortSpot(p)&&"spot"].filter(Boolean);

// Likely repeats: the same words, the same link, or the same picture.
function sortKeys(){const X=index();return X.sortKeys??=new Map(db.posts.map(p=>{let u="";try{const x=new URL(p.link);[...x.searchParams.keys()].forEach(k=>/^(utm_|fbclid|gclid|igsh|si$)/i.test(k)&&x.searchParams.delete(k));if(x.pathname.length>1||x.search)u=(x.hostname.replace(/^(www|m)\./,"")+x.pathname.replace(/\/$/,"")+x.search).toLowerCase()}catch(e){}
 const t=fold(p.title+p.text).replace(/[^\p{L}\p{M}\p{N}]+/gu,"");return[p.id,{t:t.length>24?t:"",u,sha:uniq((p.files||[]).map(f=>f.sha)),look:p.media.map(m=>m.p&&outlineOf(m.p)).filter(Boolean)}]}))}
function sortSame(p){
 const all=sortKeys(),a=all.get(p.id),gone=new Set(cy().drop),out=[];if(!a)return out;
 for(const o of db.posts){if(o.id===p.id||gone.has(o.id)||so.both.has([o.id,p.id].sort().join()))continue;const b=all.get(o.id),how=a.u&&a.u===b.u?"The same link":a.t&&a.t===b.t?"The same words":a.sha.some(x=>b.sha.includes(x))?"The same file":a.look.some(x=>b.look.some(y=>sameLook(x,y)))?"The same picture":"";if(how)out.push({o,how})}
 return out;
}

// Which item is on the screen.
function sortNow(){
 if(so.key!==caseId)so=sortFresh();const l=sortLeft(),has1=id=>l.some(p=>p.id===id);
 // After an undo, the item that came back is shown again.
 if(so.prev&&has1(so.prev)){so.id=so.prev;so.prev=0;so.look=0}
 if(!(so.id&&postOf(so.id)&&(so.look===so.id||has1(so.id)))){so.look=0;so.skip=so.skip.filter(has1);so.id=(l.find(p=>!so.skip.includes(p.id))||postOf(so.skip[0]))?.id||0}
 return{l,p:so.id?postOf(so.id):null};
}
const sortBtn=(act,cls,text,key,extra="")=>`<button class="${cls}" data-act="${act}" ${extra}>${text}${key?`<kbd aria-hidden="true" translate="no">${key}</kbd>`:""}</button>`;
const sortHint=k=>so.sug[k]?`<small class="sort-hint" data-sorthint="${k}">${so.sug[k].say}</small>`:"";
function sortField(k,p){
 const g=so.sug[k]?.v,a=`data-sortf="${k}" data-id="${p.id}"`,box=(n,c)=>`<label class="sort-f"><span>${n}${sortHint(k)}</span>${c}</label>`;
 if(k==="title")return box("In one line, what is it?",`<input ${a} value="${esc(p.title)}" autocomplete="off" dir="auto">`);
 if(k==="date")return box("When was it posted?",`<input type="date" ${a} value="${esc(dayNo(p.date)===null?g||"":p.date)}">`);
 if(k==="topic")return box("Topic",`<input ${a} value="${esc(p.topic||g||"")}" list="sortTopics" placeholder="What is it about?" autocomplete="off" dir="auto">${dlist("sortTopics",topics())}`);
 if(k==="source")return box("How good is the source?",sel1(a,SOURCE,p.source||g||"","Not rated"));
 if(k==="q")return box("Which question does it help?",questSelect(sortLinked(p.id)?.id||g||0).replace("<select ",`<select ${a} `));
 if(k==="trust")return`<div class="sort-f"><span id="sortTrust">How sure are you about what it says?</span><div class="sort-pick" role="group" aria-labelledby="sortTrust">${Object.entries(trustList(p.trust)).map(([v,n])=>`<button data-act="sortTrust" data-id="${p.id}" data-v="${v}" class="${p.trust===v?"on":""}" aria-pressed="${p.trust===v}">${n}</button>`).join("")}</div></div>`;
 const m=sortSpot(p);return m?`<div class="sort-f"><span>Place</span><div class="sort-spot"><p>The photo holds a position: <span translate="no">${posText(m)}</span></p><button class="soft" data-act="sortSpot" data-id="${p.id}">Use it</button></div></div>`:"";
}
// What is known already, in one quiet line.
function sortKnown(p,ask){
 const q=sortLinked(p.id),l=[[dayNo(p.date)!==null&&"date",`<span>${when(p.date,"full")}${p.time?" "+esc(p.time):""}</span>`],[(p.lat!=null||p.area)&&"spot",`<span dir="auto">${p.area?esc(p.area):p.lat!=null?posText(p):""}</span>`],[p.topic&&"topic",`<span dir="auto">${esc(p.topic)}</span>`],[p.source&&"source",`<span>${SOURCE[p.source]}</span>`],[p.trust&&"trust",`<span>${TRUST[p.trust]}</span>`],[q&&"q",`<span dir="auto">${esc(cut1(q?.text||"",60))}</span>`]].filter(([k])=>k&&!ask.includes(k));
 return l.length?`<div class="sort-known"><small>Known already</small><p>${l.map(x=>x[1]).join("")}</p>${so.all===p.id?"":`<button class="lnk" data-act="sortAll">Change</button>`}</div>`:"";
}
function sortItem(p){
 const tr=cy().trans.find(t=>t.id===p.id),open=tr||so.tr===p.id,text=[p.title,p.text].filter(Boolean).join("\n"),files=(p.files||[]).filter(f=>!PLAYS(f)&&!/^image\//.test(f.type));
 // With a translation open, the words move into their own box so nothing is shown twice.
 const shown=open&&p.platform!=="youtube"?{...p,title:"",text:""}:p,by=tr?.by||cy().trans.at(-1)?.by||rp().by||"";
 return`<article class="sort-item" tabindex="-1" aria-label="Item"><div class="sort-view" translate="no">${social(shown,true)}</div>${players(p)}${open&&text?`<div class="sort-tr"><div><h3>Original</h3><p dir="auto">${esc(text)}</p></div><div><label><h3>Translation</h3><textarea data-sortf="trans" data-id="${p.id}" rows="6" dir="auto" placeholder="Write what it says in your own words">${esc(tr?.text||"")}</textarea></label><label class="sort-by"><span>Translated by</span><input data-sortf="by" data-id="${p.id}" value="${esc(by)}" autocomplete="off" dir="auto"></label></div></div>`:""}
 ${files.map(f=>`<button class="soft sort-file" data-act="getFile" data-id="${p.id}" data-f="${f.id}" aria-label="Download">${icon("folder")}<b dir="auto">${esc(f.name)}</b></button>`).join("")}
 ${!open&&text&&sortForeign(p)?`<div class="sort-note"><p>This is written in another script. If you can read it, add a translation.</p><button class="soft" data-act="sortTr" data-id="${p.id}">Add translation</button></div>`:""}
 <div class="sort-more">${safeUrl(p.link)?`<a class="ghost" href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${icon("out")}Open the page</a>`:""}${p.comments.length?`<button class="ghost" data-act="openPost" data-id="${p.id}">${icon("comment")}<span>${plural(p.comments.length,"comment")}</span></button>`:""}${!open&&text&&!sortForeign(p)?`<button class="ghost" data-act="sortTr" data-id="${p.id}">Add translation</button>`:""}${p.lat==null&&!p.area&&!sortSpot(p)&&has("world")?`<button class="ghost" data-act="sortPlace" data-id="${p.id}">${icon("map")}Add a place</button>`:""}</div></article>`;
}
function sortAside(){
 const l=cy().drop.map(postOf).filter(Boolean).reverse(),n=so.aside;if(!l.length)return"";
 return`<section class="sort-aside"><button class="ghost" data-act="sortFold" aria-expanded="${!!n}">${icon("down")}<span>Items set aside</span><small>${l.length}</small></button>${n?`<div>${l.slice(0,n).map(p=>`<div class="ref"><button class="wrow" data-act="openPost" data-id="${p.id}">${logo(p.platform)}<b dir="auto">${esc(caseLabel(p))}</b></button><button class="soft" data-act="sortBring" data-id="${p.id}">Bring back</button></div>`).join("")}${l.length>n?`<button class="soft" data-act="sortMoreAside">Show more</button>`:""}</div>`:""}</section>`;
}
const sortBulk=()=>`<button class="lnk mute" data-act="sortBulk">Mark everything saved before today as done</button>`;
function sortDraw(){
 const{l,p}=sortNow();so.mark="";
 if(!db.posts.length)return deskEmpty("Nothing to go through yet.","Posts and files you save arrive here, one at a time.",'<button class="solid" data-act="desk" data-v="collect">Go to Collection</button>');
 const old=sortOld(l).length;
 if(old>60&&sortKeep!==String(caseId)&&so.look!==so.id)return`<div class="zero sort-first"><h2>Start fresh from today.</h2><p>${plural(old,"item")} ${old===1?"was":"were"} saved before today. You do not have to go through them all.</p><div><button class="solid" data-act="sortBulk">Mark earlier items as done</button><button class="ghost" data-act="sortKeep">Go through them one by one</button></div></div>`;
 if(!p)return`<div class="zero sort-clear"><h2>All clear.</h2><p>Nothing new is waiting here. Next, work out what it all means.</p><div><button class="solid" data-act="sortOn">Go to Analysis</button>${so.hist.length?sortBtn("sortBack","ghost","Back"):""}</div></div>${sortAside()}`;
 const look=so.look===p.id&&sortSeen().has(p.id),gone=look&&cy().drop.includes(p.id);so.sug=look?{}:sortGuess(p);
 // The list of missing things stays the same while the item is open, so nothing jumps while typing.
 if(so.ask?.id!==p.id)so.ask={id:p.id,k:sortMissing(p)};
 const ask=so.all===p.id?["title","date","topic","source","trust",...(db.plan.length?["q"]:[]),...(sortSpot(p)?["spot"]:[])]:look?[]:so.ask.k,same=look?[]:sortSame(p),known=sortKnown(p,ask);
 return`${so.run>=25?`<div class="sort-note sort-rest" role="status"><p>That was ${plural(so.run,"item")} in a row. A short break is good for your eyes.</p><button class="soft" data-act="sortRest">Keep going</button></div>`:""}
 <div class="sort-top"><div><b>${l.length} left</b>${so.hist.length?sortBtn("sortBack","ghost","Back","←"):""}</div><div class="sort-do">${look?sortBtn("sortSkip","solid","Next item","→"):`${sortBtn("sortSkip","ghost","Skip","→",l.length<2?"disabled":"")}${sortBtn("sortDrop","soft","Set aside","X")}${sortBtn("sortDone","solid","Done, next item","↵")}`}</div></div>
 <div class="sort-two">${sortItem(p)}<aside class="sort-side">${look?`<div class="sort-note"><p>${gone?"You set this aside.":"You marked this as done."}</p><button class="soft" data-act="sortBring" data-id="${p.id}">${gone?"Bring back":"Open again"}</button></div>`:""}${same.slice(0,2).map(({o,how})=>`<div class="sort-note sort-same"><p><b>You may have this already</b><small>${how}</small><span dir="auto">${esc(caseLabel(o))}</span></p><button class="soft" data-act="sortCompare" data-id="${p.id}" data-v="${o.id}">Compare</button></div>`).join("")}${known}${ask.length?`<div class="sort-fields">${ask.map(k=>sortField(k,p)).join("")}</div>`:look?"":`<p class="mute">Nothing is missing. Read it, then file it.</p>`}</aside></div>
 <div class="sort-end">${sortAside()}${old>60?sortBulk():""}</div>`;
}
// Moves on and keeps the top of the next item in view.
function sortShow(){if(page!=="case"||!caseEl.querySelector(".desk-sort"))return;const t=caseEl.querySelector(".sort-top"),i=caseEl.querySelector(".sort-item");if(t&&t.parentElement.getBoundingClientRect().top<caseEl.getBoundingClientRect().top+84)caseEl.scrollTop+=t.parentElement.getBoundingClientRect().top-caseEl.getBoundingClientRect().top-84;i?.focus({preventScroll:true})}
function sortNext(id){so.hist=[...so.hist.filter(x=>x!==id),id].slice(-50);so.id=so.look=so.all=so.tr=0;so.ask=null}
// Keeps the first saved wording and date, as the edit form does.
const sortPast=p=>p.old=[...(p.old||[]),{at:Date.now(),text:p.text,title:p.title,link:p.link,date:p.date}].slice(-30);
// Changes only the question shown here. Links to other questions stay.
const sortLink=(id,q)=>{const was=sortLinked(id),x=questOf(q);if(was)was.refs=was.refs.filter(r=>r!==id);if(x&&!x.refs.includes(id))x.refs.push(id)};
// What a person types is saved straight away, without drawing the page again under their hands.
function sortSet(t){
 const id=+t.dataset.id,k=t.dataset.sortf,p=postOf(id),v=t.value;if(!p)return;if(k==="date"&&v&&+v.slice(0,4)<1000)return;
 if(so.mark!==id+k){remember();so.mark=id+k;if(k==="title"||k==="date")sortPast(p)}
 if(so.sug[k]){delete so.sug[k];caseEl.querySelector(`[data-sorthint="${k}"]`)?.remove()}so.no.add(id+k);
 if(k==="q")sortLink(id,v);else if(k==="trans"||k==="by"){const l=cy().trans,x=l.find(x=>x.id===id),box=n=>caseEl.querySelector(`[data-sortf="${n}"]`)?.value||"",text=box("trans"),by=box("by").trim();if(!text.trim())cy().trans=l.filter(x=>x.id!==id);else if(x)Object.assign(x,{text,by});else l.push({id,text,by})}
 else p[k]=k==="title"||k==="topic"?v.trim():v;save();
}
caseEl.addEventListener("input",e=>{if(e.target.dataset.sortf&&e.target.tagName!=="SELECT")sortSet(e.target)});
caseEl.addEventListener("change",e=>{if(e.target.dataset.sortf&&e.target.tagName==="SELECT")sortSet(e.target)});
caseEl.addEventListener("focusout",e=>{if(e.target.dataset?.sortf)so.mark=""});
// Keys work only while this desk is open and nobody is typing.
document.addEventListener("keydown",e=>{
 if(page!=="case"||dlg.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||!$("menu").hidden||!caseEl.querySelector(".desk-sort .sort-do"))return;const t=e.target;
 if(e.key==="Enter"&&t.matches?.("input[data-sortf]")){e.preventDefault();t.blur();return}
 if(t.closest?.("a,input,select,textarea,summary,video,audio,button:not(.sort-pick button)"))return;
 const act={Enter:"sortDone",ArrowRight:"sortSkip",ArrowLeft:"sortBack",KeyX:"sortDrop"}[e.key==="Enter"?"Enter":e.code],b=act&&(caseEl.querySelector(`.sort-top [data-act="${act}"]`)||e.key==="Enter"&&caseEl.querySelector('.sort-top [data-act="sortSkip"].solid'));
 if(b&&!b.disabled){e.preventDefault();b.click()}
});
function sortAsideNow(id){sortNext(id);so.prev=id;change(()=>{if(!cy().drop.includes(id))cy().drop.push(id);cy().done=cy().done.filter(x=>x!==id)});sortShow();toast("Item set aside",["Undo",undo])}
Object.assign(ACT,{
 sortDone(){
  const id=so.id,p=postOf(id),g=so.sug;if(!p)return;so.run=Date.now()-so.at>6e5?1:so.run+1;so.at=Date.now();sortNext(id);so.prev=id;
  change(()=>{if(g.date){sortPast(p);p.date=g.date.v}if(g.topic)p.topic=g.topic.v;if(g.source)p.source=g.source.v;if(g.q)sortLink(id,g.q.v);if(!cy().done.includes(id))cy().done.push(id)});sortShow();
 },
 sortSkip(){const id=so.id,seen=sortSeen().has(id);sortNext(id);if(!seen)so.skip=[...so.skip.filter(x=>x!==id),id];drawCase();sortShow()},
 sortDrop:()=>so.id&&sortAsideNow(so.id),
 sortBack(){let id;while((id=so.hist.pop())&&!postOf(id));so.all=so.tr=so.prev=0;so.ask=null;if(id){so.id=so.look=id}drawCase();sortShow()},
 sortBring(e){const id=+e.dataset.id,here=so.look===id;change(()=>{cy().done=cy().done.filter(x=>x!==id);cy().drop=cy().drop.filter(x=>x!==id);if(here){so.look=so.prev=0;so.ask=null}});if(!here)toast("It is back in the list",["Undo",undo])},
 sortTrust(e){const p=postOf(+e.dataset.id),v=e.dataset.v;remember();p.trust=p.trust===v?"":v;save();e.parentElement.querySelectorAll("button").forEach(b=>{const on=b.dataset.v===p.trust;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on)})},
 sortAll(){so.all=so.id;drawCase()},sortTr(e){so.tr=+e.dataset.id;drawCase();caseEl.querySelector('[data-sortf="trans"]')?.focus()},
 sortSpot(e){const p=postOf(+e.dataset.id),m=sortSpot(p);if(m)change(()=>Object.assign(p,{lat:m.lat,lon:m.lon}))},
 sortPlace(e){const id=+e.dataset.id;pickOnMap(at=>{change(()=>Object.assign(postOf(id),{lat:at.lat,lon:at.lon}));goDesk("sort");toast("Place set",["Undo",undo])})},
 sortCompare(e){
  const a=postOf(+e.dataset.id),b=postOf(+e.dataset.v);if(!a||!b)return;const col=(p,n)=>`<div><h3>${n}</h3><div translate="no">${social(p,true)}</div>${players(p)}${p.saved?`<small>Saved ${stamp(p.saved)}</small>`:""}</div>`;
  openDialog(`<h2>Is it the same thing?</h2><div class="sort-pair">${col(a,"This item")}${col(b,"Saved in this case")}</div><footer><button type="button" class="soft" data-act="sortBoth" data-id="${a.id}" data-v="${b.id}">Keep both</button><button class="solid">Set this one aside</button></footer>`,()=>{setTimeout(()=>sortAsideNow(a.id))},"sort-cmp");
 },
 sortBoth(e){so.both.add([+e.dataset.id,+e.dataset.v].sort().join());dlg.close();drawCase()},
 sortFold(){so.aside=so.aside?0:6;drawCase()},sortMoreAside(){so.aside+=20;drawCase()},
 sortRest(){so.run=0;drawCase()},
 sortBulk(){const l=sortOld(sortLeft()).map(p=>p.id);so.id=so.look=so.prev=0;so.ask=null;change(()=>cy().done.push(...l));toast(`${plural(l.length,"item")} marked as done`,["Undo",undo])},
 sortKeep(){sortKeep=String(caseId);try{localStorage.setItem("canvasAtlasSortKeep",sortKeep)}catch(e){}drawCase()},
 sortOn:()=>goDesk("think")
});
DESK.sort={
 waiting(){const n=sortLeft().length;return{n,say:n?`${plural(n,"new item")} to go through`:""}},draw:sortDraw,
 // Translations, for the printed report.
 paper(no){const l=cy().trans.filter(t=>no.has(t.id)&&t.text);return l.length?`<section><h2>Translations</h2><table class="tt1"><tbody>${l.map(t=>`<tr><td>${no.get(t.id)}</td><td class="pre" dir="auto">${esc(t.text)}</td><td dir="auto">${esc(t.by)}</td></tr>`).join("")}</tbody></table></section>`:""}
};
