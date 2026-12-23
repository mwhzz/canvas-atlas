// Downloads detailed offline maps into maps/. Needs internet once; after that the maps work without it.
//   node tools/get-maps.mjs                      shows the regions and what is already here
//   node tools/get-maps.mjs bangladesh           downloads one or more regions
//   node tools/get-maps.mjs mideast --zoom=12    less detail, smaller file (zoom 15 is the most detailed)
//   node tools/get-maps.mjs dubai --bbox=54.8,24.8,55.6,25.4   any other area: west,south,east,north
//   node tools/get-maps.mjs --index              rebuilds maps/index.json after files are copied in by hand
// Add --yes to skip the question. The data is OpenStreetMap, packed by Protomaps, under the ODbL licence.
import fs from "node:fs";import path from "node:path";import os from "node:os";import crypto from "node:crypto";import{spawn,spawnSync}from"node:child_process";import readline from "node:readline/promises";import{fileURLToPath}from"node:url";
const REGIONS={
 bangladesh:["Bangladesh","88,20.5,92.75,26.7",15],southasia:["India, Pakistan, Myanmar and neighbours","60,5,102,38",14],mideast:["Middle East, Turkey, Egypt and Iran","25,12,64,42",14],
 overview:["South Asia and Middle East, main roads and towns","25,5,102,42",7]
};
const KEEP=30*2**30,MAPS=path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))),"maps"),TOOL=path.join(os.homedir(),".cache","canvas-atlas-pmtiles");
const args=process.argv.slice(2),opt=n=>args.find(a=>a.startsWith(`--${n}=`))?.slice(n.length+3),has=n=>args.includes("--"+n),names=args.filter(a=>!a.startsWith("--"));
const die=m=>{console.error(m);process.exit(1)},gb=n=>n>=2**30?(n/2**30).toFixed(1)+" GB":Math.max(1,Math.round(n/2**20))+" MB";fs.mkdirSync(MAPS,{recursive:true});

// The app reads this list. It is made from the files themselves, so it is always right.
function index(){
 const l=fs.readdirSync(MAPS).filter(f=>f.endsWith(".pmtiles")).flatMap(file=>{const h=Buffer.alloc(127),d=fs.openSync(path.join(MAPS,file));fs.readSync(d,h,0,127,0);fs.closeSync(d);if(h.toString("latin1",0,7)!=="PMTiles"||h[7]!==3){console.warn(`Skipped ${file}: not a map file`);return[]}
  const n=file.slice(0,-8);return[{name:REGIONS[n]?.[0]||n,file,bbox:[102,106,110,114].map(o=>h.readInt32LE(o)/1e7),maxzoom:h[101],size:fs.statSync(path.join(MAPS,file)).size}]}).sort((a,b)=>b.maxzoom-a.maxzoom||a.size-b.size);
 fs.writeFileSync(path.join(MAPS,"index.json"),JSON.stringify(l,null,1)+"\n");return l;
}
const show=()=>{const l=index();console.log(l.length?"\nIn maps/ now:":"\nNo detailed maps yet.");l.forEach(m=>console.log(`  ${m.file}  zoom ${m.maxzoom}  ${gb(m.size)}`))};
if(has("index")){show();process.exit()}
if(!names.length){console.log("Regions:");Object.entries(REGIONS).forEach(([k,[n,,z]])=>console.log(`  ${k.padEnd(12)}${n} (zoom ${z})`));show();process.exit()}

async function tool(){
 const exe=path.join(TOOL,process.platform==="win32"?"pmtiles.exe":"pmtiles");if(fs.existsSync(exe))return exe;
 const sys={win32:"Windows",linux:"Linux",darwin:"Darwin"}[process.platform],cpu={x64:"x86_64",arm64:"arm64"}[process.arch];if(!sys||!cpu)die("There is no download tool for this computer.");
 const r=await fetch("https://api.github.com/repos/protomaps/go-pmtiles/releases/latest"),a=r.ok&&(await r.json()).assets.find(a=>a.name.includes(`${sys}_${cpu}`)&&/\.(zip|tar\.gz)$/.test(a.name));if(!a)die("The download tool could not be found. Try again later.");
 console.log(`Getting the download tool, ${gb(a.size)}`);const b=Buffer.from(await(await fetch(a.browser_download_url)).arrayBuffer());
 if(a.digest&&a.digest!=="sha256:"+crypto.createHash("sha256").update(b).digest("hex"))die("The download tool did not arrive intact. Try again.");
 fs.mkdirSync(TOOL,{recursive:true});const f=path.join(TOOL,a.name);fs.writeFileSync(f,b);
 const tar=process.platform==="win32"?path.join(process.env.SystemRoot||"C:\\Windows","System32","tar.exe"):"tar",x=spawnSync(tar,["-xf",f,"-C",TOOL],{stdio:"inherit"});fs.rmSync(f,{force:true});if(x.status||!fs.existsSync(exe))die("The download tool could not be unpacked.");return exe;
}
async function newest(){for(let i=0;i<10;i++){const d=new Date(Date.now()-i*864e5).toISOString().slice(0,10).replace(/-/g,""),u=`https://build.protomaps.com/${d}.pmtiles`,r=await fetch(u,{headers:{Range:"bytes=0-6"}}).catch(()=>null);if(r?.status===206)return u;await r?.body?.cancel()}die("No map build could be reached. Check the internet connection.")}
const bytes=s=>{const m=/archive size of ([\d.]+) (\w+)/.exec(s);return m?m[1]*{B:1,kB:1e3,KB:1e3,MB:1e6,GB:1e9}[m[2]]:0};

const jobs=names.map(n=>{const r=REGIONS[n],box=opt("bbox")||r?.[1],z=+(opt("zoom")||r?.[2]||14);if(!/^[a-z0-9-]+$/.test(n))die("Use small letters, numbers and dashes for the name.");if(!box||box.split(",").length!==4||box.split(",").some(v=>!Number.isFinite(+v)))die(`I do not know "${n}". Add --bbox=west,south,east,north.`);if(!(z>=1&&z<=15))die("Zoom goes from 1 to 15.");return{n,box,z}});
const exe=await tool(),src=await newest();console.log("Map build:",path.basename(src,".pmtiles"));
for(const j of jobs){const r=spawnSync(exe,["extract",src,path.join(MAPS,j.n+".part"),"--bbox="+j.box,"--maxzoom="+j.z,"--dry-run"],{encoding:"utf8"});j.size=bytes(r.stdout+r.stderr);if(!j.size)die(`The size of ${j.n} could not be read.\n${r.stderr}`);console.log(`  ${j.n}  zoom ${j.z}  ${gb(j.size)}`)}
const s=fs.statfsSync(MAPS),free=s.bavail*s.bsize,need=jobs.reduce((a,j)=>a+j.size,0);console.log(`Needs ${gb(need)}. This disk has ${gb(free)} free.`);
if(free-need<KEEP)die(`That would leave less than ${gb(KEEP)} free. Choose fewer regions or a lower --zoom.`);
if(!has("yes")){const i=readline.createInterface({input:process.stdin,output:process.stdout}),a=await i.question("Download now? (y/n) ");i.close();if(!/^y/i.test(a))process.exit()}
for(const j of jobs){
 const part=path.join(MAPS,j.n+".part"),t=Date.now();fs.rmSync(part,{force:true});console.log(`Downloading ${j.n}…`);
 const code=await new Promise(r=>spawn(exe,["extract",src,part,"--bbox="+j.box,"--maxzoom="+j.z],{stdio:["ignore","ignore","inherit"]}).on("exit",r));
 if(code){fs.rmSync(part,{force:true});die(`${j.n} did not finish. Run the same command again.`)}fs.renameSync(part,path.join(MAPS,j.n+".pmtiles"));index();console.log(`${j.n} is ready, ${Math.round((Date.now()-t)/6e4)} min`);
}
show();
