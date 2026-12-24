// Example projects. Their data is in js/demos.js.
// The larger examples are only loaded when someone asks for them.
let demoJob=null;const getDemos=()=>typeof DEMOS!=="undefined"&&!demoJob?Promise.resolve():demoJob||=loadScript("js/demos.js").then(()=>Promise.all(["js/demo-midway.js","js/demo-storm.js"].map(loadScript))).catch(e=>{demoJob=null;throw e});
async function openDemo(k){
 toast("Building the example…");const x=DEMOS.find(d=>d.id===k);
 if(x.page==="research"){const r=cleanResearch(await x.make());if(net)return toast("Examples are not added to the college server");change(()=>{db.research={...db.research,topics:[...db.research.topics,...r.topics],works:[...db.research.works,...r.works]}});rs.topic=0;rs.mode="browse";go("research");return toast("Example added",["Undo",undo])}
 const d=normalize(await x.make());for(const f of x.page==="library"?USES[x.use].on:["case",...(x.needs||[])])if(!has(f))setFeature(f,true);
 await newCase(d);if(x.tab)cs.tab=x.tab;go(x.page||"case");cs.pf=cs.pq=cs.pt=cs.grp=cs.q=cs.kind=cs.sure=cs.who="";range=0;render();toast(x.made?"This is a made-up example. Delete it any time from All cases.":"This is real information. Delete it any time from All cases.");
}
async function examples(){
 try{await getDemos()}catch(e){return toast("The examples could not be opened")}
 const mine=setup?.use,l=[...DEMOS].sort((a,b)=>(b.use===mine)-(a.use===mine));
 openDialog(`<h2>Example projects</h2><p>Real events with real pictures, film and sound. Each opens on its own and changes nothing of yours.</p><div class="alist demos">${l.map(d=>`<button type="button" class="demo" data-demo="${d.id}"><i>${icon(USES[d.use].i)}</i><em>${USES[d.use].n}</em><b dir="auto">${Array.isArray(d.n)?tx(...d.n):d.n}</b><small dir="auto">${Array.isArray(d.d)?tx(...d.d):d.d}</small></button>`).join("")}</div><footer><button type="button" class="soft" data-close>Close</button></footer>`,()=>{},"demos-dlg");
 dlg.querySelector(".demos").onclick=e=>{const b=e.target.closest("[data-demo]");if(b){dlg.close();openDemo(b.dataset.demo).catch(x=>{console.warn(x);toast("The example could not be opened")})}};
}
Object.assign(ACT,{example:examples,bringForm,resumeFold:()=>foldState==="ask"?resumeFold():syncFolder(true).then(()=>toast(foldState==="on"?"Backup is up to date":"The folder could not be written"))});
