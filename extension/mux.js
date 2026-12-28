// Facebook and X send the picture and the sound of a video as two files, cut into many parts. This puts them into one ordinary MP4. Nothing is re-encoded.
const mp4=(()=>{
 const u32=(b,p)=>(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0,set=(b,p,v)=>{b[p]=v>>>24;b[p+1]=v>>>16;b[p+2]=v>>>8;b[p+3]=v},u64=(b,p)=>u32(b,p)*4294967296+u32(b,p+4);
 const boxes=(b,a=0,z=b.length)=>{const l=[];for(let p=a;p+8<=z;){let n=u32(b,p),h=8;if(n===1){n=u64(b,p+8);h=16}else if(!n)n=z-p;if(n<h||p+n>z)break;l.push({t:String.fromCharCode(...b.subarray(p+4,p+8)),p,h:p+h,z:p+n});p+=n}return l};
 const find=(b,box,...path)=>{for(const t of path){box=box&&boxes(b,box.h,box.z).find(x=>x.t===t)}return box},cut=(b,x)=>b.slice(x.p,x.z);
 const join=l=>{const o=new Uint8Array(l.reduce((n,x)=>n+x.length,0));let p=0;for(const x of l){o.set(x,p);p+=x.length}return o};
 const box=(t,...kids)=>{const d=join(kids),o=new Uint8Array(d.length+8);set(o,0,o.length);for(let i=0;i<4;i++)o[4+i]=t.charCodeAt(i);o.set(d,8);return o},ints=(...l)=>{const o=new Uint8Array(l.length*4);l.forEach((v,i)=>set(o,i*4,v));return o};
 // One file: its description, and where each frame or piece of sound is.
 function read(b){
  const top=boxes(b),moov=top.find(x=>x.t==="moov"),trak=find(b,moov,"trak");if(!trak||!top.some(x=>x.t==="moof"))throw new Error("shape");
  const mdhd=find(b,trak,"mdia","mdhd"),scale=u32(b,mdhd.p+(b[mdhd.h]?28:20)),trex=find(b,moov,"mvex","trex"),def=trex?[u32(b,trex.h+12),u32(b,trex.h+16),u32(b,trex.h+20)]:[0,0,0];
  const runs=[],elst=find(b,trak,"edts","elst");let begin=null,at=0,last=null,skip=0;
  if(elst){const v=b[elst.h],n=u32(b,elst.h+4);for(let i=0,p=elst.h+8;i<n;i++,p+=v?20:12){const m=v?u64(b,p+8):u32(b,p+4);if(m<(v?2**63:2**31)){skip=m;break}}}
  for(const m of top.filter(x=>x.t==="moof"))for(const tf of boxes(b,m.h,m.z).filter(x=>x.t==="traf")){
   const kids=boxes(b,tf.h,tf.z),hd=kids.find(x=>x.t==="tfhd"),dt=kids.find(x=>x.t==="tfdt"),f=u32(b,hd.h)&0xffffff;let p=hd.h+8,base=m.p;if(f&1){base=u64(b,p);p+=8}if(f&2)p+=4;const d=[...def];if(f&8){d[0]=u32(b,p);p+=4}if(f&16){d[1]=u32(b,p);p+=4}if(f&32)d[2]=u32(b,p);
   if(dt){const t=b[dt.h]?u64(b,dt.h+4):u32(b,dt.h+4);if(begin===null)begin=t;else if(last&&t-begin>at){last.d+=t-begin-at;at=t-begin}}else begin??=0;
   let pos=base;for(const r of kids.filter(x=>x.t==="trun")){
    const g=u32(b,r.h)&0xffffff,v=b[r.h],n=u32(b,r.h+4);let q=r.h+8;if(g&1){pos=base+(u32(b,q)|0);q+=4}let first=null;if(g&4){first=u32(b,q);q+=4}const run={at,from:pos,s:[]};
    for(let i=0;i<n;i++){let[D,S,F]=d,C=0;if(g&256){D=u32(b,q);q+=4}if(g&512){S=u32(b,q);q+=4}if(g&1024){F=u32(b,q);q+=4}else if(!i&&first!==null)F=first;if(g&2048){C=v?u32(b,q)|0:u32(b,q);q+=4}last={d:D,z:S,k:!(F&65536),c:C};run.s.push(last);at+=D;pos+=S}
    if(pos>b.length)throw new Error("cut short");run.to=pos;if(n)runs.push(run);
   }
  }
  if(!runs.length)throw new Error("empty");return{b,moov,trak,scale,runs,begin:begin||0,len:at,skip,sound:!!find(b,trak,"mdia","minf","smhd")};
 }
 const pack=l=>{const o=[];for(const v of l){const e=o.at(-1);if(e&&e[1]===v)e[0]++;else o.push([1,v])}return o};
 function merge(list){
  const T=list.map(read),zero=Math.min(...T.map(t=>t.begin/t.scale)),S=1000,late=T.map(t=>Math.round((t.begin/t.scale-zero)*S)),long=T.map(t=>Math.round((t.len-t.skip)/t.scale*S)),total=Math.max(...long.map((l,i)=>l+late[i]));
  const order=T.flatMap((t,i)=>t.runs.map(r=>({t,i,r,when:(r.at+t.begin)/t.scale}))).sort((a,b)=>a.when-b.when||a.i-b.i);
  const ftyp=box("ftyp",new TextEncoder().encode("isom\0\0\2\0isomiso2mp41"));
  const head=start=>{
   let p=start;const at=T.map(()=>[]);for(const o of order){at[o.i].push(p);p+=o.r.to-o.r.from}
   const traks=T.map((t,i)=>{
    const b=t.b,all=t.runs.flatMap(r=>r.s),tk=cut(b,find(b,t.trak,"tkhd")),md=find(b,t.trak,"mdia"),mi=find(b,md,"minf"),v=tk[8];set(tk,v?28:20,i+1);tk[11]|=3;if(v){set(tk,36,0);set(tk,40,total)}else set(tk,28,total);
    const mh=cut(b,find(b,md,"mdhd"));if(mh[8]){set(mh,32,Math.floor(t.len/4294967296));set(mh,36,t.len>>>0)}else set(mh,24,t.len);
    const stts=pack(all.map(s=>s.d)),ctts=pack(all.map(s=>s.c)),keys=all.flatMap((s,n)=>s.k?[n+1]:[]),stsc=pack(t.runs.map(r=>r.s.length));let c=1;const sc=stsc.flatMap(([n,k])=>{const o=[c,k,1];c+=n;return o});
    const stbl=box("stbl",cut(b,find(b,mi,"stbl","stsd")),box("stts",ints(0,stts.length),wide(stts.flat())),...(ctts.length===1&&!ctts[0][1]?[]:[box("ctts",ints(all.some(s=>s.c<0)?1<<24:0,ctts.length),wide(ctts.flat()))]),...(keys.length===all.length?[]:[box("stss",ints(0,keys.length),wide(keys))]),box("stsc",ints(0,sc.length/3),wide(sc)),box("stsz",ints(0,0,all.length),wide(all.map(s=>s.z))),box("stco",ints(0,at[i].length),wide(at[i])));
    const edits=[...(late[i]?[late[i],0xffffffff,65536]:[]),long[i],t.skip,65536];
    return box("trak",tk,box("edts",box("elst",ints(0,edits.length/3,...edits))),box("mdia",mh,...boxes(b,md.h,md.z).filter(x=>x.t==="hdlr").map(x=>cut(b,x)),box("minf",...boxes(b,mi.h,mi.z).filter(x=>/^([vs]mhd|dinf)$/.test(x.t)).map(x=>cut(b,x)),stbl)));
   });
   return box("moov",box("mvhd",ints(0,0,0,S,total,65536,0x1000000,0,0,65536,0,0,0,65536,0,0,0,0x40000000,0,0,0,0,0,0,T.length+1)),...traks);
  };
  const wide=l=>{const o=new Uint8Array(l.length*4);for(let i=0;i<l.length;i++)set(o,i*4,l[i]);return o};
  const size=order.reduce((n,o)=>n+o.r.to-o.r.from,0),h=head(0).length,moov=head(ftyp.length+h+8),md=new Uint8Array(8);set(md,0,size+8);md.set([109,100,97,116],4);
  return new Blob([ftyp,moov,md,...order.map(o=>o.t.b.subarray(o.r.from,o.r.to))],{type:"video/mp4"});
 }
 return{merge,read};
})();
if(typeof module!=="undefined")module.exports=mp4;
