// Tools for intelligence staff work: two-part grades, grid positions, date-time groups, structure of units, and comparing explanations.
// Source A to F says how good the source is. Information 1 to 6 says how sure the content is.
const CRED={yes:1,likely:2,maybe:3,doubt:4,no:5};
const gradeOf=o=>(/^[a-f]$/.test(o?.source)?o.source:"f").toUpperCase()+(CRED[o?.trust]||6);
// "Possible" and "Doubtful" show with the staff tools, or where they are already used.
const trustList=v=>Object.fromEntries(Object.entries(TRUST).filter(([k])=>has("staff")||k===v||!/^(maybe|doubt)$/.test(k)));

// Military grid (MGRS) on WGS 84. Good to about a metre between 80 south and 84 north.
const MG={a:6378137,f:1/298.257223563,k:.9996,bands:"CDEFGHJKLMNPQRSTUVWX",cols:["ABCDEFGH","JKLMNPQR","STUVWXYZ"],rows:"ABCDEFGHJKLMNPQRSTUV"};
function utmOf(lat,lon){
 let z=Math.min(60,Math.floor((lon+180)/6)+1);if(lat>=56&&lat<64&&lon>=3&&lon<12)z=32;if(lat>=72&&lon>=0&&lon<42)z=lon<9?31:lon<21?33:lon<33?35:37;
 const{a,f,k}=MG,r=Math.PI/180,n=f/(2-f),A=a/(1+n)*(1+n*n/4+n**4/64),al=[n/2-2*n*n/3+5*n**3/16,13*n*n/48-3*n**3/5,61*n**3/240],p=lat*r,l=(lon-(z*6-183))*r,e=2*Math.sqrt(n)/(1+n),t=Math.sinh(Math.atanh(Math.sin(p))-e*Math.atanh(e*Math.sin(p))),x=Math.atan2(t,Math.cos(l)),y=Math.atanh(Math.sin(l)/Math.sqrt(1+t*t));
 let E=y,N=x;al.forEach((v,i)=>{const j=2*(i+1);E+=v*Math.cos(j*x)*Math.sinh(j*y);N+=v*Math.sin(j*x)*Math.cosh(j*y)});return{z,e:5e5+k*A*E,n:k*A*N+(lat<0?1e7:0)};
}
function fromUtm(z,E,N,south){
 const{a,f,k}=MG,n=f/(2-f),A=a/(1+n)*(1+n*n/4+n**4/64),be=[n/2-2*n*n/3+37*n**3/96,n*n/48+n**3/15,17*n**3/480],de=[2*n-2*n*n/3-2*n**3,7*n*n/3-8*n**3/5,56*n**3/15],x=(N-(south?1e7:0))/(k*A),y=(E-5e5)/(k*A);
 let x1=x,y1=y;be.forEach((v,i)=>{const j=2*(i+1);x1-=v*Math.sin(j*x)*Math.cosh(j*y);y1-=v*Math.cos(j*x)*Math.sinh(j*y)});const c=Math.asin(Math.sin(x1)/Math.cosh(y1));let lat=c;de.forEach((v,i)=>lat+=v*Math.sin(2*(i+1)*c));
 return{lat:lat*180/Math.PI,lon:z*6-183+Math.atan2(Math.sinh(y1),Math.cos(x1))*180/Math.PI};
}
function toGrid(lat,lon,digits=4){
 if(lat<-80||lat>84)return"";const{z,e,n}=utmOf(lat,lon),m=10**(5-digits),p=v=>String(Math.floor(v%1e5/m)).padStart(digits,"0"),r=(Math.floor(n%2e6/1e5)+(z%2?0:5))%20;
 return`${z}${MG.bands[Math.min(19,Math.floor((lat+80)/8))]} ${MG.cols[(z-1)%3][Math.floor(e/1e5)-1]}${MG.rows[r]} ${p(e)} ${p(n)}`;
}
function fromGrid(s){
 const m=/^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/.exec(s.toUpperCase().replace(/[\s,.-]/g,""));if(!m||m[5].length%2||m[5].length>10||+m[1]<1||+m[1]>60)return null;
 const z=+m[1],b=MG.bands.indexOf(m[2]),c=MG.cols[(z-1)%3].indexOf(m[3]),d=m[5].length/2,u=10**(5-d);if(c<0)return null;
 // A position stands for the middle of its square, so that writing it again gives the same grid.
 const e=(c+1)*1e5+(d?+m[5].slice(0,d)*u:0)+u/2,n0=((MG.rows.indexOf(m[4])-(z%2?0:5)+20)%20)*1e5+(d?+m[5].slice(d)*u:0)+u/2,lat0=b*8-80;
 for(let i=0;i<5;i++){const n=n0+i*2e6+(b<10?0:0),q=fromUtm(z,e,n,b<10);if(q.lat>=lat0-1&&q.lat<=lat0+(b===19?13:9)&&Math.abs(q.lat)<=90)return q}return null;
}
// Reads "23.81, 90.41" or a grid such as 45QZG 3345 1290.
function readPos(s){
 const t=latin(String(s||"").trim()),m=/^(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(t);if(m)return Math.abs(m[1])<=90&&Math.abs(m[2])<=180?{lat:+m[1],lon:+m[2]}:null;
 const g=fromGrid(t);return g&&{lat:+g.lat.toFixed(6),lon:+g.lon.toFixed(6)};
}
const posText=(o,n=4)=>has("staff")&&toGrid(o.lat,o.lon)||`${o.lat.toFixed(n)}, ${o.lon.toFixed(n)}`;

// 211430FDEC26: day, time, time zone letter, month, year. J means local time where the zone has no letter.
const zoneLetter=d=>{const h=-d.getTimezoneOffset()/60;return h%1||Math.abs(h)>12?"J":h===0?"Z":h>0?"ABCDEFGHIKLM"[h-1]:"NOPQRSTUVWXY"[-h-1]};
const dtg=(d,t)=>{if(!has("staff"))return d+(t?" "+t:"");const x=new Date(d+"T"+(t||"12:00"));return isNaN(x)?d:d.slice(8,10)+(t?t.replace(":","")+zoneLetter(x):" ")+x.toLocaleDateString("en-US",{month:"short"}).toUpperCase()+(t?"":" ")+d.slice(2,4)};

// Structure: who is under whom, from "Belongs to".
const under2=id=>db.profiles.filter(w=>w.who===id&&w.id!==id&&(w.type==="unit"||w.type==="company"));
const treeTop=()=>db.profiles.filter(w=>(w.type==="unit"||w.type==="company")&&under2(w.id).length&&!(profOf(w.who)&&w.who!==w.id&&/^(unit|company)$/.test(profOf(w.who).type)));
function treeRows(w,depth=0,seen=new Set,out=[]){if(seen.has(w.id))return out;seen.add(w.id);out.push([w,depth]);under2(w.id).forEach(c=>treeRows(c,depth+1,seen,out));return out}
const structureOf=w=>{const l=treeRows(w);return l.length>1?`<div class="utree"><h2 class="mh">Structure</h2>${l.map(([x,d])=>`<button class="wrow" style="--d:${d}" data-act="openProfile" data-id="${x.id}"${x.id===w.id?' aria-current="true"':""}>${avatar(x)}<span><b dir="auto">${esc(x.name)}</b><small dir="auto">${esc([x.field,x.bio.split("\n")[0]].filter(Boolean).join(". ").slice(0,120))}</small></span>${trustTag(x)}</button>`).join("")}<button class="soft" data-act="treeCanvas" data-id="${w.id}">Put the structure on the canvas</button></div>`:""};
// The whole structure on the canvas, each level in its own column.
function treeCanvas(e){
 const top=profOf(+e.dataset.id),l=treeRows(top),b=canvasBottom(),at=new Map;let row=0;remember();const place=(w,d,seen)=>{const c=under2(w.id).filter(x=>!seen.has(x.id));c.forEach(x=>seen.add(x.id));let y;if(!c.length)y=row++*200;else{const ys=c.map(x=>place(x,d+1,seen));y=(ys[0]+ys.at(-1))/2}const n={id:uid(),x:d*430,y:b+y,who:w.id};db.notes.push(n);at.set(w.id,n.id);return y};
 place(top,0,new Set([top.id]));l.forEach(([w])=>{const p=at.get(w.who);if(p&&w!==top)db.links.push([p,at.get(w.id),{label:"Commands",trust:w.trust,why:w.why}])});idx=null;save();go("canvas");render();fit([...at.values()].map(nodeOf));toast("Structure is on the canvas",["Undo",undo]);
}
const canvasBottom=()=>db.notes.length?Math.max(...db.notes.map(n=>n.y))+420:0;

// Comparing explanations. Each piece of evidence is marked for or against every explanation. The one with the least against it comes first.
const cmpGroups=()=>{const m=new Map;db.claims.forEach(c=>m.set(c.q||"",[...(m.get(c.q||"")||[]),c]));return[...m].filter(([,l])=>l.length>1).sort((a,b)=>!a[0]-!b[0])};
const cmpSide=(c,id)=>c.refs.find(r=>r.id===id)?.side||"";
const against=c=>c.refs.filter(r=>r.side==="against"&&postOf(r.id)?.trust!=="no").length,infavour=c=>c.refs.filter(r=>r.side==="for"&&postOf(r.id)?.trust!=="no").length;
const cmpOrder=l=>[...l].sort((a,b)=>against(a)-against(b)||infavour(b)-infavour(a));
const cmpRows=(q,l)=>uniq([...l.flatMap(c=>c.refs.map(r=>r.id)),...(cs.more?.[q]||[])]).filter(postOf);
const SIDE={for:["Fits","+"],against:["Does not fit","−"],"":["No bearing","·"]};
function compareTab(){
 const g=cmpGroups();if(!g.length)return'<div class="zero"><h2>Nothing to compare yet.</h2><p>Add two or more claims that answer the same question. Then mark each piece of evidence against all of them.</p></div>';
 return g.map(([q,l0],i)=>{const l=cmpOrder(l0),rows=cmpRows(q,l);
  return`<section class="cmp"><h2 dir="auto">${q?esc(q):"Other claims"}</h2><div class="cmpw"><table><thead><tr><th>Evidence</th>${l.map((c,k)=>`<th><button data-act="claimEdit" data-id="${c.id}" dir="auto">${esc(c.text)}</button>${k===0&&against(c)<against(l[1])?"<small>Least against it</small>":""}</th>`).join("")}</tr></thead><tbody>${rows.map(id=>{const p=postOf(id),s=l.map(c=>cmpSide(c,id)),flat=s.every(x=>x===s[0]);return`<tr class="${flat||p.trust==="no"?"flat":""}"><td><button class="wrow" data-act="openPost" data-id="${id}"><b dir="auto">${esc(caseLabel(p))}</b>${trustTag(p,true)}</button>${p.trust==="no"?"<small>False, not counted</small>":flat&&rows.length?"<small>Does not tell them apart</small>":""}</td>${l.map((c,k)=>`<td><button class="cx cx-${s[k]||"no"}" data-act="cmpTurn" data-id="${c.id}" data-v="${id}" aria-label="${SIDE[s[k]][0]}" title="${SIDE[s[k]][0]}">${SIDE[s[k]][1]}</button></td>`).join("")}</tr>`}).join("")}</tbody><tfoot><tr><th>Against it</th>${l.map(c=>`<td>${against(c)}</td>`).join("")}</tr><tr><th>For it</th>${l.map(c=>`<td>${infavour(c)}</td>`).join("")}</tr></tfoot></table></div><button class="soft" data-act="cmpAdd" data-v="${i}">${icon("plus")}Add evidence</button></section>`}).join("")+'<p class="mute lo">Click a mark to change it. Evidence against counts most, because one good fact can rule an explanation out.</p>';
}
const comparePaper=no=>cmpGroups().filter(([q])=>q).map(([q,l0])=>{const l=cmpOrder(l0),rows=cmpRows("",l).filter(id=>no.get(id));return`<h3 dir="auto">${esc(q)}</h3><table class="cmpp"><thead><tr><th>Evidence</th>${l.map(c=>`<th dir="auto">${esc(c.text)}</th>`).join("")}</tr></thead><tbody>${rows.map(id=>`<tr><td dir="auto">${no.get(id)} ${esc(caseLabel(postOf(id)))}${has("staff")?` <b>${gradeOf(postOf(id))}</b>`:""}</td>${l.map(c=>`<td>${SIDE[cmpSide(c,id)][1]}</td>`).join("")}</tr>`).join("")}<tr><td><b>Against it</b></td>${l.map(c=>`<td><b>${against(c)}</b></td>`).join("")}</tr></tbody></table>`}).join("");
const treePaper=keep=>treeTop().map(w=>treeRows(w)).filter(l=>l.length>1).map(l=>`<table class="treep"><tbody>${l.filter(([x])=>keep(x)).map(([x,d])=>`<tr><td dir="auto" style="padding-inline-start:${d*22}px"><b>${esc(x.name)}</b></td><td dir="auto">${esc([x.field,x.bio].filter(Boolean).join(". "))}</td><td>${x.lat!=null?posText(x,5):""}</td><td>${gradeCell(x)}</td></tr>`).join("")}</tbody></table>`).join("");
const gradeCell=o=>`<b class="st st-${o.trust||"un"}">${has("staff")&&"source"in o?gradeOf(o)+" ":""}${TRUST[o.trust]||"Not checked"}</b>`;
Object.assign(ACT,{
 treeCanvas,cmpView:e=>{cs.cmp=!!e.dataset.v;drawCase()},
 cmpTurn(e){const id=+e.dataset.v,c=claimOf(e),s=cmpSide(c,id),next=s===""?"for":s==="for"?"against":"",l=(c.q||"");((cs.more??={})[l]??=[]).push(id);change(()=>{const x=db.claims.find(x=>x.id===c.id);x.refs=x.refs.filter(r=>r.id!==id);if(next)x.refs.push({id,side:next})})},
 cmpAdd(e){const q=cmpGroups()[+e.dataset.v][0];pickPost("Add evidence","",p=>{((cs.more??={})[q]??=[]).push(p);setTimeout(drawCase)})}
});
