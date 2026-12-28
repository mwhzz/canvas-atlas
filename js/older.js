// Older versions of a case, for the mistake that is only noticed after the page was closed. The words and the arrangement are kept as
// they were when Dossier was opened, and every half hour of work, for seven days. They stay in this browser, locked when it is locked.
// They are never in a file that is sent, so what was deleted before sending is not in it.
const OLD_GAP=18e5,OLD_DAYS=7;let olderAt={};
const olderOf=async k=>(await idb("kv","readonly",o=>o.getAllKeys())).filter(x=>String(x).startsWith(`old:${k}@`)).map(key=>({key,at:+key.split("@")[1]})).sort((a,b)=>b.at-a.at);
const olderDrop=async k=>{for(const x of await olderOf(k))await kvSet(x.key,null)};
// s is a version that is complete on this device. now: keep it whatever the time, because it is about to be replaced.
async function keepOlder(k,s,now){
 if(!s||!now&&Date.now()-(olderAt[k]||0)<OLD_GAP)return;olderAt[k]=Date.now();
 try{
  if(bare({posts:[],profiles:[],notes:[],...JSON.parse(s)}))return;let l=await olderOf(k);if(l[0]&&await kvGet(l[0].key)===s)return;const at=Math.max(Date.now(),(l[0]?.at||0)+1);await kvSet(`old:${k}@${at}`,s);
  // The newest few, then one for each day.
  l=[{key:`old:${k}@${at}`,at},...l];const days=new Set,most=s.length>2e7?3:6;for(const[i,x]of l.entries()){const day=new Date(x.at).toDateString(),first=!days.has(day);days.add(day);if(i>=most&&!first||Date.now()-x.at>OLD_DAYS*864e5)await kvSet(x.key,null)}
 }catch(e){console.warn("Older version",e)}
}
// Pictures and files that an older version still needs. Versions that are too old, or whose case is gone, are taken away first.
async function olderMedia(but=""){
 const out=[];for(const key of await idb("kv","readonly",o=>o.getAllKeys())){const m=/^old:(.+)@(\d+)$/.exec(key);if(!m||m[1]===but)continue;if(Date.now()-m[2]>OLD_DAYS*864e5||!cases.list.some(c=>caseKey(c.id)===m[1])){await kvSet(key,null);continue}const t=await kvGet(key);if(t)out.push(...mediaRefs({posts:[],profiles:[],notes:[],...JSON.parse(t)}).map(r=>r.id))}return out;
}
async function olderList(){
 await flush();await saving;const k=caseKey(),now=JSON.stringify(db),l=[];for(const x of await olderOf(k)){const s=await kvGet(x.key).catch(()=>null);if(s&&s!==now){const d=JSON.parse(s);l.push({...x,s,n:d.posts.length,p:d.profiles.length,c:d.notes.length})}}
 openDialog(`<h2>Older versions</h2><p>${boxOn()?"Kept on this computer for seven days. They are not in the file you send.":"Kept in this browser for seven days."}</p><div class="alist cases">${l.map((x,i)=>`<div><button type="button" class="wrow" data-old="${i}"><b>${stamp(x.at)}</b><small>${[plural(x.n,"post"),plural(x.p,"profile"),plural(x.c,"card")].join(", ")}</small></button></div>`).join("")||`<p class="mute">Nothing yet. A version is kept when you open the case, and every half hour while you work.</p>`}</div>${l.length?`<p class="mute">You have ${[plural(db.posts.length,"post"),plural(db.profiles.length,"profile"),plural(db.notes.length,"card")].join(", ")} now.</p>`:""}<footer>${l.length?`<button type="button" class="ghost bad old-x">Delete all</button><span></span>`:""}<button class="solid">Done</button></footer>`,()=>{});
 const x=dlg.querySelector(".old-x");if(x)x.onclick=()=>sure("Delete all older versions?","The case as it is now stays.","Delete all",async()=>{await olderDrop(k);toast("Older versions deleted")});
 dlg.querySelector(".alist").onclick=e=>{const b=e.target.closest("[data-old]");if(!b)return;const o=l[+b.dataset.old];sure(`Go back to ${stamp(o.at)}?`,"What you have now is kept as an older version too.","Go back",async()=>{
  if(k!==caseKey())return;await flush();await saving;await keepOlder(k,JSON.stringify(db),true);const d=normalize(JSON.parse(o.s));change(()=>{db=d;sel=null});const have=new Set(await idb("media","readonly",o=>o.getAllKeys())),lost=mediaRefs(d).filter(m=>!have.has(m.id)).length;toast(lost?`Done, but ${plural(lost,"picture or file")} could not be found`:"The older version is back",["Undo",undo])})};
}
