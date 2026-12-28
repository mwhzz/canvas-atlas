// Finding a lost card: a list of everything on the canvas, and every saved post that is not on it yet.
const find={q:"",open:false};
const cardOf=n=>{
 if(n.pid){const p=postOf(n.pid);return p&&{id:n.id,pid:p.id,name:nameOf(p),text:p.title||p.text||p.topic,more:[p.text,p.topic,p.link].join(" "),mark:logo(p.platform)}}
 if(n.who){const w=profOf(n.who);return w&&{id:n.id,name:w.name,text:"Profile",tr:1,more:w.bio||"",mark:icon("profile")}}
 if(n.topic)return{id:n.id,name:n.topic,text:"Topic",tr:1,more:"",mark:icon("topic")};
 if(n.kind==="links")return{id:n.id,name:"Link reference",tn:1,text:host(n.items[0]||""),more:n.items.join(" "),mark:icon("links")};
 if(n.kind==="board")return{id:n.id,name:"Moodboard",tn:1,text:"",more:"",mark:icon("board")};
 return{id:n.id,name:(n.text||"").split("\n")[0].slice(0,80)||"Note",text:"Note",tr:1,more:n.text||"",mark:icon("note")};
};
function findRows(){
 const on=new Set(db.notes.map(n=>n.pid)),q=fold(find.q.trim()),hit=c=>!q||q.split(/\s+/).every(w=>fold(c.name+" "+c.text+" "+c.more).includes(w));
 const here=db.notes.map(cardOf).filter(c=>c&&hit(c)).reverse(),off=[...db.posts].sort((a,b)=>b.id-a.id).filter(p=>!on.has(p.id)).map(p=>({...cardOf({pid:p.id}),id:0})).filter(hit);
 const row=c=>`<button data-act="${c.id?"findGo":"findPut"}" data-id="${c.id||c.pid}">${c.mark}<span><b${c.tn?"":` dir="auto"`}>${esc(c.name)}</b><small${c.tr?"":` dir="auto"`}>${esc((c.text||"").replace(/\s+/g," ").slice(0,90))}</small></span></button>`,part=(t,l,n)=>l.length?`<h3>${t}<small>${l.length}</small></h3>${l.slice(0,n).map(row).join("")}${l.length>n?`<p class="mute">Type to narrow it down.</p>`:""}`:"";
 $("findList").innerHTML=part("On the canvas",here,q?40:12)+part("Saved, not on the canvas",off,q?20:6)||`<p class="mute">Nothing found.</p>`;
}
function findBox(open=!find.open){
 find.open=open;let b=$("finder");if(!open){b?.remove();return}
 if(!b){b=document.createElement("section");b.id="finder";b.className="pill";b.setAttribute("aria-label","Find a card");b.innerHTML=`<div class="fq">${icon("search")}<input id="findQ" type="search" placeholder="Find a card" aria-label="Find a card" autocomplete="off" dir="auto"><button class="ghost sq" data-act="findClose" aria-label="Close" title="Close">${icon("close")}</button></div><div id="findList"></div>`;document.body.append(b);
  $("findQ").oninput=e=>{find.q=e.target.value;findRows()};
  b.onkeydown=e=>{const l=[...b.querySelectorAll("#findList button")],i=l.indexOf(document.activeElement);if(e.key==="Escape"){e.stopPropagation();findBox(false)}else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const d=i+(e.key==="ArrowDown"?1:-1);d<0?$("findQ").focus():l[Math.min(d,l.length-1)]?.focus()}else if(e.key==="Enter"&&e.target.id==="findQ")l[0]?.click()}}
 $("findQ").value=find.q;findRows();$("findQ").focus();$("findQ").select();
}
// Shows where the card is with a ring that fades.
function flash(id){const e=elOf(id);if(!e)return;e.classList.remove("found");e.offsetWidth;e.classList.add("found");setTimeout(()=>e.classList.remove("found"),2200)}
const goCard=id=>{if(innerWidth<760)findBox(false);focusNode(id);flash(id)};
Object.assign(ACT,{
 find(){findBox()},findClose(){findBox(false)},findGo:e=>goCard(+e.dataset.id),bringBack(){home()},
 findPut(e){const id=+e.dataset.id;let n;change(()=>{n=place({pid:id});joinRoots(n)});findRows();goCard(n.id)}
});
// When every card is off the screen, say so and offer the way back.
function lost(){
 const b=$("lost"),s=stage.getBoundingClientRect(),out=page==="canvas"&&db.notes.length&&!dlg.open&&!db.notes.some(n=>{const x=view.x+n.x*view.z,y=view.y+n.y*view.z,h=(elOf(n.id)?.offsetHeight||200)*view.z;return x+wOf(n)*view.z>30&&x<s.width-30&&y+h>30&&y<s.height-30});
 b.hidden=!out;
}
