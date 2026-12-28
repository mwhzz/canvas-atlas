// Right panel: report, posts and district map.
let tab="report",range=0,flt={q:"",t:"",p:"",a:""};
const RANGES=[[0,"All time"],[7,"Last 7 days"],[30,"Last 30 days"],[90,"Last 90 days"]];
const DAY=864e5,dayNo=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);return m?Math.floor(Date.UTC(m[1],m[2]-1,m[3])/DAY):null};
const today=()=>dayNo(new Date().toLocaleDateString("en-CA"));
const dayName=n=>new Date(n*DAY).toLocaleDateString(LOC(),{day:"numeric",month:"short",timeZone:"UTC"});
const where=l=>Object.values(l.reduce((o,p)=>{const c=profOf(p.profile)?.country;if(c){o[c]??={name:c,n:0,s:0};o[c].n++;o[c].s+=score(p)}return o},Object.create(null))).sort((a,b)=>b.s-a.s);
const inRange=()=>{const t=today();return range?db.posts.filter(p=>{const d=dayNo(p.date);return d!==null&&d>t-range&&d<=t}):db.posts};
const group=(l,k)=>Object.entries(l.reduce((o,p)=>{if(p[k]){o[p[k]]??={n:0,s:0};o[p[k]].n++;o[p[k]].s+=score(p)}return o},Object.create(null))).map(([name,v])=>({name,...v})).sort((a,b)=>b.s-a.s||b.n-a.n);
const plural=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
const opts=(l,v,first)=>`<option value="">${first}</option>`+l.map(x=>`<option${x===v?" selected":""}>${esc(x)}</option>`).join("");

function chart(l){
 const d=l.map(p=>[dayNo(p.date),score(p)]).filter(x=>x[0]!==null);if(!d.length)return'<p class="none">Add dates to your posts to see activity over time.</p>';
 const end=range?today():Math.max(...d.map(x=>x[0])),first=range?end-range+1:Math.min(...d.map(x=>x[0]),end-6),size=Math.ceil((end-first+1)/12),n=Math.ceil((end-first+1)/size);
 const b=Array.from({length:n},(_,i)=>{const a=first+i*size,z=Math.min(end,a+size-1);return{a,z,s:0,n:0}});
 d.forEach(([x,s])=>{const q=b[Math.floor((x-first)/size)];if(q){q.s+=s;q.n++}});
 const max=Math.max(1,...b.map(q=>q.s));
 return`<div class="bars">${b.map(q=>{const lab=q.a===q.z?dayName(q.a):`${dayName(q.a)} to ${dayName(q.z)}`,t=`${lab}: ${short(q.s)} ${MEAS()}, ${plural(q.n,"post")}`;
  return`<div tabindex="0" role="img" aria-label="${t}" data-tip="${t}"><span style="height:${q.s?Math.max(3,q.s/max*100):0}%"></span></div>`}).join("")}</div><div class="axis"><span>${dayName(first)}</span><span>${dayName(end)}</span></div>`;
}
// Engagement of posts from the last n days against the n days before, by topic.
function movement(n){
 const t=today(),o={};
 db.posts.forEach(p=>{const d=dayNo(p.date);if(!p.topic||d===null||d>t||d<=t-2*n)return;const r=o[p.topic]??={name:p.topic,now:0,was:0,n:0};if(d>t-n){r.now+=score(p);r.n++}else r.was+=score(p)});
 return Object.values(o).filter(r=>r.now>r.was).sort((a,b)=>(b.now-b.was)-(a.now-a.was));
}
// Day 0 of the calendar count was a Thursday.
const WEEK=["Thursday","Friday","Saturday","Sunday","Monday","Tuesday","Wednesday"];
// Averages by platform, weekday and format. A group needs two posts before it is compared.
function patterns(l){
 const avg=f=>{const o={};l.forEach(p=>{const k=f(p);if(k){o[k]??={k,n:0,s:0};o[k].n++;o[k].s+=score(p)}});const g=Object.values(o).filter(x=>x.n>1).map(x=>({...x,a:x.s/x.n})).sort((a,b)=>b.a-a.a);return g.length>1&&g[0].a>g[1].a?g[0]:null};
 const video=p=>/^(youtube|tiktok)$/.test(p.platform)||/\/(reel|reels|watch|videos?)\b/i.test(p.link);
 return[["Best platform",avg(p=>PLAT[p.platform].n)],["Best day",avg(p=>{const d=dayNo(p.date);return d===null?"":WEEK[(d%7+7)%7]})],["Best format",avg(p=>video(p)?"Video":p.media.length>1?"Several images":p.media.length?"One image":"Text only")]].filter(x=>x[1]);
}
// The biggest topics week by week, all on one scale so they can be compared.
function weeks(l,t){
 const now=today(),N=8,top=t.filter(x=>x.name).slice(0,5),v=top.map(x=>{const w=Array(N).fill(0);l.forEach(p=>{const d=dayNo(p.date);if(p.topic!==x.name||d===null)return;const i=N-1-Math.floor((now-d)/7);if(i>=0&&i<N)w[i]+=score(p)});return w}),m=Math.max(1,...v.flat());if(top.length<2||v.flat().filter(Boolean).length<6)return"";
 const day1=i=>new Date((now-7*(N-1-i)-6)*DAY).toLocaleDateString(LOC(),{day:"numeric",month:"short",timeZone:"UTC"});
 return`<section><h3>Week by week<small>${MEAS()}, last 8 weeks</small></h3><div class="wk">${top.map((x,k)=>{const P=v[k].map((n,i)=>[4+i*22,33-n/m*28]);return`<button data-act="topicLib" data-v="${esc(x.name)}"><span>${esc(x.name)}</span><svg viewBox="0 0 162 38" role="img" aria-label="${esc(x.name)}: ${v[k].map(short).join(", ")}"><path d="M4 33.500H158"/><polyline points="${P.map(p=>p.join()).join(" ")}"/><circle cx="${P[N-1][0]}" cy="${P[N-1][1]}" r="4"/>${P.map((p,i)=>`<rect x="${p[0]-11}" y="0" width="22" height="38" data-tip="Week of ${day1(i)}: ${short(v[k][i])}"/>`).join("")}</svg><b>${short(v[k][N-1])}</b></button>`}).join("")}</div></section>`;
}
function report(){
 const l=inRange(),t=group(l,"topic"),sum=l.reduce((x,p)=>x+score(p),0),lead=t[0],best=[...l].sort((x,y)=>score(y)-score(x)||y.date.localeCompare(x.date)).slice(0,4),span=range||7,up=movement(span).slice(0,3),pat=patterns(l);
 const who=Object.values(l.reduce((o,p)=>{o[p.profile]??={id:p.profile,n:0,s:0};o[p.profile].n++;o[p.profile].s+=score(p);return o},{})).sort((a,b)=>b.s-a.s||b.n-a.n).slice(0,3);
 const said=l.flatMap(p=>p.comments.filter(c=>c.text).map(c=>({...c,p}))).sort((a,b)=>b.like-a.like).slice(0,3),loose=l.filter(p=>!p.topic),bare=db.profiles.filter(w=>isPoster(w)&&!index().of.get(w.id).length),noland=db.profiles.filter(w=>isPoster(w)&&!w.country),pf=group(l,"platform"),wh=where(l);
 const nav=`<div class="rep-nav"><b class="orb"></b>${esc(db.name)}<span>${plural(l.length,"post")}${sum?`, ${short(sum)} ${MEAS()}`:""}</span></div>`;
 if(!l.length)return`<div class="rep">${nav}<section class="hero"><h2>${db.posts.length?"Nothing saved in this <em>time range</em>":"Your brief starts with <em>one post</em>"}</h2><p>${db.posts.length?"Choose a longer range above.":"Save a few posts and this shows what is rising, who is ahead and what to study."}</p><button class="orange" data-act="${db.posts.length?"allTime":"newPost"}">${db.posts.length?"Show all time":"Save a post"}</button></section></div>`;
 const sec=(h,note,body)=>`<section><h3>${h}${note?`<small>${note}</small>`:""}</h3>${body}</section>`;
 const rank=(l,act,name)=>`<div class="rank">${l.map(x=>`<button data-act="${act}" data-v="${esc(x.name)}"><span>${name(x)}</span><small>${short(x.s)}</small><i><b style="width:${l[0].s?Math.max(2,x.s/l[0].s*100):0}%"></b></i></button>`).join("")}</div>`;
 return`<div class="rep">${nav}
 ${lead?`<button class="hero" data-act="topicLib" data-v="${esc(lead.name)}"><small>Biggest topic</small><h2>${esc(lead.name)}</h2><p>${sum?`${short(lead.s)} ${MEAS()} from ${plural(lead.n,"post")}, ${Math.round(lead.s/sum*100)}% of the total`:plural(lead.n,"post")}</p></button>`:""}
 ${loose.length||bare.length||noland.length?`<div class="todo">${loose.length?`<button data-act="editPost" data-id="${loose[0].id}"><span>${plural(loose.length,"post")} without a topic</span><b>Add topic</b></button>`:""}${bare.length?`<button data-act="openProfile" data-id="${bare[0].id}"><span>${plural(bare.length,"profile")} without posts</span><b>Open</b></button>`:""}${noland.length?`<button data-act="editProfile" data-id="${noland[0].id}"><span>${plural(noland.length,"profile")} without a country</span><b>Add country</b></button>`:""}</div>`:""}
 ${up.length?sec("Rising",`last ${span} days against the ${span} before`,`<div class="rise">${up.map(r=>`<button data-act="topicLib" data-v="${esc(r.name)}"><span>${esc(r.name)}</span><small>${plural(r.n,"new post")}</small><b>${!r.was?"New":r.now/r.was>=10?`${Math.round(r.now/r.was)}×`:`+${Math.round((r.now-r.was)/r.was*100)}%`}</b></button>`).join("")}</div>`):""}
 ${weeks(l,t)}
 ${sec("Posts to study",sum?`highest ${MEAS()}`:"newest",`<div class="study">${best.map(p=>{const f=acct(p).followers,pic=thumb(p);return`<button data-act="openPost" data-id="${p.id}"><span class="th">${pic||avatar(profOf(p.profile))}${logo(p.platform)}</span><span><strong>${esc(p.title||p.text||"No text")}</strong><small>${esc(nameOf(p))}${f&&score(p)?`, ${(score(p)/f*100).toFixed(score(p)/f<.1?1:0)}% of followers`:""}</small></span>${sum?`<b>${short(score(p))}</b>`:""}</button>`}).join("")}</div>`)}
 ${sec(sum?"Who is ahead":"Who posts most","",`<div class="ahead">${who.map((x,i)=>{const w=profOf(x.id);return w?`<button data-act="openProfile" data-id="${w.id}"><small>${i+1}</small>${avatar(w)}<span><strong>${esc(w.name)}</strong><small>${byline(w)}</small></span><b>${sum?short(x.s):x.n}</b></button>`:""}).join("")}</div>`)}
 ${!sum?"":report.all?"":`<button class="soft rmore" data-act="repMore">More numbers</button>`}${sum&&report.all?`
 ${pat.length?sec("What works",`average ${MEAS()} per post`,`<div class="works">${pat.map(([n,x])=>`<div><small>${n}</small><strong>${esc(x.k)}</strong><small>${short(Math.round(x.a))} over ${plural(x.n,"post")}</small></div>`).join("")}</div>`):""}
 ${said.length?sec("What people say","from saved comments",`<div class="said">${said.map(c=>`<button data-act="openPost" data-id="${c.p.id}"><q>${esc(c.text)}</q><small>${esc(c.name)}, on ${esc(nameOf(c.p))}</small></button>`).join("")}</div>`):""}
 ${sec("Over time",`${MEAS()} by post date`,chart(l))}
 ${t.length>1?sec("Topics","",rank(t.slice(0,8),"topicLib",x=>esc(x.name))):""}${pf.length>1?sec("Platforms","",rank(pf,"platLib",x=>logo(x.name)+" "+PLAT[x.name].n)):""}${wh.length>1?sec("Countries","",rank(wh.slice(0,8),"countryLib",x=>esc(x.name))):""}<button class="soft rmore" data-act="repMore">Fewer numbers</button>`:""}</div>`;
}
function listHTML(){
 const w=words(flt.q),l=inRange().filter(p=>(!flt.t||p.topic===flt.t)&&(!flt.p||p.platform===flt.p)&&(!flt.a||p.area===flt.a)&&hits(p.id,w)).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),on=index().on;
 return`<p class="count">${plural(l.length,"post")}${flt.a?` in ${esc(flt.a)}`:""}${flt.a?' <button class="soft" data-act="clearFilters">Show all</button>':""}</p>`+l.slice(0,80).map(p=>`<article class="pick-row"><button data-act="openPost" data-id="${p.id}">${avatar(profOf(p.profile))}${logo(p.platform)}<span><b>${esc(nameOf(p))}</b><small>${esc(p.title||p.text)||"No text"}</small></span></button><button class="${on.has(p.id)?"ghost":"soft"}" data-act="locate" data-id="${p.id}">${on.has(p.id)?"Find":"Add"}</button></article>`).join("")
 +(l.length>80?'<button class="soft next" data-act="goLibrary">See all in library</button>':"")+(l.length?"":`<div class="none">${db.posts.length?'No posts match. <button class="soft" data-act="clearFilters">Clear filters</button>':'Saved posts appear here. <button class="soft" data-act="newPost">New post</button>'}</div>`);
}
addEventListener("change",e=>{const id=+e.target.dataset?.area,v=e.target.value;if(!id||!v||!postOf(id))return;change(()=>{postOf(id).area=v});toast("The district was set",["Undo",undo])});
// Posts from elsewhere that speak of Bangladesh or one of its districts can be put on the map too. Names that are also common words are left out.
const IN_BD=new RegExp("\\b(bangladesh|"+DISTRICTS.map(d=>d[0]).filter(n=>!["Feni","Natore","Magura","Bhola"].includes(n)).join("|")+")\\b|বাংলাদেশ|ঢাকা|চট্টগ্রাম|সিলেট|রাজশাহী|খুলনা|বরিশাল|রংপুর|ময়মনসিংহ","i");
function mapHTML(){
 const a=group(inRange(),"area").sort((x,y)=>y.n-x.n||y.s-x.s),by=Object.fromEntries(a.map(x=>[x.name,x])),most=Math.max(1,...a.map(x=>x.n)),names=Object.keys(BD).sort((x,y)=>(by[x]?.n||0)-(by[y]?.n||0));
 // The five with the most posts have their name on the map, unless it would cover another name.
 const used=[],labels=()=>a.slice(0,5).filter(x=>BD[x.name]).map(x=>{const n=x.name,[,cx,cy]=BD[x.name],w=n.length*7.500,l=Math.max(2,Math.min(448-w,cx-w/2)),q=[l,cy-9,l+w,cy+8];if(used.some(u=>q[0]<u[2]&&q[2]>u[0]&&q[1]<u[3]&&q[3]>u[1]))return"";used.push(q);return`<text x="${l+w/2}" y="${cy+5}" text-anchor="middle">${esc(n)}</text>`}).join("");
 const bd=inRange().filter(p=>!p.area&&(/^bangladesh$/i.test(profOf(p.profile)?.country||"")||IN_BD.test([p.title,p.text].join(" ")))).sort((x,y)=>y.id-x.id);
 return`<h2 class="t">Bangladesh by district</h2><p class="count">${a.length?"The stronger the colour, the more posts. Choose a district to see them.":"No post has a district yet."}</p>
 <svg id="map" viewBox="0 0 450 ${BD_H}" role="group" aria-label="Posts by district">${names.map(n=>{const v=by[n],t=`${n}: ${plural(v?.n||0,"post")}${v?`, ${short(v.s)} ${MEAS()}`:""}`;
 return`<path d="${BD[n][0]}" data-tip="${esc(t)}"${v?` data-act="viewArea" data-v="${esc(n)}" tabindex="0" role="button" aria-label="${esc(t)}" class="has" style="--k:${Math.round(35+65*v.n/most)}%"`:""}/>`}).join("")}${labels()}</svg>
 ${a.slice(0,8).map(x=>`<button class="line place" data-act="viewArea" data-v="${esc(x.name)}"><span>${esc(x.name)}</span><small>${plural(x.n,"post")}</small><b>${short(x.s)}</b></button>`).join("")}
 ${bd.length?`<h3 class="mapn">Posts without a district</h3>${bd.slice(0,3).map(p=>`<label class="line place setd"><span>${esc(p.title||p.text||nameOf(p))}</span><select data-area="${p.id}" aria-label="District">${opts(DISTRICTS.map(d=>d[0]).sort(),"","District")}</select></label>`).join("")}`:a.length?"":'<div class="none"><span>To use the map, open a post, choose Edit, and set its district.</span></div>'}<p class="mapc">Map: geoBoundaries, Bangladesh Bureau of Statistics, CC BY 3.0 IGO</p>`;
}
function drawPanel(){
 const top=$("body").scrollTop,same=drawPanel.last===tab;drawPanel.last=tab;
 if(tab==="report"&&!has("numbers"))tab="posts";
 $("sideBar").innerHTML=`<div>${[["report","Brief"],["posts","Posts"],["map","Map"]].filter(t=>t[0]!=="report"||has("numbers")).map(([k,n])=>`<button class="sq ${k===tab?"solid":"ghost"}" data-act="tab" data-v="${k}" aria-label="${n}" aria-pressed="${k===tab}" title="${n}">${icon(k)}</button>`).join("")}</div>
 <button class="ghost out" data-act="rangeMenu" aria-haspopup="menu">${RANGES.find(r=>r[0]===range)[1]}${icon("down")}</button>
 <div><button class="ghost sq hide-s" data-act="widen" aria-label="Resize panel" title="Resize panel">${icon("wide")}</button><button class="ghost sq" data-act="togglePanel" aria-label="Close panel" title="Close panel">${icon("close")}</button></div>`;
 $("body").className=tab;
 $("body").innerHTML=tab==="report"?report():tab==="map"?mapHTML():`<label class="find">${icon("search")}<input id="q" placeholder="Search posts" aria-label="Search posts" value="${esc(flt.q)}"></label><div class="two"><select id="ft" aria-label="Topic">${opts(topics(),flt.t,"All topics")}</select><select id="fp" aria-label="Platform"><option value="">All platforms</option>${uniq(db.posts.map(p=>p.platform)).map(k=>`<option value="${k}"${k===flt.p?" selected":""}>${PLAT[k].n}</option>`).join("")}</select></div><div id="res">${listHTML()}</div>`;hydrate($("body"));
 $("body").scrollTop=same?top:0;
}
$("body").addEventListener("input",e=>{const k={q:"q",ft:"t",fp:"p"}[e.target.id];if(k){flt[k]=e.target.value;$("res").innerHTML=listHTML();hydrate($("res"))}});
function showPosts(f){flt={q:"",t:"",p:"",a:"",...f};tab="posts";document.body.classList.remove("no-side");drawBars();drawPanel()}
