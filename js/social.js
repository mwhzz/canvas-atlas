// Platforms, link reading, and post previews drawn the way each platform shows them.
const g=(d,x="")=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${d}</svg>`;
const PLAT={
 facebook:{n:"Facebook",alias:"fb ফেসবুক",host:/(^|\.)(facebook\.com|fb\.com|fb\.watch)$/,url:h=>"https://www.facebook.com/"+h,svg:'<path fill="#fff" d="M13.600 21v-7.400h2.500l.4-3h-2.900V8.800c0-.9.3-1.500 1.500-1.500h1.500V4.700c-.3 0-1.200-.1-2.200-.1-2.200 0-3.700 1.300-3.700 3.800v2.200H8.200v3h2.500V21z"/>'},
 instagram:{n:"Instagram",alias:"insta ig ইনস্টাগ্রাম",host:/(^|\.)instagram\.com$/,url:h=>"https://www.instagram.com/"+h,svg:'<g fill="none" stroke="#fff" stroke-width="1.800"><rect x="5" y="5" width="14" height="14" rx="4.200"/><circle cx="12" cy="12" r="3.300"/></g><circle cx="16" cy="8" r="1.100" fill="#fff"/>'},
 youtube:{n:"YouTube",alias:"yt ইউটিউব",host:/(^|\.)(youtube\.com|youtu\.be)$/,url:h=>"https://www.youtube.com/@"+h,svg:'<path fill="#fff" d="M9.500 7.500v9l7.500-4.500z"/>'},
 x:{n:"X",alias:"twitter টুইটার এক্স",host:/(^|\.)(x\.com|twitter\.com)$/,url:h=>"https://x.com/"+h,svg:'<path fill="none" stroke="#fff" stroke-width="1.700" d="M5.500 5.500h3.200l9.800 13h-3.200zM18 5.500l-5.200 5.700M11 13l-5 5.500"/>'},
 tiktok:{n:"TikTok",alias:"tik tok টিকটক",host:/(^|\.)tiktok\.com$/,url:h=>"https://www.tiktok.com/@"+h,svg:'<path fill="none" stroke="#fff" stroke-width="2.500" d="M13 4.500v10.300a3.300 3.300 0 11-3.300-3.300M13 4.500c.3 2.700 2.100 4.300 4.800 4.500"/>'},
 linkedin:{n:"LinkedIn",alias:"লিংকডইন",host:/(^|\.)linkedin\.com$/,url:h=>"https://www.linkedin.com/company/"+h,svg:'<path fill="#fff" d="M6 10h2.500v8H6zM7.250 6a1.450 1.450 0 110 2.900 1.450 1.450 0 010-2.900zM10.500 10h2.400v1.100c.5-.8 1.400-1.300 2.500-1.300 2.100 0 3.100 1.300 3.100 3.600V18H16v-4.200c0-1.200-.4-1.900-1.400-1.900s-1.600.7-1.600 1.900V18h-2.500z"/>'},
 github:{n:"GitHub",alias:"code repo project গিটহাব",host:/(^|\.)github\.com$/,url:h=>"https://github.com/"+h,svg:'<path fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M9.500 8L5.500 12l4 4M14.500 8l4 4-4 4"/>'},
 web:{n:"Website",alias:"web blog news",host:/$^/,url:h=>"https://"+h,svg:'<g fill="none" stroke="#fff" stroke-width="1.600"><circle cx="12" cy="12" r="7"/><path d="M5 12h14M12 5c4 4 4 10 0 14M12 5c-4 4-4 10 0 14"/></g>'}
};
PLAT.report={n:"Report",alias:"report call interview document field রিপোর্ট",host:/$^/,url:()=>"",svg:'<g fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5h8a1.500 1.500 0 0 1 1.500 1.500v11A1.500 1.500 0 0 1 16 19H8a1.500 1.500 0 0 1-1.500-1.500v-11A1.500 1.500 0 0 1 8 5z"/><path d="M9.500 9.500h5M9.500 12.500h5M9.500 15.500h3"/></g>'};
const logo=k=>`<span class="lg lg-${k}" title="${PLAT[k].n}">${g(PLAT[k].svg)}</span>`;

// What a link tells us without opening it.
const NOT_NAME=/^(share|watch|groups|reel|reels|p|photo|photos|story\.php|permalink\.php|profile\.php|photo\.php|stories|shorts|playlist|people|pages|post|results|intent|login|i|t|tv|hashtag|explore|events|marketplace|search|v|video|videos|live|channel|c|user|embed|feed|posts|home)?$/i;
function parseLink(u){
 const none={platform:"web",handle:"",profileUrl:"",isProfile:false};
 try{
  const x=new URL(u),k=Object.keys(PLAT).find(k=>PLAT[k].host.test(x.hostname));let s=x.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if(!k)return none;
  let base="";if(k==="linkedin"){if(/^(company|in|school)$/.test(s[0]))base=s.shift();else s=[]}
  // People and pages without a name of their own are told apart by their number.
  if(k==="facebook"){const i=s[0]==="profile.php"?x.searchParams.get("id"):/^(people|pages)$/.test(s[0])?s[2]:"";if(/^\d+$/.test(i||""))s=[i]}
  if(/^v[mt]\.tiktok/.test(x.hostname)||x.hostname.endsWith("youtu.be")||x.hostname.endsWith("fb.watch"))s=[];
  const h=NOT_NAME.test(s[0]||"")?"":s[0].replace(/^@/,"");
  return{platform:k,handle:h,profileUrl:!h?"":base?`https://www.linkedin.com/${base}/${h}`:PLAT[k].url(h),isProfile:!!h&&s.length===1};
 }catch(e){return none}
}
const ytId=u=>/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})/.exec(u||"")?.[1];
async function readRepo(u){
 const m=/^\/([\w.-]+)\/([\w.-]+)/.exec(new URL(u).pathname);if(!m)return null;
 try{const r=await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}`,{signal:AbortSignal.timeout(7000),referrerPolicy:"no-referrer"});if(!r.ok)return null;const d=await r.json();return{author:d.owner.login,handle:d.owner.login,title:d.full_name,text:repoText(d)}}catch(e){return null}
}
const repoText=d=>[d.description,[d.language,d.license?.spdx_id&&d.license.spdx_id!=="NOASSERTION"?d.license.spdx_id:"",d.pushed_at&&"updated "+d.pushed_at.slice(0,10)].filter(Boolean).join(", "),(d.topics||[]).slice(0,8).map(t=>"#"+t).join(" ")].filter(Boolean).join("\n\n");
// YouTube, TikTok and X share public details about a link. Others need sign-in, so those are typed by hand.
async function readLink(u){
 const k=parseLink(u).platform,api={youtube:"https://www.youtube.com/oembed?format=json&url=",tiktok:"https://www.tiktok.com/oembed?url=",x:"https://publish.x.com/oembed?omit_script=1&url="}[k];if(k==="github")return readRepo(u);if(!api)return null;
 try{
  const r=await fetch(api+encodeURIComponent(u),{signal:AbortSignal.timeout(7000),referrerPolicy:"no-referrer"});if(!r.ok)return null;const d=await r.json();
  const text=k==="x"?new DOMParser().parseFromString(d.html||"","text/html").querySelector("p")?.textContent||"":String(d.title||"");
  return{author:String(d.author_name||""),handle:parseLink(d.author_url).handle||String(d.author_unique_id||""),text,title:k==="youtube"?text:""};
 }catch(e){return null}
}

const acct=(p,w=profOf(p.profile))=>w?.accounts.find(a=>a.platform===p.platform)||{handle:"",url:"",followers:0};
const slug=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,"")||"profile";
const TONES=["#0f5c4d","#b4451a","#3d4fa8","#8a2f62","#5b6b1f","#1f6f94","#6a4aa0"];
const avatar=(w,c="")=>`<span class="av ${c}" style="--a:${w?.type==="unit"&&w.color?w.color:TONES[[...(w?.name||"?")].reduce((a,x)=>(a*31+x.codePointAt(0))%9973,7)%TONES.length]}">${w?.avatar?img(w.avatar):w?.type&&!isPoster(w)?icon(TYPE_ICON[w.type]):esc([...(w?.name||"?").trim()][0]?.toUpperCase()||"?")}</span>`;
const rich=t=>esc(t).replace(/(^|[\s(])((?:https?:\/\/|www\.)(?:(?!&(?:quot|lt|gt|#0?3[49]);)[^\s<])+)|(^|\s)([#@][\p{L}\p{M}\p{N}_.]+)/giu,(_,a,u,b,h)=>{
 if(!u)return`${b}<span class="hash">${h}</span>`;let end="";for(let x;(x=/[.,;:!?।)]$/u.exec(u)?.[0])&&!(x===")"&&u.split("(").length>=u.split(")").length);u=u.slice(0,-1))end=x+end;return`${a}<a class="tl" href="${/^www/i.test(u)?"https://"+u:u}" target="_blank" rel="noopener noreferrer">${u}</a>${end}`});
// A link in a card opens that page and not the card.
addEventListener("click",e=>{if(e.target.closest?.("a.tl"))e.stopPropagation()},true);
function when(s,how){
 const n=dayNo(s);if(n===null)return"";const d=new Date(n*DAY),f=o=>d.toLocaleDateString(LOC(),{timeZone:"UTC",...o}),old=d.getUTCFullYear()!==new Date().getFullYear(),y=old?{year:"numeric"}:{};
 if(how==="ago"||how==="tiny"){const a=Math.max(0,today()-n),[v,w]=a<1?[0,""]:a<7?[a,"day"]:a<30?[Math.floor(a/7),"week"]:a<365?[Math.floor(a/30),"month"]:[Math.floor(a/365),"year"];
  if(how==="tiny")return v?v+({month:"mo",year:"y",week:"w",day:"d"}[w]):"Today";return v?`${v} ${w}${v>1?"s":""} ago`:"Today"}
 return f({month:how==="long"?"long":"short",day:"numeric",...y,...(how==="full"?{month:"long",year:"numeric"}:{})});
}
const S={ // Line icons used inside previews
 like:'<path d="M7 11v9H4v-9zM7 11l4-7.500c1.600 0 2.500 1.200 2.200 2.700L12.500 9.500H18a2 2 0 012 2.400l-1.300 6.500A2 2 0 0116.700 20H7"/>',
 talk:'<path d="M20.500 11.500a8 8 0 01-11.800 7L4 20l1.500-4.500a8 8 0 1115-4z"/>',arrow:'<path d="M13.500 5l7 6.500-7 6.500v-3.800C8 14.200 5.500 15.500 3.500 18c.5-5 3.500-8.500 10-9z"/>',
 heart:'<path d="M12 20.500S3.500 15.500 3.500 9.500A4.500 4.500 0 0112 7a4.500 4.500 0 018.500 2.500c0 6-8.500 11-8.500 11z"/>',plane:'<path d="M21 3.500L10 14.500M21 3.500l-6.500 17.500-4.500-6.500L3 10z"/>',mark:'<path d="M6 3.500h12v17l-6-5-6 5z"/>',
 reply:'<path d="M9 4h6a6.500 6.500 0 01.500 13L10 21v-4H9A6.500 6.500 0 019 4z"/>',re:'<path d="M4 9l3.500-3.500L11 9M7.500 6v9.500a2 2 0 002 2H13M20 15l-3.500 3.500L13 15M16.500 18V8.500a2 2 0 00-2-2H11"/>',bars:'<path d="M5 20v-6M10 20V9M15 20v-9M20 20V4"/>',
 down:'<path d="M17 13V4h3v9zM17 13l-4 7.500c-1.600 0-2.500-1.200-2.200-2.700l.7-3.300H6a2 2 0 01-2-2.400l1.300-6.500A2 2 0 017.300 4H17"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>'
};
const si=k=>g(S[k],'class="si"');
const hasFilm=p=>(p.files||[]).some(f=>/^video\//.test(f.type||"")),playBtn=p=>hasFilm(p)?`<button type="button" class="s-play" data-act="openPost" data-id="${p.id}" aria-label="Play the video">${g('<path fill="#fff" d="M8 5.500v13l11-6.500z"/>')}</button>`:"";
// A post that was shared inside another one is kept in the text after this line. On the card it gets a box of its own, as on the site.
const QUOTED=/(?:^|\n+)(?:Shared from |শেয়ার করা হয়েছে: )([^\n]{1,120}?)(?::\n([\s\S]*)|:?\s*)$/;
function postWords(p,full){
 const m=QUOTED.exec(p.text||""),own=m?p.text.slice(0,m.index).trim():p.text||"",long=t=>t.length>(p.platform==="x"?230:190)||t.split("\n").length>5;
 const more=t=>!full&&p.id&&long(t)?`<button type="button" class="s-more" data-act="openPost" data-id="${p.id}">Show more</button>`:"";
 return{text:own?`<p class="s-text">${rich(own)}</p>${more(own)}`:"",quote:m?`<div class="s-quote"><b dir="auto">${esc(m[1])}</b>${m[2]?`<p class="s-text">${rich(m[2])}</p>${long(own)?"":more(m[2])}`:""}</div>`:""};
}
function pics(p,mode){
 if(!p.media.length)return hasFilm(p)?`<div class="shots n1" style="aspect-ratio:1.780">${playBtn(p)}</div>`:"";const l=p.media.slice(0,4),r=l.length>1?1.25:Math.max(mode==="square"?.8:.75,Math.min(1.910,l[0].w/l[0].h));
 return`<div class="shots n${l.length}" style="aspect-ratio:${r}">${l.map((m,i)=>`<div>${img(m)}${i===3&&p.media.length>4?`<b>+${p.media.length-4}</b>`:""}</div>`).join("")}${playBtn(p)}</div>`;
}
const thumb=p=>p.media[0]?img(p.media[0]):ytId(p.link)?`<img src="https://i.ytimg.com/vi/${ytId(p.link)}/hqdefault.jpg" alt="" draggable="false" loading="lazy" referrerpolicy="no-referrer">`:"";
const n0=v=>num(v)?short(num(v)):"";
const dots=p=>`<button class="pm" data-act="postMenu" data-id="${p.id}" aria-label="Post options" aria-haspopup="menu">${icon("more")}</button>`;

const DRAW={
 facebook:(p,w,a,full)=>`<div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>${when(p.date)}${p.date?" · ":""}${si("globe")}</small></div>${dots(p)}</div>
  ${postWords(p,full).text}${pics(p)}${postWords(p,full).quote}
  ${likes(p)?`<div class="s-count"><span>${num(p.like)?`<i class="r1">${g('<path fill="#fff" d="M7 11v8H4.500v-8zM8.500 19V11l3-6.500c1.500 0 2 1 1.800 2.300L12.800 10H17a1.800 1.800 0 011.800 2.200l-1.200 5.300A1.900 1.900 0 0115.700 19z"/>')}</i><i class="r2">${g('<path fill="#fff" d="M12 18.500S5 14.500 5 9.700A3.700 3.700 0 0112 7.700a3.700 3.700 0 017 2c0 4.800-7 8.800-7 8.800z"/>')}</i>${n0(p.like)}`:""}</span><span>${[n0(p.com)&&n0(p.com)+" comments",n0(p.share)&&n0(p.share)+" shares"].filter(Boolean).join("&ensp;")}</span></div>`:""}
  <div class="s-act"><span>${si("like")}Like</span><span>${si("talk")}Comment</span><span>${si("arrow")}Share</span></div>`,
 instagram:(p,w,a)=>`<div class="s-top"><span class="ring">${avatar(w)}</span><div><b>${esc(a.handle||slug(w.name))}</b>${p.area?`<small>${esc(p.area)}</small>`:""}</div>${dots(p)}</div>
  ${pics(p,"square")||`<div class="s-none">${logo("instagram")}<span>No image saved</span></div>`}
  <div class="s-act"><span>${si("heart")}${n0(p.like)}</span><span>${si("talk")}${n0(p.com)}</span><span>${si("plane")}${n0(p.share)}</span><span class="end">${si("mark")}</span></div>
  ${p.text?`<p class="s-text"><b>${esc(a.handle||slug(w.name))}</b> ${rich(p.text)}</p>`:""}<small class="s-date">${when(p.date,"long")}</small>`,
 youtube:(p,w,a)=>`<div class="s-video">${thumb(p)||`<div class="s-none">${logo("youtube")}<span>No thumbnail saved</span></div>`}${playBtn(p)}</div>
  <div class="s-title"><h3>${esc(p.title||p.text||"Untitled video")}</h3>${dots(p)}</div>
  <div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>${a.followers?short(a.followers)+" subscribers":"@"+esc(a.handle||slug(w.name))}</small></div><span class="s-sub">Subscribe</span></div>
  <div class="s-act"><span>${si("like")}${n0(p.like)||"Like"}<i></i>${si("down")}</span><span>${si("arrow")}Share</span><span>${si("mark")}Save</span></div>
  <div class="s-desc"><b>${p.views?`<span>${short(p.views)} views</span>`:""}${p.views&&p.date?"&ensp;":""}<span>${when(p.date,"ago")}</span></b>${p.text&&p.title?`<p class="s-text">${rich(p.text)}</p>`:""}</div>
  ${num(p.com)?`<div class="s-desc"><b>Comments</b> ${short(num(p.com))}</div>`:""}`,
 x:(p,w,a,full)=>`<div class="s-x">${avatar(w)}<div><div class="s-name"><b>${esc(w.name)}</b><small>@${esc(a.handle||slug(w.name))}</small>${p.date?`<small class="d">· ${when(p.date)}</small>`:""}${dots(p)}</div>
  ${postWords(p,full).text}${pics(p)}${postWords(p,full).quote}
  <div class="s-act"><span>${si("reply")}${n0(p.com)}</span><span>${si("re")}${n0(p.share)}</span><span>${si("heart")}${n0(p.like)}</span><span>${si("bars")}${n0(p.views)}</span><span>${si("mark")}</span></div></div></div>`,
 tiktok:(p,w,a)=>`<div class="s-tt">${thumb(p)}${playBtn(p)}${dots(p)}<div class="rail">${avatar(w)}<span>${g(S.heart,'class="fill"')}${n0(p.like)}</span><span>${g(S.talk,'class="fill"')}${n0(p.com)}</span><span>${g(S.mark,'class="fill"')}</span><span>${g(S.arrow,'class="fill"')}${n0(p.share)}</span></div>
  <div class="cap"><b>${esc(a.handle||slug(w.name))}</b>${p.date?` · ${when(p.date)}`:""}<p class="s-text">${rich(p.text)}</p>${p.views?`<small>${short(p.views)} views</small>`:""}</div></div>`,
 linkedin:(p,w,a,full)=>`<div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>${a.followers?short(a.followers)+" followers":esc(w.field)}</small><small>${when(p.date,"tiny")}${p.date?" · ":""}${si("globe")}</small></div>${dots(p)}</div>
  ${postWords(p,full).text}${pics(p)}${postWords(p,full).quote}
  ${likes(p)?`<div class="s-count"><span>${num(p.like)?`<i class="r1">${g('<path fill="#fff" d="M7 11v8H4.500v-8zM8.500 19V11l3-6.500c1.500 0 2 1 1.800 2.300L12.800 10H17a1.800 1.800 0 011.800 2.200l-1.200 5.300A1.900 1.900 0 0115.700 19z"/>')}</i>${n0(p.like)}`:""}</span><span>${[n0(p.com)&&n0(p.com)+" comments",n0(p.share)&&n0(p.share)+" reposts"].filter(Boolean).join(" · ")}</span></div>`:""}
  <div class="s-act"><span>${si("like")}Like</span><span>${si("talk")}Comment</span><span>${si("re")}Repost</span><span>${si("plane")}Send</span></div>`,
 web:(p,w,a,full)=>`<div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>${p.link?esc(host(p.link).split("/")[0]):"Website"}${p.date?" · "+when(p.date):""}</small></div>${dots(p)}</div>${pics(p)}
  ${p.title?`<h3>${esc(p.title)}</h3>`:""}${postWords(p,full).text}${postWords(p,full).quote}
  ${likes(p)?`<div class="s-act"><span>${si("heart")}${n0(p.like)||0}</span><span>${si("talk")}${n0(p.com)||0}</span><span>${si("arrow")}${n0(p.share)||0}</span></div>`:""}`
};
// A report has no likes. It shows when, where and how good it is.
DRAW.github=(p,w,a,full)=>`<div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>GitHub${p.date?" · "+when(p.date):""}</small></div>${dots(p)}</div>${pics(p)}${p.title?`<h3>${esc(p.title)}</h3>`:""}${postWords(p,full).text}<div class="s-act"><span title="Stars">${g('<path d="M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700 9.600 9z"/>','class="si"')}${n0(p.like)||0}</span><span title="Copies">${si("re")}${n0(p.share)||0}</span>${(p.files||[]).some(f=>/\.zip$/i.test(f.name))?`<span class="end">${icon("folder")}zip</span>`:""}</div>`;
DRAW.report=(p,w)=>`<div class="s-top">${avatar(w)}<div><b>${esc(w.name)}</b><small>${p.date?has("staff")?dtg(p.date,p.time):when(p.date)+(p.time?" "+p.time:""):"Report"}</small></div>${dots(p)}</div>${p.title?`<h3>${esc(p.title)}</h3>`:""}${p.text?`<p class="s-text">${rich(p.text)}</p>`:""}${pics(p)}<div class="s-rep">${p.lat!=null?`<small>${posText(p)}</small>`:""}</div>`;
function social(p,full,w=profOf(p.profile)||{name:"Unknown",accounts:[]}){
 const c=!full&&p.comments.filter(c=>c.text).sort((a,b)=>b.like-a.like)[0];
 return`<div class="soc soc-${p.platform}${full?" full":""}">${DRAW[p.platform](p,w,acct(p,w),full)}${c?`<div class="s-cmt">${avatar(c)}<div><b>${esc(c.name)}</b><span>${rich(c.text)}</span></div></div>`:""}</div>`;
}
