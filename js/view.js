// Pictures in full, without leaving the app: every picture of a post or of its comments, one after another, with zoom. The small copy
// shows at once and the untouched original takes its place. And one moment of a film can be kept as a picture.
const viewEl=document.createElement("dialog");viewEl.id="view";viewEl.setAttribute("aria-label","Pictures");document.body.append(viewEl);
let vw={l:[],i:0,z:1,x:0,y:0};
function viewPics(l,i=0){
 if(!l.length)return;const many=l.length>1,b=(k,n,ic)=>`<button type="button" data-view="${k}" aria-label="${n}" title="${n}">${icon(ic)}</button>`;vw={l,i:Math.max(0,i),z:1,x:0,y:0};if(viewEl.contains(toastEl))document.body.append(toastEl);
 viewEl.innerHTML=`<img alt="" draggable="false"><p hidden>This picture is not on this device</p><header><small></small><span></span>${b("out","Smaller","minus")}${b("in","Larger","plus")}${b("save","Download","save")}${b("close","Close","close")}</header>${many?b("prev","Previous picture","down")+b("next","Next picture","down"):""}`;
 if(!viewEl.open)viewEl.showModal();viewShow(vw.i);viewEl.querySelector(`[data-view="${many?"next":"close"}"]`).focus({preventScroll:true});
}
async function viewShow(i){
 const n=vw.l.length,at=vw.i=(i+n)%n,m=vw.l[at],el=viewEl.querySelector("img"),no=viewEl.querySelector("p");vw.z=1;vw.x=vw.y=0;viewMove();viewEl.querySelector("small").textContent=n>1?`${at+1} / ${n}`:"";
 el.removeAttribute("src");no.hidden=true;let any="";
 for(const id of uniq([m.id,m.f])){const u=await mediaUrl(id);if(!viewEl.open||vw.l[vw.i]!==m)return;if(!u)continue;const back=any;el.onerror=()=>{el.onerror=null;if(back)el.src=back;else no.hidden=false};el.src=any=u}
 if(!any)no.hidden=false;
}
function viewMove(){
 const mx1=innerWidth*(vw.z-1)/2,my1=innerHeight*(vw.z-1)/2;vw.x=Math.max(-mx1,Math.min(mx1,vw.x));vw.y=Math.max(-my1,Math.min(my1,vw.y));
 viewEl.querySelector("img").style.transform=vw.z===1?"":`translate(${vw.x}px,${vw.y}px) scale(${vw.z})`;viewEl.classList.toggle("near",vw.z>1);viewEl.querySelector('[data-view="out"]').disabled=vw.z===1;viewEl.querySelector('[data-view="in"]').disabled=vw.z===8;
}
// The spot under the pointer stays where it is.
function viewZoom(z,cx=innerWidth/2,cy=innerHeight/2){z=z<1.05?1:Math.min(8,z);const px=(cx-innerWidth/2-vw.x)/vw.z,py=(cy-innerHeight/2-vw.y)/vw.z;vw.x=cx-innerWidth/2-px*z;vw.y=cy-innerHeight/2-py*z;vw.z=z;viewMove()}
async function viewSave(){
 const m=vw.l[vw.i],b=await mediaGet(m.f).catch(()=>null)||await mediaGet(m.id).catch(()=>null);if(!b)return toast("This picture is not on this device");
 const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=m.name||`picture-${vw.i+1}.${TYPE_END[b.type]||"jpg"}`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
}
viewEl.addEventListener("click",e=>{const k=e.target.closest("[data-view]")?.dataset.view;if(!k)return;e.stopPropagation();({prev:()=>viewShow(vw.i-1),next:()=>viewShow(vw.i+1),in:()=>viewZoom(vw.z*1.6),out:()=>viewZoom(vw.z/1.6),save:viewSave,close:()=>viewEl.close()})[k]()});
viewEl.addEventListener("keydown",e=>{
 e.stopPropagation();if(e.ctrlKey||e.metaKey||e.altKey)return;const go1={ArrowLeft:()=>vw.l.length>1&&viewShow(vw.i-1),ArrowRight:()=>vw.l.length>1&&viewShow(vw.i+1),"+":()=>viewZoom(vw.z*1.6),"=":()=>viewZoom(vw.z*1.6),"-":()=>viewZoom(vw.z/1.6),0:()=>viewZoom(1)}[e.key];if(go1){e.preventDefault();go1()}});
viewEl.addEventListener("close",()=>{if(viewEl.contains(toastEl))document.body.append(toastEl);viewEl.innerHTML=""});
viewEl.addEventListener("wheel",e=>{e.preventDefault();if(viewEl.open)viewZoom(vw.z*Math.exp(-e.deltaY/400),e.clientX,e.clientY)},{passive:false});
// One finger moves a large picture or turns to the next one, two fingers change its size, a click goes near and back.
const vp=new Map;let vfar=0,vgap=0;
viewEl.addEventListener("pointerdown",e=>{if(e.target.tagName!=="IMG"||e.button)return;e.target.setPointerCapture(e.pointerId);vp.set(e.pointerId,[e.clientX,e.clientY,e.clientX]);if(vp.size===1)vfar=0;else{vfar=99;const[a,b]=[...vp.values()];vgap=Math.hypot(a[0]-b[0],a[1]-b[1])}});
viewEl.addEventListener("pointermove",e=>{
 const p=vp.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;vfar+=Math.abs(dx)+Math.abs(dy);
 if(vp.size===2){const[a,b]=[...vp.values()],g=Math.hypot(a[0]-b[0],a[1]-b[1]);if(vgap)viewZoom(vw.z*g/vgap,(a[0]+b[0])/2,(a[1]+b[1])/2);vgap=g}else if(vw.z>1){vw.x+=dx;vw.y+=dy;viewMove()}});
const viewUp=e=>{const p=vp.get(e.pointerId);if(!p)return;const one=vp.size===1;vp.delete(e.pointerId);if(!one||e.type==="pointercancel")return;const w=p[0]-p[2];if(vfar<6)viewZoom(vw.z>1?1:2.5,e.clientX,e.clientY);else if(vw.z===1&&vw.l.length>1&&Math.abs(w)>60)viewShow(vw.i+(w<0?1:-1))};
viewEl.addEventListener("pointerup",viewUp);viewEl.addEventListener("pointercancel",viewUp);

// The pictures of the open post can be clicked. More than four are behind the fourth.
const picsOn=id=>dlg.querySelectorAll(".pv .shots>div").forEach((d,i)=>{if(!d.querySelector("img[data-m]"))return;Object.assign(d.dataset,{act:"bigPic",id,i});d.tabIndex=0;d.setAttribute("role","button");d.setAttribute("aria-label","Open the picture")});
dlg.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches('[data-act="bigPic"]')){e.preventDefault();e.target.click()}});
Object.assign(ACT,{
 bigPic(e){const p=postOf(+e.dataset.id);if(p)viewPics(p.media.map(m=>({id:m.id,f:m.f,name:fileOf(p,m.f)?.name})),+e.dataset.i)},
 seePic(e){const l=[...dlg.querySelectorAll('[data-act="seePic"]')];viewPics(l.map(b=>({id:+b.dataset.id})),l.indexOf(e))},
 seeFile(e){const f=fileOf(postOf(+e.dataset.id),+e.dataset.f);if(f)viewPics([{id:f.id,name:f.name}])},
 // Exactly what the film shows now, in its full size. It is kept like any other original, with its own fingerprint.
 async keepFrame(e){
  const id=+e.dataset.id,fid=+e.dataset.f,v=e.closest("figure").querySelector("video"),f=fileOf(postOf(id),fid);if(!f||!v?.videoWidth||v.readyState<2)return toast("Play the video to the moment you want first");
  v.pause();const t=v.currentTime,c=document.createElement("canvas");c.width=v.videoWidth;c.height=v.videoHeight;c.getContext("2d").drawImage(v,0,0);const b=await new Promise(r=>c.toBlob(r,"image/png"));if(!b)return toast("This moment could not be kept");
  const name=`${f.name.replace(/\.[a-z0-9]{1,5}$/i,"")} ${Math.floor(t/60)}m${String(Math.floor(t%60)).padStart(2,"0")}s.png`,r=await keepImages([new File([b],name,{type:"image/png"})]);if(!r.files.length||!postOf(id))return;
  change(()=>{const p=postOf(id);(p.files||=[]).push(...r.files);p.media.push(...r.media)});
  if(dlg.open&&dlg.querySelector(`[data-play="${fid}"]`)){const top=dlg.scrollTop;openPost(id);dlg.scrollTop=top;dlg.querySelector(`[data-play="${fid}"]`)?.addEventListener("loadedmetadata",x=>{x.target.currentTime=t},{once:true})}
  toast("The moment is kept as a picture",["See it",()=>viewPics([{id:r.media[0]?.id||r.files[0].id,f:r.files[0].id,name}])]);
 }
});
