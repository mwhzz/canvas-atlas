// Makes js/world-data.js and js/world-lines.js from Natural Earth 1:10m GeoJSON (public domain, naturalearthdata.com).
// Only needed to update the map. In an empty folder: npm i topojson-server topojson-simplify topojson-client
// then: node build-world.mjs <folder with the ne_10m_*.json files> <js folder>
import fs from "node:fs";import{topology}from"topojson-server";import{presimplify,simplify}from"topojson-simplify";import{mergeArcs}from"topojson-client";
const[,,IN,OUT]=process.argv,read=f=>JSON.parse(fs.readFileSync(`${IN}/ne_10m_${f}.json`,"utf8")).features,Q=1e4/3;// About 33 m a step
const low=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k.toLowerCase(),v])),r2=n=>Math.round(n*100)/100,bn=(p,n)=>p.name_bn&&p.name_bn!==n?p.name_bn:"";
const iso=p=>/^[A-Z]{2}$/.test(p.iso_a2_eh)?p.iso_a2_eh:/^[A-Z]{2}$/.test(p.iso_a2)?p.iso_a2:"";
const C=read("admin_0_countries").map(f=>low(f.properties)),at=new Map(C.map((p,i)=>[p.adm0_a3,i]));
const states=read("admin_1_states_provinces").filter(f=>f.geometry).map(f=>{const p=low(f.properties);return{type:"Feature",geometry:f.geometry,properties:{c:at.get(p.adm0_a3)??-1,p}}}).filter(f=>f.properties.c>=0);
let t=topology({s:{type:"FeatureCollection",features:states}},2e5);t=simplify(presimplify(t),6e-5);
// Which countries and states touch each arc.
const uses=new Map(),walk=(a,f)=>typeof a==="number"?f(a<0?~a:a):a.forEach(x=>walk(x,f));t.objects.s.geometries.forEach((g,i)=>g.arcs&&walk(g.arcs,a=>{(uses.get(a)||uses.set(a,new Set).get(a)).add(i)}));
const G=t.objects.s.geometries,inner=C.map(()=>[]);uses.forEach((s,a)=>{const l=[...s];if(l.length===2&&G[l[0]].properties.c===G[l[1]].properties.c)inner[G[l[0]].properties.c].push(a)});
const q=([x,y])=>[Math.round(x*Q),Math.round(y*Q)],pack=l=>{let px=0,py=0;const o=[];l.map(q).forEach(([x,y],i)=>{if(i&&x===px&&y===py&&i<l.length-1)return;o.push(x-px,y-py);px=x;py=y});return o};
const{scale:k,translate:m}=t.transform||{scale:[1,1],translate:[0,0]};const arcs=t.arcs.map(a=>{if(!t.transform)return pack(a);let x=0,y=0;return pack(a.map(p=>[(x+=p[0])*k[0]+m[0],(y+=p[1])*k[1]+m[1]]))});
const countries=C.map((p,i)=>{const l=G.filter(g=>g.properties.c===i&&g.arcs),g=l.length?mergeArcs(t,l):{arcs:[]};return[iso(p),p.name_long||p.name,bn(p,p.name),r2(p.label_x),r2(p.label_y),r2(p.min_label),g.arcs.flat(),inner[i]]});
const S1=states.map(({properties:{c,p}})=>[p.name_en||p.name||"",bn(p,p.name),r2(p.longitude),r2(p.latitude),r2(p.min_label),c]).filter(s=>s[0]&&s[4]<11);
const cities=read("populated_places").map(f=>{const p=low(f.properties);return[p.name_en||p.name,bn(p,p.name),Math.round(p.longitude*1e3)/1e3,Math.round(p.latitude*1e3)/1e3,r2(p.min_zoom),at.get(p.adm0_a3)??-1,Math.max(0,p.pop_max),/Admin-0 capital/.test(p.featurecla)?1:0]}).sort((a,b)=>a[4]-b[4]||b[6]-a[6]);
// Lines and lakes, with points closer than the tolerance to a straight line removed.
function thin(l,e){const keep=new Uint8Array(l.length);keep[0]=keep[l.length-1]=1;const st=[[0,l.length-1]];while(st.length){const[a,b]=st.pop();let m=0,k=-1;const[x1,y1]=l[a],[x2,y2]=l[b],dx=x2-x1,dy=y2-y1,L=dx*dx+dy*dy;for(let i=a+1;i<b;i++){const[x,y]=l[i],t=L?Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/L)):0,d=Math.hypot(x-x1-t*dx,y-y1-t*dy);if(d>m){m=d;k=i}}if(m>e&&k>0){keep[k]=1;st.push([a,k],[k,b])}}return l.filter((_,i)=>keep[i])}
const lines=g=>g.type==="LineString"?[g.coordinates]:g.type==="MultiLineString"?g.coordinates:g.type==="Polygon"?g.coordinates:g.coordinates.flat();
const thick=(f,e,z)=>read(f).filter(x=>x.geometry).flatMap(x=>{const p=low(x.properties),l=lines(x.geometry).map(l=>thin(l,e)).filter(l=>l.length>1).map(pack);return l.length?[[z(p),...l]]:[]});
const roads=thick("roads",.006,p=>/Ferry/i.test(p.featurecla+p.type)?99:Math.max(3,p.min_zoom)).filter(x=>x[0]<99);
const rivers=thick("rivers_lake_centerlines",.006,p=>p.min_zoom),lakes=thick("lakes",.005,p=>p.min_zoom);
const save=(f,v,d)=>{fs.writeFileSync(`${OUT}/${f}`,`// Made by tools/build-world.mjs from Natural Earth, which is in the public domain.\nconst ${v}=${JSON.stringify(d)};\n`);console.log(f,(fs.statSync(`${OUT}/${f}`).size/1e6).toFixed(2)+" MB")};
save("world-data.js","WORLD_DATA",{q:Q,arcs,countries,states:S1,cities,lakes,rivers});save("world-lines.js","WORLD_LINES",{roads});
console.log(arcs.length,"arcs",arcs.reduce((a,x)=>a+x.length/2,0),"points",cities.length,"cities",S1.length,"states",roads.length,"roads",countries.filter(c=>!c[6].length).map(c=>c[1]).join());
