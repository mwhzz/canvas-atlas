// The college server: signing in, sending changes and picking up everyone else's.
// A copy opened without a server, such as the one on GitHub Pages, keeps research in this browser and skips all of this.
let net=null;
const FROM_SERVER=2**50;// Files on the server have ids above this. Ids made in a browser stay far below it.
const signed=()=>!net||!!net.me,staff=()=>!net||["teacher","admin"].includes(net.me?.role),admin1=()=>net?.me?.role==="admin";
const asTeacher=()=>net?staff():rs.role==="teacher",canEdit=w=>!net||w.mine,undoIt=()=>net?undefined:["Undo",undo];
class NetError extends Error{constructor(s,m){super(m);this.status=s}}
async function call(p,b){
 let r;try{r=await fetch("api/"+p,b===undefined?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(b)})}catch(e){throw new NetError(0,"The server cannot be reached. Check your connection and try again.")}
 const d=await r.json().catch(()=>({}));if(!r.ok)throw new NetError(r.status,d.error||"Something went wrong. Try again.");return d;
}
// Unfinished work stays on this device, one for each account, until it is published.
let kt=0,kd=false;
function keep(){if(!net)return save();kd=true;clearTimeout(kt);kt=setTimeout(keepNow,200)}
function keepNow(){if(!kd||!net?.me)return;kd=false;clearTimeout(kt);const s=net.data.draft?JSON.stringify(net.data.draft):"",k="draft:"+net.me.id;idb("kv","readwrite",o=>s?o.put(s,k):o.delete(k)).catch(()=>toast("This browser cannot keep your unfinished work. Publish it before you close the page."))}
addEventListener("pagehide",keepNow);document.addEventListener("visibilitychange",()=>{if(document.hidden)keepNow()});

function apply(c){
 if(!c||c.epoch===net.epoch&&c.ver<net.ver)return false;const d=net.data,moved=c.full||c.topics||c.works.length||c.gone.length;
 if(c.topics){const f=d.draft,old=f&&c.topics.every(t=>t.id!==f.topic)&&d.topics.find(t=>t.id===f.topic);d.topics=c.topics;if(f&&!topicOf(f.topic))f.topic=topicOf(old?.parent)?.id||c.topics[0]?.id||0;if(rs.topic&&!topicOf(rs.topic))rs.topic=0}
 const m=new Map(c.full?[]:d.works.map(w=>[w.id,w]));c.works.forEach(w=>m.set(w.id,w));c.gone.forEach(i=>m.delete(i));d.works=[...m.values()].sort((a,b)=>a.id-b.id);
 net.ver=c.ver;net.epoch=c.epoch;net.ready=true;return!!moved;
}
function signedOut(){keepNow();const was=net.me;net.me=null;net.data=emptyResearch();net.ver=0;net.ready=false;net.gate="login";if(was)net.say="Your session ended. Sign in again. Unfinished work is still on this device.";redraw()}
const redraw=()=>{drawBars();if(page==="research")drawResearch()};
async function netDo(op,args={}){
 try{const r=await call("do",{op,...args,since:net.ver,epoch:net.epoch});apply(r.changes);redraw();return r}
 catch(e){if(e.status===401)signedOut();else{toast(e.message);if(e.status===409||e.status===404)await sync(true)}return{error:e.status||-1}}
}
// One way to change research: at the server when there is one, otherwise here.
async function mut(op,args,fn,msg){if(!net){change(fn);if(msg)toast(msg,["Undo",undo]);return{}}const r=await netDo(op,args);if(!r.error&&msg)toast(msg);return r}
async function sync(force){
 if(!net?.me&&!net?.open||sync.on)return;sync.on=true;
 try{const first=!net.ready,before=JSON.stringify(workOf(rs.work));if(!apply(await call(`research?since=${net.ver}&epoch=${net.epoch||""}`)))return;
  drawBars();if(page!=="research")return;const a=document.activeElement,w=workOf(rs.work);
  // Never redraw under someone who is writing, and do not restart a video for a change elsewhere.
  if(first||force)drawResearch();else if(rs.mode==="edit"||dlg.open||!$("menu").hidden||mapDrag.on)return;else if(rs.mode==="read"&&w&&JSON.stringify(w)===before)return;else if(a?.closest?.("#research")&&a.matches("input,select"))resBody();else drawResearch();
 }catch(e){if(e.status===401)signedOut();else if(!net.ready){net.down=true;redraw()}}finally{sync.on=false}
}
setInterval(()=>{if(page==="research"&&!document.hidden&&net?.ready)sync()},2e4);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&page==="research"&&net?.ready)sync()});

async function enter(d){
 Object.assign(net,{me:d.user,setup:d.setup,open:d.open,maxFile:d.maxFile,down:false,gate:"",say:"",ready:false,ver:0,epoch:"",data:emptyResearch()});rs={...rs,topic:0,work:0,mode:"browse",q:"",f:noF(),me:d.user?.name};
 if(d.user){const s=await idb("kv","readonly",o=>o.get("draft:"+d.user.id)).catch(()=>null);if(s)try{net.data.draft=JSON.parse(s)}catch(e){}}
 if(d.user||d.open)await sync();redraw();
}
async function netStart(){
 if(!document.querySelector('meta[name="atlas-server"]'))return;net={data:emptyResearch(),ver:0};document.body.dataset.net="1";let p;try{p=localStorage.getItem("canvasAtlasPage")}catch(e){}if(!p)page="research";
 try{await enter(await call("me"))}catch(e){net.down=true}readHash();
}
function readHash(){const m=/^#(join|reset)=([\w-]+)$/.exec(location.hash);if(!net||!m)return;history.replaceState(null,"",location.pathname);net.gate=m[1];net.code=m[2];go("research")}
addEventListener("hashchange",readHash);

// Files go straight to the server, with progress for large ones.
const sendUp=(blob,name,type,step1)=>new Promise((ok,no)=>{const x=new XMLHttpRequest;x.open("PUT",`api/files?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`);x.upload.onprogress=e=>e.lengthComputable&&step1?.(Math.round(e.loaded/e.total*100));x.onload=()=>{let d={};try{d=JSON.parse(x.responseText)}catch(e){}x.status===200?ok(d):no(new NetError(x.status,d.error||"The upload did not finish. Try again."))};x.onerror=()=>no(new NetError(0,"The upload stopped. Check your connection and try again."));x.send(blob)});
const upErr=e=>{if(e.status===401)signedOut();else toast(e.message)};
async function netFile(f,step1){if(f.size>net.maxFile){toast(`${f.name} is over ${Math.round(net.maxFile/1048576)} MB. Upload it elsewhere and add the link.`);return null}try{const d=await sendUp(f,f.name,f.type,step1);return{id:d.id,name:d.name,type:d.type,size:d.size}}catch(e){upErr(e);return null}}
async function netPics(l){const out=[];for(const m of l)try{const b=await idb("media","readonly",o=>o.get(m.id)),d=await sendUp(b,"photo.jpg",b.type||"image/jpeg");out.push({...m,id:d.id})}catch(e){upErr(e);break}return out}
// Copies research made in this browser, or the example, to the server.
async function bringIn(r){
 toast("Copying to the server…");const works=structuredClone(r.works);
 for(const w of works)for(const b of w.blocks){b.items=await netPics(b.items);if(b.file){const x=await idb("media","readonly",o=>o.get(b.file.id)).catch(()=>null);b.file=x&&await netFile(new File([x],b.file.name,{type:b.file.type}))}}
 const n=works.length,ok=works.filter(w=>w.title.trim()&&w.by.trim()&&w.blocks.some(filled)),d=await netDo("import",{topics:r.topics,works:ok});if(!d.error)toast(`${plural(ok.length,"work")} copied, not verified yet${n>ok.length?`. ${n-ok.length} had no title or writer and stayed here.`:""}`);
}

// Signing in
const inp1=(n,l,a="")=>`<label>${l}<input name="${n}" required ${a}></label>`,PW='type="password" minlength="8" autocomplete="new-password"',ID='autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3"';
const GATES={
 login:["Sign in to Research",()=>inp1("username","Username",ID+" autofocus")+inp1("password","Password",'type="password" autocomplete="current-password"'),"Sign in",'<button type="button" class="ghost" data-act="nGate" data-v="join">I have a join code</button><button type="button" class="ghost" data-act="nGate" data-v="reset">Forgot password</button>'],
 join:["Join your college",()=>inp1("code","Join code",`autocomplete="off" value="${esc(net.code||"")}"${net.code?"":" autofocus"}`)+inp1("name","Your name",'autocomplete="name"'+(net.code?" autofocus":""))+inp1("username","Username, such as your student ID",ID)+inp1("password","Password, at least 8 characters",PW),"Create account",'<button type="button" class="ghost" data-act="nGate" data-v="login">I already have an account</button>'],
 reset:["Choose a new password",()=>`<p>Ask your admin for a reset code. It works for one day.</p>`+inp1("code","Reset code",`autocomplete="off" value="${esc(net.code||"")}"`)+inp1("password","New password, at least 8 characters",PW),"Save and sign in",'<button type="button" class="ghost" data-act="nGate" data-v="login">Back to sign in</button>'],
 setup:["Set up this server",()=>`<p>You will be the admin. The setup code is in the window where the server started, and in setup-code.txt inside its data folder.</p>`+inp1("code","Setup code",'autocomplete="off" autofocus')+inp1("name","Your name",'autocomplete="name"')+inp1("username","Username",ID)+inp1("password","Password, at least 8 characters",PW),"Create admin account",""]
};
function gateHTML(){
 if(net.down)return`<div class="zero"><h2>The server cannot be reached.</h2><p>Check your connection. Your library and canvas still work.</p><div><button class="solid" data-act="nRetry">Try again</button></div></div>`;
 const k=net.setup?"setup":net.gate||"login",[t,f,ok,more]=GATES[k];
 return`<form class="gate" data-gate="${k}"><h1>${t}</h1>${net.say?`<p class="say">${esc(net.say)}</p>`:""}${f()}<p class="err" role="alert" hidden></p><button class="solid">${ok}</button><footer>${more}${net.open&&!net.setup?'<button type="button" class="ghost" data-act="nGate" data-v="">Read without an account</button>':""}</footer></form>`;
}
const gated=()=>net&&(net.down||net.setup||net.gate||!net.me&&!net.open);
$("research").addEventListener("submit",async e=>{
 const f=e.target.closest("[data-gate]");if(!f)return;e.preventDefault();const b=f.querySelector(".solid"),err=f.querySelector(".err");b.disabled=true;err.hidden=true;
 try{const d=await call(f.dataset.gate,Object.fromEntries(new FormData(f)));net.code="";await enter(d)}catch(x){err.textContent=x.message;err.hidden=false;b.disabled=false}
});
const ROLE={student:"Student",teacher:"Teacher",admin:"Admin"};
function accountBox(){
 const u=net.me;if(!u)return`<div class="role acct"><button class="solid" data-act="nGate" data-v="login">Sign in</button><small>Sign in to add work or ask a question.</small></div>`;
 const w=R().works,m=w.filter(x=>x.mine).length,n=w.filter(x=>x.mine&&x.note).length,c=w.filter(x=>x.status!=="verified"&&!x.note&&!x.mine).length;
 return`<div class="role acct"><button class="ghost" data-act="nMine" aria-pressed="${!!rs.f.mine}">Your work<small>${n?`${n} to change`:m}</small></button>${staff()?`<button class="ghost" data-act="nCheck" aria-pressed="${!!rs.f.check}">To be checked<small>${c}</small></button>`:""}${admin1()?`<button class="ghost" data-act="nPeople" aria-pressed="${rs.mode==="people"}">People and codes</button>`:""}<button class="who1" data-act="nMe" aria-haspopup="menu"><span><b dir="auto">${esc(u.name)}</b><small>${[ROLE[u.role],u.batch].filter(Boolean).map(esc).join(", ")}</small></span>${icon("more")}</button></div>`;
}
function startHTML(){return staff()?`<div class="zero"><h2>Start with a department.</h2><p>Open topics inside it as deep as you need. Students then add their work under each one.</p><div><button class="solid" data-act="rSub" data-id="0">Add a department</button>${admin1()?`${db.research.topics.length?'<button class="soft" data-act="nBring">Copy research from this browser</button>':""}<button class="soft" data-act="nExample">Add the drone example</button>`:""}</div></div>`:'<div class="zero"><h2>There are no topics yet.</h2><p>Your teachers add the departments and topics. Come back soon.</p></div>'}

// People and codes, for admins
let pq="";
async function adm(b){try{const d=await call("admin",b);net.adm=d;if(rs.mode==="people")resBody();return d}catch(e){if(e.status===401)signedOut();else toast(e.message);if(rs.mode==="people"&&net.adm)resBody();return null}}
const linkTo=(k,c)=>`${location.origin}${location.pathname}#${k}=${c}`;
async function copy(t){try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement("textarea");a.value=t;(dlg.open?dlg:document.body).append(a);a.select();document.execCommand("copy");a.remove()}toast("Copied")}
const showCode=(k,t,c)=>{openDialog(`<h2>${t}</h2><p>${k==="join"?"Send this link, or read out the code.":"Give this only to them. It works once, for one day, and is not shown again."}</p><div class="code">${esc(c)}</div><footer><button type="button" class="soft" data-close>Done</button><button type="button" class="solid cl">Copy link</button></footer>`,()=>{});dlg.querySelector(".cl").onclick=()=>copy(linkTo(k,c))};
function peopleRows(){const w=words(pq),l=net.adm.users.filter(u=>{const h=fold([u.name,u.username,u.batch,u.role].join(" "));return w.every(x=>h.includes(x))});return l.slice(0,200).map(u=>`<tr class="${u.off?"off":""}"><td><b dir="auto">${esc(u.name)}</b><small>${esc(u.username)}</small></td><td>${esc(u.batch)}</td><td>${u.id===net.me.id?ROLE[u.role]:`<select data-role="${u.id}" aria-label="Role of ${esc(u.name)}">${Object.entries(ROLE).map(([k,n])=>`<option value="${k}"${k===u.role?" selected":""}>${n}</option>`).join("")}</select>`}</td><td>${u.off?"Turned off":""}</td><td>${u.id===net.me.id?"":`<button class="ghost sq" data-act="nUser" data-id="${u.id}" aria-label="Options for ${esc(u.name)}" aria-haspopup="menu">${icon("more")}</button>`}</td></tr>`).join("")||'<tr><td colspan="5">Nobody matches.</td></tr>'}
function peoplePage(){
 const a=net.adm;if(!a){adm();return'<p class="mute">Loading…</p>'}
 return`<div class="read"><header class="th1"><h1>People and codes</h1><div class="hold"><button class="solid" data-act="nCode">New join code</button></div></header>
 <section><h2>Join codes</h2>${a.codes.length?`<div class="gaps">${a.codes.map(c=>`<div><span><b class="mono">${esc(c.code)}</b> <small>${[ROLE[c.kind],c.batch,c.uses>1?`${c.used} of ${c.uses} used`:"works once","until "+new Date(c.until).toLocaleDateString("en",{day:"numeric",month:"short"})].filter(Boolean).map(esc).join(", ")}</small></span><button class="soft" data-act="nCopy" data-v="${esc(c.code)}">Copy link</button><button class="ghost sq" data-act="nCodeDrop" data-v="${esc(c.code)}" aria-label="Stop code ${esc(c.code)}">${icon("close")}</button></div>`).join("")}</div>`:'<p class="mute">Make one code for a whole batch. Teachers each get their own.</p>'}</section>
 <section><div class="sh"><h2>${a.users.length===1?"1 person":a.users.length+" people"}</h2><input id="pq" type="search" placeholder="Find a person" aria-label="Find a person" value="${esc(pq)}"></div><div class="tw1"><table class="ppl"><tbody>${peopleRows()}</tbody></table></div></section>
 <section><h2>Reading</h2><label class="chk"><input type="checkbox" id="nOpen"${a.open?" checked":""}>Anyone who can open this site may read without signing in</label></section></div>`;
}
$("research").addEventListener("input",e=>{if(e.target.id==="pq"){pq=e.target.value;$("rMain").querySelector(".ppl tbody").innerHTML=peopleRows()}});
$("research").addEventListener("change",e=>{const t=e.target;if(t.dataset.role)adm({op:"user.role",id:+t.dataset.role,role:t.value}).then(d=>d&&toast("Role changed"));if(t.id==="nOpen")adm({op:"open",open:t.checked}).then(d=>{if(d)net.open=d.open})});
function codeForm(){
 openDialog(`<h2>New join code</h2><label>Who is it for<select name="kind"><option value="student">Students</option><option value="teacher">One teacher</option><option value="admin">One admin</option></select></label><div class="two"><label>Batch<input name="batch" placeholder="Batch 25" autocomplete="off"></label><label>How many students<input name="uses" type="number" min="1" max="2000" value="60"></label></div><label>Works for how many days<input name="days" type="number" min="1" max="180" value="14"></label>${FOOT("Make code")}`,d=>{adm({op:"code.new",...d}).then(r=>r?.code&&showCode("join","Join code",r.code))});
 dlg.querySelector("select").onchange=e=>dlg.querySelector(".two").hidden=e.target.value!=="student";
}
function passForm(){
 openDialog(`<h2>Change password</h2><label>Current password<input name="old" type="password" autocomplete="current-password" autofocus></label><label>New password, at least 8 characters<input name="password" ${PW}></label><p class="err" role="alert" hidden></p>${FOOT("Change password")}`,d=>{const e=dlg.querySelector(".err");call("password",d).then(()=>{dlg.close();toast("Password changed. Other devices were signed out.")},x=>{e.textContent=x.message;e.hidden=false});return false});
}
function teamForm(id){const w=workOf(id);openDialog(`<h2>Who can edit this</h2><p>Add your teammates by username. They can edit, but only you can change this list.</p><label>Usernames, one on each line<textarea name="names" rows="5" autocapitalize="none" spellcheck="false" autofocus>${esc((w.team||[]).join("\n"))}</textarea></label>${FOOT("Save")}`,d=>{netDo("work.team",{id,names:d.names.split(/[\s,]+/).filter(Boolean)}).then(r=>!r.error&&toast("Team saved"))})}
Object.assign(ACT,{
 nGate(e){net.gate=e.dataset.v;net.say="";drawResearch()},async nRetry(){try{await enter(await call("me"))}catch(e){toast(e.message)}},
 nMine(){const on=!rs.f.mine;rs.f={...noF(),mine:on};rs.q="";rs.mode="browse";drawResearch()},nCheck(){const on=!rs.f.check;rs.f={...noF(),check:on};rs.q="";rs.mode="browse";drawResearch()},
 nPeople(){rs.mode="people";net.adm=null;drawResearch()},nCode:codeForm,nCopy:e=>copy(linkTo("join",e.dataset.v)),nCodeDrop(e){const c=e.dataset.v;sure("Stop this code?","People who already joined keep their accounts.","Stop code",()=>adm({op:"code.drop",code:c}))},
 nUser(e){const u=net.adm.users.find(x=>x.id===+e.dataset.id);under(e,[["Reset password",()=>adm({op:"user.reset",id:u.id}).then(r=>r?.code&&showCode("reset","Reset code for "+esc(u.name),r.code))],0,u.off?["Turn account on",()=>adm({op:"user.off",id:u.id,off:false})]:["Turn account off",()=>sure(`Turn off ${esc(u.name)}?`,"They are signed out and cannot sign in. Their work stays.","Turn off",()=>adm({op:"user.off",id:u.id,off:true})),"bad"]])},
 nMe:e=>under(e,[["Change password",passForm],0,["Sign out",async()=>{keepNow();try{await enter(await call("logout",{}))}catch(x){toast(x.message)}}]]),
 nBring:()=>bringIn(db.research),nExample:()=>bringIn(sampleResearch())
});
