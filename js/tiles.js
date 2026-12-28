// Street-level detail for the world map, read from PMTiles files with no internet.
// Files come from maps/ beside the app (see tools/get-maps.mjs) or are added by hand and kept in this browser.
// The data is OpenStreetMap, so its name is shown whenever any of it is on screen.
let packs=[],tver=0;const TCACHE=new Map,TBUSY=new Map,TNEED=7,EXT=4096;let tqueue=[],trunning=0;

// Added map files have their own database. They are public data, so the lock leaves them alone.
const mapDB=(mode,fn)=>new Promise((ok,no)=>{const r=indexedDB.open("canvasAtlasMaps",1);r.onupgradeneeded=()=>r.result.createObjectStore("files");r.onerror=()=>no(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction("files",mode),q=fn(t.objectStore("files"));t.oncomplete=()=>{d.close();ok(q?.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}}});

// PMTiles, version 3
const gunzip=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
const fromBlob=b=>(o,n)=>b.slice(o,o+n).arrayBuffer(),fromUrl=u=>async(o,n)=>{const r=await fetch(u,{headers:{Range:`bytes=${o}-${o+n-1}`}});if(r.status!==206)throw new Error("no range");return r.arrayBuffer()};
// Beside a page that was opened from a folder, a map lies in scripts of one megabyte each. Only the pieces that are looked at are read.
const fromPieces=dir=>{const S=1048576,got=new Map,one=i=>{let p=got.get(i);if(p){got.delete(i);got.set(i,p);return p}
 p=new Promise((ok,no)=>{const s=document.createElement("script");s.src=`${dir}/${i}.js`;s.onerror=()=>{got.delete(i);s.remove();no(new Error("Map piece"))};s.onload=()=>{const t=window.MAP_PIECE;window.MAP_PIECE=null;s.remove();const b=atob(t||""),u=new Uint8Array(b.length);for(let k=0;k<b.length;k++)u[k]=b.charCodeAt(k);ok(u)};document.head.append(s)});got.set(i,p);if(got.size>24)got.delete(got.keys().next().value);return p};
 return async(o,n)=>{const out=new Uint8Array(n);let k=0;while(k<n){const i=Math.floor((o+k)/S),u=await one(i),a=o+k-i*S,m=Math.min(n-k,u.length-a);if(m<=0)break;out.set(u.subarray(a,a+m),k);k+=m}return out.slice(0,k).buffer}};
async function openPack(read,info={}){
 const h=new DataView(await read(0,127)),n=o=>Number(h.getBigUint64(o,true));if(h.getUint32(0)!==0x504d5469||h.getUint8(7)!==3||h.getUint8(99)!==1)throw new Error("not a map");
 const c=h.getUint8(97),t=h.getUint8(98);if(c>2||t>2)throw new Error("packing");
 const p={...info,read,gzDir:c===2,gzTile:t===2,leaf:n(40),data:n(56),min:h.getUint8(100),max:h.getUint8(101),bbox:[102,106,110,114].map(o=>h.getInt32(o,true)/1e7),dirs:new Map};
 p.root=await directory(p,n(8),n(16));return p;
}
async function directory(p,off,len){
 let d=p.dirs.get(off);if(d)return d;let b=await p.read(off,len);b=p.gzDir?await gunzip(b):new Uint8Array(b);
 let i=0;const v=()=>{let r=0,m=1,c;do{c=b[i++];r+=(c&127)*m;m*=128}while(c&128);return r},n=v(),id=new Float64Array(n),run=new Uint32Array(n),size=new Uint32Array(n),at=new Float64Array(n);
 for(let k=0,l=0;k<n;k++)id[k]=l+=v();for(let k=0;k<n;k++)run[k]=v();for(let k=0;k<n;k++)size[k]=v();for(let k=0;k<n;k++){const x=v();at[k]=x?x-1:at[k-1]+size[k-1]}
 d={id,run,size,at};p.dirs.set(off,d);if(p.dirs.size>80)p.dirs.delete(p.dirs.keys().next().value);return d;
}
function tileId(z,x,y){let a=(4**z-1)/3;for(let s=2**(z-1);s>=1;s/=2){const rx=x&s?1:0,ry=y&s?1:0;a+=s*s*((3*rx)^ry);if(!ry){if(rx){x=s-1-(x&(s-1));y=s-1-(y&(s-1))}else{x&=s-1;y&=s-1}[x,y]=[y,x]}else{x&=s-1;y&=s-1}}return a}
async function readTile(p,z,x,y){
 const want=tileId(z,x,y);let d=p.root;
 for(let level=0;level<4;level++){
  let a=0,b=d.id.length-1;while(a<=b){const m=(a+b)>>1;d.id[m]<=want?a=m+1:b=m-1}if(b<0)return null;
  if(!d.run[b]){d=await directory(p,p.leaf+d.at[b],d.size[b]);continue}
  if(want>=d.id[b]+d.run[b])return null;const r=await p.read(p.data+d.at[b],d.size[b]);return p.gzTile?gunzip(r):new Uint8Array(r);
 }return null;
}

// Vector tile to ready-made shapes, one for each way of drawing
const LAND={park:"green",grass:"green",garden:"green",pitch:"green",playground:"green",golf_course:"green",recreation_ground:"green",village_green:"green",meadow:"green",cemetery:"green",zoo:"green",nature_reserve:"green",protected_area:"green",national_park:"green",allotments:"green",farmland:"farm",orchard:"farm",grassland:"green",forest:"wood",wood:"wood",scrub:"wood",wetland:"wood",beach:"sand",sand:"sand",desert:"sand",barren:"sand",hospital:"civic",school:"civic",university:"civic",college:"civic",kindergarten:"civic",military:"works",naval_base:"works",airfield:"works",industrial:"works",railway:"works",aerodrome:"works",commercial:"works",pedestrian:"civic",glacier:"ice",runway:"run",taxiway:"run"};
const ROAD={trunk:"r1",motorway:"r1",primary:"r2",secondary:"r3",tertiary:"r3",residential:"r4",unclassified:"r4",living_street:"r4",service:"r5",track:"r5",pedestrian:"r5"};
const POI={hospital:9,university:9,college:7,airport:10,aerodrome:10,station:9,train_station:9,ferry_terminal:7,stadium:8,museum:8,zoo:8,park:7,embassy:6,police:6,fire_station:5,townhall:7,library:6,school:5,mosque:6,place_of_worship:6,temple:6,church:6,marketplace:7,mall:8,supermarket:5,hotel:5,bank:4,bus_station:7,fuel:4,clinic:5,pharmacy:3,restaurant:3,cafe:3,post_office:5,cinema:6,attraction:7,monument:7,memorial:5,factory:6,industrial:6,military:7,peak:6};
const TINT={hospital:"#d6453d",clinic:"#d6453d",pharmacy:"#d6453d",doctors:"#d6453d",dentist:"#d6453d",restaurant:"#d9772b",cafe:"#d9772b",fast_food:"#d9772b",tea:"#d9772b",bakery:"#d9772b",school:"#7a63c9",university:"#7a63c9",college:"#7a63c9",kindergarten:"#7a63c9",library:"#7a63c9",park:"#3d8f4e",garden:"#3d8f4e",zoo:"#3d8f4e",stadium:"#3d8f4e",playground:"#3d8f4e",station:"#2f74c0",train_station:"#2f74c0",bus_stop:"#2f74c0",bus_station:"#2f74c0",ferry_terminal:"#2f74c0",airport:"#2f74c0",aerodrome:"#2f74c0",fuel:"#2f74c0"};
function parseTile(b,z){
 const V=new DataView(b.buffer,b.byteOffset,b.byteLength),TD=new TextDecoder,out={paths:{},places:[],pois:[],names:[],waters:[],nums:[]};let i=0;
 const v=()=>{let r=0,m=1,c;do{c=b[i++];r+=(c&127)*m;m*=128}while(c&128);return r},skip=w=>{if(w===0)v();else if(w===2){const n=v();i+=n}else i+=w===5?4:8};
 // Several small shapes draw much faster than one very large one.
 const count={},path=(k,n)=>{const l=out.paths[k]||=[];if(!l.length||count[k]>700){l.push(new Path2D);count[k]=0}count[k]+=n;return l.at(-1)};
 while(i<b.length){
  const t=v();if(t!==26){skip(t&7);continue}const end=v()+i,feats=[],keys=[],vals=[];let name="",ext=4096;
  while(i<end){const t=v(),f=t>>3;
   if(f===1||f===3){const n=v(),s=TD.decode(b.subarray(i,i+n));i+=n;f===1?name=s:keys.push(s)}
   else if(f===2){const n=v();feats.push([i,i+n]);i+=n}
   else if(f===4){const e=v()+i;let x=null;while(i<e){const t=v(),k=t>>3;if(k===1){const n=v();x=TD.decode(b.subarray(i,i+n));i+=n}else if(k===2){x=V.getFloat32(i,true);i+=4}else if(k===3){x=V.getFloat64(i,true);i+=8}else{const n=v();x=k===6?(n%2?-(n+1)/2:n/2):k===7?!!n:n}}vals.push(x)}
   else if(f===5)ext=v();else skip(t&7)}
  if(!/^(water|earth|landuse|landcover|buildings|roads|boundaries|places|pois)$/.test(name))continue;const sc=EXT/ext;
  for(const[a,e]of feats){
   i=a;let type=0,ga=0,ge=0;const o={};while(i<e){const t=v(),f=t>>3;if(f===2){const n=v()+i;while(i<n){const k=keys[v()];o[k]=vals[v()]}}else if(f===3)type=v();else if(f===4){const n=v();ga=i;i+=n;ge=i}else skip(t&7)}
   const kind=o.kind,sub=o.kind_detail,lab=()=>({name:o["pgf:name"]||o.name||"",en:o["name:en"]||(!o.script&&o.name)||"",bn:o["name:bn"]||(o.script==="Bengali"?o.name:"")||"",min:o.min_zoom||0});
   if(type===1){
    if(!o.name&&kind!=="address")continue;i=ga;v();const n=v(),m=v(),x=(n%2?-(n+1)/2:n/2)*sc,y=(m%2?-(m+1)/2:m/2)*sc;if(x<0||y<0||x>=EXT||y>=EXT)continue;
    if(name==="places"){if(kind!=="country")out.places.push({...lab(),x,y,kind,sub,rank:o.population_rank||0,cap:o.capital==="yes"})}
    else if(name==="pois"){const l=lab();if(fold(l.name).replace(/\W/g,"")!==String(kind).replace(/\W/g,"")||!l.en)out.pois.push({...l,x,y,kind,p:POI[kind]||(kind==="bus_stop"?1:2)})}
    else if(name==="water")out.waters.push({...lab(),x,y});else if(kind==="address"&&o.addr_housenumber)out.nums.push({x,y,name:String(o.addr_housenumber)});continue}
   let k="";
   if(name==="water")k=type===3?"water":/river|canal/.test(kind)?"river":"stream";else if(name==="earth")k=type===3?"earth":"";else if(name==="landuse"||name==="landcover")k=type===3?LAND[kind]||"":"";else if(name==="buildings")k=type===3?"house":"";
   else if(name==="boundaries")k=kind==="country"?"b1":kind==="region"?"b2":"";
   else if(name==="roads")k=kind==="rail"?"rail":kind==="ferry"?"ferry":kind==="path"?"r6":kind==="aeroway"?"run1":kind==="highway"?"r1":(ROAD[String(sub).replace("_link","")]||(kind==="major_road"?"r3":"r4"));
   if(!k)continue;const P=path(k,(ge-ga)/2),named=name==="roads"&&o.name&&/^r[1-5]$/.test(k);i=ga;let x=0,y=0,line=null,sx=0,sy=0;const near=z<14?z<11?9:6:0;
   while(i<ge){const c=v(),n=c>>3;c:switch(c&7){case 1:case 2:for(let j=0;j<n;j++){const p=v(),q=v();x+=(p%2?-(p+1)/2:p/2)*sc;y+=(q%2?-(q+1)/2:q/2)*sc;if((c&7)===1){P.moveTo(sx=x,sy=y);if(named){if(line)street(out,line,lab(),k);line=[]}}else if(j===n-1||Math.abs(x-sx)+Math.abs(y-sy)>=near)P.lineTo(sx=x,sy=y);line?.push(x,y)}break;case 7:P.closePath()}}
   if(line)street(out,line,lab(),k);
  }i=end}
 return out;
}
// The longest nearly straight stretch of a street is where its name reads best.
function street(out,l,o,k){
 let best=0,ba=0,bb=0,a=0,len=0,dir=null;const n=l.length/2;
 for(let j=1;j<n;j++){const dx=l[2*j]-l[2*j-2],dy=l[2*j+1]-l[2*j-1],d=Math.hypot(dx,dy);if(!d)continue;const t=Math.atan2(dy,dx),turn=dir===null?0:Math.abs(Math.atan2(Math.sin(t-dir),Math.cos(t-dir)));if(turn>.3){a=j-1;len=0;dir=t}else dir??=t;len+=d;if(len>best){best=len;ba=a;bb=j}}
 if(best<120)return;const x1=l[2*ba],y1=l[2*ba+1],x2=l[2*bb],y2=l[2*bb+1],x=(x1+x2)/2,y=(y1+y2)/2;if(x<0||y<0||x>EXT||y>EXT)return;let r=Math.atan2(y2-y1,x2-x1);if(r>Math.PI/2)r-=Math.PI;if(r<-Math.PI/2)r+=Math.PI;
 out.names.push({...o,x,y,r,len:best,k});
}

// Which tiles are needed, best file first. A gap in one file is filled by the next.
const tileZoom=()=>Math.max(5,Math.min(15,Math.floor(wv.z-.45))),lonTile=(l,n)=>(l+180)/360*n,latTile=(l,n)=>my(l)/W*n;
const covers1=(p,z,x,y)=>{const n=2**z;return x+1>lonTile(p.bbox[0],n)&&x<lonTile(p.bbox[2],n)&&y+1>latTile(p.bbox[3],n)&&y<latTile(p.bbox[1],n)};
// Gives {z,x,y,t}, or nothing when no file has this place. A city file is not used for views much wider than the city.
function findTile(z,x,y){
 let missing=false;
 for(const p of packs){if(!covers1(p,z,x,y))continue;let q=Math.min(z,p.max);if(q<p.min||z-q>3&&q<13||360/2**q>1.600*(p.bbox[2]-p.bbox[0]))continue;const f=2**(z-q),X=Math.floor(x/f),Y=Math.floor(y/f),k=p.id+"/"+q+"/"+X+"/"+Y,t=TCACHE.get(k);
  if(t===undefined){want({k,p,z:q,x:X,y:Y});missing=true;break}
  if(t===null)continue;TCACHE.delete(k);TCACHE.set(k,t);return{k,z:q,x:X,y:Y,t}}
 // While it loads, a wider tile that is already here stands in.
 if(missing)for(let u=1;u<6&&z-u>=TNEED-2;u++){const f=2**u,X=Math.floor(x/f),Y=Math.floor(y/f);for(const p of packs){const k=p.id+"/"+(z-u)+"/"+X+"/"+Y,t=TCACHE.get(k);if(t)return{k,z:z-u,x:X,y:Y,t}}}
 return null;
}
function want(j){if(!TBUSY.has(j.k)&&!tqueue.some(q=>q.k===j.k))tqueue.push(j)}
function pump(){
 while(trunning<6&&tqueue.length){const j=tqueue.shift();if(TCACHE.has(j.k)||TBUSY.has(j.k))continue;trunning++;TBUSY.set(j.k,1);
  readTile(j.p,j.z,j.x,j.y).then(b=>new Promise(r=>setTimeout(()=>r(b?parseTile(b,j.z):null)))).catch(()=>{setTimeout(()=>{if(TCACHE.get(j.k)===null){TCACHE.delete(j.k);tilesChanged()}},8000);return null}).then(t=>{TCACHE.set(j.k,t);while(TCACHE.size>170)TCACHE.delete(TCACHE.keys().next().value);TBUSY.delete(j.k);trunning--;clearTimeout(pump.t);pump.t=setTimeout(tilesChanged,TBUSY.size||tqueue.length?90:0);pump()})}
}
function tilesChanged(){tver++;if(wbase)wbase.stale=true;drawWorld()}
// Tiles for a view, grouped so that each one is drawn once.
function tilesFor(cx,cy,w,h,k){
 if(!packs.length||wv.z<TNEED)return null;const z=tileZoom(),n=2**z,s=W/n,m=new Map;let all=true;tqueue=[];
 const x0=Math.floor((cx-w/2/k)/s),x1=Math.floor((cx+w/2/k)/s),y0=Math.max(0,Math.floor((cy-h/2/k)/s)),y1=Math.min(n-1,Math.floor((cy+h/2/k)/s)),l=[];
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)l.push([x,y,Math.hypot((x+.5)*s-cx,(y+.5)*s-cy)]);l.sort((a,b)=>a[2]-b[2]);
 for(const[x,y]of l){const f=findTile(z,((x%n)+n)%n,y);if(!f){all=false;continue}const o=Math.floor(x/n),key=f.k+"@"+o;let g=m.get(key);if(!g)m.set(key,g={...f,o,cells:[]});g.cells.push([x*s,y*s,s])}
 pump();return m.size?{list:[...m.values()],all}:null;
}
const TINK={light:{sea:"#cfe1e6",earth:"#fafaf7",green:"#dfeeda",farm:"#f2f4e6",wood:"#cfe4cb",sand:"#f4edd8",civic:"#f4ede6",works:"#efeff2",ice:"#f2f8fa",run:"#dddfe4",house:"#e9e5de",houseEdge:"#d6d1c7",c1:"#dd9457",r1:"#ffc48c",c2:"#e2b98c",r2:"#ffe0bd",c3:"#dcd3c4",r3:"#fff2dd",c4:"#d9d6cf",r4:"#ffffff",r6:"#c4bdb0",rail:"#a9abb0",b1:"#8e8a96",b2:"#bdb8c4",water:"#4f8393",road:"#6b6256",poi:"#5b5b57"},dark:{sea:"#0b1a21",earth:"#18181c",green:"#17251c",farm:"#1b1f1a",wood:"#152a1d",sand:"#28251b",civic:"#242027",works:"#1f1f27",ice:"#20282c",run:"#33343d",house:"#27272e",houseEdge:"#383842",c1:"#3d2614",r1:"#a56a3c",c2:"#2d2118",r2:"#74553b",c3:"#1a1718",r3:"#51453c",c4:"#131316",r4:"#3a3a43",r6:"#4a4a55",rail:"#5e5f69",b1:"#85818f",b2:"#54505e",water:"#6ba3b5",road:"#b5aa9d",poi:"#b4b4bb"}};
const along=(z,l)=>{if(z<=l[0][0])return l[0][1];for(let i=1;i<l.length;i++)if(z<=l[i][0]){const[a,b]=l[i-1],[c,d]=l[i];return b*(d/b)**((z-a)/(c-a))}return l.at(-1)[1]};
const WIDE={r1:[[7,1.1],[10,2.4],[13,5.5],[16,15],[18.5,42]],r2:[[8,.8],[11,1.900],[14,5.500],[16,12],[18.5,36]],r3:[[9,.5],[12,1.700],[14,3.800],[16,9.500],[18.5,30]],r4:[[12,.5],[14,1.900],[16,6.500],[18.5,24]],r5:[[13,.4],[15,1.500],[16,3],[18.5,12]],r6:[[14,.6],[16,1.300],[18.5,3]]};
function drawTiles(g,T,X,Y,k,d,fast){
 const C=TINK[isDark()?"dark":"light"],z=wv.z;
 for(const q of T.list){
  const s=W/2**q.z,u=s/EXT,ox=q.o*W+q.x*s-X,oy=q.y*s-Y,P=q.t.paths,px=n=>n/(u*k);
  g.save();g.setTransform(d,0,0,d,0,0);g.beginPath();for(const[a,b,c]of q.cells)g.rect((a-X)*k-.4,(b-Y)*k-.4,c*k+.8,c*k+.8);g.clip();g.setTransform(u*k*d,0,0,u*k*d,ox*k*d,oy*k*d);
  g.fillStyle=C.sea;g.fillRect(-9,-9,EXT+18,EXT+18);const fill=(n,c=C[n])=>{if(P[n]){g.fillStyle=c;for(const p of P[n])g.fill(p)}},line=(n,c,w,dash)=>{if(P[n]){g.strokeStyle=c;g.lineWidth=px(w);if(w<3.500){g.lineCap="butt";g.lineJoin="bevel"}else if(!dash)g.lineCap=g.lineJoin="round";g.setLineDash(dash?dash.map(px):[]);for(const p of P[n])g.stroke(p)}};
  fill("earth");for(const n of["farm","sand","green","wood","civic","works","ice","run"])fill(n);fill("water",C.sea);g.lineCap=g.lineJoin="round";line("river",C.sea,along(z,[[8,1],[12,2.200],[16,7]]));if(z>12)line("stream",C.sea,along(z,[[12,.7],[16,2.500]]));
  if(z>13.4&&!fast){fill("house");if(z>15.3)line("house",C.houseEdge,.8)}
  g.lineCap="round";if(z>10)line("run1",C.run,along(z,[[10,1.500],[14,8],[17,40]]));
  if(z>14.2&&!fast)line("r6",C.r6,along(z,WIDE.r6),[3.500,3]);
  const from={r1:0,r2:7.5,r3:9.5,r4:12,r5:13.6},r=["r5","r4","r3","r2","r1"].filter(n=>P[n]&&z>=from[n]&&(!fast||n<"r4"));
  for(const n of r){const w=along(z,WIDE[n]);if(w>1.400)line(n,C[{r5:"c4"}[n]||"c"+n[1]],w+(w>5?2:1.300))}
  for(const n of r){const w=along(z,WIDE[n]);line(n,w>1.400||n<"r3"?C[n==="r5"?"r4":n]:C["c"+(n==="r5"?4:n[1])],w)}
  if(z>8.5){line("rail",C.rail,along(z,[[9,.8],[14,1.700],[18,4]]));if(z>13)line("rail",C.earth,along(z,[[13,.6],[18,2.400]]),[6,6])}
  g.lineCap="butt";line("b2",C.b2,1,[4,3]);line("b1",C.b1,z<10?1.400:2,[7,3,2,3]);g.setLineDash([]);g.restore();
 }
}
// Names from the tiles on screen, most important first. Kept until the tiles change.
function tileNames(T){
 const key=T.list.map(q=>q.k).join()+wbn+Math.floor(wv.z*2);if(tileNames.key===key)return tileNames.v;const v={places:[],pois:[],streets:[],waters:[],nums:[]},z=wv.z,seen=new Set;
 for(const q of T.list){const s=W/2**q.z,u=s/EXT,at=o=>({x:q.x*s+o.x*u,y:q.y*s+o.y*u}),nm=o=>(wbn?o.bn||o.en:o.en)||o.name;
  const ins=p=>q.cells.some(([a,b,c])=>p.x>=a-q.o*W&&p.x<a-q.o*W+c&&p.y>=b&&p.y<b+c);
  const add=(l,o,x)=>{const p=at(o);if(!ins(p))return;const k=nm(o)+Math.round(p.x*2**z/900)+","+Math.round(p.y*2**z/900);if(seen.has(k))return;seen.add(k);l.push({...x,...p,text:nm(o)})};
  for(const o of q.t.places)if(o.min<=z+.7&&!(o.sub==="city"&&z>14.5)&&!(o.sub==="state"&&z>9))add(v.places,o,{big:o.sub==="city"||o.cap,town:o.sub==="town",area:o.kind!=="locality",rank:o.rank+(o.cap?20:0)+(o.sub==="city"?6:o.sub==="town"?3:0)});
  if(z>=13)for(const o of q.t.pois){const m=o.p>=9?13:o.p>=7?14:o.p>=5?15:o.p>=3?15.700:16.300;if(z>=m)add(v.pois,o,{p:o.p,c:TINT[o.kind]})}
  if(z>=11)for(const o of q.t.names)if(z>={r1:11,r2:12,r3:13.500,r4:15,r5:16}[o.k])add(v.streets,o,{r:o.r,len:o.len*u,k:o.k});
  if(z>=9)for(const o of q.t.waters)if(o.min<=z+1)add(v.waters,o,{});if(z>=17.3)for(const o of q.t.nums)add(v.nums,o,{})}
 v.places.sort((a,b)=>b.rank-a.rank);v.pois.sort((a,b)=>b.p-a.p);v.streets.sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:b.len-a.len);tileNames.key=key;return tileNames.v=v;
}

// Finding and adding map files
let packN=0;const addPack=p=>{p.id=++packN;packs.push(p);packs.sort((a,b)=>b.max-a.max||(a.bbox[2]-a.bbox[0])*(a.bbox[3]-a.bbox[1])-(b.bbox[2]-b.bbox[0])*(b.bbox[3]-b.bbox[1]));return p};
async function findPacks(){
 if(findPacks.done)return;findPacks.done=true;
 try{for(const k of await mapDB("readonly",o=>o.getAllKeys())){const b=await mapDB("readonly",o=>o.get(k));await openPack(fromBlob(b),{name:k,own:k,size:b.size}).then(addPack,()=>{})}}catch(e){}
 // Without a list, as on the public copy, the small overview map is still used.
 if(/^https?:$/.test(location.protocol))try{const r=await fetch("maps/index.json",{cache:"no-cache"}).catch(()=>null);for(const m of r?.ok?await r.json():[{name:"Main roads and towns",file:"overview.pmtiles"}])if(/^[\w.-]+\.pmtiles$/.test(m.file))await openPack(fromUrl("maps/"+m.file),{name:m.name,size:m.size}).then(addPack,()=>{})}catch(e){}
 // Opened from a folder, a page may not read files beside it, but it may run them. The offline zip has the small map in that form.
 else await new Promise(done=>{const s=document.createElement("script");s.src="maps/overview.js";s.onerror=done;s.onload=async()=>{try{const b=dataBlob("data:application/octet-stream;base64,"+OVERVIEW_MAP);window.OVERVIEW_MAP=null;await openPack(fromBlob(b),{name:"Main roads and towns",size:b.size}).then(addPack)}catch(e){console.warn("Overview map",e)}s.remove();done()};document.head.append(s)}).then(()=>new Promise(done=>{const s=document.createElement("script");s.src="maps/list.js";s.onerror=done;s.onload=async()=>{for(const m of window.MAP_LIST||[])try{await openPack(fromPieces("maps/"+m.dir),{name:m.name,size:m.size}).then(addPack)}catch(e){console.warn("Map",e)}s.remove();done()};document.head.append(s)}));
 if(packs.length)tilesChanged();if(page==="world"&&wd)wside();
}
const mapSize=n=>n>=1e9?(n/1e9).toFixed(1)+" GB":Math.max(1,Math.round(n/1e6))+" MB";
function mapsForm(){
 openDialog(`<h2>Detailed maps</h2>${packs.length?`<div class="mapl">${packs.map(p=>`<div><span><b>${esc(p.name)}</b><small>${p.max>=14?"Streets and buildings":p.max>=11?"Roads and towns":"Main roads"}${p.size?", "+mapSize(p.size):""}</small></span>${p.own?`<button type="button" class="ghost sq" data-unmap="${p.id}" aria-label="Remove ${esc(p.name)}">${icon("close")}</button>`:""}</div>`).join("")}</div>`:"<p>No detailed map is here yet. The whole world still shows countries, cities and main roads.</p>"}
 <p>Add map files that end in .pmtiles. They stay in this browser and need no internet. The file tools/get-maps.mjs in the project downloads them.</p><p class="mst" role="status"></p><footer><button type="button" class="soft" data-close>Close</button><button type="button" class="solid addm">Add map files</button></footer>`,()=>{});
 const say=t=>{const e=dlg.querySelector(".mst");if(e)e.textContent=t};
 dlg.querySelector(".mapl")?.addEventListener("click",async e=>{const b=e.target.closest("[data-unmap]");if(!b)return;const p=packs.find(p=>p.id===+b.dataset.unmap);packs=packs.filter(q=>q!==p);await mapDB("readwrite",o=>o.delete(p.own)).catch(()=>{});tilesChanged();mapsForm()});
 dlg.querySelector(".addm").onclick=()=>{const f=document.createElement("input");f.type="file";f.multiple=true;f.accept=".pmtiles";f.onchange=async()=>{let n=0,temp=false;
  for(const x of f.files){say(`Adding ${x.name}…`);let p;try{p=await openPack(fromBlob(x),{name:x.name.replace(/\.pmtiles$/i,""),size:x.size})}catch(e){toast(`${x.name} is not a map file this app can read`);continue}
   packs=packs.filter(q=>q.own!==p.name);try{await mapDB("readwrite",o=>o.put(x,p.name));p.own=p.name}catch(e){temp=true}addPack(p);n++}
  tilesChanged();if(dlg.open)mapsForm();wside();if(n)toast(temp?"Added until you close this page. The browser has no room to keep it.":`${plural(n,"map")} added`)};f.click()};
}
const inTiles=(T,o)=>T.list.some(q=>q.cells.some(([a,b,c])=>o.x>=a-q.o*W&&o.x<a-q.o*W+c&&o.y>=b&&o.y<b+c));
// Writes the names that fit: towns first, then main streets, landmarks, side streets and house numbers.
function detailNames(g,T,c){
 const{at,on,free,used,text,wide,F,I,areas,k}=c,C=TINK[isDark()?"dark":"light"],v=tileNames(T),z=wv.z,near=new Map;
 for(const o of v.places){const q=at(o);if(!on(q)||areas.has(o.text))continue;o.area?text(o.text,q[0],q[1],F(500,z>13?12.500:11.500),I.mute):text(o.text,q[0],q[1],F(o.big?600:500,o.big?15:o.town?13:12),o.big||o.town?I.text:I.mute)}
 const streets=l=>{for(const o of l){const q=at(o);if(!on(q))continue;const f=F(500,o.k<"r3"?11.500:11),m=wide(o.text,f);if(m>o.len*k*1.050)continue;if((near.get(o.text)||[]).some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<320))continue;
  const cs=Math.cos(o.r),sn=Math.sin(o.r),n=Math.max(1,Math.ceil(m/26)),bs=[];for(let i=0;i<n;i++){const t=((i+.5)/n-.5)*m,h=8+Math.abs(sn)*3,e=m/n/2*Math.abs(cs)+7*Math.abs(sn)+1;bs.push([q[0]+t*cs-e,q[1]+t*sn-h,q[0]+t*cs+e,q[1]+t*sn+h])}
  if(!bs.every(b=>free(...b)))continue;used.push(...bs);near.set(o.text,[...(near.get(o.text)||[]),q]);g.save();g.translate(q[0],q[1]);g.rotate(o.r);g.font=f;g.textAlign="left";g.lineWidth=3;g.strokeStyle=I.halo;g.strokeText(o.text,-m/2,4);g.fillStyle=C.road;g.fillText(o.text,-m/2,4);g.restore()}};
 streets(v.streets.filter(o=>o.k<"r4"));
 for(const o of v.waters){const q=at(o);if(on(q))text(o.text,q[0],q[1],"italic "+F(500,12),C.water)}
 for(const o of v.pois){const q=at(o);if(!on(q)||!free(q[0]-6,q[1]-6,q[0]+6,q[1]+6))continue;if(text(o.text,q[0]+8,q[1]+4,F(500,o.p>6?12:11),C.poi,"left")){g.beginPath();g.arc(q[0],q[1],3.500,0,7);g.fillStyle=o.c||I.mute;g.fill();g.lineWidth=1.500;g.strokeStyle=I.halo;g.stroke();used.push([q[0]-6,q[1]-6,q[0]+6,q[1]+6])}}
 streets(v.streets.filter(o=>o.k>="r4"));for(const o of v.nums){const q=at(o);if(on(q))text(o.name||o.text,q[0],q[1]+3,F(400,10),I.mute)}
}
