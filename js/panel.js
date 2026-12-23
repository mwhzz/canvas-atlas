// Right panel: report, posts and district map.
let tab="report",range=0,flt={q:"",t:"",a:""};
const RANGES=[[0,"All time"],[7,"Last 7 days"],[30,"Last 30 days"],[90,"Last 90 days"]];
const DAY=864e5,dayNo=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);return m?Math.floor(Date.UTC(m[1],m[2]-1,m[3])/DAY):null};
const today=()=>dayNo(new Date().toLocaleDateString("en-CA"));
const dayName=n=>new Date(n*DAY).toLocaleDateString("en",{day:"numeric",month:"short",timeZone:"UTC"});
const inRange=()=>range?db.posts.filter(p=>{const d=dayNo(p.date);return d!==null&&d>today()-range&&d<=today()}):db.posts;
const group=(l,k)=>Object.entries(l.reduce((o,p)=>{if(p[k]){o[p[k]]??={n:0,s:0};o[p[k]].n++;o[p[k]].s+=score(p)}return o},Object.create(null))).map(([name,v])=>({name,...v})).sort((a,b)=>b.s-a.s||b.n-a.n);
const plural=(n,w)=>`${n} ${w}${n===1?"":"s"}`;
const opts=(l,v,first)=>`<option value="">${first}</option>`+l.map(x=>`<option${x===v?" selected":""}>${esc(x)}</option>`).join("");

function chart(l){
 const d=l.map(p=>[dayNo(p.date),score(p)]).filter(x=>x[0]!==null);if(!d.length)return'<p class="none">Add dates to your posts to see activity over time.</p>';
 const end=range?today():Math.max(...d.map(x=>x[0])),first=range?end-range+1:Math.min(...d.map(x=>x[0]),end-6),size=Math.ceil((end-first+1)/12),n=Math.ceil((end-first+1)/size);
 const b=Array.from({length:n},(_,i)=>{const a=first+i*size,z=Math.min(end,a+size-1);return{a,z,s:0,n:0}});
 d.forEach(([x,s])=>{const q=b[Math.floor((x-first)/size)];if(q){q.s+=s;q.n++}});
 const max=Math.max(1,...b.map(q=>q.s));
 return`<div class="bars">${b.map(q=>{const lab=q.a===q.z?dayName(q.a):`${dayName(q.a)} to ${dayName(q.z)}`,t=`${lab}: ${short(q.s)} engagement, ${plural(q.n,"post")}`;
  return`<div tabindex="0" role="img" aria-label="${t}" data-tip="${t}"><span style="height:${q.s?Math.max(3,q.s/max*100):0}%"></span></div>`}).join("")}</div><div class="axis"><span>${dayName(first)}</span><span>${dayName(end)}</span></div>`;
}
function report(){
 const l=inRange(),t=group(l,"topic"),a=group(l,"area"),sum=l.reduce((x,p)=>x+score(p),0),best=[...l].sort((x,y)=>score(y)-score(x)).slice(0,3),lead=t[0];
 const head=!l.length?(db.posts.length?"Nothing saved in this <em>time range</em>":"Your report starts with <em>one post</em>"):lead?`<em>${esc(lead.name)}</em> is leading the conversation`:"Tag your posts to reveal <em>the trend</em>";
 const sub=!l.length?(db.posts.length?"Choose a longer range above.":"Add a post and this page writes itself."):lead&&sum?`${Math.round(lead.s/sum*100)}% of all engagement you tracked, from ${plural(lead.n,"post")}.`:"Topics turn saved posts into a ranking.";
 return`<div class="rep"><div class="rep-nav"><b class="orb"></b>${esc(db.name)}<span>${RANGES.find(r=>r[0]===range)[1]}</span></div>
 <section class="hero"><span class="chip">${plural(l.length,"post")} from ${plural(a.length,"district")}</span><h2>${head}</h2><p>${sub}</p>
 ${l.length?`<div class="paper"><h3>Engagement by post date</h3><dl><div><dt>Total</dt><dd>${short(sum)}</dd></div><div><dt>Per post</dt><dd>${short(Math.round(sum/l.length))}</dd></div><div><dt>Topics</dt><dd>${t.length}</dd></div></dl>${chart(l)}</div>`:`<button class="orange" data-act="${db.posts.length?"allTime":"newPost"}">${db.posts.length?"Show all time":"New post"}</button>`}
 ${a.length?`<div class="places"><small>Top districts</small><div>${a.slice(0,4).map(x=>`<button data-act="viewArea" data-v="${esc(x.name)}">${esc(x.name)}</button>`).join("")}</div></div>`:""}</section>
 ${t.length?`<section><h2>What people respond to</h2><div class="rank">${t.slice(0,6).map(x=>`<button data-act="viewTopicName" data-v="${esc(x.name)}"><span>${esc(x.name)}</span><small>${short(x.s)}</small><i><b style="width:${lead.s?Math.max(2,x.s/lead.s*100):0}%"></b></i></button>`).join("")}</div></section>`:""}
 ${best.length?`<section><h2>Strongest posts</h2><div class="best">${best.map(p=>`<button data-act="locate" data-id="${p.id}"><b>${short(score(p))}</b><strong>${esc(p.name)}</strong><span>${esc(p.text)}</span></button>`).join("")}</div></section>`:""}</div>`;
}
function listHTML(){
 const q=flt.q.toLowerCase(),l=inRange().filter(p=>(!flt.t||p.topic===flt.t)&&(!flt.a||p.area===flt.a)&&(p.name+" "+p.text+" "+p.topic+" "+p.area).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));
 return`<p class="count">${plural(l.length,"post")}</p>`+l.map(p=>`<article class="card" style="--c:${wire(p.topic)}"><header><b>${esc(p.name)}</b><small>${dayNo(p.date)!==null?dayName(dayNo(p.date)):""}</small></header>${p.text?`<p>${esc(p.text)}</p>`:""}
 <div class="tags">${p.topic?`<span><b class="dot"></b>${esc(p.topic)}</span>`:""}${p.area?`<span>${esc(p.area)}</span>`:""}<span>${short(score(p))} engagement</span></div>
 <footer><button class="soft" data-act="locate" data-id="${p.id}">${db.notes.some(n=>n.pid===p.id)?"Find on canvas":"Add to canvas"}</button><button class="soft" data-act="editPost" data-id="${p.id}">Edit</button>${safeUrl(p.link)?`<a class="soft" href="${esc(p.link)}" target="_blank" rel="noopener">Open ${icon("out")}</a>`:""}<button class="ghost bad" data-act="deletePost" data-id="${p.id}">Delete</button></footer></article>`).join("")
 +(l.length?"":`<div class="none">${db.posts.length?'No posts match. <button class="soft" data-act="clearFilters">Clear filters</button>':'Saved posts appear here. <button class="soft" data-act="newPost">New post</button>'}</div>`);
}
function mapHTML(){
 const a=group(inRange(),"area").sort((x,y)=>y.n-x.n||y.s-x.s),by=Object.fromEntries(a.map(x=>[x.name,x])),top=new Set(a.slice(0,5).map(x=>x.name));
 const pos=([n,x,y])=>[(x-88)*95+18,(26.5-y)*100+12],draw=[...DISTRICTS].sort((x,y)=>(by[x[0]]?.n||0)-(by[y[0]]?.n||0));
 // Try right, left, above, below, and skip a label that would cover a dot or another label.
 const rad=d=>Math.min(20,7+by[d[0]].n*2),used=DISTRICTS.filter(d=>by[d[0]]).map(d=>{const[x,y]=pos(d),r=rad(d);return[x-r,y-r,x+r,y+r]});
 const labels=()=>DISTRICTS.filter(d=>top.has(d[0])).map(d=>{const[x,y]=pos(d),r=rad(d),w=d[0].length*7.500;
  for(const[l,t]of[[x+r+5,y-8],[x-r-5-w,y-8],[x-w/2,y-r-19],[x-w/2,y+r+3]]){const q=[l,t,l+w,t+16];if(l<0||q[2]>450||used.some(u=>q[0]<u[2]&&q[2]>u[0]&&q[1]<u[3]&&q[3]>u[1]))continue;used.push(q);return`<text x="${l+w/2}" y="${t+12.500}" text-anchor="middle">${esc(d[0])}</text>`}return""}).join("");
 return`<h2 class="t">Where it is happening</h2><p class="count">Larger dots have more posts. Choose one to see them. Positions are approximate.</p>
 <svg id="map" viewBox="0 0 450 535" role="group" aria-label="Posts by district">${draw.map(d=>{const v=by[d[0]],[x,y]=pos(d),r=v?Math.min(20,7+v.n*2):3.500,t=`${d[0]}: ${plural(v?.n||0,"post")}${v?`, ${short(v.s)} engagement`:""}`;
 return`<g data-act="viewArea" data-v="${esc(d[0])}" data-tip="${esc(t)}"${v?` tabindex="0" role="button" aria-label="${esc(t)}"`:""} class="${v?"has":""}"><circle class="hitc" cx="${x}" cy="${y}" r="${Math.max(r,11)}"/><circle cx="${x}" cy="${y}" r="${r}"/></g>`}).join("")}${labels()}</svg>
 ${a.slice(0,8).map(x=>`<button class="line place" data-act="viewArea" data-v="${esc(x.name)}"><span>${esc(x.name)}</span><small>${plural(x.n,"post")}</small><b>${short(x.s)}</b></button>`).join("")||'<div class="none">Add a district to a post to light up the map.</div>'}`;
}
function drawPanel(){
 const top=$("body").scrollTop,same=drawPanel.last===tab;drawPanel.last=tab;
 $("sideBar").innerHTML=`<div>${[["report","Report"],["posts","Posts"],["map","Map"]].map(([k,n])=>`<button class="sq ${k===tab?"solid":"ghost"}" data-act="tab" data-v="${k}" aria-label="${n}" aria-pressed="${k===tab}" title="${n}">${icon(k)}</button>`).join("")}</div>
 <button class="ghost out" data-act="rangeMenu" aria-haspopup="menu">${RANGES.find(r=>r[0]===range)[1]}${icon("down")}</button>
 <div><button class="ghost sq hide-s" data-act="widen" aria-label="Resize panel" title="Resize panel">${icon("wide")}</button><button class="ghost sq" data-act="togglePanel" aria-label="Close panel" title="Close panel">${icon("close")}</button></div>`;
 $("body").className=tab;
 $("body").innerHTML=tab==="report"?report():tab==="map"?mapHTML():`<label class="find">${icon("search")}<input id="q" placeholder="Search posts" aria-label="Search posts" value="${esc(flt.q)}"></label><div class="two"><select id="ft" aria-label="Topic">${opts(topics(),flt.t,"All topics")}</select><select id="fa" aria-label="District">${opts(areas().sort(),flt.a,"All districts")}</select></div><div id="res">${listHTML()}</div>`;
 $("body").scrollTop=same?top:0;
}
$("body").addEventListener("input",e=>{const k={q:"q",ft:"t",fa:"a"}[e.target.id];if(k){flt[k]=e.target.value;$("res").innerHTML=listHTML()}});
function showPosts(f){flt={q:"",t:"",a:"",...f};tab="posts";document.body.classList.remove("no-side");drawBars();drawPanel()}
