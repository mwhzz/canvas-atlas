// A key of one's own, and the people one works with. A locked file can be opened by its password, or by the key of a person it was
// locked for, who then never needs to be told the password.
//
// Each person has three pairs of keys. X25519 with ML-KEM-768 (X-Wing) opens what was locked for them: both would have to be broken.
// ML-DSA-65 signs every save. SLH-DSA-SHA2-192s signs the other two together with the name, once. It rests on nothing but a hash
// function, so it still holds if the mathematics behind the others ever falls. All of it is locked with a password (Argon2id).
//
// The public halves are in a small file that is given to others. The code of a person is a hash of the SLH-DSA key.
const PERSON="DOSSIERPERSON1\n",OWNKEY="DOSSIERKEY1\n",canKey=()=>canLock()&&!!globalThis.dossierPQ;
const keyDB=(mode,fn)=>new Promise((ok,no)=>{const r=indexedDB.open("dossierKey",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction("kv",mode),q=fn(t.objectStore("kv"));t.oncomplete=()=>{d.close();ok(q?.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}}});
const readMe=()=>keyDB("readonly",o=>o.get("me")).then(v=>v||null).catch(()=>null),putMe=v=>keyDB("readwrite",o=>o.put(v,"me"));
const readPeople=()=>keyDB("readonly",o=>o.get("people")).then(v=>v||[]).catch(()=>[]),putPeople=l=>keyDB("readwrite",o=>o.put(l,"people"));
const hash256=async b=>new Uint8Array(await crypto.subtle.digest("SHA-256",b)),joinBytes=(...l)=>{const o=new Uint8Array(l.reduce((n,b)=>n+b.length,0));let i=0;for(const b of l){o.set(b,i);i+=b.length}return o};
// 25 letters and digits, short enough to read out on the phone.
const codeOf=async root=>{const A="abcdefghjkmnpqrstuvwxyz23456789";let n=0n,o="";for(const b of await hash256(await unb64(root)))n=n<<8n|BigInt(b);for(let i=0;i<25;i++){o+=A[Number(n%31n)];n/=31n}return o.replace(/(.{5})(?=.)/g,"$1-")};
const cardText=c=>utf(JSON.stringify(["Dossier person v1",c.name,c.at,c.kem,c.dsa,c.root]));
const cardsGood=new Map;
// Gives the person back with their code, or throws when the card was made or changed by somebody else.
async function checkCard(c){
 if(!c||![c.name,c.kem,c.dsa,c.root,c.sig].every(x=>typeof x==="string")||typeof c.at!=="number"||!c.name.trim()||c.name.length>80||c.sig.length>3e4)throw new Error("Not a person");
 const k=JSON.stringify([c.name,c.at,c.kem,c.dsa,c.root,c.sig]);if(cardsGood.has(k))return cardsGood.get(k);const P=dossierPQ,kem=await unb64(c.kem),dsa=await unb64(c.dsa),root=await unb64(c.root),sig=await unb64(c.sig);
 if(kem.length!==P.kem.lengths.publicKey||dsa.length!==P.dsa.lengths.publicKey||root.length!==P.slh.lengths.publicKey||sig.length!==P.slh.lengths.signature||!P.slh.verify(sig,cardText(c),root))throw new Error("Not a person");
 // A key that nothing can be locked for would stop every later save. This throws for it.
 P.kem.encapsulate(kem);
 const good={name:c.name,at:c.at,kem:c.kem,dsa:c.dsa,root:c.root,sig:c.sig,code:await codeOf(c.root)};cardsGood.set(k,good);return good;
}
// The file with the copy of a key holds the card in the open. It must be the card of the very keys that are locked beside it.
const keyFits=async s=>{const P=dossierPQ,c=s.card;return await b64(P.kem.keygen(await unb64(s.kem)).publicKey)===c.kem&&await b64(P.dsa.keygen(await unb64(s.dsa)).publicKey)===c.dsa&&await b64(P.slh.keygen(await unb64(s.slh)).publicKey)===c.root};
const cardOnly=({name,at,kem,dsa,root,sig})=>({name,at,kem,dsa,root,sig});
async function makeMe(name,p){
 const P=dossierPQ,s={kem:rnd(P.kem.lengths.seed),dsa:rnd(P.dsa.lengths.seed),slh:rnd(P.slh.lengths.seed)},root=P.slh.keygen(s.slh),c={name,at:Date.now(),kem:await b64(P.kem.keygen(s.kem).publicKey),dsa:await b64(P.dsa.keygen(s.dsa).publicKey),root:await b64(root.publicKey)};
 await new Promise(r=>setTimeout(r,40));c.sig=await b64(P.slh.sign(cardText(c),root.secretKey));await checkCard(c);
 const w=await wrapKey(p,utf(JSON.stringify({kem:await b64(s.kem),dsa:await b64(s.dsa),slh:await b64(s.slh)})));await putMe({card:c,w});return c;
}
async function openMe(p,me){me||=await readMe();const raw=me&&await openWrap(p,{...me.w,to:null});return raw?{...JSON.parse(new TextDecoder().decode(raw)),card:me.card}:null}

// Locks the key of a file for one person. The secret that X25519 and ML-KEM-768 agree on goes through HKDF, and that locks the key (AES-256-GCM).
async function slotKey(secret,ct,pub,id){return crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt:await hash256(joinBytes(ct,pub)),info:utf("Dossier file key v1|"+id)},await crypto.subtle.importKey("raw",secret,"HKDF",false,["deriveKey"]),{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function slotFor(card,id,raw){const pub=await unb64((await checkCard(card)).kem),{cipherText,sharedSecret}=dossierPQ.kem.encapsulate(pub),iv=rnd(12);return{c:await b64(cipherText),iv:await b64(iv),k:await b64(await crypto.subtle.encrypt({name:"AES-GCM",iv},await slotKey(sharedSecret,cipherText,pub,id),raw))}}
// The file does not say whom it is locked for, so each lock is tried.
async function slotOpen(list,s,id){
 const pub=await unb64(s.card.kem),sk=await unb64(s.kem);for(const x of list)try{const ct=await unb64(x.c);return await crypto.subtle.decrypt({name:"AES-GCM",iv:await unb64(x.iv)},await slotKey(dossierPQ.kem.decapsulate(ct,sk),ct,pub,id),await unb64(x.k))}catch(e){}return null;
}
// The key that was used last to open something. It signs what is saved in that file from then on.
let ownNow=null;
async function openByKey(p,w){if(!w.to?.length||!canKey())return null;const s=await openMe(p);if(!s)return null;const raw=await slotOpen(w.to,s,w.id);if(raw)ownNow=s;return raw}
const keepSign=async s=>{if(s)await kvSet("sign",JSON.stringify({dsa:s.dsa,card:s.card}))},readSign=async()=>{const s=JSON.parse(await kvGet("sign")||"null");return s&&(await readMe())?.card.root===s.card.root?s:null};
const folkHere=async()=>JSON.parse(await kvGet("folk")||"[]"),putFolk=l=>kvSet("folk",JSON.stringify(l.map(cardOnly)));
const signText=async(id,lk,to,list)=>utf(JSON.stringify(["Dossier file v1",id,lk,await b64(await hash256(to)),await b64(await hash256(list))]));
const signWith=async(s,m)=>b64(dossierPQ.dsa.sign(m,dossierPQ.dsa.keygen(await unb64(s.dsa)).secretKey));

// Windows
const saveFile=(name,text)=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"application/octet-stream"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)};
const takeFile=(end,fn)=>{const i=document.createElement("input");i.type="file";i.accept=end;i.onchange=()=>i.files[0]&&fn(i.files[0]);i.click()};
const wrongIn=t=>{const e=dlg.querySelector(".err");e.textContent=t;e.hidden=false;return false};
const codeLine=c=>`<small class="mono" translate="no">${c}</small>`;
function makeKeyForm(then){
 if(!canKey())return toast("This needs Chrome or Edge on a computer.");
 openDialog(`<h2>Make my key</h2><p>With it you sign your work, and others can lock a file just for you.</p><label>Your name, as others will see it<input name="name" autocomplete="off" dir="auto" maxlength="80" autofocus></label>${PASS2("Password of your key").replace("at least 10","at least 12").replace(" autofocus","")}<p><b>Nobody can recover it.</b> Use another password than for your files.</p><footer><button type="button" class="soft kbk">I have one already</button><button class="solid">Make my key</button></footer>`,d=>{
  const name=d.name.trim().replace(/\s+/g," ");if(!name)return wrongIn("Write your name.");if(d.p.length<12)return wrongIn("Use at least 12 characters.");if(easyPass(d.p))return wrongIn(EASY);if(d.p!==d.q)return wrongIn("The two passwords are not the same.");
  setTimeout(async()=>{working("Making your key…");try{if(await readMe())throw new Error("there");await new Promise(r=>setTimeout(r,60));await makeMe(name,d.p);if(boxOn())await keepSign(await openMe(d.p));worked();if(boxOn()){foldDue.add(caseKey());syncFolder()}then?then():myKey()}catch(e){console.warn(e);worked();toast("The key could not be made")}})});
 dlg.querySelector(".kbk").onclick=()=>takeFile(".dossier-key",async f=>{try{const t=await f.text();if(!t.startsWith(OWNKEY))throw 0;const o=JSON.parse(t.slice(OWNKEY.length));await checkCard(o.card);const w={n:o.n,salt:await unb64(o.salt),iv:await unb64(o.iv),key:await unb64(o.key)};
  openDialog(`<h2>Bring back my key</h2><p dir="auto">${esc(o.card.name)}</p><label>Password of your key<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden></p>${FOOT("Bring back")}`,d=>{(async()=>{const s=await openMe(d.p,{card:o.card,w});if(!s)return wrongIn(wrongPass());if(!await keyFits(s))return wrongIn("Somebody changed this file. The card in it does not belong to the key. Use another copy.");if(await readMe())return wrongIn("There is a key here already.");await putMe({card:o.card,w,kept:Date.now()});if(boxOn())await keepSign(s);dlg.close();then?then():myKey()})();return false})}catch(e){toast("This is not a key of Dossier")}});
}
const personFile=c=>PERSON+JSON.stringify(cardOnly(c));
const nowKept=async v=>{const me=await readMe();if(me)await putMe({...me,kept:v})};
// Three kinds of files are easy to mix up, so they are explained once, before the first key is made.
function keyGuide(then){
 openDialog(`<h2>Working with others</h2><p>You can lock a case for a person, and they never need your password. Three files play a part:</p><ol class="kg"><li><b>Your card</b><small>Ends in .dossier-person. Give it to everybody. Nothing in it is secret.</small></li><li><b>Your key</b><small>Ends in .dossier-key. Keep it for yourself, on a pen drive for example. Never send it.</small></li><li><b>The case</b><small>Ends in .dossier. This is what you send, after you chose who can open it.</small></li></ol><p>So: exchange cards, compare the code by phone, choose the person, send the case.</p><footer><button class="solid">${then?"Go on":"Got it"}</button></footer>`,()=>{if(then)setTimeout(then)});
}
// A key without a copy is lost with the computer. This is said once a day until there is one.
async function keyNudge(wait=36e5){
 const me=canKey()&&await readMe();if(!me||me.kept||dlg.open||Date.now()-me.card.at<wait)return;try{if(localStorage.getItem("dossierKeyAsk")===isoToday())return;localStorage.setItem("dossierKeyAsk",isoToday())}catch(e){}toast("There is no copy of your key yet. If this computer breaks, the key is gone.",["Keep a copy",myKey]);
}
function keyPass(){
 openDialog(`<h2>Password of your key</h2><label>Current password<input name="old" type="password" autocomplete="current-password" autofocus></label>${PASS2("New password").replace("at least 10","at least 12").replace(" autofocus","")}<p>A copy you kept earlier still opens with the old password. Keep a new copy and delete the old one.</p>${FOOT("Change password")}`,d=>{
  if(d.p.length<12)return wrongIn("Use at least 12 characters.");if(easyPass(d.p))return wrongIn(EASY);if(d.p!==d.q)return wrongIn("The two passwords are not the same.");
  (async()=>{const me=await readMe(),s=await openMe(d.old,me);if(!s)return wrongIn(noRoom?wrongPass():"The current password is not right.");const{card,...seeds}=s,w=await wrapKey(d.p,utf(JSON.stringify(seeds)));if(!await openMe(d.p,{card,w}))throw 0;await putMe({card:me.card,w});await myKey();toast("Password changed. Keep a new copy of the key.")})().catch(e=>{console.warn(e);toast("The password was not changed")});return false});
}
function keyGone(){
 openDialog(`<h2>Delete my key?</h2><p>Files that were locked for this key only open with their password then. Your card is of no use to others any more. People you added stay.</p><p><b>Without a copy it cannot be brought back.</b></p><label>Password of your key<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden></p>${FOOT("Delete my key")}`,d=>{(async()=>{if(!await openMe(d.p))return wrongIn(wrongPass());await keyDB("readwrite",o=>o.delete("me"));for(const f of Object.values(spaces().files))await inSpace(f.space,o=>o.delete("sign")).catch(()=>{});dlg.close();paintSaver();toast("Your key is deleted")})();return false});
}
// Beside the name of the case: who saved the file last. A dot means the key of that person was not checked.
async function paintSaver(){
 const b=$("savedBy"),by=boxOn()&&boxNow?.ix.by,me=await readMe();if(!boxOn()||!boxNow||!by&&!me){b.hidden=true;return}
 const own=by&&me?.card.root===by.root,sure1=own||by&&(await readPeople()).some(p=>p.root===by.root);
 b.innerHTML=icon("lock")+(own?"<span>Saved by you</span>":by?`<span dir="auto">${esc(tx(`Saved by ${by.name}`,`${by.name} সেভ করেছেন`))}</span>`:"<span>Not signed</span>")+(sure1?"":`<i></i>`);b.title=!by?"Nobody signed this file":own?"Last saved by you":sure1?"Saved this file last. The key is one you checked.":"Saved this file last, but you have not checked this key.";b.hidden=false;
}
async function myKey(){
 const me=await readMe();if(!me)return keyGuide(()=>makeKeyForm());const c=await checkCard(me.card),l=await Promise.all((await readPeople()).map(checkCard));
 openDialog(`<h2>My key</h2><div class="srow"><div><b dir="auto">${esc(c.name)}</b>${codeLine(c.code)}</div><button type="button" class="soft" data-k="give">Download my card</button></div><p class="mute">Give the card to people you work with. Nothing in it is secret.</p>
 <div class="srow"><div><b>Keep a copy of the key</b><small${me.kept?"":` class="late"`}>${me.kept?`Kept on ${stamp(me.kept)}`:"There is none yet. If this computer breaks, the key is gone."}</small></div><button type="button" class="soft" data-k="keep">Download</button></div>
 <div class="srow"><div><b>Password of your key</b></div><span><button type="button" class="ghost bad" data-k="gone">Delete key</button><button type="button" class="soft" data-k="pass">Change</button></span></div>
 <h3>People</h3><div class="alist cases">${l.map((p,i)=>`<div><span class="wrow"><b dir="auto">${esc(p.name)}</b>${codeLine(p.code)}</span><button type="button" class="ghost sq" data-gone="${i}" aria-label="Remove ${esc(p.name)}">${icon("close")}</button></div>`).join("")||`<p class="mute">Nobody yet. Ask a person for their card and add it here.</p>`}</div>
 <footer><button type="button" class="ghost" data-k="how">How it works</button><button type="button" class="soft" data-k="add">Add a card</button><button class="solid">Done</button></footer>`,()=>{});
 dlg.querySelector("form").addEventListener("click",async e=>{const b=e.target.closest("[data-k],[data-gone]");if(!b)return;const k=b.dataset.k;
  if(k==="give")return saveFile(fileSlug(c.name)+".dossier-person",personFile(c));if(k==="add")return addPerson(myKey);if(k==="how")return keyGuide(myKey);if(k==="pass")return keyPass();if(k==="gone")return keyGone();
  if(k==="keep"){saveFile(fileSlug(c.name)+".dossier-key",OWNKEY+JSON.stringify({card:cardOnly(c),n:me.w.n,salt:await b64(me.w.salt),iv:await b64(me.w.iv),key:await b64(me.w.key)}));await nowKept(Date.now());return myKey()}
  await putPeople((await readPeople()).filter(p=>p.root!==l[+b.dataset.gone].root));myKey()});
}
function addPerson(then){
 takeFile(".dossier-person",async f=>{let c;try{const t=await f.text();if(!t.startsWith(PERSON))throw 0;c=await checkCard(JSON.parse(t.slice(PERSON.length)))}catch(e){return toast("This is not a card of a person, or it was changed")}
  const me=await readMe();if(me?.card.root===c.root)return toast("This is your own card");const l=await readPeople(),same=l.find(p=>p.name.toLowerCase()===c.name.toLowerCase()&&p.root!==c.root);
  openDialog(`<h2>Is this really ${esc(c.name)}?</h2>${same?`<p><b>You already have somebody with this name, with another code.</b></p>`:""}<p>Call them and compare this code. Somebody else could have sent the card in their name.</p><p class="mono" translate="no">${c.code}</p>${FOOT("The code is the same")}`,()=>{setTimeout(async()=>{await putPeople([...l.filter(p=>p.root!==c.root),cardOnly(c)]);paintSaver();then(c)})})});
}
// Who can open the file that is open now, and who saved it last.
async function boxPeople(){
 if(!boxOn())return;const me=await readMe(),sign=await readSign(),folk=await Promise.all((await folkHere()).map(checkCard)),all=await Promise.all((await readPeople()).map(checkCard)),free=all.filter(p=>!folk.some(x=>x.root===p.root)),by=boxNow?.ix.by;
 const known=by&&(me?.card.root===by.root?"Signed by you":all.some(p=>p.root===by.root)?"Signed. The key is one you checked.":"Signed, but you have not checked this key.");
 openDialog(`<h2>Who can open this file</h2><div class="alist cases"><div><span class="wrow"><b>Anyone with the password</b></span></div>${folk.map((p,i)=>`<div><span class="wrow"><b dir="auto">${esc(p.name)}</b><small>With their own key</small></span><button type="button" class="ghost sq" data-gone="${i}" aria-label="Remove ${esc(p.name)}">${icon("close")}</button></div>`).join("")}${free.map((p,i)=>`<div><button type="button" class="wrow" data-add="${i}"><b dir="auto">${esc(p.name)}</b><small>Let this person open it</small></button></div>`).join("")}</div>
 <div class="srow"><div><b>Last saved by</b><small>${by?`<span dir="auto">${esc(by.name)}</span> · <span>${known}</span>`:"Not signed"}</small></div>${!me?`<button type="button" class="soft" data-k="me">Make my key</button>`:!sign?`<button type="button" class="soft" data-k="sign">Sign with my key</button>`:""}</div>
 <footer><button type="button" class="ghost" data-k="how">How it works</button><button type="button" class="soft" data-k="new">Add a card</button><button class="solid">Done</button></footer>`,()=>{});
 const add=async c=>{await putFolk([...(await folkHere()).filter(p=>p.root!==c.root),c]);foldDue.add(caseKey());const ok=await boxSettle();boxPeople();toast(ok?`${c.name} can open this file now. Send them the file.`:"File not saved")};
 dlg.querySelector("form").addEventListener("click",e=>{const b=e.target.closest("[data-k],[data-gone],[data-add]");if(!b)return;const d=b.dataset;
  if(d.k==="how")return keyGuide(boxPeople);if(d.k==="me")return makeKeyForm(boxPeople);if(d.k==="sign")return signForm(boxPeople);if(d.k==="new")return addPerson(add);if(d.add)return add(free[+d.add]);
  const p=folk[+d.gone];openDialog(`<h2>Remove ${esc(p.name)}?</h2><p>The file gets a new key and a new password. Copies they already have still open for them.</p>${PASS2("New password").replace("at least 10","at least 12")}${FOOT("Remove")}`,d=>{if(d.p.length<12)return wrongIn("Use at least 12 characters.");if(easyPass(d.p))return wrongIn(EASY);if(d.p!==d.q)return wrongIn("The two passwords are not the same.");
   setTimeout(async()=>{working("Encrypting…");try{await changePass(d.p,async()=>putFolk((await folkHere()).filter(x=>x.root!==p.root)));worked();toast(foldState==="on"?`${p.name} cannot open it any more. Give the others the new file.`:"The password is changed here, but the file could not be written yet")}catch(e){console.warn(e);worked();toast("This did not finish. Reload the page to continue.")}})})});
}
function signForm(then){openDialog(`<h2>Sign with my key</h2><p>From now on every save of this file is signed with your name.</p><label>Password of your key<input name="p" type="password" autofocus></label><p class="err" role="alert" hidden></p>${FOOT("Sign")}`,d=>{(async()=>{const s=await openMe(d.p);if(!s)return wrongIn(wrongPass());await keepSign(s);fold1.resign=1;foldDue.add(caseKey());await boxSettle();dlg.close();then?.()})();return false})}
