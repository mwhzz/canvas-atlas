// Putting an open post in its place: one topic, any number of labels, how sure it is, the date and the district.
// Everything is saved with the click itself, and only this part of the window is drawn again, so a video goes on playing.
const LABELS=["Important","Check later","News","Opinion","Rumour","Advertisement","Proof"];
const cleanLabels=l=>{const seen=new Set;return(Array.isArray(l)?l:[]).map(x=>String(x??"").trim().replace(/\s+/g," ").slice(0,40)).filter(x=>x&&!seen.has(fold(x))&&seen.add(fold(x))).slice(0,30)};
const countOf=l=>{const n=new Map;l.forEach(x=>x&&n.set(x,(n.get(x)||0)+1));return[...n].sort((a,b)=>b[1]-a[1]).map(x=>x[0])};
const usedLabels=()=>countOf(db.posts.flatMap(p=>p.tags||[]));
// Topics to offer: the hashtags of the post, then the ones used most.
const topicIdeas=p=>{const used=countOf(db.posts.map(x=>x.topic)),known=new Map(used.map(t=>[fold(t),t])),tags=[...`${p.title} ${p.text}`.matchAll(/(?:^|\s)#([\p{L}\p{M}\p{N}_]{2,40})/gu)].map(m=>m[1].replace(/_/g," ")).map(t=>known.get(fold(t))||t),seen=new Set;return[p.topic,...tags.slice(0,3),...used].filter(t=>t&&!seen.has(fold(t))&&seen.add(fold(t)))};
function sortBox(p){
 const chip=(k,v,on,own)=>`<button type="button" data-act="postChip" data-k="${k}" data-id="${p.id}" data-v="${esc(v)}" aria-pressed="${on}"${own?' dir="auto"':""}>${esc(v)}</button>`,mine=p.tags||[],used=usedLabels(),l=[...mine,...used.filter(x=>!mine.includes(x)),...LABELS.filter(x=>!mine.includes(x)&&!used.includes(x))].slice(0,Math.max(8,mine.length+3));
 return`<div class="pl"><b>Topic</b><div class="plc">${topicIdeas(p).slice(0,p.topic?3:6).map(t=>chip("topic",t,t===p.topic,true)).join("")}<input data-new="topic" data-id="${p.id}" list="dpt" placeholder="New topic" aria-label="New topic" autocomplete="off" maxlength="120" dir="auto">${dlist("dpt",topics())}${p.topic&&db.posts.some(x=>x!==p&&x.topic===p.topic)?`<button type="button" class="see" data-act="topicLib" data-v="${esc(p.topic)}">See all in this topic</button>`:""}</div>
 <b>Labels</b><div class="plc">${l.map(t=>chip("tags",t,mine.includes(t),!LABELS.includes(t))).join("")}<input data-new="tags" data-id="${p.id}" list="dpl" placeholder="New label" aria-label="New label" autocomplete="off" maxlength="40" dir="auto">${dlist("dpl",used)}</div>
 ${has("evidence")?"":`<b>How sure</b><div class="plc">${Object.entries(trustList(p.trust)).map(([k,n])=>`<button type="button" data-act="postChip" data-k="trust" data-id="${p.id}" data-v="${k}" aria-pressed="${p.trust===k}">${n}</button>`).join("")}</div>`}
 <b>Date</b><div class="plc"><input type="date" data-own="date" data-id="${p.id}" value="${esc(p.date||"")}" aria-label="Date"><select data-own="area" data-id="${p.id}" aria-label="District in Bangladesh">${opts(DISTRICTS.map(d=>d[0]).sort(),p.area,"District in Bangladesh")}</select></div></div>`;
}
function setPost(id,k,v){
 const p=postOf(id);if(!p)return;if(k==="tags"){v=cleanLabels([v])[0];if(!v)return;const known=[...(p.tags||[]),...usedLabels(),...LABELS].find(t=>fold(t)===fold(v))||v,l=p.tags||[];change(()=>{postOf(id).tags=l.includes(known)?l.filter(t=>t!==known):cleanLabels([...l,known])})}
 else{if(k==="topic"){v=v.trim().replace(/\s+/g," ").slice(0,120);v=topics().find(t=>fold(t)===fold(v))||v}
  change(()=>{const q=postOf(id);if(k==="date"&&q.date!==v)q.old=[...(q.old||[]),{at:Date.now(),text:q.text,title:q.title,link:q.link,date:q.date}].slice(-30);q[k]=v});if(k==="topic"&&v)last={...last,at:Date.now(),topic:v}}
 const box=dlg.querySelector(".pl"),now=postOf(id);if(box&&now)box.outerHTML=sortBox(now);if(k==="date"||k==="area"){const s=dlg.querySelector(".pv .soc");if(s){s.outerHTML=social(now,true);hydrate(dlg.querySelector(".pv"));picsOn(id)}}
}
ACT.postChip=e=>{const{k,v,id}=e.dataset,p=postOf(+id);if(!p)return;setPost(+id,k,k!=="tags"&&p[k]===v?"":v);[...dlg.querySelectorAll(".pl button")].find(b=>b.dataset.k===k&&b.dataset.v===v)?.focus()};
// A new name is taken on Enter, on leaving the box, and when one is chosen from the list. A name that is there already is only switched on.
const takeNew=i=>{const v=i.value.trim(),k=i.dataset.new,id=+i.dataset.id;i.value="";if(!v)return;const p=postOf(id);if(k==="tags"&&(p?.tags||[]).some(t=>fold(t)===fold(v)))return;setPost(id,k,v)};
dlg.addEventListener("keydown",e=>{const i=e.target;if(e.key!=="Enter"||e.isComposing||!i.dataset?.new)return;e.preventDefault();const k=i.dataset.new;takeNew(i);dlg.querySelector(`[data-new="${k}"]`)?.focus()});
dlg.addEventListener("change",e=>{const i=e.target;if(i.dataset?.new)takeNew(i);else if(i.dataset?.own)setPost(+i.dataset.id,i.dataset.own,i.value)});
Object.assign(ACT,{turnPost:e=>turnTo(+e.dataset.id,+e.dataset.v),noTopic:()=>openLibrary({topic:[NONE]})});

// One choice for both: a topic, a label (with a space before it, which no topic has) or NONE.
const isAbout=(p,v)=>!v||(v===NONE?!p.topic:v[0]===" "?(p.tags||[]).includes(v.slice(1)):p.topic===v);
const aboutName=v=>v===NONE?tx("No topic","টপিক নেই"):v[0]===" "&&LABELS.includes(v.slice(1))&&lang==="bn"&&bangla(v.slice(1))||v.trim();
const aboutOpts=(v="",first="Everything")=>{const t=topics().sort((a,b)=>a.localeCompare(b)),l=usedLabels(),o=(x,n)=>`<option value="${esc(x)}"${x===v?" selected":""} dir="auto">${esc(n)}</option>`,bare=t.length&&db.posts.some(p=>!p.topic);if(v&&v!==NONE&&(v[0]===" "?!l.includes(v.slice(1)):!t.includes(v)))v[0]===" "?l.push(v.slice(1)):t.push(v);
 return`<option value="">${first}</option>${t.length?`<optgroup label="Topics">${t.map(x=>o(x,x)).join("")}${bare||v===NONE?o(NONE,aboutName(NONE)):""}</optgroup>`:""}${l.length?`<optgroup label="Labels">${l.map(x=>o(" "+x,aboutName(" "+x))).join("")}</optgroup>`:""}`};
const canAbout=()=>topics().length+usedLabels().length>0;

// All names of topics or labels in one list. A changed name changes in every post, two names that become the same are joined, and an
// empty one is taken away. Undo takes all of it back in one step.
function tidyForm(k){
 const tag=k==="tags",has1=(p,x)=>tag?(p.tags||[]).includes(x):p.topic===x,l=tag?usedLabels():countOf(db.posts.map(p=>p.topic)),show=x=>tag?aboutName(" "+x):x;if(!l.length)return toast(tag?"There are no labels yet":"There are no topics yet");
 openDialog(`<h2>${tag?"Labels":"Topics"}</h2><p>A changed name changes in every post. Give two the same name to join them. Empty a name to take it away.</p><div class="alist tidy">${l.map((x,i)=>`<label><input name="t${i}" value="${esc(show(x))}" maxlength="${tag?40:120}" autocomplete="off" dir="auto"><small>${plural(db.posts.filter(p=>has1(p,x)).length,"post")}</small></label>`).join("")}</div>${FOOT("Save")}`,d=>{
  const to=new Map,keep=l.filter((x,i)=>d["t"+i].trim()===show(x));
  l.forEach((x,i)=>{if(keep.includes(x))return;const v=d["t"+i].trim().replace(/\s+/g," ").slice(0,tag?40:120),old=v&&([...keep,...to.values()].find(t=>t&&(fold(t)===fold(v)||fold(show(t))===fold(v)))||tag&&LABELS.find(t=>fold(aboutName(" "+t))===fold(v)));to.set(x,old||v)});if(!to.size)return;
  const n=db.posts.filter(p=>l.some(x=>to.has(x)&&has1(p,x))).length,turn1=v=>to.has(v)?to.get(v):v;
  change(()=>{
   if(tag)db.posts.forEach(p=>{if(p.tags?.some(t=>to.has(t)))p.tags=cleanLabels(p.tags.map(turn1))});
   else{const names=new Set(to.values());db.posts.forEach(p=>{p.topic=turn1(p.topic)});
    // The topic cards on the canvas follow. When two become one, the posts are tied to the card that stays.
    const spare1=[];for(const c of db.notes)if(c.topic&&to.has(c.topic)){const v=to.get(c.topic);if(v&&!db.notes.some(x=>x!==c&&x.topic===v))c.topic=v;else spare1.push(c)}without(spare1);db.notes.filter(c=>c.pid&&names.has(postOf(c.pid)?.topic)).forEach(joinRoots);if(last.topic)last.topic=turn1(last.topic)}
   const key=v=>v&&(tag?v[0]===" "&&v!==NONE&&to.has(v.slice(1))?to.get(v.slice(1))&&" "+to.get(v.slice(1)):v:turn1(v)),r=db.report;if(r?.about)r.about=key(r.about)||"";if(cs.about)cs.about=key(cs.about)||"";if(flt.t)flt.t=key(flt.t)||"";lib.f[k]=uniq(lib.f[k].map(turn1));
  });toast(`${plural(n,"post")} changed`,["Undo",undo])});
}
ACT.tidy=e=>tidyForm(e.dataset.k);

// Several posts at once. A click picks a post, and the bar below puts all of them under one topic, label or answer in one step that Undo takes back whole.
const over=(el,items)=>{const r=el.getBoundingClientRect(),m=$("menu");showMenu(r.left,r.bottom,items);m.style.top=Math.max(8,r.top-m.offsetHeight-8)+"px"};
function manyBar(){
 const el=$("many");if(!el)return;const n=chosen.size,all=found().list.length,off=n?"":" disabled";
 el.innerHTML=`<b role="status">${n?`${n} chosen`:"Click the posts you want"}</b>${n<all?`<button class="ghost" data-act="chooseAll">All ${all}</button>`:'<button class="ghost" data-act="chooseNone">Choose none</button>'}<button class="soft" data-act="manyTopic" aria-haspopup="menu"${off}>Topic</button><button class="soft" data-act="manyTags" aria-haspopup="menu"${off}>Labels</button><button class="soft sq" data-act="manyMore" aria-haspopup="menu" aria-label="More options"${off}>${icon("more")}</button><button class="ghost sq" data-act="chooseMany" aria-label="Stop choosing">${icon("close")}</button>`;
}
const manyPosts=()=>db.posts.filter(p=>chosen?.has(p.id)),manySet=fn=>{const n=chosen.size;change(()=>manyPosts().forEach(fn));toast(`${plural(n,"post")} changed`,["Undo",undo])};
const manyTopic=v=>{v=v.trim().replace(/\s+/g," ").slice(0,120);v=topics().find(t=>fold(t)===fold(v))||v;manySet(p=>{p.topic=v})};
const manyLabel=v=>{v=cleanLabels([v])[0];if(!v)return;v=[...usedLabels(),...LABELS].find(t=>fold(t)===fold(v))||v;const on=manyPosts().every(p=>p.tags?.includes(v));manySet(p=>{p.tags=on?p.tags.filter(t=>t!==v):cleanLabels([...(p.tags||[]).filter(t=>t!==v),v])})};
Object.assign(ACT,{
 chooseMany(){chosen=chosen?null:new Set;results();if(!chosen)$("libHead").querySelector('[data-act="chooseMany"]')?.focus({preventScroll:true})},
 choose(e){const id=+e.dataset.id,on=!chosen.delete(id);if(on)chosen.add(id);e.setAttribute("aria-checked",on);manyBar()},
 chooseAll(){chosen=new Set(found().list.map(p=>p.id));document.querySelectorAll("#libBody .tile").forEach(t=>t.setAttribute("aria-checked","true"));manyBar()},
 chooseNone(){chosen=new Set;document.querySelectorAll("#libBody .tile").forEach(t=>t.setAttribute("aria-checked","false"));manyBar()},
 manyTopic(e){const l=manyPosts(),same=l.every(p=>p.topic===l[0].topic)?l[0].topic:null;over(e,[...countOf(db.posts.map(p=>p.topic)).slice(0,8).map(t=>[t,()=>manyTopic(t),t===same?"cur":""]),["New topic",()=>ask({title:"New topic",label:"Topic name",ok:"Save",list:topics()},manyTopic)],...(l.some(p=>p.topic)?[0,["No topic",()=>manyTopic("")]]:[])])},
 manyTags(e){const l=manyPosts(),used=usedLabels();over(e,[...[...used,...LABELS.filter(t=>!used.includes(t))].slice(0,10).map(t=>[t,()=>manyLabel(t),l.every(p=>p.tags?.includes(t))?"cur":""]),["New label",()=>ask({title:"New label",label:"Label",ok:"Save",list:used},manyLabel)]])},
 manyMore(e){over(e,[...Object.entries(trustList()).map(([k,n])=>[n,()=>manySet(p=>{p.trust=k}),manyPosts().every(p=>p.trust===k)?"cur":""]),["Not checked",()=>manySet(p=>{p.trust=""})],0,["Put on canvas",()=>{const l=sorted(manyPosts()).map(p=>p.id);if(l.length>40)toast("Adding the first 40");putOnCanvas(l.slice(0,40),"topic")}],
  ["Delete",()=>{const ids=[...chosen],n=plural(ids.length,"post");sure(`Delete ${n}?`,"You can undo this until you close the page.","Delete",()=>{const s=new Set(ids);change(()=>{without(db.notes.filter(n=>s.has(n.pid)));db.posts=db.posts.filter(p=>!s.has(p.id));dropRefs(ids)});toast(`${n} deleted`,["Undo",undo])})},"bad"]])}
});
