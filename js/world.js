// World map. The map data is part of the app, so it works with no internet at all.
// Positions are kept in "world units": Mercator, 0 to W across, with north at the top.
const W=4096,DEG=Math.PI/180,ZMIN=1;
const mx=lon=>(lon+180)/360*W,my=lat=>{const s=Math.sin(Math.max(-85,Math.min(85,lat))*DEG);return(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*W};
const lonOf=x=>((x/W*360)%360+360)%360-180,latOf=y=>Math.atan(Math.sinh(Math.PI*(1-2*y/W)))/DEG;
// The last view of each case, and the case on screen now.
let wviews={},wcase=null;
let wd=null,wlines=null,wv={x:mx(88),y:my(22),z:2.6},wq="",wsel=null,wput=null,wbn=lang==="bn",whits=[],wraf=0;
try{const v=JSON.parse(localStorage.getItem("canvasAtlasWorld"));if([v?.x,v?.y,v?.z].every(Number.isFinite))wv={x:v.x,y:v.y,z:v.z};if(v&&"bn"in v)wbn=!!v.bn;if(v?.cases)wviews=v.cases}catch(e){}
const wEl=$("world"),wscale=()=>256*2**wv.z/W;
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});

// Unpacks lines once. Each path comes in three levels of detail, made when first needed.
const TOL=[2.2,.45,0],lodOf=()=>wv.z<3.2?0:wv.z<5.6?1:2;
function unpack(a,q){const n=a.length/2,o=new Float64Array(a.length);let x=0,y=0;for(let i=0;i<n;i++){x+=a[2*i];y+=a[2*i+1];o[2*i]=mx(x/q);o[2*i+1]=my(y/q)}return o}
function thinned(p,t){if(!t)return p;const n=p.length/2,o=[p[0],p[1]];let x=p[0],y=p[1];for(let i=1;i<n-1;i++){const u=p[2*i],v=p[2*i+1];if(Math.abs(u-x)+Math.abs(v-y)>=t){o.push(u,v);x=u;y=v}}o.push(p[2*n-2],p[2*n-1]);return o}
function boxOf(l,b=[1e9,1e9,-1e9,-1e9]){for(const p of l)for(let i=0;i<p.length;i+=2){if(p[i]<b[0])b[0]=p[i];if(p[i]>b[2])b[2]=p[i];if(p[i+1]<b[1])b[1]=p[i+1];if(p[i+1]>b[3])b[3]=p[i+1]}return b}
function prepare(){
 const D=WORLD_DATA,arcs=D.arcs.map(a=>unpack(a,D.q)),lod=[[],[],arcs],arc=(i,l)=>lod[l][i]||=thinned(arcs[i],TOL[l]);
 const names=new Intl.DisplayNames("en",{type:"region"}),put=(P,p,rev,move)=>{const n=p.length/2;for(let i=0;i<n;i++){const j=2*(rev?n-1-i:i);!i&&move?P.moveTo(p[j],p[j+1]):i&&P.lineTo(p[j],p[j+1])}};
 const countries=D.countries.map(([code,name,bn,lon,lat,ml,rings,inner],i)=>{const used=rings.flat().map(a=>a<0?~a:a),fill=[],line=[];let app="";try{app=code?names.of(code):""}catch(e){}
  return{i,code,name:app&&app!==code?app:name,bn,x:mx(lon),y:my(lat),ml,box:boxOf(used.map(a=>arcs[a])),
   fill(l){if(!fill[l]){const P=fill[l]=new Path2D;for(const r of rings){r.forEach((a,k)=>put(P,arc(a<0?~a:a,l),a<0,!k));P.closePath()}}return fill[l]},
   inner(l){if(!line[l]){const P=line[l]=new Path2D;inner.forEach(a=>put(P,arc(a,l),false,true))}return line[l]}}});
 const hay=(...n)=>fold(n.join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,""));
 const states=D.states.map(([name,bn,lon,lat,ml,c])=>({name,bn,x:mx(lon),y:my(lat),ml,c})),cities=D.cities.map(([name,bn,lon,lat,mz,c,pop,cap])=>({name,bn,x:mx(lon),y:my(lat),mz,c,pop,cap}));
 [[countries,"country"],[states,"state"],[cities,"city"]].forEach(([l,k])=>l.forEach(o=>{o.kind=k;o.hay=hay(o.name,o.bn,k==="country"?COUNTRY_ALIAS[o.name]||"":"")}));
 wd={countries,states,cities,lakes:cells(D.lakes,D.q),rivers:cells(D.rivers,D.q),byName:new Map(countries.map(c=>[c.name,c]))};
}
// Groups lines into squares so only what is on screen is drawn.
function cells(l,q){const m=new Map,S=W/36;for(const[z,...p]of l)for(const a of p){const u=unpack(a,q),k=[Math.floor(u[0]/S),Math.floor(u[1]/S),Math.min(9,Math.ceil(z))].join();let c=m.get(k);if(!c)m.set(k,c={z:Math.min(9,Math.ceil(z)),l:[],box:[1e9,1e9,-1e9,-1e9]});c.l.push(u);boxOf([u],c.box)}
 return[...m.values()].map(c=>({z:c.z,box:c.box,get path(){if(!c.p){c.p=new Path2D;c.l.forEach(u=>{c.p.moveTo(u[0],u[1]);for(let i=2;i<u.length;i+=2)c.p.lineTo(u[i],u[i+1])})}return c.p}}))}

const INK={light:{sea:"#dbe6e8",land:"#fbfbf9",in:"#dcdcd6",edge:"#92968f",lake:"#dbe6e8",river:"#c3d6da",road:"#e9d9c6",road2:"#efe9e0",text:"#1a1a18",mute:"#75756f",halo:"#fbfbf9",have:"#ffece1",pick:"#ffd5bd"},dark:{sea:"#0a1013",land:"#1a1a1e",in:"#2a2a30",edge:"#62626c",lake:"#0a1013",river:"#1f3038",road:"#4a3b30",road2:"#2e2b2a",text:"#f1f1f2",mute:"#9a9aa3",halo:"#131316",have:"#3a251b",pick:"#573320"}};
// The colour of a country that holds something fades away close by, where it would fill the whole screen and say nothing.
const blend=(a,b,t)=>{t=Math.max(0,Math.min(1,t));return"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("")};
const PINS=["#ff7a33","#12805c","#2f6fed","#c22f6a","#7a5af0","#0b0b0b"],pinInk=c=>c==="#0b0b0b"&&isDark()?"#f4f4f5":c;
// Posts and people counted for each country. While the time bar is on, people count when they have a post in that time.
function tally(){
 const m=new Map,g=n=>m.get(n)||m.set(n,{people:[],posts:0}).get(n),seen=new Set;
 db.posts.forEach(p=>{if(!inTime(p))return;seen.add(p.profile);const c=profOf(p.profile)?.country;if(c)g(c).posts++});
 db.profiles.forEach(p=>{if(p.country&&isPoster(p)&&(!wtime||seen.has(p.id)))g(p.country).people.push(p)});return m;
}
// Anything with a position is a pin: places, events and the rest as large pins, posts as small ones.
const pins=()=>db.profiles.filter(p=>p.lat!=null&&inTime(p)),postPins=()=>db.posts.filter(p=>p.lat!=null&&inTime(p)),pinColor=p=>pinInk(p.color||(p.type==="event"?"#2f6fed":"#ff7a33"));
// How far in you can go here: to street level where a detailed map file covers the middle of the screen.
const zmax=()=>{const lon=lonOf(wv.x),lat=latOf(wv.y),m=Math.max(0,...packs.filter(p=>lon>p.bbox[0]&&lon<p.bbox[2]&&lat>p.bbox[1]&&lat<p.bbox[3]).map(p=>p.max));return m>=13?18:m>=11?15:11};
const label=o=>wbn&&o.bn||o.name;
const wsize=()=>{const r=wEl.getBoundingClientRect();return[r.width,r.height]};
function drawWorld(){cancelAnimationFrame(wraf);wraf=requestAnimationFrame(paint)}
// Land, water and roads are drawn once, a little larger than the screen. Moving slides that picture, and it is drawn again when the map rests.
let wbase=null,wbusy=0;const EDGE=.22,wmoving=()=>{wbusy=performance.now()};
function drawBase(w,h,d,key,fast){
 const I=INK[isDark()?"dark":"light"],T=tally(),k=wscale(),bw=w*(1+2*EDGE),bh=h*(1+2*EDGE),l=fast?Math.min(1,lodOf()):lodOf(),cv=wbase?.cv||document.createElement("canvas");
 if(cv.width!==Math.round(bw*d)||cv.height!==Math.round(bh*d)){cv.width=Math.round(bw*d);cv.height=Math.round(bh*d)}
 const g=cv.getContext("2d",{alpha:false}),x0=wv.x-bw/2/k,y0=wv.y-bh/2/k,x1=x0+bw/k,y1=y0+bh/k,D=tilesFor(wv.x,wv.y,bw,bh,k);
 g.setTransform(1,0,0,1,0,0);g.fillStyle=I.sea;g.fillRect(0,0,cv.width,cv.height);g.lineJoin="round";
 for(const o of[-1,0,1].filter(o=>(o+1)*W>x0&&o*W<x1)){
  const in1=b=>b[2]+o*W>=x0&&b[0]+o*W<=x1&&b[3]>=y0&&b[1]<=y1,px=n=>n/k;g.setTransform(k*d,0,0,k*d,(o*W-x0)*k*d,-y0*k*d);
  if(D?.all)continue;const seen=wd.countries.filter(c=>in1(c.box));
  for(const c of seen){g.fillStyle=wsel?.country===c.name?I.pick:T.has(c.name)?blend(I.have,I.land,(wv.z-4.5)/2):I.land;g.fill(c.fill(l),"evenodd")}
  if(wv.z>=3.4&&!fast){g.strokeStyle=I.in;g.lineWidth=px(1);seen.forEach(c=>g.stroke(c.inner(l)))}
  if(wv.z>=3&&!fast){g.strokeStyle=I.river;g.lineWidth=px(wv.z<6?.8:1.5);wd.rivers.forEach(c=>c.z<=wv.z+1&&in1(c.box)&&g.stroke(c.path))}
  g.fillStyle=I.lake;wd.lakes.forEach(c=>c.z<=wv.z+1.500&&in1(c.box)&&g.fill(c.path,"evenodd"));
  if(wlines&&wv.z>=5&&!fast)wlines.forEach(c=>{if(c.z<=wv.z+.6&&in1(c.box)){g.strokeStyle=c.z<=5?I.road:I.road2;g.lineWidth=px((c.z<=5?1.600:1)*(wv.z<7?1:1.700));g.stroke(c.path)}});
  g.strokeStyle=I.edge;g.lineWidth=px(wv.z<4?.7:1.300);seen.forEach(c=>g.stroke(c.fill(l)));
 }
 if(D)drawTiles(g,D,x0,y0,k,d,fast);wbase={cv,x:wv.x,y:wv.y,z:wv.z,key,bw,bh,fast,D};
}
function paint(){
 const cv=$("wcv");if(!cv||!wd||page!=="world")return;const[w,h]=wsize(),d=Math.min(2,devicePixelRatio||1);if(!w||!h)return;if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
 const k=wscale(),half=h/2/k;wv.y=h/k>=W?W/2:Math.max(half,Math.min(W-half,wv.y));wv.x=(wv.x%W+W)%W;
 const g=cv.getContext("2d",{alpha:false}),I=INK[isDark()?"dark":"light"],T=tally(),x0=wv.x-w/2/k,y0=wv.y-half,key=[w,h,d,isDark(),wsel?.country,!!wlines,...T.keys()].join("|");
 const fit1=()=>{const B=wbase,f=2**(wv.z-B.z);let dx=B.x-wv.x;if(dx>W/2)dx-=W;if(dx<-W/2)dx+=W;const cx=w/2+dx*k,cy=h/2+(B.y-wv.y)*k,bw=B.bw*f,bh=B.bh*f;return{f,x:cx-bw/2,y:cy-bh/2,bw,bh}},covers=q=>q.x<=1&&q.y<=1&&q.x+q.bw>=w-1&&q.y+q.bh>=h-1;
 const same=wbase?.key===key,q0=same&&fit1(),exact=same&&!wbase.fast&&!wbase.stale&&wbase.z===wv.z&&covers(q0),moving=performance.now()-wbusy<130;
 if(!exact&&!(moving&&same&&(covers(q0)||wbase.z===wv.z&&q0.x<w*.15&&q0.x+q0.bw>w*.85&&q0.y<h*.15&&q0.y+q0.bh>h*.85)&&q0.f<3))drawBase(w,h,d,key,moving);
 clearTimeout(paint.s);if(wbase.fast||wbase.stale||wbase.z!==wv.z||!covers(fit1()))paint.s=setTimeout(drawWorld,150);
 const q=fit1();g.setTransform(d,0,0,d,0,0);g.fillStyle=I.sea;g.fillRect(0,0,w,h);g.drawImage(wbase.cv,q.x,q.y,q.bw,q.bh);
 g.setTransform(d,0,0,d,0,0);whits=[];const DT=wbase.D,deep=DT&&wv.z>=7,used=[],free=(a,b,c,e)=>!used.some(u=>a<u[2]&&c>u[0]&&b<u[3]&&e>u[1]),at=o=>{let sx=(o.x-x0)*k;const ww=W*k;sx=((sx%ww)+ww)%ww;if(sx>w+60&&sx-ww>-60)sx-=ww;return[sx,(o.y-y0)*k]},on=([x,y])=>x>-60&&x<w+60&&y>-20&&y<h+20;
 // Counts, places, then names where there is room.
 const dot=(o,n,hit)=>{const[x,y]=at(o);if(!on([x,y]))return;const r=dotR(n);g.beginPath();g.arc(x,y,r,0,7);g.fillStyle="#ff7a33";g.fill();g.lineWidth=2;g.strokeStyle=I.halo;g.stroke();g.fillStyle="#1c0c04";g.font="600 12px Geist,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(short(n),x,y+.5);used.push([x-r-2,y-r-2,x+r+2,y+r+2]);whits.push({x,y,r:r+3,...hit})};
 // Posts without their own position count at their district, or at their country when far out. Close together, everything joins into one count.
 const areas=new Map,lands=new Map,seeds=[],near2=wv.z<12;if(near2){db.posts.forEach(p=>{if(p.lat!=null||!inTime(p))return;const c=profOf(p.profile)?.country;if(p.area&&wv.z>=5.8)areas.set(p.area,(areas.get(p.area)||0)+1);else if(c)lands.set(c,(lands.get(c)||0)+1)});T.forEach((v,n)=>{if(!v.posts)lands.set(n,v.people.length)})}
 lands.forEach((n,c)=>{const o=wd.byName.get(c);if(o)seeds.push({x:o.x,y:o.y,n,hit:{country:c}})});
 const named=[];areas.forEach((n,a)=>{const q=DISTRICTS.find(q=>q[0]===a);if(q)seeds.push({x:mx(q[1]),y:my(q[2]),n,hit:{area:a}})});
 const groups=joinNear(seeds),lone=new Set(groups.filter(c=>!c.seed&&c.l.length===1).map(c=>c.l[0].id)),P=pins().filter(p=>lone.has(p.id)||p.id===wsel?.place);
 g.textBaseline="alphabetic";drawTies(g,at,I);
 postPins().forEach(p=>{if(!lone.has(p.id))return;const[x,y]=at({x:mx(p.lon),y:my(p.lat)});if(!on([x,y]))return;g.beginPath();g.arc(x,y,6.5,0,7);g.fillStyle=pinInk("#0b0b0b");g.fill();g.strokeStyle=I.halo;g.lineWidth=2;g.stroke();used.push([x-8,y-8,x+8,y+8]);whits.push({x,y,r:12,post:p.id})});
 P.forEach(p=>{const[x,y]=at({x:mx(p.lon),y:my(p.lat)});if(!on([x,y]))return;const big=wsel?.place===p.id?1.250:1,r=9*big;g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-3*big,y-7*big,x-r,y-10*big,x-r,y-17*big);g.arc(x,y-17*big,r,Math.PI,0);g.bezierCurveTo(x+r,y-10*big,x+3*big,y-7*big,x,y);g.fillStyle=pinColor(p);g.fill();g.strokeStyle=I.halo;g.lineWidth=2;g.stroke();g.beginPath();g.arc(x,y-17*big,3.200*big,0,7);g.fillStyle=I.halo;g.fill();used.push([x-r,y-28*big,x+r,y]);whits.push({x,y:y-15*big,r:15*big,place:p.id})});
 groups.forEach(c=>{const n=(c.seed?.n||0)+c.l.length;if(!c.seed&&n<2)return;dot(c,n,c.l.length?{group:c}:c.seed.hit);if(c.seed?.hit.area)named.push([c,c.seed.hit.area,n]);else{const w=c.l.find(p=>p.type==="place"&&p.r)||c.l.find(p=>p.type==="place");if(w&&wv.z>5)named.push([c,w.name,n])}});g.textBaseline="alphabetic";
 const wide=(s,f)=>{g.font=f;const k=f+s;let m=WIDTHS.get(k);if(m===undefined){if(WIDTHS.size>6000)WIDTHS.clear();WIDTHS.set(k,m=g.measureText(s).width)}return m},text=(s,x,y,font,color,align="center")=>{const m=wide(s,font),a=align==="center"?x-m/2:x,b=[a-4,y-12,a+m+4,y+5];if(!free(...b))return false;used.push(b);g.textAlign="left";g.lineWidth=3.500;g.strokeStyle=I.halo;g.strokeText(s,a,y);g.fillStyle=color;g.fillText(s,a,y);return true},F=(n,s)=>`${n} ${s}px Geist,"Anek Bangla",sans-serif`;
 P.forEach(p=>{const q=at({x:mx(p.lon),y:my(p.lat)});if(on(q)&&wv.z>3.4)text(p.name,q[0]+13,q[1]-12,F(600,12.500),I.text,"left")});
 named.forEach(([o,a,n])=>{const q=at(o);if(on(q))text(wbn&&wd.cities.find(c=>c.name===a&&c.bn)?.bn||a,q[0]+dotR(n)+7,q[1]+4,F(600,12.500),I.text,"left")});
 wd.countries.forEach(c=>{if(c.ml<=wv.z+1&&wv.z<7.200){const q=at(c);if(on(q))text(label(c),q[0],q[1]+(T.has(c.name)?30:4),F(600,wv.z<3.500?11.500:13.500),I.text)}});
 if(wv.z>=2.8)for(const c of wd.cities){if(c.mz>wv.z+(wv.z>7?1.500:.2)&&!(c.cap&&wv.z>3.5))continue;const q=at(c);if(!on(q)||areas.has(c.name)||deep&&inTiles(DT,c))continue;if(!free(q[0]-3,q[1]-3,q[0]+3,q[1]+3))continue;const big=c.pop>2e6||c.cap;if(text(label(c),q[0]+7,q[1]+4,F(big?500:400,big?12.500:11.500),big?I.text:I.mute,"left")){g.beginPath();g.arc(q[0],q[1],c.cap?3.600:2.500,0,7);g.fillStyle=c.cap?I.text:I.mute;g.fill();used.push([q[0]-4,q[1]-4,q[0]+4,q[1]+4])}}
 if(deep)detailNames(g,DT,{at,on,free,used,text,wide,F,I,areas,k});
 if(wv.z>=4.6&&!(deep&&wv.z>9))for(const s of wd.states){if(s.ml>wv.z+.8)continue;const q=at(s);if(on(q))text(label(s),q[0],q[1],F(500,11),I.mute)}
 const mp=156543*Math.cos(latOf(wv.y)*DEG)/2**wv.z,nice=[10,20,50,100,200,500,1e3,2e3,5e3,1e4,2e4,5e4,1e5,2e5,5e5,1e6,2e6,5e6].filter(n=>n<=110*mp).at(-1)||10,bar=$("wbar");if(bar){bar.style.width=nice/mp+"px";bar.textContent=nice<1000?nice+" m":nice/1000+" km";$("wosm").hidden=!DT}
 if(wv.z>=4.8&&!wlines&&!paint.busy){paint.busy=true;loadScript("js/world-lines.js").then(()=>{wlines=cells(WORLD_LINES.roads,wd_q);drawWorld()}).catch(()=>{})}
 clearTimeout(paint.t);paint.t=setTimeout(()=>{try{if(wcase!==null){delete wviews["c"+wcase];wviews["c"+wcase]=[wv.x,wv.y,wv.z];const k=Object.keys(wviews);if(k.length>60)delete wviews[k[0]]}localStorage.setItem("canvasAtlasWorld",JSON.stringify({...wv,bn:wbn,cases:wviews}))}catch(e){}listMoved()},300);
}
let wd_q=1;const WIDTHS=new Map;
function wzoom(f,cx,cy){wmoving();const[w,h]=wsize(),x=(cx??w/2)-w/2,y=(cy??h/2)-h/2,k=wscale();wv.z=Math.max(ZMIN,Math.min(Math.max(zmax(),wv.z),wv.z+f));const n=wscale();wv.x+=x/k-x/n;wv.y+=y/k-y/n;drawWorld()}
function flyTo(x,y,z){
 cancelAnimationFrame(flyTo.r);const a={...wv};if(x-a.x>W/2)x-=W;if(a.x-x>W/2)x+=W;if(matchMedia("(prefers-reduced-motion:reduce)").matches){wv={x,y,z};return drawWorld()}
 // Long trips rise a little before coming down.
 const t0=performance.now(),far=Math.hypot(x-a.x,y-a.y)*wscale(),lift=Math.min(3,Math.max(0,Math.log2(far/1200))),T=Math.min(1100,420+lift*220);
 const go1=t=>{const u=Math.min(1,(t-t0)/T),e=u<.5?4*u**3:1-(-2*u+2)**3/2;wv={x:a.x+(x-a.x)*e,y:a.y+(y-a.y)*e,z:Math.max(ZMIN,a.z+(z-a.z)*e-lift*Math.sin(Math.PI*e))};wmoving();paint();if(u<1)flyTo.r=requestAnimationFrame(go1)};flyTo.r=requestAnimationFrame(go1);
}
// Pins and located posts that are close on screen become one count. Worked out in map units, so moving does not change the groups.
// Areas with a radius, and lines between connected things that both have a position.
function drawTies(g,at,I){
 const ids=new Set([...pins(),...postPins()].map(p=>p.id)),kp=wscale();
 pins().forEach(p=>{if(!p.r)return;const[x,y]=at({x:mx(p.lon),y:my(p.lat)}),r=p.r/(40075016.7*Math.cos(p.lat*DEG))*W*kp;if(r<4||r>4e3)return;g.beginPath();g.arc(x,y,r,0,7);g.globalAlpha=.13;g.fillStyle=pinColor(p);g.fill();g.globalAlpha=1;g.strokeStyle=pinColor(p);g.lineWidth=1.500;g.stroke()});
 if(wv.z<4)return;db.links.forEach(l=>{if(!l[2]?.label)return;const a=endOf(l[0]),b=endOf(l[1]);if(a?.lat==null||b?.lat==null||a.type==="unit"&&b.type==="unit"||!ids.has(a.id)||!ids.has(b.id))return;const p=at({x:mx(a.lon),y:my(a.lat)}),q=at({x:mx(b.lon),y:my(b.lat)});if(Math.abs(p[0]-q[0])>6e3)return;g.beginPath();g.moveTo(...p);g.lineTo(...q);g.setLineDash(l[2].trust==="yes"?[]:[7,6]);g.lineCap="round";g.strokeStyle=I.halo;g.lineWidth=5;g.stroke();g.strokeStyle=I.text;g.lineWidth=2;g.stroke()});g.setLineDash([]);
}
const JOIN=30,dotR=n=>Math.min(24,11+Math.sqrt(n)*2.200);
function joinNear(seeds){
 const r=JOIN/(256*2**(Math.floor(wv.z*2)/2)/W),m=new Map,out=[],put=c=>{out.push(c);const k=Math.floor(c.x/r)+","+Math.floor(c.y/r);m.get(k)?.push(c)||m.set(k,[c])};
 seeds.forEach(s=>put({x:s.x,y:s.y,seed:s,l:[]}));
 for(const p of[...pins(),...postPins()]){if(p.id===wsel?.place)continue;const x=mx(p.lon),y=my(p.lat),a=Math.floor(x/r),b=Math.floor(y/r);let to=null,best=r;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const c of m.get((a+i)+","+(b+j))||[]){const d=Math.hypot(c.x-x,c.y-y);if(d<best){best=d;to=c}}
  to?to.l.push(p):put({x,y,l:[p]})}
 // Counts whose circles would overlap join too.
 const size=c=>(c.seed?.n||0)+c.l.length,R=c=>dotR(size(c))*r/JOIN,big=out.filter(c=>c.seed||c.l.length>1).sort((a,b)=>size(b)-size(a)),gone=new Set;
 big.forEach((a,i)=>{if(!gone.has(a))for(let j=i+1;j<big.length;j++){const b=big[j];if(gone.has(b)||a.seed&&b.seed||Math.hypot(a.x-b.x,a.y-b.y)>R(a)+R(b))continue;gone.add(b);a.l.push(...b.l);if(b.seed)a.seed=b.seed}});
 return out.filter(c=>!gone.has(c));
}
// Goes closer until the group comes apart. Things at the same spot are listed instead.
function openGroup(c){
 const l=c.l.map(p=>({x:mx(p.lon),y:my(p.lat)}));if(c.seed)l.push(c.seed);const v=viewOf(l,Math.min(zmax(),18)),far=Math.max(...l.map(p=>Math.hypot(p.x-l[0].x,p.y-l[0].y)));
 if(wv.z>=zmax()-.1||far*256*2**zmax()/W<JOIN)wsel={group:c.l.map(p=>p.id)};else{wsel=null;flyTo(v.x,v.y,Math.min(zmax(),Math.max(wv.z+1,v.z)))}
 wq="";$("wq").value="";wside();drawWorld();
}
// The view that shows all of these, clear of the card on the left (on top on a phone).
function viewOf(l,most=11){
 const[w,h]=wsize(),wideS=w>759,pl=wideS?380:40,pt=wideS?100:Math.min(320,h*.42),pr=wideS?90:40,pb=90,b=[1e9,1e9,-1e9,-1e9];for(const p of l){b[0]=Math.min(b[0],p.x);b[1]=Math.min(b[1],p.y);b[2]=Math.max(b[2],p.x);b[3]=Math.max(b[3],p.y)}
 const z=Math.max(ZMIN,Math.min(most,Math.log2(Math.min(Math.max(80,w-pl-pr)/Math.max(1e-6,b[2]-b[0]),Math.max(80,h-pt-pb)/Math.max(1e-6,b[3]-b[1]))*W/256))),k=256*2**z/W;return{x:(b[0]+b[2])/2-(pl-pr)/2/k,y:(b[1]+b[3])/2-(pt-pb)/2/k,z};
}
// Everything with a position, and the count in the middle of their country, so no circle ends up under the panel.
const located=()=>{const l=[...db.profiles,...db.posts].flatMap(p=>{if(p.lat!=null)return[{x:mx(p.lon),y:my(p.lat)}];const q=p.area&&DISTRICTS.find(q=>q[0]===p.area);return q?[{x:mx(q[1]),y:my(q[2])}]:[]});
 const of=p=>p.type?p.country:profOf(p.profile)?.country,here=new Set([...db.profiles,...db.posts].filter(p=>p.lat!=null||p.area).map(of));return[...l,...uniq(db.posts.filter(p=>p.lat==null&&!p.area).map(of)).filter(n=>here.has(n)&&wd?.byName.get(n)).map(n=>{const c=wd.byName.get(n);return{x:c.x,y:c.y}})]};
// Each case opens where it was left. The first time, it opens on what it holds.
function caseView(){if(wcase===caseId)return;cancelAnimationFrame(flyTo.r);if(wcase!==null)wviews["c"+wcase]=[wv.x,wv.y,wv.z];wcase=caseId;const v=wviews["c"+caseId];if(v?.length===3&&v.every(Number.isFinite)){wv={x:v[0],y:v[1],z:v[2]};return}const l=located();if(l.length)wv=viewOf(l,packs.length?11:8.6)}
const inView=l=>{if(wv.z<4)return l;const[w,h]=wsize(),k=wscale();return l.filter(p=>{let x=Math.abs(mx(p.lon)-wv.x);x=Math.min(x,W-x);return x*k<w/2&&Math.abs(my(p.lat)-wv.y)*k<h/2})};
// When the map rests somewhere else, the list on the left follows.
function listMoved(){if(page!=="world"||wsel||wq.trim()||$("wside")?.contains(document.activeElement))return;if(inView(pins()).map(p=>p.id).join()!==wside.ids)wside()}
function countryView(c){const[w,h]=wsize(),b=c.box,bw=b[2]-b[0],z=Math.log2(Math.min(w*.62/Math.min(bw,W/3),h*.7/(b[3]-b[1]))*W/256);flyTo(c.x,bw>W/2?c.y:(b[1]+b[3])/2,Math.max(2,Math.min(8,z)))}
function whit(px,py){return[...whits].reverse().find(t=>Math.hypot(t.x-px,t.y-py)<=t.r)}
function countryAt(px,py){const[w,h]=wsize(),k=wscale(),x=((wv.x+(px-w/2)/k)%W+W)%W,y=wv.y+(py-h/2)/k,g=$("wcv").getContext("2d");g.setTransform(1,0,0,1,0,0);return wd.countries.find(c=>x>=c.box[0]&&x<=c.box[2]&&y>=c.box[1]&&y<=c.box[3]&&g.isPointInPath(c.fill(lodOf()),x,y,"evenodd"))}

function wresults(){
 const q=wq.trim(),m=/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/.exec(q);if(!q)return[];const gr=!m&&/\d{4}$/.test(q)&&readPos(q);if(gr)return[{kind:"point",name:toGrid(gr.lat,gr.lon),x:mx(gr.lon),y:my(gr.lat)}];if(m&&Math.abs(m[1])<=85&&Math.abs(m[2])<=180)return[{kind:"point",name:`${m[1]}, ${m[2]}`,x:mx(+m[2]),y:my(+m[1])}];
 const w=words(q.normalize("NFD").replace(/[\u0300-\u036f]/g,"")),n0=w.join(" "),rank=o=>(o.hay.startsWith(n0)?0:4)+({country:0,city:1,state:2}[o.kind])-Math.min(1.900,(o.pop||0)/8e6);
 const own=pins().filter(p=>{const h=fold([p.name,p.field,p.bio].join(" "));return w.every(x=>h.includes(x))}).map(p=>({kind:"place",type:p.type,id:p.id,name:p.name,x:mx(p.lon),y:my(p.lat)}));
 return[...own,...[...wd.countries,...wd.cities,...wd.states].filter(o=>w.every(x=>o.hay.includes(x))).sort((a,b)=>rank(a)-rank(b))].slice(0,8);
}
const WK={country:"Country",state:"State or division",city:"City",point:"Go to this point"};
const pinRow=p=>`<button class="wrow pin" data-act="wPlace" data-id="${p.id}"><i style="background:${pinColor(p)}"></i><b dir="auto">${esc(p.name)}</b>${p.date?`<small>${when(p.date)}</small>`:""}</button>`;
function wside(){
 const b=$("wside");if(!b||!wd)return;if(wtime&&wsel?.place&&!inTime(profOf(wsel.place)||{}))wsel=null;const l=wresults();let s="";
 if(wq.trim())s=l.length?l.map((o,i)=>`<button class="wrow" data-act="wGo" data-i="${i}"><b dir="auto">${esc(label(o))}</b><small>${o.kind==="place"?"Your "+TYPE[o.type].toLowerCase():WK[o.kind]}${o.c>=0?", "+esc(label(wd.countries[o.c])):""}</small></button>`).join(""):'<p class="mute">No country, state or city matches. You can also type a position, such as 23.8, 90.4.</p>';
 else if(wsel?.place&&profOf(wsel.place)?.lat!=null){
  const p=profOf(wsel.place),w=profOf(p.who),d=[when(p.date,"full"),p.time].filter(Boolean).join(", ");
  s=`<h2 dir="auto">${esc(p.name)}</h2><p class="mute">${esc([TYPE[p.type],p.field].filter(Boolean).join(", "))}</p>${d||TRUST[p.trust]?`<div class="wfact">${d?`<span>${d}</span>`:""}${TRUST[p.trust]?`<span class="tr" data-t="${p.trust}">${TRUST[p.trust]}</span>`:""}</div>`:""}${p.bio?`<p dir="auto" class="nt">${esc(p.bio)}</p>`:""}${w?`<button class="wrow" data-act="openProfile" data-id="${w.id}"><b dir="auto">${esc(w.name)}</b><small>${esc(w.field||TYPE[w.type])}</small></button>`:""}<small class="mute">${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}</small><div class="hold"><button class="soft" data-act="openProfile" data-id="${p.id}">See profile</button><button class="soft" data-act="wEdit" data-id="${p.id}">Edit</button><button class="soft" data-act="wMove" data-id="${p.id}">Move</button><button class="ghost" data-act="wDrop" data-id="${p.id}">Delete</button></div>`}
 else if(wsel?.group){const l=wsel.group.map(i=>profOf(i)||postOf(i)).filter(p=>p?.lat!=null);s=`<h2>${plural(l.length,"item")} here</h2>`+l.slice(0,100).map(p=>p.type?pinRow(p):`<button class="wrow pin" data-act="wPost" data-id="${p.id}"><i style="background:${pinInk("#0b0b0b")}"></i><b dir="auto">${esc((p.title||p.text||"Post").slice(0,70))}</b><small>${when(p.date)}</small></button>`).join("")}
 else if(wsel?.country){const c=wd.byName.get(wsel.country),t=tally().get(wsel.country);s=`<h2 dir="auto">${esc(label(c))}</h2><p class="mute">${t?`${plural(t.people.length,"profile")}, ${plural(t.posts,"post")}`:wtime?"Nothing from here in this time.":"Nothing saved from here yet."}</p>${t?t.people.slice(0,8).map(p=>`<button class="wrow" data-act="openProfile" data-id="${p.id}"><b dir="auto">${esc(p.name)}</b><small>${plural(index().of.get(p.id).length,"post")}</small></button>`).join(""):""}<div class="hold">${t?.posts?`<button class="soft" data-act="countryLib" data-v="${esc(c.name)}">See posts</button>`:""}<button class="soft" data-act="wAdd">Add a place</button></div>`}
 else{const all=pins(),l=inView(all),p=[...l].reverse();wside.ids=l.map(p=>p.id).join();
  s=(all.length?`<h2>${l.length===all.length?"On the map":`In this view`}</h2>${l.length===all.length?"":`<p class="mute">${l.length} of ${plural(all.length,"item")}</p>`}${p.slice(0,60).map(pinRow).join("")}${p.length>60?`<p class="mute">Zoom in to see ${p.length-60} more.</p>`:""}`:`<p class="mute">${wtime?"Nothing with its own position in this time.":"Orange circles count what you saved in each place. Mark factories, shops, labs or anything else with your own places."}</p>`)+`<div class="hold">${l.length<all.length?'<button class="soft" data-act="wFit">Show all</button>':""}<button class="${all.length?"soft":"solid"}" data-act="wAdd">Add a place</button><button class="soft" data-act="wMaps">${packs.length?"Detailed maps":"Add detailed map"}</button></div>`}
 b.innerHTML=(wsel&&!wq.trim()?`<button class="ghost sq wx" data-act="wClose" aria-label="Close">${icon("close")}</button>`:"")+s;
}
function openWorld(){
 if(!$("wcv")){
  wEl.innerHTML=`<canvas id="wcv" tabindex="0" role="application" aria-label="World map. Drag or use the arrow keys to move, plus and minus to zoom."></canvas><div class="wleft"><label class="big">${icon("search")}<input id="wq" type="search" placeholder="Search the world" aria-label="Search countries, states and cities" autocomplete="off"></label><div id="wside" class="pill"><p class="mute">Opening the map…</p></div></div><div id="whint" class="pill" hidden></div>
  <div id="wtime" class="pill" role="group" aria-label="Map over time" hidden></div><div class="wctl"><a id="wosm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" hidden>© OpenStreetMap</a><span id="wbar"></span><div class="pill"><button class="ghost" data-act="wTime" id="wtimeb" aria-pressed="false">Time</button><button class="ghost" data-act="wLang" id="wlang"></button><button class="ghost" data-act="wAll">World</button><button class="ghost sq" data-act="wZoom" data-v="-1" aria-label="Zoom out">−</button><button class="ghost sq" data-act="wZoom" data-v="1" aria-label="Zoom in">${icon("plus")}</button></div></div>`;
  loadScript("js/world-data.js").then(()=>new Promise(r=>document.readyState==="loading"?addEventListener("DOMContentLoaded",()=>setTimeout(r)):setTimeout(r))).then(()=>{wd_q=WORLD_DATA.q;prepare();caseView();wlang();wside();paint();findPacks()}).catch(()=>{$("wside").innerHTML='<p>The map could not be opened.</p><div class="hold"><button class="soft" data-act="wRetry">Try again</button></div>'});
 }else if(wd){caseView();if(wtime)timeRange();wside();drawWorld()}
}
const wlang=()=>{const b=$("wlang");if(b){b.textContent=wbn?"English":"বাংলা";b.setAttribute("aria-label",wbn?"Show names in English":"Show names in Bangla")}};
// Choosing a position for something else, such as a post. Calls back with {lat,lon}.
function pickOnMap(cb){go("world");if(page!=="world")return toast("The World page is turned off");wsel=null;if(wd)wside();putting({cb})}
// Opens the map at one pin.
function showPin(id){go("world");const p=profOf(id)||postOf(id);if(p?.lat==null)return;const f=()=>{if(!wd)return setTimeout(f,120);if(profOf(id))wsel={place:id};wq="";$("wq").value="";wside();flyTo(mx(p.lon),my(p.lat),pinZoom())};f()}
const pinZoom=()=>Math.max(packs.some(p=>p.max>=13)?14:8,wv.z);

// The map over time
let wtime=null;
const dated=()=>[...db.profiles.filter(p=>p.lat!=null||p.country&&!isPoster(p)),...db.posts.filter(p=>p.lat!=null||p.area||profOf(p.profile)?.country)];
function inTime(p){if(!wtime)return true;const n=dayNo(p.date);return n!==null&&n<=wtime.at&&(!wtime.week||n>wtime.at-7)}
function timeRange(){
 let a=Infinity,b=-Infinity,none=0;for(const p of dated()){const n=dayNo(p.date);if(n===null)none++;else{if(n<a)a=n;if(n>b)b=n}}
 if(a===Infinity)return timeOff();const end=wtime.at==null||wtime.at>=wtime.b;Object.assign(wtime,{a,b,none});wtime.at=end?b:Math.max(a,wtime.at);const s=$("wrange");if(s){s.min=a;s.max=b;timeShow()}
}
const wdayText=n=>when(new Date(n*DAY).toISOString().slice(0,10),"full");
function timeShow(){
 const s=$("wrange");if(!s||!wtime)return;s.value=wtime.at;const t=(wtime.week?"Week to ":"Up to ")+wdayText(wtime.at);$("wday").textContent=t;s.setAttribute("aria-valuetext",t);
 const b=$("wplay");b.innerHTML=wtime.play?'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.500 5v14M15.500 5v14"/></svg>':icon("play");b.setAttribute("aria-label",wtime.play?"Pause":"Play");
 $("wnone").textContent=wtime.none?`${plural(wtime.none,"item")} without a date ${wtime.none>1?"are":"is"} hidden`:"";
}
function timeOn(){
 wtime={at:null,b:0,week:false,play:0};const e=$("wtime");
 e.innerHTML=`<button class="ghost sq" data-act="wPlay" id="wplay"></button><b id="wday"></b><input type="range" id="wrange" step="1" aria-label="Day"><div class="seg" role="radiogroup" aria-label="What to show"><label><input type="radio" name="wweek" value="" checked><span>Up to this day</span></label><label><input type="radio" name="wweek" value="1"><span>Only this week</span></label></div><small id="wnone"></small><button class="ghost sq wtx" data-act="wTime" aria-label="Close the time bar">${icon("close")}</button>`;
 timeRange();if(!wtime)return toast("Nothing on the map has a date yet");e.hidden=false;wEl.classList.add("timing");$("wtimeb").setAttribute("aria-pressed","true");timeShow();wside();drawWorld();$("wrange").focus({preventScroll:true});
}
function timeOff(){clearTimeout(wtime?.play);wtime=null;const e=$("wtime");if(!e)return;e.hidden=true;e.innerHTML="";wEl.classList.remove("timing");$("wtimeb").setAttribute("aria-pressed","false");if(wd){wside();drawWorld()}}
function timeStep(){
 if(!wtime?.play)return;if(page!=="world"||wtime.at>=wtime.b){clearTimeout(wtime.play);wtime.play=0;return timeShow()}
 // The whole span takes about 12 seconds. With reduced motion it goes in fewer, slower steps.
 const calm=matchMedia("(prefers-reduced-motion:reduce)").matches,n=Math.max(1,Math.ceil((wtime.b-wtime.a)/(calm?16:110)));wtime.at=Math.min(wtime.b,wtime.at+(wtime.week?Math.min(7,n):n));timeShow();if(!wq.trim())wside();drawWorld();wtime.play=setTimeout(timeStep,calm?800:110);
}
function putting(v){wput=v;wEl.classList.toggle("putting",!!v);const h=$("whint");h.hidden=!v;if(v)h.innerHTML=`<span>${v.id?"Choose the new position":v.cb?"Choose where it is":"Choose where the place is"}</span><button class="ghost" data-act="wStop">Cancel</button>`}
function wtap(x,y){
 if(wput){const[w,h]=wsize(),k=wscale(),r6=n=>Math.round(n*1e6)/1e6,at={lon:r6(lonOf(wv.x+(x-w/2)/k)),lat:r6(latOf(wv.y+(y-h/2)/k))},{id,cb}=wput,c=countryAt(x,y)?.name;putting(null);if(cb)cb(at);else if(id){change(()=>Object.assign(profOf(id),at));toast("Moved",["Undo",undo])}else profileForm(0,{type:"place",...at,...(COUNTRIES.includes(c)?{country:c}:{})},id=>{wsel=profOf(id)?.lat!=null?{place:id}:null;if(wtime&&!inTime(profOf(id)))timeOff();wside();drawWorld()});return}
 const t=whit(x,y);if(t?.area){go("canvas");document.body.classList.remove("no-side");showPosts({a:t.area});return}if(t?.post)return openPost(t.post);if(t?.group)return openGroup(t.group);
 const c=!t&&countryAt(x,y);wsel=t?.place?{place:t.place}:t?.country?{country:t.country}:c?{country:c.name}:null;wq="";$("wq").value="";wside();drawWorld();
}
Object.assign(ACT,{
 wGo(e){const o=wresults()[e.dataset.i];if(!o)return;wq="";$("wq").value="";wsel=o.kind==="country"?{country:o.name}:o.kind==="place"?{place:o.id}:null;wside();o.kind==="country"?countryView(o):flyTo(o.x,o.y,o.kind==="state"?6.500:o.kind==="city"?(packs.some(p=>p.max>=11)?11:8):o.kind==="place"?pinZoom():Math.max(8,wv.z))},
 wPlace(e){const p=profOf(+e.dataset.id);wsel={place:p.id};wside();flyTo(mx(p.lon),my(p.lat),pinZoom())},wClose(){wsel=null;wside();drawWorld()},
 wAdd(){putting({})},wMove(e){putting({id:+e.dataset.id})},wStop(){putting(null)},wEdit:e=>profileForm(+e.dataset.id,{},()=>{wside();drawWorld()}),wMaps:()=>mapsForm(),wPost:e=>openPost(+e.dataset.id),wFit(){const v=viewOf(located());flyTo(v.x,v.y,v.z)},wTime(){wtime?timeOff():wd&&timeOn()},
 wPlay(){if(!wtime)return;if(wtime.play){clearTimeout(wtime.play);wtime.play=0;return timeShow()}if(wtime.at>=wtime.b)wtime.at=wtime.a-1;wtime.play=1;timeStep()},
 wDrop:e=>deleteProfile(+e.dataset.id),
 wLang(){wbn=!wbn;wlang();wside();drawWorld()},wAll(){wsel=null;wside();flyTo(mx(20),my(20),Math.max(1,Math.log2(Math.min(...wsize().map((n,i)=>n/[256,200][i])))))},wZoom(e){const z=wv.z+ +e.dataset.v;flyTo(wv.x,wv.y,Math.max(ZMIN,Math.min(Math.max(zmax(),wv.z),z)))},wRetry(){wEl.innerHTML="";openWorld()}
});
// Moving around: mouse, wheel, trackpad, touch and keyboard.
const wp=new Map;let wmoved=false;
wEl.addEventListener("input",e=>{if(e.target.id==="wq"){wq=e.target.value;wside()}if(e.target.id==="wrange"){clearTimeout(wtime.play);wtime.play=0;wtime.at=+e.target.value;timeShow();wside();drawWorld()}if(e.target.name==="wweek"){wtime.week=!!e.target.value;timeShow();wside();drawWorld()}});
wEl.addEventListener("keydown",e=>{
 if(e.target.id==="wq"){if(e.key==="Enter")document.querySelector("#wside [data-act=wGo]")?.click();if(e.key==="Escape"){wq=e.target.value="";wside()}return}
 if(e.target.id!=="wcv"||e.ctrlKey||e.metaKey||e.altKey)return;const s=90/wscale(),m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,-s],ArrowDown:[0,s]}[e.key];if(m){e.preventDefault();wmoving();wv.x+=m[0];wv.y+=m[1];drawWorld()}else if(e.key==="+"||e.key==="=")wzoom(.5);else if(e.key==="-")wzoom(-.5);else if(e.key==="Escape"&&wput)putting(null);else if(e.key==="Enter")wtap(...wsize().map(n=>n/2))});
wEl.addEventListener("pointerdown",e=>{if(e.target.id!=="wcv"||e.button)return;cancelAnimationFrame(flyTo.r);e.target.setPointerCapture(e.pointerId);wp.set(e.pointerId,[e.clientX,e.clientY]);if(wp.size===1)wmoved=false});
wEl.addEventListener("pointermove",e=>{
 const r=wEl.getBoundingClientRect(),o=wp.get(e.pointerId);if(!o){if(e.target.id==="wcv"&&wd)e.target.style.cursor=wput?"crosshair":whit(e.clientX-r.left,e.clientY-r.top)?"pointer":"";return}
 const n=[e.clientX,e.clientY];if(!wmoved&&wp.size===1&&Math.hypot(n[0]-o[0],n[1]-o[1])<4)return;wmoved=true;const k=wscale();
 if(wp.size===2){const b=[...wp].find(([i])=>i!==e.pointerId)[1],d=p=>Math.hypot(p[0]-b[0],p[1]-b[1]),mid=p=>[(p[0]+b[0])/2,(p[1]+b[1])/2],m0=mid(o),m1=mid(n);wv.x-=(m1[0]-m0[0])/k;wv.y-=(m1[1]-m0[1])/k;wp.set(e.pointerId,n);wzoom(Math.log2(Math.max(1,d(n))/Math.max(1,d(o))),m1[0]-r.left,m1[1]-r.top);return}
 wmoving();wv.x-=(n[0]-o[0])/k;wv.y-=(n[1]-o[1])/k;wp.set(e.pointerId,n);drawWorld()});
const wend=e=>{if(!wp.delete(e.pointerId))return;if(e.type==="pointerup"&&!wmoved&&!wp.size&&wd){const r=wEl.getBoundingClientRect();wtap(e.clientX-r.left,e.clientY-r.top)}};wEl.addEventListener("pointerup",wend);wEl.addEventListener("pointercancel",wend);
wEl.addEventListener("wheel",e=>{if(e.target.id!=="wcv")return;e.preventDefault();cancelAnimationFrame(flyTo.r);const r=wEl.getBoundingClientRect(),d=e.deltaMode?e.deltaY*18:e.deltaY;wzoom(-Math.max(-120,Math.min(120,d))*(e.ctrlKey?.012:.004),e.clientX-r.left,e.clientY-r.top)},{passive:false});
wEl.addEventListener("dblclick",e=>{if(e.target.id!=="wcv"||wput)return;const r=wEl.getBoundingClientRect();wzoom(1,e.clientX-r.left,e.clientY-r.top)});
addEventListener("resize",()=>page==="world"&&drawWorld());new MutationObserver(()=>page==="world"&&drawWorld()).observe(document.documentElement,{attributeFilter:["data-theme"]});document.fonts?.ready.then(()=>page==="world"&&drawWorld());
// Leaving the page ends choosing a position and playing.
new MutationObserver(()=>{if(page!=="world"&&wput)putting(null)}).observe(document.body,{attributeFilter:["data-page"]});
