// The canvas: nodes, wires, pan, zoom, drag and connect.
const wOf=n=>n.pid?(postOf(n.pid)?.platform==="tiktok"?250:304):n.who?256:236;
const portOf=n=>n.pid||n.who?32:19;
let view={x:110,y:90,z:1},tool="select",sel=null,from=null;
const stage=$("stage"),space=$("space");
const nodeOf=id=>db.notes.find(n=>n.id===id);
const elOf=id=>document.querySelector(`.node[data-id="${id}"]`);
const colorOf=n=>n.topic?wire(n.topic):n.pid?wire(postOf(n.pid)?.topic):n.who?"#4aa8f5":n.kind==="links"?"#f2c230":n.kind==="board"?"#7a6cf0":"#9a9a9a";
const host=u=>u.replace(/^https?:\/\/(www\.)?/i,"");

function nodeHTML(n){
 let ic,title,inner;
 const shell=(cls,body)=>`<article class="node ${cls}${n.id===sel?" sel":""}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${wOf(n)}px;--c:${colorOf(n)};--port:${portOf(n)}px">${n.pid||n.who?trustTag(itemOf(n.pid||n.who)):""}${body}<i class="p in-p"></i><i class="p out-p" title="Drag to connect"></i></article>`;
 if(n.pid){const p=postOf(n.pid);return p?shell("n-post",social(p)):""}
 if(n.who){
  const w=profOf(n.who);if(!w)return"";const l=index().of.get(w.id)||[],who=isPoster(w);
  return shell("n-who",`<div class="nw">${avatar(w,"big")}<div><b>${esc(w.name)}</b><small>${byline(w)}</small></div><button class="pm" data-act="nodeMenu" aria-label="Options for ${esc(w.name)}" aria-haspopup="menu">${icon("more")}</button></div>
  ${!who&&w.bio?`<div class="line"><span dir="auto">${esc(w.bio.slice(0,80))}</span></div>`:""}${w.accounts.map(a=>`<div class="line">${logo(a.platform)}<span>${esc(a.handle?"@"+a.handle:PLAT[a.platform].n)}</span><small>${a.followers?short(a.followers):""}</small></div>`).join("")}
  <div class="btns">${who?`<button class="soft" data-act="postFor" data-id="${w.id}">Add post</button>`:""}<button class="${who?"solid":"soft"}" data-act="openProfile" data-id="${w.id}">${who?plural(l.length,"post"):"Open"}</button></div>`);
 }
 if(n.topic){
  const l=db.posts.filter(p=>p.topic===n.topic).sort((a,b)=>score(b)-score(a));
  ic="topic";title="Topic";
  inner=`<div class="tint"><b>${esc(n.topic)}</b><span>${short(l.reduce((a,p)=>a+score(p),0))}</span></div>
  ${l.slice(0,4).map((p,i)=>`<div class="line">${logo(p.platform)}<span>${esc(nameOf(p))}</span><small>${short(score(p))}</small></div>`).join("")||'<div class="in mute">No posts on this topic yet.</div>'}
  <div class="btns"><button class="soft" data-act="postIn">Add post</button><button class="solid" data-act="viewTopic">View posts</button></div>`;
 }else if(n.kind==="links"){
  ic="links";title="Link reference";
  inner=n.items.map((u,i)=>`<div class="line link">${icon("links")}<a href="${esc(u)}" target="_blank" rel="noopener" title="${esc(u)}">${esc(host(u))}</a><button data-act="dropItem" data-i="${i}" aria-label="Remove link">${icon("close")}</button></div>`).join("")+`<input class="add" placeholder="Paste a link, press Enter" aria-label="Add a link">`;
 }else if(n.kind==="board"){
  ic="board";title="Moodboard";
  inner=`${n.items.length?`<div class="pics">${n.items.map((s,i)=>`<figure>${img(s,`Image ${i+1}`)}<button data-act="dropItem" data-i="${i}" aria-label="Remove image">${icon("close")}</button></figure>`).join("")}</div>`:""}
  <div class="btns"><button class="line-btn" data-act="addImage">${icon("plus")}Add image</button></div>`;
 }else{
  ic="note";title="Note";inner=`<textarea class="in" rows="3" placeholder="Write a note" aria-label="Note">${esc(n.text)}</textarea>`;
 }
 return shell("",`<header>${icon(ic)}<span>${esc(title)}</span><button data-act="nodeMenu" aria-label="Options for ${esc(title)}" aria-haspopup="menu">${icon("more")}</button></header>${inner}`);
}
const grow=t=>{t.style.height="auto";t.style.height=t.scrollHeight+"px"};
const curve=(x1,y1,x2,y2)=>{const m=Math.max(46,Math.abs(x2-x1)/2);return`M${x1} ${y1}C${x1+m} ${y1} ${x2-m} ${y2} ${x2} ${y2}`};
function drawLines(temp=""){
 $("lines").innerHTML=db.links.map((l,i)=>{let a=nodeOf(l[0]),b=nodeOf(l[1]);if(!a||!b)return"";const c=colorOf(a);if(a.x>b.x)[a,b]=[b,a];
  const d=curve(a.x+wOf(a),a.y+portOf(a),b.x,b.y+portOf(b));const x=l[2]||{},tx=(a.x+wOf(a)+b.x)/2,ty=(a.y+portOf(a)+b.y+portOf(b))/2;return`<path class="wire ${x.trust?"w-"+x.trust:""}" stroke="${c}" d="${d}"/><path class="hit" data-link="${i}" d="${d}"/>${x.label?`<text class="wl" x="${tx}" y="${ty-7}" text-anchor="middle">${esc(x.label)}</text>`:""}`}).join("")+temp;
 const on=new Set(db.links.flat());document.querySelectorAll(".node").forEach(e=>e.classList.toggle("wired",on.has(+e.dataset.id)));
}
function drawCanvas(){
 $("nodes").innerHTML=db.notes.map(nodeHTML).join("");
 document.querySelectorAll("textarea.in").forEach(grow);hydrate($("nodes"));
 drawLines();
 $("empty").hidden=db.notes.length>0;
 $("empty").innerHTML=db.posts.length?`<h1>Bring posts here to compare them.</h1><p>Your library has ${plural(db.posts.length,"post")}. Search it, then put the ones that matter on the canvas.</p><div><button class="solid" data-act="goLibrary">Open library</button><button class="soft" data-act="newPost">New post</button></div>`
  :`<h1>See what people are talking about.</h1><p>Save a post, connect it to a topic, and compare. You can also paste a link anywhere here.</p><div><button class="solid" data-act="newPost">Save your first post</button><button class="soft" data-act="example">See examples</button></div>`;
}
function drawView(){stage.classList.toggle("far",view.z<.45);
 space.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.z})`;
 const g=22*view.z*(view.z<.6?2:1);stage.style.backgroundSize=`${g}px ${g}px`;stage.style.backgroundPosition=`${view.x}px ${view.y}px`;
 if($("pc"))$("pc").textContent=Math.round(view.z*100)+"%";
 clearTimeout(drawView.t);drawView.t=setTimeout(()=>{lost();try{localStorage.setItem(PREF,JSON.stringify(view))}catch(e){}},300);
}
function glide(){space.classList.add("glide");clearTimeout(glide.t);glide.t=setTimeout(()=>space.classList.remove("glide"),420)}
function zoomTo(z,cx,cy){
 const r=stage.getBoundingClientRect();cx=(cx??r.left+r.width/2)-r.left;cy=(cy??r.top+r.height/2)-r.top;
 z=Math.max(.08,Math.min(2,z));view.x=cx-(cx-view.x)*z/view.z;view.y=cy-(cy-view.y)*z/view.z;view.z=z;drawView();
}
// Area of the stage that is not covered by the toolbar or the panel.
function clear(){
 const s=stage.getBoundingClientRect(),m=innerWidth<760,p=!m&&!document.body.classList.contains("no-side")?$("side").offsetWidth+24:20;
 return{l:m?16:find.open?442:90,t:78,r:s.width-p,b:s.height-(m?122:40)};
}
function fit(list){
 const l=Array.isArray(list)&&list.length?list:db.notes;if(!l.length)return;
 const b=l.map(n=>[n.x,n.y,n.x+wOf(n),n.y+(elOf(n.id)?.offsetHeight||160)]),c=clear();
 const x=Math.min(...b.map(v=>v[0])),y=Math.min(...b.map(v=>v[1])),w=Math.max(...b.map(v=>v[2]))-x,h=Math.max(...b.map(v=>v[3]))-y;
 view.z=Math.max(.08,Math.min(1,(c.r-c.l)/w,(c.b-c.t)/h));
 view.x=c.l+(c.r-c.l-w*view.z)/2-x*view.z;view.y=c.t+(c.b-c.t-h*view.z)/2-y*view.z;glide();drawView();
}
// Where the canvas opens. On a phone all cards at once are too small to read, so it starts at the first ones.
function home(list){
 fit(list);const l=Array.isArray(list)&&list.length?list:db.notes;if(innerWidth>759||!l.length||view.z>=.6)return;
 const c=clear(),n=[...l].sort((a,b)=>a.x-b.x||a.y-b.y)[0];view.z=.6;view.x=c.l-n.x*.6;view.y=(c.t+c.b)/2-(n.y+(elOf(n.id)?.offsetHeight||180)/2)*.6;drawView();
}
function focusNode(id){
 const n=nodeOf(id),c=clear();if(!n)return;view.z=Math.max(view.z,.9);
 view.x=(c.l+c.r)/2-(n.x+wOf(n)/2)*view.z;view.y=(c.t+c.b)/2-(n.y+(elOf(id)?.offsetHeight||180)/2)*view.z;glide();drawView();pick(id);
}
function pick(id){sel=id;document.querySelectorAll(".node").forEach(e=>e.classList.toggle("sel",+e.dataset.id===id))}
// Free place closest to the middle of what is on screen.
function spot(){
 const c=clear();let x=Math.round(((c.l+c.r)/2-view.x)/view.z-150),y=Math.round(((c.t+c.b)/2-view.y)/view.z-160);
 const boxes=db.notes.map(n=>[n.x,n.y,elOf(n.id)?.offsetHeight||300,wOf(n)]),free=(a,b)=>!boxes.some(([l,t,h,w])=>a<l+w+24&&a+328>l&&b<t+h+24&&b+400>t);
 const tries=[];for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++)tries.push([x+i*90,y+j*70]);
 tries.sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y));
 const t=tries.find(t=>free(...t));return t?{x:t[0],y:t[1]}:{x:x+28,y:y+28};
}
// Where the next card goes when the user chose a spot, and the card it was dragged from.
let at=null;
function place(o){
 const n={id:uid(),...(at?{x:at.x,y:at.y}:spot()),...o};db.notes.push(n);sel=n.id;
 if(at?.from&&nodeOf(at.from))db.links.push([at.from,n.id]);
 return n;
}
function addMenu(cx,cy,from){
 const r=stage.getBoundingClientRect(),p={x:Math.round((cx-r.left-view.x)/view.z)-(from?0:118),y:Math.round((cy-r.top-view.y)/view.z)-26,from},src=from&&nodeOf(from);
 const go=k=>()=>{at=p;if(k==="post")postForm(0,src?.topic?{topic:src.topic}:src?.who?{who:profOf(src.who).name}:{});else useTool(k);if(!dlg.open)at=null};
 showMenu(cx,cy,[["New post",go("post")],["Note",go("note")],["Profile",go("profile")],["Topic",go("topic")],["Links",go("links")],["Moodboard",go("board")]]);
}
// Pan only when a card is partly out of sight.
function reveal(id){
 const e=elOf(id);if(!e)return;const b=e.getBoundingClientRect(),s=stage.getBoundingClientRect(),c=clear();
 if(b.left-s.left<c.l||b.top-s.top<c.t||b.right-s.left>c.r||b.bottom-s.top>c.b)focusNode(id);
}
const linked=(a,b)=>db.links.some(l=>l.includes(a)&&l.includes(b));
function connect(a,b){if(a===b)return;if(linked(a,b))return toast("Those two are already connected");change(()=>db.links.push([a,b]));toast("Connected",["Say how",()=>linkForm(db.links.length-1)])}
// What a connection means, and how sure it is.
const TIES=["Owner","Works at","Family","Friend","Same phone number","Same email","Same username","Same picture","Paid","Met","Located at","Registered to"];
function linkForm(i){
 const l=db.links[i];if(!l)return;const x=l[2]||{},nm=id=>{const n=nodeOf(id);return n?.pid?`${nameOf(postOf(n.pid))}'s post`:n?.who?profOf(n.who)?.name:n?.topic||n?.text?.slice(0,30)||"Card"};
 openDialog(`<h2>How are these connected?</h2><p dir="auto">${esc(nm(l[0]))} ${tx("and","ও")} ${esc(nm(l[1]))}</p><label>Connection<input name="label" value="${esc(x.label||"")}" list="tl" placeholder="Owner" autocomplete="off" dir="auto" autofocus></label>${dlist("tl",uniq([...TIES,...db.links.map(l=>l[2]?.label)]))}<label>How sure are you${sel1('name="trust"',trustList(x.trust),x.trust,"Not checked")}</label><label>How you know<input name="why" value="${esc(x.why||"")}" autocomplete="off" dir="auto"></label>${FOOT("Save")}`,d=>{const v={label:d.label.trim(),trust:d.trust,why:d.why.trim()};change(()=>{const l=db.links[i];if(v.label||v.trust||v.why)l[2]=v;else l.length=2})});
}
function removeNode(id){change(()=>{db.notes=db.notes.filter(n=>n.id!==id);db.links=db.links.filter(l=>!l.includes(id));if(sel===id)sel=null});toast("Removed from canvas",["Undo",undo])}

// A post joins its topic card and its profile card when they are on the canvas.
function joinRoots(n){
 const p=postOf(n.pid);db.notes.filter(r=>r.topic&&r.topic===p.topic||r.who===p.profile).forEach(r=>{if(!linked(r.id,n.id))db.links.push([r.id,n.id])});
}
// Each root (topic or profile) sits left of its posts. Groups fill the shortest column; other cards go on the far right.
function layout(by="topic",notes=db.notes,ox=0,oy=0){
 const H=n=>elOf(n.id)?.offsetHeight||300,done=new Set(),GAP=32,CW=360,key=n=>{const p=postOf(n.pid);return by==="who"?p.profile:p.topic},roots=notes.filter(n=>n[by]),posts=notes.filter(n=>n.pid);
 const groups=uniq([...roots.map(r=>r[by]),...posts.map(key)]).concat("").map(k=>({root:k&&roots.find(r=>r[by]===k),list:posts.filter(n=>(key(n)||"")===k)})).filter(g=>g.root||g.list.length);
 const cols=Array.from({length:Math.ceil(Math.sqrt(groups.length))},()=>({y:0,w:0,items:[]}));
 groups.forEach(g=>{
  const side=g.root?wOf(g.root)+90:0,k=g.list.length>2?Math.min(4,Math.ceil(g.list.length/2)):1,ys=Array.from({length:k},(_,i)=>i%2*70),col=cols.reduce((a,b)=>b.y<a.y?b:a),put=(n,x,y)=>{col.items.push([n,x,col.y+y]);done.add(n.id)};
  g.list.forEach(n=>{const q=ys.indexOf(Math.min(...ys));put(n,side+q*CW,ys[q]);ys[q]+=H(n)+GAP});
  let h=Math.max(0,...ys);if(g.root){const r=H(g.root);put(g.root,0,Math.round(Math.max(0,(h-GAP-r)/2)));h=Math.max(h,r+GAP)}
  col.w=Math.max(col.w,g.list.length?side+k*CW-56:wOf(g.root));col.y+=h+50;
 });
 let x=ox;cols.forEach(col=>{col.items.forEach(([n,dx,y])=>{n.x=x+dx;n.y=oy+y});x+=col.w+110});
 let y=oy;notes.filter(n=>!done.has(n.id)).forEach(n=>{n.x=x;n.y=y;y+=H(n)+GAP});
}
function addRoots(by,posts){
 uniq(posts.map(n=>{const p=postOf(n.pid);return by==="who"?p.profile:p.topic})).forEach(k=>{if(!db.notes.some(n=>n[by]===k))db.notes.push({id:uid(),[by]:k,x:0,y:0})});posts.forEach(joinRoots);
}
function arrange(by="topic"){
 if(!db.notes.length)return toast("Put something on the canvas first");
 remember();addRoots(by,db.notes.filter(n=>n.pid));idx=null;render();layout(by);save();render();home();toast(by==="who"?"Arranged by profile":"Arranged by topic",["Undo",undo]);
}
// Adds library items as a tidy group beside what is already there.
function putOnCanvas(ids,by,extra=[]){
 const have=new Set(db.notes.map(n=>n.pid||n.who)),old=db.notes.length?Math.max(...db.notes.map(n=>n.x+wOf(n)))+140:0,top=db.notes.length?Math.min(...db.notes.map(n=>n.y)):0,before=new Set(db.notes.map(n=>n.id));
 remember();
 const fresh=ids.filter(i=>!have.has(i)).map(pid=>({id:uid(),pid,x:0,y:0}));db.notes.push(...fresh);extra.filter(i=>!have.has(i)).forEach(who=>db.notes.push({id:uid(),who,x:0,y:0}));
 addRoots(by,fresh);const mine=db.notes.filter(n=>!before.has(n.id));
 if(!mine.length){past.pop();go("canvas");const l=db.notes.filter(n=>ids.includes(n.pid)||extra.includes(n.who));home(l);return toast("Already on the canvas")}
 idx=null;go("canvas");render();layout(by,mine,old,top);save();render();home(mine);toast(`${plural(mine.length,"card")} added`,["Undo",undo]);
}

// Pointer input. One pointer pans or drags, two pinch.
const pts=new Map();let drag=null,pinch=null;
stage.addEventListener("pointerdown",e=>{
 hideMenu();
 if(e.target.closest("button,a,input,#empty"))return;
 const el=e.target.closest(".node"),id=el&&+el.dataset.id;
 if(e.target.closest("textarea")&&tool!=="hand"&&e.button===0){pick(id);return}
 if(document.activeElement!==document.body)document.activeElement.blur();
 pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(pts.size===2){if(drag?.type==="node"&&drag.moved)endNode();if(drag?.type==="wire")drawLines();drag=null;const[a,b]=[...pts.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),z:view.z,m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}
 const base={sx:e.clientX,sy:e.clientY,moved:false};
 if(e.button===1||tool==="hand"||(!el&&e.button===0)){if(e.button===1)e.preventDefault();drag={...base,type:"pan",x:view.x,y:view.y,link:e.target.dataset.link,bare:!el};stage.classList.add("grab")}
 else if(e.button!==0)return;
 else if(e.target.closest(".out-p"))drag={...base,type:"wire",id};
 else if(tool==="connect"){if(from&&from!==id){const f=from;from=null;connect(f,id)}else{from=id;pick(id);toast("Now choose the card to connect to")}}
 else{pick(id);const n=nodeOf(id);drag={...base,type:"node",n,el,x:n.x,y:n.y,before:JSON.stringify(db)}}
});
function endNode(){remember(drag.before);save();drawBars();drag.el.classList.remove("lift")}
addEventListener("pointermove",e=>{
 if(!pts.has(e.pointerId))return;pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(pinch&&pts.size===2){const[a,b]=[...pts.values()],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];view.x+=m[0]-pinch.m[0];view.y+=m[1]-pinch.m[1];pinch.m=m;zoomTo(pinch.z*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch.d,...m);return}
 if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
 if(!drag.moved&&Math.hypot(dx,dy)<4)return;drag.moved=true;
 if(drag.type==="pan"){view.x=drag.x+dx;view.y=drag.y+dy;drawView()}
 else if(drag.type==="node"){const n=drag.n;n.x=Math.round(drag.x+dx/view.z);n.y=Math.round(drag.y+dy/view.z);drag.el.style.left=n.x+"px";drag.el.style.top=n.y+"px";drag.el.classList.add("lift");drawLines()}
 else{const r=stage.getBoundingClientRect(),n=nodeOf(drag.id);drawLines(`<path class="wire temp" stroke="${colorOf(n)}" d="${curve(n.x+wOf(n),n.y+portOf(n),(e.clientX-r.left-view.x)/view.z,(e.clientY-r.top-view.y)/view.z)}"/>`)}
});
function lift(e){
 if(!pts.delete(e.pointerId))return;stage.classList.remove("grab");
 if(pinch){if(pts.size<2)pinch=null;return}
 const d=drag;if(!d)return;
 if(d.type==="node"&&d.moved)endNode();
 // A finger on a card that is too small to read brings it closer.
 if(d.type==="node"&&!d.moved&&e.pointerType==="touch"&&view.z<.45)return focusNode(d.n.id);
 if(d.type==="wire"){drawLines();const t=document.elementFromPoint(e.clientX,e.clientY)?.closest(".node");if(d.moved&&e.type==="pointerup"){if(t)connect(d.id,+t.dataset.id);else if(document.elementFromPoint(e.clientX,e.clientY)?.closest("#stage"))addMenu(e.clientX,e.clientY,d.id)}}
 if(d.type==="pan"&&!d.moved&&d.bare){pick(null);from=null;
  if(d.link!=null)showMenu(e.clientX,e.clientY,[["Say how they are connected",()=>linkForm(+d.link)],["Remove connection",()=>change(()=>db.links.splice(+d.link,1)),"bad"]])}
 drag=null;
}
addEventListener("pointerup",lift);addEventListener("pointercancel",lift);
stage.addEventListener("wheel",e=>{
 e.preventDefault();hideMenu();
 if(e.ctrlKey||e.metaKey)zoomTo(view.z*Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.006),e.clientX,e.clientY);
 else{const k=e.deltaMode?18:1;view.x-=(e.shiftKey?e.deltaY:e.deltaX)*k;view.y-=(e.shiftKey?0:e.deltaY)*k;drawView()}
},{passive:false});
stage.addEventListener("dblclick",e=>{const el=e.target.closest(".node"),n=el&&nodeOf(+el.dataset.id);if(n?.pid&&!e.target.closest("button,a"))openPost(n.pid);
 else if(n?.who&&!e.target.closest("button,a"))openProfile(n.who);
 else if(!el&&!e.target.closest("#empty,.hit"))addMenu(e.clientX,e.clientY)});

// Notes save as you type and count as one undo step.
let noteBefore=null;
$("nodes").addEventListener("focusin",e=>{if(e.target.matches("textarea"))noteBefore=JSON.stringify(db)});
$("nodes").addEventListener("input",e=>{if(!e.target.matches("textarea"))return;
 if(noteBefore){remember(noteBefore);noteBefore=null;drawBars()}
 grow(e.target);nodeOf(+e.target.closest(".node").dataset.id).text=e.target.value;save()});
$("nodes").addEventListener("keydown",e=>{
 if(!e.target.matches("input.add")||e.key!=="Enter")return;
 let u=e.target.value.trim();if(!u)return;if(!/^https?:\/\//i.test(u))u="https://"+u;
 try{new URL(u)}catch(x){return toast("That does not look like a link")}
 const id=+e.target.closest(".node").dataset.id;change(()=>nodeOf(id).items.push(u));elOf(id).querySelector("input").focus();
});

async function addImages(files,id){
 const out=await shrinkAll(files,700);if(out.length)change(()=>{const n=nodeOf(id);n?.kind==="board"?n.items.push(...out):place({kind:"board",items:out})});
}
