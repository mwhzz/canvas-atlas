// Locked files on a phone, and in every browser that cannot write to a file of the person's choice. The file is taken into a store that
// belongs to this browser, worked on there exactly as on a disk, and sent on or downloaded when the work is done. Until then the button
// at the top says that the newest changes were not sent.
const pocketOnly=()=>!("showSaveFilePicker"in window),canPocket=()=>typeof FileSystemFileHandle!=="undefined"&&"createWritable"in FileSystemFileHandle.prototype&&!!navigator.storage?.getDirectory;
const pocketDir=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle("dossier-files",{create:true});
const pocketAt=async(name,make)=>(await pocketDir()).getFileHandle(name,{create:!!make});
const pocketNew=()=>{navigator.storage.persist?.().catch(()=>{});return pocketAt(newRoot()+".dossier",true)};
async function pocketCopy(file,h){h=await h;const w=await h.createWritable();try{await w.write(file);await w.close()}catch(e){await w.abort?.().catch(()=>{});throw e}return h}
const pocketDrop=async name=>{if(name)await(await pocketDir()).removeEntry(name).catch(()=>{})};
// Copies that no opened file uses any more, for example one that was made for sending.
async function pocketSweep(){
 if(!canPocket())return;try{const d=await pocketDir(),keep=new Set(Object.values(spaces().files).flatMap(f=>[f.file,f.prev])),old=[];for await(const[n,h]of d.entries())if(!keep.has(n)&&Date.now()-(await h.getFile()).lastModified>36e5)old.push(n);for(const n of old)await d.removeEntry(n).catch(()=>{})}catch(e){}
}
// Reads and writes the copy once, also when it was already being saved at that moment.
async function pocketSync(){const t=Date.now();do{while(foldBusy)await new Promise(r=>setTimeout(r,60));await syncFolder(true);while(foldBusy)await new Promise(r=>setTimeout(r,60))}while(foldState==="on"&&!(fold1?.at>=t)&&Date.now()-t<3e4)}
// When a newer file took the place of the copy that was here, the old copy stays until the new one was read without fault.
async function pocketFirst(){
 await pocketSync();const was=fold1?.pocket&&fold1.prev;if(!was||foldState==="pass")return;const good=foldState==="on"&&fold1.at,e=fold1.err,drop=good?was.file:fold1.file,s=spaces(),f=s.files[fold1.id];delete fold1.prev;
 if(!good)try{Object.assign(fold1,was,{dir:await pocketAt(was.file)});foldState="on"}catch(x){}
 if(f){delete f.prev;Object.assign(f,{file:fold1.file,name:fold1.name});spaces(s)}await putFold();await pocketDrop(drop);if(!good){await pocketSync();toast(boxSay(e))}paintFold();
}
const unsent=()=>!!(boxOn()&&fold1.pocket&&fold1.at&&fold1.sent!==fold1.rev);
const pocketPick=()=>new Promise(done=>{const i=document.createElement("input");i.type="file";i.hidden=true;i.onchange=()=>{done(i.files[0]);i.remove()};i.oncancel=()=>{done();i.remove()};document.body.append(i);i.click()});
async function pocketOpen(){
 const f=await pocketPick();if(!f)return;let head;try{head=await boxHead(f)}catch(e){return toast(e.message==="cut"?"This file is not complete. It was cut short.":"This is not a locked file of Dossier")}
 if(!await boxSettle())return toast("The file that is open now is not saved yet");const s=spaces(),was=s.files[head.id];working("Opening the file…");
 try{
  // The same file again, perhaps with the work of somebody else in it: the two are joined, as on a disk.
  if(was&&was.space===mySpace&&boxOn()){
   while(filling)await new Promise(r=>setTimeout(r,60));await boxFill();const old={dir:fold1.dir,file:fold1.file,name:fold1.name,sent:fold1.sent},h=await pocketCopy(f,pocketNew());Object.assign(fold1,{dir:h,file:h.name,name:f.name});delete fold1.sent;worked();await pocketSync();
   if(foldState==="bad"){const e=fold1.err;Object.assign(fold1,old);foldState="on";await putFold();await pocketDrop(h.name);await pocketSync();return toast(boxSay(e))}
   Object.assign(was,{name:f.name,file:h.name});spaces(s);await putFold();if(foldState==="pass")return resumeFold();await pocketDrop(old.file);paintFold();return toast("Your file is open");
  }
  // Pictures of the copy that is here are perhaps only in that copy, so it is opened once before it is replaced.
  if(was){let x;await inSpace(was.space,o=>{const q=o.get("folder");q.onsuccess=()=>x=q.result});if(x?.pocket&&x.at&&!x.full){worked();sessionStorage.setItem("pocketAgain","1");s.now=was.space;spaces(s);return boxReload()}}
  const h=await pocketCopy(f,pocketNew());await boxInto(head,f,h,f.name,{pocket:true,file:h.name});
 }catch(e){console.warn(e);worked();toast(boxSay(e))}
}
const giveFile=(f,name)=>{const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e5)};
// Sends a copy, so saving can go on while the browser is still reading it.
async function boxSend(){
 if(!boxOn()||!fold1.pocket)return;if(!await boxSettle())return toast("The file is not saved yet");const rev=fold1.rev,name=/\.dossier$/i.test(fold1.name)?fold1.name:fold1.name+".dossier";
 try{await pocketCopy(await fold1.dir.getFile(),pocketAt("send",true))}catch(e){return toast(boxSay(e))}
 const f=new File([await(await pocketAt("send")).getFile()],name,{type:"application/octet-stream"});let how="The file is in your downloads. Send that one.";
 if(navigator.canShare?.({files:[f]}))try{await navigator.share({files:[f]});how="Sent"}catch(e){if(e.name==="AbortError")return;giveFile(f,name)}else giveFile(f,name);
 fold1.sent=rev;await putFold();paintFold();toast(how);
}
