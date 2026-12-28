// All scripts of the app joined: a name declared twice is an error here, as it would be in the browser. And a class that has its own
// rule in two style sheets, one of them with a layout, because the later one then bends the other without a word.
const fs=require("fs"),vm=require("vm"),path=require("path"),R=path.resolve(__dirname,"..")+"/",page=fs.readFileSync(R+"index.html","utf8");let bad=0;
const l=[...page.matchAll(/src="(js\/[^"]+)"/g)].map(m=>m[1]).concat("js/bangla.js");try{new vm.Script(l.map(f=>fs.readFileSync(R+f,"utf8")).join("\n;\n"))}catch(e){console.log("FAIL",e.message);bad++}
const SAME=new Set(["av","lnk","s-count","hold","alist"]),at=new Map;// These are meant to be used in more than one place.
for(const f of new Set([...page.matchAll(/href="(css\/[^"?]+)/g)].map(m=>m[1]).filter(f=>!/phone/.test(f)))){
 const t=fs.readFileSync(R+f,"utf8").replace(/\/\*[\s\S]*?\*\//g,"");let d=0,b=0;for(let i=0;i<t.length;i++){if(t[i]==="{"){if(!d++){const s=t.slice(b,i).trim(),e=t.indexOf("}",i);const lay=/(^|[;{])\s*display\s*:/.test(t.slice(i+1,e));if(s[0]!=="@")for(const x of s.split(",")){const m=/^\.([\w-]+)$/.exec(x.trim());if(m){const o=at.get(m[1])||at.set(m[1],{f:new Set}).get(m[1]);o.f.add(f);o.lay||=lay}}}}else if(t[i]==="}"&&!--d)b=i+1}}
for(const[n,{f,lay}]of at)if(lay&&f.size>1&&!SAME.has(n)){console.log("FAIL",`.${n} has its own rule in ${[...f].join(" and ")}`);bad++}
console.log(bad?bad+" FAILED":`ALL OK ${l.length} scripts, ${at.size} classes`);process.exit(bad?1:0);
