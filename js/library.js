// Library: every profile and post, with search and filters. The canvas only holds what you put on it.
const COUNTRIES=(()=>{const n=new Intl.DisplayNames("en",{type:"region"}),c="AD AE AF AG AL AM AO AR AT AU AZ BA BB BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VC VE VN VU WS YE ZA ZM ZW".split(" ").map(x=>n.of(x)).sort();return["Bangladesh","India",...c]})();
const FACETS={platform:"Platform",country:"Country",field:"What they do",topic:"Topic",tags:"Labels",has:"What is in it",type:"Type",trust:"How sure"};
const SORTS={new:"Newest first",top:"Most popular",name:"Name A to Z"};
const noFilters=()=>({platform:[],country:[],field:[],topic:[],tags:[],has:[],type:[],trust:[],when:[]});
// What a post holds. "when" is the first and the last day, not a list of choices.
const HOLDS={pic:"Pictures",film:"Video or sound",doc:"Documents",cmt:"Comments",spot:"A place",nodate:"No date"};
const holds=p=>[p.media.length&&"pic",(p.files||[]).some(PLAYS)&&"film",(p.files||[]).some(f=>!PLAYS(f)&&!/^image\//.test(f.type||""))&&"doc",p.comments.length&&"cmt",(p.lat!=null||p.area)&&"spot",dayNo(p.date||"")===null&&"nodate"].filter(Boolean);
const inDays=(p,[a,b])=>dayNo(p.date||"")!==null&&(!a||p.date>=a)&&(!b||p.date<=b);
let page="library",lib={mode:"profiles",q:"",f:noFilters(),sort:"new",who:0,plat:"",shown:48,open:{}};
const TYPE={company:"Company",person:"Person",unit:"Group or unit",phone:"Phone number",email:"Email",website:"Website",vehicle:"Vehicle",place:"Place",event:"Event",other:"Other"};
const TYPE_ICON={phone:"phone",email:"mail",website:"globe",vehicle:"car",place:"map",event:"clock",other:"topic"};
const isPoster=w=>w.type==="company"||w.type==="person"||w.type==="unit";
const isPosts=()=>lib.mode==="posts",NONE=" "; // NONE stands for posts that have no topic yet
let chosen=null; // the ids picked while choosing several posts, or null
function facetVals(x,k,posts=isPosts()){
 const w=posts?profOf(x.profile):x;if(!w)return[];if(k==="trust")return[x.trust||NONE];if(k==="has")return posts?holds(x):uniq(index().of.get(w.id).flatMap(holds));if(k==="tags")return posts?x.tags||[]:uniq(index().of.get(w.id).flatMap(p=>p.tags||[]));
 return k==="platform"?(posts?[x.platform]:uniq(w.accounts.map(a=>a.platform))):k==="topic"?(posts?[x.topic||NONE]:uniq(index().of.get(w.id).map(p=>p.topic||NONE))):k==="field"&&!isPoster(w)?[]:[w[k]];
}
const fits=(x,skip,posts=isPosts())=>Object.entries(lib.f).every(([k,v])=>k===skip||!v.length||k==="when"?!v.length||k===skip||(posts?inDays(x,v):index().of.get(x.id).some(p=>inDays(p,v))):facetVals(x,k,posts).some(y=>v.includes(y)));
const engagement=w=>index().of.get(w.id).reduce((a,p)=>a+score(p),0);
function found(posts=isPosts()){
 const w=words(lib.q),l=(posts?db.posts:db.profiles).filter(x=>hits(x.id,w));return{pool:l,list:l.filter(x=>fits(x,"",posts))};
}
function sorted(l){
 const posts=isPosts(),w=words(lib.q),nm=x=>posts?nameOf(x):x.name,lead=x=>w.length&&fold(nm(x)).startsWith(w[0])?0:1;
 const by={new:(a,b)=>posts?b.date.localeCompare(a.date)||b.id-a.id:b.id-a.id,top:(a,b)=>posts?score(b)-score(a):engagement(b)-engagement(a),name:(a,b)=>nm(a).localeCompare(nm(b))}[lib.sort];
 return[...l].sort((a,b)=>lead(a)-lead(b)||by(a,b));
}
const facetName=(k,v)=>k==="platform"?PLAT[v].n:k==="type"?TYPE[v]:k==="trust"?TRUST[v]||"Not checked":k==="has"?HOLDS[v]:v===NONE?"No topic":v;
function rail(pool){
 return Object.entries(FACETS).map(([k,title])=>{
  if(k==="trust"&&!has("evidence"))return"";const n={};pool.filter(x=>fits(x,k)).forEach(x=>facetVals(x,k).forEach(v=>{if(v)n[v]=(n[v]||0)+1}));lib.f[k].forEach(v=>n[v]??=0);if(!isPosts()&&!lib.f[k].includes(NONE))delete n[NONE];
  const l=Object.entries(n).sort((a,b)=>(a[0]===NONE)-(b[0]===NONE)||b[1]-a[1]||a[0].localeCompare(b[0]));if(!l.length||l.length===1&&l[0][1]>=pool.length&&!lib.f[k].length)return"";const all=lib.open[k]||l.length<7;return facetBox(k,title,l,all)}).join("")+dayBox(pool);
}
// The first and the last day. Shown when the posts are from different days.
function dayBox(pool){
 const[a="",b=""]=lib.f.when,l=(isPosts()?pool:pool.flatMap(w=>index().of.get(w.id)||[])).map(p=>p.date).filter(d=>dayNo(d||"")!==null);if(!a&&!b&&new Set(l).size<2)return"";
 return`<fieldset class="days"><legend>Date</legend><label>From<input type="date" data-day="0" value="${esc(a)}"></label><label>To<input type="date" data-day="1" value="${esc(b)}"></label></fieldset>`;
}
const dayText2=([a,b])=>[a,b].map(d=>d?when(d,"full"):"…").join(" – ");
function facetBox(k,title,l,all){
 return`<fieldset><legend>${title}${k==="topic"||k==="tags"?`<button class="tdy" data-act="tidy" data-k="${k}" aria-label="Change these names" title="Change these names">${icon("pen")}</button>`:""}</legend>${(all?l:l.filter((x,i)=>i<5||x[0]===NONE)).map(([v,c])=>`<button class="fc" data-act="facet" data-k="${k}" data-v="${esc(v)}" aria-pressed="${lib.f[k].includes(v)}">${k==="platform"?logo(v):'<i class="ck"></i>'}<span>${esc(facetName(k,v))}</span><small>${c}</small></button>`).join("")}${all?"":`<button class="more" data-act="facetAll" data-k="${k}">Show all ${l.length}</button>`}</fieldset>`;
}
const accounts=w=>w.accounts.map(a=>`<span>${logo(a.platform)}${a.followers?short(a.followers):""}</span>`).join("");
const byline=w=>[w.field||TYPE[w.type],w.date?when(w.date)+(w.time?" "+w.time:""):"",w.country].filter(Boolean).map(esc).join(" · ");
function profileCard(w){
 const l=index().of.get(w.id);
 if(!isPoster(w))return`<article class="pcard" data-act="openProfile" data-id="${w.id}" tabindex="0" role="link" aria-label="${esc(w.name)}">${avatar(w,"big")}<h3 dir="auto">${esc(w.name)}</h3><p>${byline(w)}</p>${w.bio?`<p dir="auto">${esc(w.bio.slice(0,90))}</p>`:""}<footer>${trustTag(w,true)}</footer></article>`;
 return`<article class="pcard" data-act="openProfile" data-id="${w.id}" tabindex="0" role="link" aria-label="${esc(w.name)}">${avatar(w,"big")}<h3>${esc(w.name)}</h3><p>${byline(w)}</p><div class="accts">${accounts(w)}</div>
 <footer><span><b>${l.length}</b> post${l.length===1?"":"s"}</span>${engagement(w)?`<span class="f-num"><b>${short(engagement(w))}</b> ${MEAS()}</span>`:""}</footer></article>`;
}
// The first labels of a post, under its card.
const tileLabels=p=>p.tags?.length?`<div class="tlabs">${p.tags.slice(0,3).map(t=>`<span${LABELS.includes(t)?"":' dir="auto"'}>${esc(t)}</span>`).join("")}${p.tags.length>3?`<span>+${p.tags.length-3}</span>`:""}</div>`:"";
const tile=p=>`<article class="tile" ${chosen?`data-act="choose" role="checkbox" aria-checked="${chosen.has(p.id)}"`:'data-act="openPost" role="link"'} data-id="${p.id}" tabindex="0" aria-label="Post by ${esc(nameOf(p))}">${chosen?'<i class="ck"></i>':""}${social(p)}${tileLabels(p)}<footer>${p.topic?`<span style="--c:${wire(p.topic)}"><b class="dot"></b>${esc(p.topic)}</span>`:"<span></span>"}${trustTag(p)}<button class="${index().on.has(p.id)?"ghost":"soft"}" data-act="locate" data-id="${p.id}">${index().on.has(p.id)?"On canvas":"Put on canvas"}</button></footer></article>`;
// Row order is kept: the first posts fill the top row.
function masonry(l){
 const w=$("libMain").clientWidth-8,n=Math.max(1,Math.floor((w+20)/320)),cols=Array.from({length:n},()=>[]);l.forEach((p,i)=>cols[i%n].push(tile(p)));
 return`<div class="cols" style="grid-template-columns:repeat(${n},minmax(0,${n>1?"340px":"1fr"}))">${cols.map(c=>`<div>${c.join("")}</div>`).join("")}</div>`;
}
const more=n=>n>lib.shown?`<button class="soft next" data-act="showMore">Show more (${n-lib.shown} left)</button>`:"";
function results(){
 const posts=isPosts(),{pool,list}=found(),l=sorted(list),active=Object.entries(lib.f).flatMap(([k,v])=>k==="when"?v.length?[[k,dayText2(v)]]:[]:v.map(x=>[k,x])),other=found(!posts).list.length,count={posts:posts?l.length:other,profiles:posts?other:l.length};
 if(!posts)chosen=null;else if(chosen){const s=new Set(l.map(p=>p.id));chosen=new Set([...chosen].filter(i=>s.has(i)))}
 $("rail").innerHTML=rail(pool);
 $("libHead").innerHTML=`<div class="seg">${["profiles","posts"].map(m=>`<button class="${m===lib.mode?"on":""}" data-act="libMode" data-v="${m}" aria-pressed="${m===lib.mode}">${m==="posts"?"Posts":"Profiles"}<small>${count[m]}</small></button>`).join("")}</div>
 <div class="hold"><button class="ghost only-s" data-act="showRail">Filters${active.length?` (${active.length})`:""}</button><button class="ghost" data-act="sortMenu" aria-haspopup="menu">${SORTS[lib.sort]}${icon("down")}</button>${posts&&l.length>1?`<button class="ghost" data-act="chooseMany" aria-pressed="${!!chosen}">${chosen?"Stop choosing":"Choose several"}</button>`:""}${l.length?`<button class="ghost hide-s" data-act="saveList">Save to Excel</button><button class="soft hide-s" data-act="putAll">Put ${posts?"posts":"profiles"} on canvas</button>`:""}</div>
 ${active.length?`<div class="chips">${active.map(([k,v])=>`<button data-act="facet" data-k="${k}" data-v="${esc(v)}" aria-label="Remove filter ${esc(k==="when"?v:facetName(k,v))}">${esc(k==="when"?v:facetName(k,v))}${icon("close")}</button>`).join("")}<button class="clear" data-act="clearLib">Clear all</button></div>`:""}`;
 $("libBody").innerHTML=!l.length?`<div class="zero"><h2>Nothing matches yet.</h2><p>${lib.q?`No ${lib.mode} contain “${esc(lib.q)}” with these filters.`:"Try removing a filter."}${other?` There ${other===1?"is":"are"} ${other} in ${posts?"profiles":"posts"}.`:""}</p><div>${other?`<button class="solid" data-act="libMode" data-v="${posts?"profiles":"posts"}">See ${posts?"profiles":"posts"}</button>`:""}<button class="soft" data-act="clearLib">Clear search and filters</button></div></div>`
  :(posts?masonry(l.slice(0,lib.shown)):`<div class="pgrid">${l.slice(0,lib.shown).map(profileCard).join("")}</div>`)+more(l.length)+(chosen?`<div id="many" class="pill" role="group" aria-label="Chosen posts"></div>`:"");
 if(chosen)manyBar();hydrate($("libBody"));
}
function profilePage(w){
 chosen=null;
 const all=[...index().of.get(w.id)].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),l=all.filter(p=>!lib.plat||p.platform===lib.plat),a=w.accounts.find(a=>a.platform===lib.plat),pl=uniq([...w.accounts.map(a=>a.platform),...all.map(p=>p.platform)]),tp=group(l,"topic");
 $("library").innerHTML=`<div class="who"><button class="ghost back" data-act="backLib">${icon("undo")}Library</button>
 <header>${avatar(w,"huge")}<div><h1>${esc(w.name)}</h1><p>${byline(w)}</p>${w.bio?`<p class="bio" dir="auto">${esc(w.bio)}</p>`:""}${w.trust||w.source||w.why?`<p class="facts">${trustTag(w)}${[w.source?"Source: "+SOURCE[w.source]:"",w.why].filter(Boolean).map(esc).join(". ")}</p>`:""}</div>
 <div class="hold">${isPoster(w)?`<button class="solid" data-act="postFor" data-id="${w.id}">Add post</button>`:""}<button class="soft" data-act="putProfile" data-id="${w.id}">Put on canvas</button><button class="soft" data-act="editProfile" data-id="${w.id}">Edit</button><button class="ghost sq" data-act="profileMenu" data-id="${w.id}" aria-label="More options" aria-haspopup="menu">${icon("more")}</button></div></header>
 ${isPoster(w)&&w.type!=="unit"&&!profOf(w.who)?"":`<div class="tline">${isPoster(w)&&w.type!=="unit"?"":placeLine(w)}${w.who&&profOf(w.who)?`<button class="soft" data-act="openProfile" data-id="${w.who}">Belongs to ${esc(profOf(w.who).name)}</button>`:""}</div>`}${structureOf(w)}${ties(w)}
 <div class="ptabs"${isPoster(w)?"":" hidden"}><button data-act="platTab" data-v="" aria-pressed="${!lib.plat}"><b>All</b><small>${plural(all.length,"post")}</small></button>${pl.map(k=>{const c=w.accounts.find(a=>a.platform===k),n=all.filter(p=>p.platform===k).length;return`<button data-act="platTab" data-v="${k}" aria-pressed="${lib.plat===k}">${logo(k)}<b>${PLAT[k].n}</b><small>${c?.followers?short(c.followers)+" followers, ":""}${plural(n,"post")}</small></button>`}).join("")}<button data-act="editProfile" data-id="${w.id}" class="plus">${icon("plus")}Add account</button></div>
 ${(a&&safeUrl(a.url))||tp.length?`<div class="tline">${a&&safeUrl(a.url)?`<a class="soft" href="${esc(a.url)}" target="_blank" rel="noopener">Open ${PLAT[a.platform].n}${icon("out")}</a>`:""}${tp.slice(0,8).map(t=>`<button class="ghost" data-act="topicLib" data-v="${esc(t.name)}" style="--c:${wire(t.name)}"><b class="dot"></b>${esc(t.name)}<small>${t.n}</small></button>`).join("")}</div>`:""}
 <div id="libMain">${""}</div></div>`;
 if(!isPoster(w)){const m=mentions(w);$("libMain").innerHTML=m.length?`<h2 class="mh">Seen in ${plural(m.length,"post")}</h2>`+masonry(m.slice(0,lib.shown))+more(m.length):""}
 else $("libMain").innerHTML=l.length?masonry(l.slice(0,lib.shown))+more(l.length):`<div class="zero"><h2>No ${lib.plat?PLAT[lib.plat].n+" ":""}posts saved yet.</h2><p>Copy a post link and paste it here, or add one by hand.</p><div><button class="solid" data-act="postFor" data-id="${w.id}">Add post</button></div></div>`;
 hydrate($("library"));
}
function drawLibrary(){
 const el=$("library"),top=el.scrollTop,w=lib.who&&profOf(lib.who),key=w?"w"+w.id+lib.plat:"list";if(!w)lib.who=0;
 if(w)profilePage(w);
 else if(!db.profiles.length)el.innerHTML=`<div class="zero first"><h1>Collect who is saying what, and where.</h1><p>Paste a post link anywhere on this page. The profile, platform and topic are filled in for you where possible.</p><div><button class="solid" data-act="newPost">Save a post</button><button class="soft" data-act="newProfile">Create a profile</button><button class="soft" data-act="example">See examples</button></div></div>`;
 else{
  if(!$("lq"))el.innerHTML=`<div class="lib"><label class="big">${icon("search")}<input id="lq" type="search" placeholder="Search people, companies, posts, comments" aria-label="Search the library" autocomplete="off"><kbd class="hide-s">/</kbd></label><aside id="rail" aria-label="Filters"></aside><section id="libMain"><div id="libHead"></div><div id="libBody" aria-live="polite"></div></section></div>`;
  if($("lq").value!==lib.q)$("lq").value=lib.q;results();
 }
 el.scrollTop=drawLibrary.key===key?top:0;drawLibrary.key=key;
}
let qt=0;
$("library").addEventListener("change",e=>{const i=e.target.dataset.day;if(i===undefined)return;const v=[...$("rail").querySelectorAll("[data-day]")].map(x=>x.value);if(v[0]&&v[1]&&v[0]>v[1])v.reverse();lib.f.when=v[0]||v[1]?v:[];lib.shown=48;results();$("rail").querySelector(`[data-day="${i}"]`)?.focus({preventScroll:true})});
$("library").addEventListener("input",e=>{if(e.target.id!=="lq")return;lib.q=e.target.value;lib.shown=48;clearTimeout(qt);qt=setTimeout(results,db.posts.length>800?120:0)});
let lw=0;addEventListener("resize",()=>{if(page==="library"&&innerWidth!==lw){lw=innerWidth;clearTimeout(qt);qt=setTimeout(drawLibrary,120)}});
function go(v){
 page=allow(v);if(v!=="library")chosen=null;document.body.dataset.page=v;stage.inert=v!=="canvas";$("library").hidden=v!=="library";$("world").hidden=v!=="world";$("case").hidden=v!=="case";hideMenu();
 try{localStorage.setItem("canvasAtlasPage",v)}catch(e){}
 drawBars();v==="library"?drawLibrary():v==="world"?openWorld():v==="case"?drawCase():drawPanel();
}
function openLibrary(f={},mode="posts"){lib={...lib,mode,q:"",f:{...noFilters(),...f},who:0,shown:48};document.body.classList.remove("rail-on");go("library")}
function openProfile(id){lib.who=id;lib.plat="";lib.shown=48;go("library")}
function focusSearch(){if(page==="world"){$("wq")?.focus();return}if(page==="case"){lib.who=0;go("library")}if(page!=="library"||lib.who){lib.who=0;go("library")}$("lq")?.focus();$("lq")?.select()}

// The posts around an open one, in the order they had on the page when it was opened. The list stays as it was while posts are sorted out of it.
let turn=[];
const turnList=()=>page!=="library"?[]:lib.who?[...(index().of.get(lib.who)||[])].filter(p=>!lib.plat||p.platform===lib.plat).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id).map(p=>p.id):isPosts()?sorted(found().list).map(p=>p.id):[];
function turnTo(id,by){const l=turn.filter(postOf),n=l[l.indexOf(id)+by];if(n===undefined)return;openPost(n);dlg.scrollTop=0;dlg.querySelector(`[data-act="turnPost"][data-v="${by}"]:not(:disabled)`)?.focus({preventScroll:true})}
const turnBar=id=>{const l=turn.filter(postOf),i=l.indexOf(id);return i<0||l.length<2?"":`<div class="turn" role="group" aria-label="Other posts"><button type="button" class="ghost sq" data-act="turnPost" data-id="${id}" data-v="-1" aria-label="Previous post" title="Previous post"${i?"":" disabled"}>${icon("down")}</button><small>${i+1} / ${l.length}</small><button type="button" class="ghost sq" data-act="turnPost" data-id="${id}" data-v="1" aria-label="Next post" title="Next post"${i<l.length-1?"":" disabled"}>${icon("down")}</button></div>`};
// One post with its comments. A long list opens when asked.
let allFor=0;const FEW=20;
function openPost(id){
 const p=postOf(id),w=p&&profOf(p.profile);if(!p)return;if(!dlg.open||!turn.includes(id))turn=turnList();
 const html=`<div class="pv">${social(p,true)}${players(p)}</div><div class="pd"><div class="pd-top"><button type="button" class="mini" data-act="openProfile" data-id="${w.id}">${avatar(w)}<span><b>${esc(w.name)}</b><small>${byline(w)}</small></span></button>${turnBar(id)}<button type="button" class="ghost sq" data-close aria-label="Close">${icon("close")}</button></div>
 ${safeUrl(p.link)?`<div class="tags"><a class="soft" href="${esc(p.link)}" target="_blank" rel="noopener">Open on ${PLAT[p.platform].n}${icon("out")}</a></div>`:""}
 ${sortBox(p)}
 ${proofHTML(p)}
 ${p.platform==="youtube"&&!hasFilm(p)?'<p class="mute nf">The video file itself is not kept here yet, only its details.</p>':""}<h3>${p.comments.length>1?plural(p.comments.length,"comment"):"Comments worth keeping"}</h3><div class="cl">${noteTree(p.comments).slice(0,allFor===id?Infinity:FEW).map(([c,d])=>`<div${d?` class="re" style="--d:${Math.min(d,3)}"`:""}>${avatar(c)}<div><b>${esc(c.name)}</b>${c.like?`<small class="lk">${si("heart")}${short(c.like)}</small>`:""}${answers(c,p.comments)?`<small class="to">${si("reply")}<span>Reply to</span> ${esc(c.rn)}</small>`:""}${c.text?`<p>${rich(c.text)}</p>`:""}${c.media?.length?`<div class="cp">${c.media.map(m=>`<button type="button" data-act="seePic" data-id="${m.id}" aria-label="Open the picture">${img(m)}</button>`).join("")}</div>`:""}</div><button type="button" class="ghost sq" data-act="dropComment" data-id="${p.id}" data-c="${c.id}" aria-label="Delete comment">${icon("close")}</button></div>`).join("")||'<p class="mute">None saved yet. Add the ones that show what people think.</p>'}${p.comments.length>FEW&&allFor!==id?`<button type="button" class="soft" data-act="allNotes" data-id="${p.id}">Show all ${p.comments.length}</button>`:""}</div>
 <div class="ca"><input name="cn" placeholder="Name" aria-label="Commenter name" autocomplete="off"><input name="ct" placeholder="What they said" aria-label="Comment" autocomplete="off"><button class="solid">Add</button></div>
 <footer><button type="button" class="ghost bad" data-act="deletePost" data-id="${p.id}">Delete</button><span></span><button type="button" class="soft" data-act="editPost" data-id="${p.id}">Edit</button><button type="button" class="soft" data-act="locate" data-id="${p.id}">${index().on.has(p.id)?"Find on canvas":"Put on canvas"}</button></footer></div>`;
 openDialog(html,d=>{if(d.ct.trim()){allFor=id;change(()=>postOf(id).comments.push({id:uid(),name:d.cn.trim()||"Someone",text:d.ct.trim(),like:0}));openPost(id);dlg.querySelector("[name=cn]").focus()}return false},"post-dlg");
 // Several comments copied together are split up and added at once.
 picsOn(id);
 dlg.querySelectorAll("[name=cn],[name=ct]").forEach(i=>i.addEventListener("paste",e=>{const all=readComments(e.clipboardData.getData("text/plain")),have=new Set(postOf(id).comments.map(c=>c.name+"\n"+c.text)),l=all.filter(c=>!have.has(c.name+"\n"+c.text));if(!all.length)return;e.preventDefault();if(!l.length)return toast("You already saved this one.");change(()=>postOf(id).comments.push(...l.map(c=>({id:uid(),...c}))));openPost(id);toast(`${plural(l.length,"comment")} added`,["Undo",undo])}));
}
