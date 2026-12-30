// Lets the person point at one post, then reads that post from the screen. Nothing is opened, scrolled or clicked for them.
(()=>{
if(window.dossierPick&&window.dossierLive?.()){if(!window.dossierAuto||window.dossierAsk)window.dossierPick();window.dossierAsk=false;return}
const live=()=>{try{return!!chrome.runtime?.id}catch(e){return false}};window.dossierLive=live;
let shots=false,marks=new Set,cases=[],bn=/^bn/i.test(document.documentElement.lang||navigator.language),topics=[];const say=(en,b)=>bn?b:en;
// Fails quietly when the extension was updated while this page was open.
const send=async m=>{try{return await chrome.runtime.sendMessage(m)}catch(e){return null}};
// The same button works on X, where the parts of a post have other names.
const X=/^(x|twitter)\.com$/.test(location.hostname),Y=/(^|\.)youtube\.com$/.test(location.hostname),site=X?"x":Y?"youtube":"facebook",isFilm=e=>e.tagName!=="IMG";
const ART='[role="article"]',UNIT='[aria-posinset],[data-pagelet^="FeedUnit"],[data-pagelet^="TimelineFeedUnit"]';
const MSG=X?'[data-testid="tweetText"]':'[data-ad-rendering-role="story_message"],[data-ad-comet-preview="message"],[data-ad-preview="message"]';
const NAME=Y?'ytd-channel-name,#channel-name,yt-reel-channel-bar-view-model':X?'[data-testid="User-Name"]':'[data-ad-rendering-role="profile_name"]',VIEWER=X||Y?/^$/:/^\/(photo|reel|watch)|\/(videos|photos)\//,BIG='img[data-visualcompletion="media-vc-image"]';
const MORE=/^(see more|আরও দেখুন|আরো দেখুন)$/i,clean=s=>(s||"").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,"").trim();
// The heading of the window a post opens in.
const TITLE=/^(.{1,120}?)(?:['’]s? post|[- ]?(?:এর|র) পোস্ট)$/i;
// A comment says so in its label. Where that is missing, the number of the comment in the link on its time tells.
const isNote=a=>/comment|reply|কমেন্ট|মন্তব্য|উত্তর|জবাব|রিপ্লাই/i.test(a.getAttribute("aria-label")||"")||!X&&!Y&&a.matches(ART)&&!a.matches(UNIT)&&[...a.querySelectorAll('a[href*="comment_id="]')].some(l=>l.closest(ART)===a)&&![...a.querySelectorAll(MSG+","+NAME)].some(m=>m.closest(ART)===a);
const seen=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1};
const text=e=>clean(e?.innerText);
const area=v=>{const r=v.getBoundingClientRect();return Math.max(0,Math.min(innerWidth,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(innerHeight,r.bottom)-Math.max(0,r.top))},inView=l=>l.filter(area).sort((a,b)=>area(b)-area(a))[0];
// Facebook wraps outside links and shortens long ones. This gives the real address.
const outside=a=>{try{const u=new URL(a.href);if(Y&&u.pathname==="/redirect"){const q=u.searchParams.get("q")||"";return/^https?:/.test(q)?q:""}if(!/^lm?\.facebook\.com$/.test(u.hostname))return"";const t=new URL(u.searchParams.get("u"));if(!/^https?:$/.test(t.protocol))return"";t.searchParams.delete("fbclid");return t.href}catch(e){return""}};
// A long link to another part of Facebook is shortened too, without a wrapping. YouTube draws a link to another video as its icon and title.
const inside=a=>{try{const u=new URL(a.href);if(Y)return/(^|\.)youtube\.com$/.test(u.hostname)&&/^\/(watch|shorts\/|live\/|playlist)/.test(u.pathname)&&(/^https?:.*(…|\.\.\.)/.test(text(a))||a.querySelector("img")||/^•/.test(text(a)))?u.href:"";if(!/(^|\.)facebook\.com$/.test(u.hostname)||!/^https?:.*(…|\.\.\.)/.test(text(a)))return"";[...u.searchParams.keys()].forEach(k=>/^__/.test(k)&&u.searchParams.delete(k));return u.href}catch(e){return""}};
// Text as people see it, with emoji (which are pictures there) and whole links.
function words(e){
 if(!e)return"";if(!e.querySelector('img[alt],a[href*="l.php"],a[href*="//t.co/"],a[href*="/redirect?"]')&&![...e.querySelectorAll("a[href]")].some(inside))return text(e);let out="";const nl=()=>{if(out&&!out.endsWith("\n"))out+="\n"};
 const go=n=>{if(n.nodeType===3){out+=/^(pre|break)/.test(getComputedStyle(n.parentElement).whiteSpace)?n.data:n.data.replace(/\s+/g," ");return}if(n.nodeType!==1)return;if(n.tagName==="BR"){out+="\n";return}if(n.tagName==="IMG"){out+=n.alt||"";return}
  if(n.tagName==="A"){if(X&&/^https?:/.test(n.textContent)){out+=n.textContent.replace("…","");return}const u=outside(n)||inside(n),t=text(n);if(u&&(Y||/^https?:|…|\.\.\./.test(t))){out+=u;return}}
  const d=getComputedStyle(n).display;if(d==="none")return;const b=/^(block|flex|grid|list-item)$/.test(d);if(b)nl();n.childNodes.forEach(go);if(b)nl()};
 go(e);return clean(out.replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n"));
}

// Where one post ends and the next begins. Facebook often leaves its marks out, and then only what a post has once can tell: one author (two when it is a shared post), one Like and one Share.
const AREA='[role="main"],[role="feed"],[role="navigation"],[role="banner"],[role="complementary"],[role="dialog"]',ONCE=[/^leave a comment/i,/^(like|remove [a-z]+|লাইক|লাইক করুন|পছন্দ করুন)$/i,/^(share|send this to|শেয়ার)/i];
const mine=e=>{const a=e.closest(ART);return!a||!isNote(a)},top1=(e,s)=>[...e.querySelectorAll(s)].filter(x=>mine(x)&&!x.parentElement.closest(s)),HEAD="h2,h3,h4",heads=e=>[...e.querySelectorAll(HEAD)].filter(x=>mine(x)&&!x.querySelector(NAME)&&!x.closest(NAME)&&x.querySelector('a,strong,[role="link"]')&&clean(x.textContent));
const ends=e=>{const l=[...e.querySelectorAll('[role="button"][aria-label]')].filter(mine).map(b=>b.getAttribute("aria-label").trim());const w=[...e.querySelectorAll('[role="button"]:not([aria-label])')].filter(mine).map(b=>b.textContent.trim());return Math.max(l.some(t=>/^(একটি )?(কমেন্ট|মন্তব্য) (করুন|লিখুন|দিন|যোগ করুন)$/.test(t))?1:0,...ONCE.map(r=>l.filter(t=>r.test(t)).length),...[/^(comment|কমেন্ট|মন্তব্য)$/i,/^(share|শেয়ার)$/i].map(r=>w.filter(t=>r.test(t)).length),...["like","comment","share"].map(k=>top1(e,`[data-ad-rendering-role="${k}_button"]`).length))};
const many=e=>ends(e)>1||top1(e,NAME).length>2||top1(e,MSG).length>2||top1(e,UNIT).length>1;
// The first words of a post without marks. Facebook puts one post after another in the same window, so the window itself cannot tell them apart.
const opening=p=>p===document.body?null:[...p.querySelectorAll('div[dir="auto"]')].find(e=>mine(e)&&!e.closest('h1,h2,h3,h4,a,[role="button"],[role="textbox"],form')&&clean(e.textContent).length>15);
// From a spot on the page outward: the first part with an author and a Like is the whole post. It grows only by its own comments, never by another picture, author or text.
function around(el){
 const has=e=>top1(e,NAME).length||heads(e).length,sum=e=>[top1(e,NAME).length,heads(e).length,top1(e,MSG).length,[...e.querySelectorAll("img,video")].filter(i=>mine(i)&&i.getBoundingClientRect().width>=140).length].join();let part=null;
 for(let e=el;e&&e!==document.body&&!e.matches(AREA)&&!e.querySelector(AREA)&&!many(e);e=e.parentElement){
  if(has(e)&&ends(e)){const s=sum(e);let g=e;for(let u=e.parentElement;u&&u!==document.body&&!u.matches(AREA)&&!u.querySelector(AREA)&&!many(u)&&sum(u)===s;u=u.parentElement)g=u;return[isNote(g)?null:g,null]}
  if(top1(e,NAME).length===1&&!isNote(e))part=e}
 return[null,part];
}
// A photo or a film that is open by itself: the part that holds it with its author. The page it was opened from is still there behind it.
function viewed(){
 const v=inView([...document.querySelectorAll(BIG)])||inView([...document.querySelectorAll("video")]);
 for(let e=v;e&&e!==document.body&&!many(e);e=e.parentElement)if((top1(e,NAME).length||heads(e).length)&&ends(e))return e;return null;
}
// Comments are articles inside the article of the post, so the outermost one is the post.
function postAt(el){
 if(X)return el?.closest?.('article[data-testid="tweet"]')||null;
 if(Y)return!postLink(location.href)?null:SHORT()?inView([...document.querySelectorAll("ytd-reel-video-renderer")])||null:el?.closest?.("ytd-watch-flexy #primary")||(el?.closest?.("ytd-watch-flexy #player-full-bleed-container")?document.querySelector("ytd-watch-flexy #primary"):null);
 if(!el?.closest)return null;const view=VIEWER.test(location.pathname)&&!/^\/reel/.test(location.pathname)&&viewed();if(view&&view.contains(el))return view;
 let best=el.closest(UNIT);if(best&&!many(best))return best;best=null;
 for(let e=el.closest(ART);e;e=e.parentElement?.closest(ART))if(!isNote(e)&&!many(e))best=e;
 if(best)return best;
 const[whole,part]=around(el);if(whole)return whole;
 // A post that is open in a window: the feed is still behind it, so the search never goes past that window.
 const box=el.closest('[role="dialog"]');if(box)return part&&many(box)?part:box.querySelector(MSG)||ends(box)?box:part;
 const main=postLink(location.href)?el.closest('[role="main"]'):null;if(main?.querySelector(MSG)&&!many(main))return main;
 if(part)return part;
 if(!VIEWER.test(location.pathname)||!el)return null;
 // A reel: the smallest part of the page that holds the video in view and the name of who made it.
 if(/^\/reel/.test(location.pathname)){const v=inView([...document.querySelectorAll("video")]);for(let e=v;e&&e!==document.body;e=e.parentElement)if([...e.querySelectorAll("h2,h3")].some(h=>seen(h)&&text(h)))return e}
 return document.body;
}
function postLink(h){
 try{
  const u=new URL(h,location.href);if(Y){const v=/^\/shorts\/([\w-]{11})/.exec(u.pathname)?.[1],w=u.pathname==="/watch"?/^[\w-]{11}$/.exec(u.searchParams.get("v")||"")?.[0]:/^\/live\/([\w-]{11})/.exec(u.pathname)?.[1]||h===location.href&&/^\/.+\/live\/?$/.test(u.pathname)&&document.querySelector("ytd-watch-flexy:not([hidden])[video-id]")?.getAttribute("video-id");return v?"https://www.youtube.com/shorts/"+v:w?"https://www.youtube.com/watch?v="+w:""}
  if(X){const m=/^\/(\w+)\/status\/(\d+)/.exec(u.pathname);return m&&/^(x|twitter)\.com$/.test(u.hostname)?`https://x.com/${m[1]}/status/${m[2]}`:""}
  if(!/(^|\.)facebook\.com$/.test(u.hostname))return"";
  if(!/\/(posts|permalink|videos|reel)\/[^/]+|\/(permalink|story)\.php|\/photo(\.php)?\/?$|\/watch(\/live)?\/?$|\/photos\/([^/]+\/)?\d{6,}\/?$/.test(u.pathname))return"";
  if(/\/(permalink|story)\.php/.test(u.pathname)&&!u.searchParams.get("story_fbid"))return"";
  if(/\/photo(\.php)?\/?$/.test(u.pathname)&&!u.searchParams.get("fbid")||/\/watch/.test(u.pathname)&&!u.searchParams.get("v"))return"";
  const keep=["story_fbid","id","fbid","v"];[...u.searchParams.keys()].forEach(k=>keep.includes(k)||u.searchParams.delete(k));u.hash="";return u.href;
 }catch(e){return""}
}
// A date may be written as a label, as text, or drawn as a picture of text. These are the ways a screen reader finds it.
const shown=a=>[a.getAttribute("aria-label"),text(a),...[a,...a.querySelectorAll("[aria-labelledby]")].flatMap(e=>(e.getAttribute("aria-labelledby")||"").split(/\s+/)).filter(Boolean).map(i=>document.getElementById(i)?.textContent),...[...a.querySelectorAll("use")].map(u=>{const i=(u.getAttribute("href")||u.getAttribute("xlink:href")||"").replace(/^#/,"");return i&&document.getElementById(i)?.textContent})].filter(Boolean);
// The pictures people put in a comment. The faces beside comments are smaller than these. pk tells two pictures without words apart.
const pkOf=u=>{try{return new URL(u).pathname.split("/").pop().slice(0,120)}catch(e){return""}},sizeOf=c=>(c.pics?.length||0)*1e5+c.text.length;
const picsIn=l=>[...new Map(l.filter(i=>{const r=i.getBoundingClientRect(),u=i.currentSrc||i.src;return r.width>=70&&r.height>=50&&/^https:/.test(u)&&(X||i.naturalWidth>=100||!i.naturalWidth)}).map(i=>i.currentSrc||i.src).map(u=>[pkOf(u),u])).values()].slice(0,4);
// What is kept, remembered for each site. notes: "pick" keeps only the comments the person chose, "all" those that are open, "none" keeps none. video and text are for YouTube.
const KEEP=Y?"yt":X?"keepX":"keepFb";let yt={video:true,text:true,notes:"pick"};const setYt=o=>{Object.assign(yt,o);try{chrome.storage.local.set({[KEEP]:{...yt}})}catch(e){}ytChanged()};
// The chosen comments of each post. A post is known by its link, or on Facebook, where the link often comes late, by its first words.
const picks=new Map,picksOf=k=>picks.get(k)||picks.set(k,new Map).get(k),nid=n=>n.pk||n.name+"\n"+n.text;
const cuts=new WeakMap,CUT=/\s*(…|\.\.\.)?\s*(see more|আরও দেখুন|আরো দেখুন)$/i;const nums=new WeakMap;let numNext=0;const keyOf=p=>{if(Y)return postLink(location.href);if(X)return postLink([...p.querySelectorAll("a[href*='/status/'] time")].find(t=>!t.closest('div[role="link"]'))?.closest("a")?.href||location.href);const t=sign(p);if((p.querySelector(MSG)||opening(p))&&t.length>15){if(t.length<60&&CUT.test(clean((p.querySelector(MSG)||opening(p)).textContent)))cuts.set(p,t);const k=cuts.get(p);return k&&t.startsWith(k)?k:t}if(!nums.has(p))nums.set(p,++numNext);return t+"|"+nums.get(p)};
const theNotes=(k,all)=>yt.notes==="none"?[]:yt.notes==="pick"?[...picksOf(k).values()].filter(n=>!n.old):all();
const byWords=n=>n.name+"\n"+n.text,keptIn=(l,n)=>l.get(n.id)||l.get(byWords(n));
let picsToo=true;const NOPIC=()=>say("(picture)","(ছবি)");
// Fetches those pictures, a few at a time. A comment whose picture does not come is still kept.
async function withPics(l){
 const todo=picsToo?l.filter(c=>c.pics?.length).slice(0,60):[],have=new Map;
 const one=async u=>{let d="";if(X)try{const v=new URL(u);if(v.searchParams.has("name")){v.searchParams.set("name","large");d=(await send({do:"image",url:v.href}))?.url}}catch(e){}else if(!Y)try{const r=await fetch(u,{cache:"force-cache",credentials:"omit",signal:AbortSignal.timeout(8000)}),b=await r.blob();if(r.ok&&/^image\//.test(b.type)&&b.size<8e6)d=await asData(b)}catch(e){}d||=(await send({do:"image",url:u}))?.url;return d?(await putImages([d]))[0]:null};
 let at=0;await Promise.all([1,2,3,4].map(async()=>{while(at<todo.length){const c=todo[at++],got=[];for(const u of c.pics){const p=await one(u).catch(()=>null);if(p)got.push(p)}have.set(c,got)}}));
 return l.map(c=>({name:c.name,like:c.like,id:c.id,pk:c.pk||"",re:c.re||"",rn:c.rn||"",pics:have.get(c)||[],text:c.text||(have.get(c)?.length?"":NOPIC())}));
}
// Who wrote a comment. A link inside its words is somebody who is spoken about. One without a profile, such as an anonymous one in a group, has no link on the name.
const byOf=a=>{const own=e=>e.closest(ART)===a,in1=l=>{const d=l.closest('div[dir="auto"]');return!!d&&text(d)!==text(l)},pick=s=>[...a.querySelectorAll(s)].filter(e=>own(e)&&!in1(e)&&!e.closest('[role="button"]')).map(text).find(s=>s&&!dateOf(s));return(pick("a[href]")||/^(?:comment|reply) by (.+?)(?: to .+)? (?:\d+|an?|just|about|yesterday)\b/i.exec(clean(a.getAttribute("aria-label")))?.[1]||pick('span[dir="auto"]')||"").slice(0,120)};
// Who wrote the comment that a reply on Facebook answers.
const answered=(a,id)=>{const e=[...(postAt(a)||document).querySelectorAll(ART)].find(x=>x!==a&&isNote(x)&&[...x.querySelectorAll('a[href*="comment_id="]')].some(l=>l.closest(ART)===x&&l.href.includes("comment_id="+id)&&!/reply_comment_id=/.test(l.href)));return e?byOf(e):""};
// What stands on the page now, so comments that were kept before can be put under the ones they answer.
const mendOf=el=>{if(yt.notes!=="pick")return[];const l=Y?notesY():X?(T?.l||[]).map(n=>({...n,re:T.root?T.id:"",rn:T.root?T.post?.who||"":""})):el?[...el.querySelectorAll(ART)].filter(a=>a!==el&&isNote(a)&&seen(a)).map(note):[];return l.filter(n=>n.text).slice(0,300).map(n=>({name:n.name,text:n.text,like:n.like,pk:n.pk,re:n.re||"",rn:n.rn||""}))};
// One comment that is open on the screen.
function note(a){
 const own=e=>e.closest(ART)===a,name=byOf(a);
 const box=[...a.querySelectorAll('div[dir="auto"]')].filter(e=>own(e)&&!e.closest('[role="button"],[role="textbox"],form')&&!e.parentElement.closest('div[dir="auto"]')&&text(e)!==name);
 const like=[...a.querySelectorAll("[aria-label]")].filter(own).map(e=>/([\d০-৯][\d০-৯.,]*\s*[KM]?)\s*(reactions?|টি প্রতিক্রিয়া|জন)/i.exec(e.getAttribute("aria-label"))?.[1]).find(Boolean)||"";
 const pics=picsIn([...a.querySelectorAll("img")].filter(i=>own(i)&&!box.some(b=>b.contains(i))));
 // Facebook writes the number of a comment, and of the one it answers, in the link on its time.
 const u=[...a.querySelectorAll('a[href*="comment_id="]')].filter(own).map(e=>{try{return new URL(e.href).searchParams}catch(x){}}).find(p=>p?.get("comment_id")),top=u?.get("comment_id")||"",sub=u?.get("reply_comment_id")||"";
 return{pics,pk:sub||top||pkOf(pics[0]),re:sub?top:"",rn:sub?answered(a,top):"",name,text:box.map(words).filter(Boolean).join("\n").replace(/\s*(see more|আরও দেখুন|আরো দেখুন)$/i,""),like};
}
// Only dates that are written out for the reader are used. An unclear one is left empty rather than guessed.
function dateOf(s){
 s=clean(s).replace(/[০-৯]/g,c=>c.charCodeAt(0)-0x9e6);const now=new Date,iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`,back=ms=>iso(new Date(now-ms));
 let m=/^(\d+)\s*(m|mins?|minutes?|h|hrs?|hours?|d|days?|w|weeks?|মিনিট|ঘণ্টা|ঘন্টা|দিন|সপ্তাহ)(\s*(ago|আগে))?$/i.exec(s);
 if(m)return back(m[1]*(/^(m|মি)/i.test(m[2])?6e4:/^(h|ঘ)/i.test(m[2])?36e5:/^(d|দি)/i.test(m[2])?864e5:6048e5));
 if(/^(just now|এইমাত্র)$/i.test(s))return iso(now);if(/^(yesterday|গতকাল)/i.test(s))return back(864e5);
 // A whole month or its short form, so that a name such as Marina is not read as March.
 const EN=["january","february","march","april","may","june","july","august","september","october","november","december"],BN=["জানু","ফেব","মার্চ","এপ্রি","মে","জুন","জুল","আগ","সেপ","অক্ট","নভে","ডিসে"];
 const mon=w=>{const l=w.toLowerCase(),e=l.length>2?EN.findIndex(m=>m.startsWith(l)||l==="sept"&&m[0]==="s"):-1;return e>=0?e:BN.findIndex((b,i)=>i===2||i===4||i===5?w===b:w.startsWith(b))};
 const W="([A-Za-z\\u0980-\\u09ff]{2,})";let d,w,y;
 if(m=new RegExp(`^(?:${W},?\\s+)?(\\d{1,2})\\s+${W}(?:,?\\s+(\\d{4}))?(?=$|[\\s,])`).exec(s)){d=m[2];w=m[3];y=m[4]}
 if((!w||mon(w)<0)&&(m=new RegExp(`^(?:${W},\\s+)?${W}\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?(?=$|[\\s,])`).exec(s))){w=m[2];d=m[3];y=m[4]}
 if(!w||mon(w)<0||d<1||d>31)return"";
 const r=new Date(y||now.getFullYear(),mon(w),d);if(!y&&r>now)r.setFullYear(r.getFullYear()-1);return iso(r);
}
const timeOf=s=>{const m=/(\d{1,2}):(\d\d)\s*(am|pm)?/i.exec(clean(s).replace(/[০-৯]/g,c=>c.charCodeAt(0)-0x9e6).replace(/\u202f/g," "));if(!m)return"";let h=+m[1];if(m[3])h=h%12+(/pm/i.test(m[3])?12:0);return h<24?String(h).padStart(2,"0")+":"+m[2]:""};
const called=e=>words(e?.querySelector("a")||e?.querySelector('div[dir]')||e).split("\n")[0].slice(0,120),idOf=u=>/\/status\/(\d+)/.exec(u||"")?.[1]||"";
// The replies on the screen now. X takes away what is scrolled past, also the post itself, so c remembers which side of it each one was on: -1 above, 1 a reply, 2 a suggestion after the replies.
function replies(c){
 const all=[...document.querySelectorAll('article[data-testid="tweet"],[data-testid="cellInnerDiv"] h2')].filter(e=>!e.closest('[role="dialog"]')).map(e=>({e,y:e.getBoundingClientRect().top+scrollY,id:e.tagName==="H2"?"":idOf([...e.querySelectorAll("a[href*='/status/'] time")].find(t=>!t.closest('div[role="link"]'))?.closest("a").href)})).sort((a,b)=>a.y-b.y),l=[];
 const known=all.find(x=>c.side.has(x.id)),end=all.find(x=>x.e.tagName==="H2");let s=all.some(x=>x.id===c.id)?-1:known?c.side.get(known.id):end?1:c.end&&all[0]?.y>c.end?2:c.top!=null&&all[0]?.y>c.top?1:-1;
 for(const{e,y,id}of all){
  if(e.tagName==="H2"){if(s===1){s=2;c.end=y}continue}if(id===c.id){s=1;c.top=y;c.me?.(e);continue}if(!id)continue;c.side.set(id,s);if(s<0)c.up?.(e);if(s!==1)continue;
  const its=s=>[...e.querySelectorAll(s)].filter(i=>!i.closest('div[role="link"]')),m=its(MSG)[0],name=called(e.querySelector(NAME)),pics=picsIn(its('[data-testid="tweetPhoto"] img').filter(i=>/pbs\.twimg\.com\/media\//.test(i.src))),t=m?words(m):its('[data-testid="videoPlayer"]').length?say("(video)","(ভিডিও)"):its('[data-testid="tweetPhoto"]').length&&!pics.length?NOPIC():"";
  if(name&&(t||pics.length))l.push({id,...(c.els?{e}:{}),pk:id,pics,name,text:t,like:/[\d০-৯][\d০-৯.,]*\s*[KMB]?/i.exec(e.querySelector('[data-testid="like"],[data-testid="unlike"]')?.getAttribute("aria-label")||"")?.[0]||""});
 }
 return{l,end:!!end&&s===2};
}
function readX(post){
 const own=(s,k)=>[...post.querySelectorAll(s)].filter(e=>!quote?.contains(e)!==!!k),quote=[...post.querySelectorAll('div[role="link"]')].find(e=>e.querySelector(NAME));
 const name=own(NAME)[0],stamp=own("time").map(t=>t.closest("a")).find(a=>a&&postLink(a.href)),t=stamp?.querySelector("time")||own("time")[0],link=stamp?postLink(stamp.href):postLink(location.href);
 const d=t?.dateTime?new Date(t.dateTime):null,p=n=>String(n).padStart(2,"0"),n=(s,re=/([\d০-৯][\d০-৯.,]*\s*[KMB]?)/i)=>re.exec(own(s)[0]?.getAttribute("aria-label")||"")?.[1]?.trim()||"",N="([\\d০-৯][\\d০-৯.,]*\\s*[KMB]?)\\s*";
 let said=own(MSG).map(words).filter(Boolean).join("\n");if(quote)said=[said,say("Shared from ","শেয়ার করা হয়েছে: ")+called(quote.querySelector(NAME))+[":",...own(MSG,true).map(words)].join("\n")].filter(Boolean).join("\n\n");
 // A link in a post on X is often only a card. Its heading and address are part of what was posted.
 const card=own('[data-testid="card.wrapper"]')[0],to=card?.querySelector("a[href]");if(to)said=[said,[clean(to.getAttribute("aria-label"))||text(card),to.href].join("\n")].filter(Boolean).join("\n\n");
 const more=[...post.querySelectorAll('[data-testid="tweet-text-show-more-link"]')],any=s=>{const l=own(s);return l.length||own('[data-testid="videoPlayer"],[data-testid="tweetPhoto"]').length?l:own(s,true)},players=any('[data-testid="videoPlayer"]'),vids=players.length?players.map(e=>e.querySelector("video")||e):any("video"),pics=any('[data-testid="tweetPhoto"] img,[data-testid="card.wrapper"] img').filter(i=>/pbs\.twimg\.com\/(media|card_img)\//.test(i.src)&&!players.some(v=>v.contains(i)||i.closest('[data-testid="tweetPhoto"]')?.contains(v)));
 // Replies are the posts under the one that this page is about.
 const comments=theNotes(link,()=>link&&link===postLink(location.href)?replies({id:idOf(link),side:new Map}).l:[]);
 return{more:more.length?more:null,open:name?.querySelector('[data-testid="icon-lock"]')?"private":"public",person:!name?.querySelector('[data-testid="icon-verified"] linearGradient'),vids,left:"",pics:pics.slice(0,10),
  post:{site,text:said,who:called(name),link,date:d&&!isNaN(d)?`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`:"",time:d&&!isNaN(d)?p(d.getHours())+":"+p(d.getMinutes()):"",like:n('[data-testid="like"],[data-testid="unlike"]'),com:n('[data-testid="reply"]'),share:n('[data-testid="retweet"],[data-testid="unretweet"]'),views:n('a[href$="/analytics"]')||n('[role="group"][aria-label]',new RegExp(N+"(?:views?|টি ভিউ|ভিউ)","i")),comments:comments.slice(0,300)}};
}
const covers=new Map;
// What the page of YouTube itself holds about a video, by its number. Asked for when Save or the panel is pressed.
const films0=new Map,SHORT=()=>/^\/shorts\//.test(location.pathname),vidOf=()=>postLink(location.href).slice(-11);
async function learnY(){const id=vidOf(),f=id&&await send({do:"findMeta",film:id});if(f?.id===id)films0.set(id,f)}
// The address changes before the page does. Until the page has the video of the address, it still shows the one before.
const fitsY=()=>SHORT()||["ytd-watch-flexy:not([hidden])","ytd-watch-flexy:not([hidden]) ytd-watch-metadata"].every(s=>{const v=document.querySelector(s)?.getAttribute("video-id");return!v||v===vidOf()});
async function readyY(){for(let i=0;i<40&&!fitsY();i++)await new Promise(f=>setTimeout(f,150));if(fitsY())return true;tell(say("YouTube is still loading this video. Try again in a moment.","YouTube এখনো ভিডিওটি লোড করছে। একটু পরে আবার চেষ্টা করুন।"),null,5000);return false}
// The same from the marks for search engines, when they are those of this video.
function markedY(id){
 for(const s of document.querySelectorAll('script[type="application/ld+json"]'))if(s.textContent.includes(id))try{const o=JSON.parse(s.textContent);if(o["@type"]==="VideoObject"&&String(o.embedUrl).includes("/embed/"+id))return{title:o.name,text:o.description,who:typeof o.author==="string"?o.author:o.author?.name,day:o.uploadDate}}catch(e){}
 const m=k=>document.querySelector(`meta[itemprop="${k}"]`)?.content||"";return[m("identifier"),m("videoId")].includes(id)?{day:m("datePublished")||m("uploadDate")}:{};
}
// The day here, not in California.
const dayY=s=>{const d=/T/.test(s||"")?new Date(s):null,p=n=>String(n).padStart(2,"0");return d&&!isNaN(d)?[`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`,p(d.getHours())+":"+p(d.getMinutes())]:[/^\d{4}-\d\d-\d\d/.exec(s||"")?.[0]||"",""]};
// A number with its unit. YouTube in Bangla writes হা, লা and কো. The K of "25 Kommentare" is no unit.
const numY=s=>{const m=/([\d০-৯][\d০-৯.,]*)\s*(?:([KMB])(?![\p{L}\p{M}])|(হা|লা|লক্ষ|কো))?/iu.exec(s||"");return m?m[1].replace(/[.,]+$/,"")+(m[2]||(m[3]?" "+{হা:"হাজার",লা:"লাখ",লক্ষ:"লাখ",কো:"কোটি"}[m[3]]:"")):""};
// Comments on YouTube with the replies that are open. pk is YouTube's own number of a comment, re that of the one it answers.
function notesY(only){
 const v=vidOf(),pkY=e=>/[?&]lc=([^&]+)/.exec([...e?.querySelectorAll("a[href*='lc=']")||[]].find(a=>a.href.includes(v))?.href||"")?.[1]||"",own=t=>t?.querySelector("ytd-comment-view-model");
 return(only||[...document.querySelectorAll("ytd-comment-view-model")]).filter(seen).map(c=>{const up=c.closest("ytd-comment-thread-renderer")?.parentElement?.closest("ytd-comment-thread-renderer"),box=c.closest("ytd-comment-thread-renderer"),top=own(box)===c?own(up):own(box),pk=pkY(c);
  return{id:pk,pk,re:top?pkY(top):"",rn:top?text(top.querySelector("#author-text")).replace(/^@/,""):"",name:text(c.querySelector("#author-text")).replace(/^@/,""),text:words(c.querySelector("#content-text")),like:numY(text(c.querySelector("#vote-count-middle")))}}).filter(c=>c.pk&&c.text);
}
function readY(post){
 const t=s=>[...post.querySelectorAll(s)].filter(seen).map(text).find(Boolean)||"",num=numY,link=postLink(location.href),id=link.slice(-11),short=SHORT(),own=films0.get(id),f=own||markedY(id),[on,at]=dayY(f.day);
 const box=post.querySelector("#description-inline-expander"),by=[...post.querySelectorAll("ytd-video-owner-renderer a[href^='/'],yt-reel-channel-bar-view-model a[href^='/']")].find(a=>text(a)),more=yt.text&&!own&&box&&[...box.querySelectorAll("#expand")].filter(seen);
 // The full date and count are in the label that shows when the mouse rests on the short ones.
 const tip=clean(post.querySelector("ytd-watch-info-text tp-yt-paper-tooltip")?.textContent||text(post.querySelector("ytd-watch-info-text"))).split(/•|\s{2,}/).map(clean),day=tip.map(s=>dateOf(s)||dateOf(s.replace(/^(premiered|streamed( live)?|started streaming|published|লাইভ|প্রিমিয়ার)( on)?\s+/i,""))).find(Boolean)||"",live=own?own.live:/watching now|দেখছেন/i.test(tip.join(" "))?"now":"",said=()=>clean([...(box?.querySelectorAll("yt-attributed-string,#plain-snippet-text,yt-formatted-string")||[])].filter(e=>seen(e)&&!e.closest("ytd-structured-description-content-renderer,#structured-description")).map(words).find(Boolean)).replace(/\s*(…|\.\.\.)\s*(more|আরও)$/i,"");
 if(!covers.has(id)){const i=new Image;i.src=`https://i.ytimg.com/vi/${id}/hqdefault.jpg`;covers.set(id,i)}
 const like=[...post.querySelectorAll("like-button-view-model button[aria-label]")].filter(b=>!b.closest("ytd-comments")).map(b=>num(b.getAttribute("aria-label"))).find(Boolean)||"";
 return{more:more?.length?more:null,open:own?.closed?"private":"public",person:false,live,vids:yt.video&&!live?[...(short?post.querySelectorAll("video"):document.querySelectorAll("#movie_player video"))].slice(0,1):[],left:"",pics:[covers.get(id)],post:{site,title:!live&&own?.title||(short?t("yt-shorts-video-title-view-model,h2"):t("h1"))||f.title||"",text:!yt.text?"":own?clean(own.text):said()||clean(f.text),who:!short&&by&&text(by).replace(/^@/,"")||f.who||(by?text(by).replace(/^@/,""):""),profile:by?by.href:f.profile||"",link,date:on||day,time:on?at:"",like,com:num(t("ytd-comments-header-renderer #count")||short&&post.querySelector("#comments-button [aria-label]")?.getAttribute("aria-label")),share:"",views:num(tip.find(x=>/view|ভিউ|বার দেখা/i.test(x)))||f.views||"",
  comments:theNotes(link,()=>notesY()).slice(0,300)}};
}
function read(post){
 if(X)return readX(post);if(Y)return readY(post);
 const inner=[...post.querySelectorAll(ART)].filter(a=>a!==post&&(isNote(a)||a.parentElement.closest(ART)));
 const crowd=many(post),front=e=>{const r=e.getBoundingClientRect(),t=document.elementsFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,40)).find(x=>x!==host);return!!t&&(e.contains(t)||t.contains(e)&&t!==document.body&&t!==document.documentElement)};
 // When only the whole page is left to read, nothing is taken from posts that lie behind what is open.
 const own=e=>!inner.some(a=>a.contains(e))&&(!crowd||front(e)),all=s=>[...post.querySelectorAll(s)].filter(own);
 const trim=t=>t.replace(/(\n\s*(·|see (original|translation)|hide (original|translation)|rate this translation|মূল লেখা দেখুন|অনুবাদ দেখুন|এই অনুবাদটি রেটিং দিন)\s*)+$/i,"").replace(/(…|\.\.\.)?\s*(see more|আরও দেখুন|আরো দেখুন)$/i,"").replace(/\s*(see less|কম দেখুন)$/i,"").trim();
 // A shared post has a second author. Without marks the headings with a name tell. A group with its writer under it is one author.
 let names=all(NAME).filter(e=>!e.parentElement.closest(NAME));if(!names.length&&!crowd){const l=heads(post).filter(own),at=(i,r)=>r.test(l[i]?.querySelector("a")?.getAttribute("href")||"");if(l.length>1&&!(at(0,/\/groups\/[^/?]+\/?(\?|$)/)&&at(1,/\/groups\/.+\/user\//)))names=l}
 const from=names[1],after=e=>from&&from.compareDocumentPosition(e)&4,past=e=>names[2]&&names[2].compareDocumentPosition(e)&4;
 let msgs=all(MSG).filter(e=>!e.parentElement.closest(MSG)&&text(e));const marked=msgs.length>0;
 if(!marked)for(const s of['div[dir="auto"]',...(/^\/reel/.test(location.pathname)?['span[dir="auto"]']:[])]){const l=all(s).filter(e=>seen(e)&&text(e)&&!e.closest('h1,h2,h3,h4,a,[role="button"],[role="textbox"],form')&&!/^(public|পাবলিক|original audio|অরিজিনাল অডিও)$/i.test(text(e))).sort((a,b)=>text(b).length-text(a).length);msgs=from?[l.find(e=>!after(e)),l.find(e=>after(e)&&!past(e))].filter(Boolean):l.slice(0,1);if(msgs.length)break}
 // Without marks the longest paragraph was found. The others stand beside it, up to the first part that holds something else.
 if(!marked&&post!==document.body)msgs=msgs.map(m=>{for(let u=m.parentElement;u&&u!==post&&post.contains(u)&&!u.querySelector('h1,h2,h3,h4,a strong,strong a,video,form,[role="textbox"],[role="article"]')&&![...u.querySelectorAll('[role="button"]')].some(b=>!MORE.test(text(b)))&&![...u.querySelectorAll("img")].some(i=>i.getBoundingClientRect().width>=60)&&![...u.querySelectorAll("a[href]")].some(a=>postLink(a.href)&&shown(a).some(dateOf));u=u.parentElement)m=u;return m});
 const msg=msgs[0],inMsg=e=>msgs.some(m=>m.contains(e)),more=msgs.flatMap(m=>[...m.querySelectorAll('[role="button"]')]).filter(b=>MORE.test(text(b)));
 // The words of the shared post are kept apart from those of the person who shared it.
 let said=from?msgs.filter(m=>!after(m)).map(m=>trim(words(m))).join("\n"):marked?msgs.map(m=>trim(words(m))).sort((a,b)=>b.length-a.length)[0]:trim(words(msg));
 if(from){const t=msgs.filter(m=>after(m)&&!past(m)).map(m=>trim(words(m))).join("\n");said=[said,say("Shared from ","শেয়ার করা হয়েছে: ")+text(from.querySelector("strong")||from.querySelector("a")||from).split("\n")[0]+(t?":\n"+t:"")].filter(Boolean).join("\n\n")}
 const card=all('a[href*="l.php"]').filter(a=>!inMsg(a)).map(outside).find(Boolean);if(card&&!said.includes(card))said=[said,card].filter(Boolean).join("\n");
 const name=all('[data-ad-rendering-role="profile_name"]')[0]||all("h2,h3,h4").find(h=>h.querySelector('a,strong,[role="button"],[role="link"]')&&text(h)&&!TITLE.test(text(h)))||all("a strong,strong a").find(e=>text(e)&&!inMsg(e))?.closest("a,strong");
 // In a group the group stands first, and under it the one who wrote it.
 const at0=(name?.querySelector("a")||name?.closest("a"))?.getAttribute("href")||"",writer=/\/groups\/[^/?]+\/?(\?|$)/.test(at0)?all('a[href*="/groups/"][href*="/user/"]').find(a=>!inMsg(a)&&!after(a)&&text(a)&&!dateOf(text(a))):null;
 const titled=()=>{for(const h of post.closest('[role="dialog"]')?.querySelectorAll("h1,h2,h3,span")||[]){const m=TITLE.exec(text(h));if(m)return clean(m[1])}return""};
 const who=(text(writer)||text(name?.querySelector("strong")||name?.querySelector("a")||name?.querySelector('[role="button"],[role="link"]')||name).split("\n")[0]||titled()).slice(0,120);
 const person=!!writer||/\/profile\.php|\/people\/|\/user\//.test((name?.querySelector("a")||name?.closest("a"))?.href||"");
 // A post's own link comes before the links of its photos. The link and the day of a post that is shared in it are not its own.
 const as=all("a[href]").filter(a=>!inMsg(a)&&!after(a)&&!from?.contains(a)),links=as.map(a=>postLink(a.href)).filter(Boolean),rank=u=>/\/posts\/|permalink|story/.test(u)?0:/videos|reel|watch/.test(u)?1:2;
 // The address of the page is that of the post that was opened, not of another one further down. The link on the time is always its own.
 const stamp=as.filter(a=>postLink(a.href)&&shown(a).some(dateOf)).map(a=>postLink(a.href))[0]||"",here=postLink(location.href),link=(here&&!post.matches(UNIT)&&!(stamp&&rank(stamp)<=rank(here))?here:"")||(rank(stamp)<2?stamp:"")||links.sort((a,b)=>rank(a)-rank(b))[0]||"";
 let date="",time="";for(const a of as.filter(a=>postLink(a.href)||/[?&]__cft__/.test(a.href))){const s=shown(a).find(dateOf);if(s){date=dateOf(s);time=timeOf(s);break}}
 // Resting the mouse on the time of a post makes Facebook show the full date.
 const tip=[...document.querySelectorAll('[role="tooltip"]')].map(text).find(s=>dateOf(s)&&/\d{4}|[০-৯]{4}/.test(s));
 if(tip&&as.some(a=>a.matches(":hover")||a.getAttribute("aria-describedby"))){date=dateOf(tip);time=timeOf(tip)}
 // Who can see it, from the label of the small icon beside the date.
 const mark=all("[aria-label],svg title").filter(e=>!after(e)).map(e=>clean(e.getAttribute("aria-label")||e.textContent)).filter(s=>/^shared with|শেয়ার করা হয়েছে|এর সাথে শেয়ার|^(public|friends|your friends|only me|custom|পাবলিক|বন্ধুরা|শুধু আমি)$/i.test(s)).join(" ");
 const open=!mark?"unknown":/public|পাবলিক|সবাই|সর্বজনীন/i.test(mark)?"public":"private";
 const N="([\\d০-৯][\\d০-৯.,]*\\s*(?:[KMB]|হাজার|লাখ|লক্ষ|কোটি)?)",count={},lines=(crowd?"":post.innerText||"").split("\n").map(clean),took=(k,v)=>{if(v&&!count[k])count[k]=v.trim()};
 const skip=new Set([...msgs.flatMap(m=>text(m).split("\n").map(clean)),...inner.flatMap(a=>text(a).split("\n").map(clean))]);
 lines.forEach((l,i)=>{
  if(/^(all reactions|সব প্রতিক্রিয়া|সকল প্রতিক্রিয়া):?$/i.test(l))took("like",new RegExp(`^${N}$`,"i").exec(lines[i+1]||"")?.[1]);if(skip.has(l))return;
  took("com",new RegExp(`^${N}\\s*(comments?|টি কমেন্ট|টি মন্তব্য|কমেন্ট|মন্তব্য)$`,"i").exec(l)?.[1]);took("share",new RegExp(`^${N}\\s*(shares?|টি শেয়ার|শেয়ার)$`,"i").exec(l)?.[1]);took("views",new RegExp(`^${N}\\s*(views?|plays?|ভিউ)$`,"i").exec(l)?.[1]);
 });
 // The still that lies over a video is not a picture of its own.
 const films=all("video").filter(seen).map(v=>v.getBoundingClientRect()),covers=i=>{const r=i.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return films.some(f=>x>f.left&&x<f.right&&y>f.top&&y<f.bottom)};
 let vids=all("video").filter(seen);if(post===document.body||VIEWER.test(location.pathname))vids=[inView(vids)].filter(Boolean);
 const big=VIEWER.test(location.pathname)?[...document.querySelectorAll(BIG)].filter(seen):[],pics=big.length||post===document.body||vids.length&&VIEWER.test(location.pathname)?big:all("img").filter(i=>{const r=i.getBoundingClientRect();return r.width>=140&&r.height>=100&&(i.naturalWidth>=140||!i.naturalWidth)&&!inMsg(i)&&/^https:/.test(i.currentSrc||i.src)&&!covers(i)});
 // Some posts show only a number beside each icon.
 const ACTS={like:/^(like|remove like|লাইক|পছন্দ)/i,com:/^(leave a comment|comment|কমেন্ট|মন্তব্য)/i,share:/^(share|send this to|শেয়ার)/i},acts=all('[role="button"][aria-label]').filter(e=>!e.closest(ART)||!isNote(e.closest(ART))).map(e=>[e,Object.keys(ACTS).find(k=>ACTS[k].test(e.getAttribute("aria-label")))]).filter(a=>a[1]);
 for(const[e,k]of acts){let b=e;while(b.parentElement&&b.parentElement!==post&&post.contains(b.parentElement)&&!acts.some(([x])=>x!==e&&b.parentElement.contains(x)))b=b.parentElement;const t=text(b).split("\n").map(clean).filter(Boolean);took(k,t.find(x=>new RegExp(`^${N}$`,"i").test(x)))}
 const left=all("div,span").map(e=>e.childElementCount?"":clean(e.textContent)).find(s=>/^\+\s?[\d০-৯]+$/.test(s))||"";
 const other=all('[role="button"]').some(b=>/^(see original|মূল লেখা দেখুন)$/i.test(text(b)));
 return{more:more.length?more:null,other,open,person,vids,left,pics:pics.filter((p,i)=>pics.findIndex(q=>q.src===p.src)===i).slice(0,10),post:{site,text:said,who,link,date,time,...count,comments:theNotes(keyOf(post),()=>inner.filter(a=>isNote(a)&&seen(a)).map(note).filter(c=>c.text||c.pics.length)).slice(0,300)}};
}

const asData=b=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});
// The address of the video on the screen, or nothing when it cannot be told for sure.
async function findVideo(v,post,link){
 if(Y)return{id:"",ways:[{page:link||postLink(location.href),len:films0.get((link||"").slice(-11))?.len||v?.duration||0}]};
 const mark=crypto.randomUUID();v.setAttribute("data-dossier-v",mark);post?.setAttribute("data-dossier-p","");
 try{return(await send({do:"findVideo",mark,x:X,len:v.duration||0,id:/\/(?:videos|reel)\/(?:[^/]+\/)?(\d{6,})|[?&]v=(\d{6,})/.exec(link||"")?.slice(1).find(Boolean)}))||{}}finally{v.removeAttribute("data-dossier-v");post?.removeAttribute("data-dossier-p")}
}
// The exact time and address of the post, which the page knows but shows only under the mouse.
async function findMeta(post){
 if(Y)await learnY();if(X||Y)return{};const mark=crypto.randomUUID();post.setAttribute("data-dossier-m",mark);
 try{const m=await send({do:"findMeta",mark}),o={},d=m?.time?new Date(m.time*1000):null,p=n=>String(n).padStart(2,"0");if(d&&d<=Date.now()+864e5){o.date=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;o.time=p(d.getHours())+":"+p(d.getMinutes())}if(m?.url)o.link=postLink(m.url);return o}finally{post.removeAttribute("data-dossier-m")}
}
const calm=ms=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,ms))));
// A picture of the post as it looks now. A long post is taken in up to four parts and the page is put back where it was.
async function shotPost(post){
 if(!shots)return null;const whole=post===document.body;let sc=document.scrollingElement;for(let e=whole?null:post;e&&e!==document.body;e=e.parentElement){if(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY)){sc=e;break}}
 const page=sc===document.scrollingElement,view=()=>{if(whole)return[0,innerHeight];if(page)return[56,innerHeight];const s=sc.getBoundingClientRect();return[Math.max(0,s.top),Math.min(innerHeight,s.bottom)]},self=sc===post,box=()=>{if(whole)return{left:0,top:0,width:innerWidth,height:innerHeight};const r=post.getBoundingClientRect();return self?{left:r.left,top:r.top-sc.scrollTop,width:r.width,height:sc.scrollHeight}:r};
 const from=sc.scrollTop,parts=[];let y=0,moved=false,b=box(),v=view();host.style.visibility="hidden";
 try{
  for(let n=0;n<4;n++){
   b=box();v=view();if(n||b.top<v[0]||b.top+b.height>v[1]){sc.scrollTop+=b.top+y-v[0];moved=true}
   await calm(n?560:moved?120:0);b=box();v=view();const a=Math.max(y,v[0]-b.top),z=Math.min(b.height,v[1]-b.top);if(z-a<2)break;
   const s=await send({do:"shot"});if(!s?.url)return null;const i=await load(s.url);parts.push({i,k:i.width/innerWidth,a,z,top:b.top,left:Math.max(0,b.left),w:Math.min(innerWidth,b.left+b.width)-Math.max(0,b.left)});y=z;if(y>=b.height-1)break;
  }
 }catch(e){return null}finally{if(moved)sc.scrollTop=from;host.style.visibility=""}
 if(!parts.length)return null;const k=parts[0].k,c=document.createElement("canvas"),g=c.getContext("2d"),first=parts[0].a;c.width=Math.round(parts[0].w*k);c.height=Math.round((parts.at(-1).z-first)*k);for(const p of parts)g.drawImage(p.i,p.left*k,(p.top+p.a)*k,p.w*k,(p.z-p.a)*k,0,(p.a-first)*k,p.w*k,(p.z-p.a)*k);
 return c.toDataURL("image/png");
}
async function putImages(l){const out=[];for(const d of l){const a=await send({do:"putImage",data:d});if(a?.id)out.push({id:a.id})}return out}
// The video's own page has its address too. Asked for once, and only when the page on the screen does not have it.
async function askPage(id){
 if(X)return"";
 try{const r=await fetch(`${location.origin}/watch/?v=${id}`,{credentials:"include",headers:{accept:"text/html"}});if(!r.ok)return"";const d=new DOMParser().parseFromString(await r.text(),"text/html"),l=[];
  const go=(o,own,n)=>{if(!o||typeof o!=="object"||n>60)return;const v=o.videoId??o.video_id??o.id;if(/^\d{6,}$/.test(String(v)))own=String(v);for(const[k,x]of Object.entries(o))if(typeof x==="string"){if(own===id&&/^(playable_url(_quality_hd)?|browser_native_(hd|sd)_url|progressive_url)$/.test(k)&&/^https:\/\/[^/]+\.fbcdn\.net\/.*\.mp4/.test(x))l.push({x,q:/hd/i.test(k+(o.metadata?.quality||""))?2:1})}else go(x,own,n+1)};
  for(const s of d.querySelectorAll('script[type="application/json"]'))if(s.textContent.includes(id)&&s.textContent.includes(".mp4"))try{go(JSON.parse(s.textContent),"",0)}catch(e){}
  return l.sort((a,b)=>b.q-a.q)[0]?.x||""}catch(e){return""}
}
const mins=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
// The last way: play the video once from the start and record it. Works wherever the video plays.
async function record(v,onText,job){
 if(v.tagName!=="VIDEO")return null;const len=v.duration,src=v.currentSrc;if(!v.isConnected||!v.captureStream||!(len>0&&len<=900))return null;
 const was={t:v.currentTime,paused:v.paused,loop:v.loop,rate:v.playbackRate},parts=[];let rec=null,good=false;
 try{
  v.loop=false;v.playbackRate=1;v.pause();if(v.currentTime>.05)await new Promise(f=>{v.addEventListener("seeked",f,{once:true});setTimeout(f,4000);v.currentTime=0});
  const type=["video/mp4;codecs=avc1.64003E,mp4a.40.2","video/webm;codecs=vp9,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));await v.play();
  rec=new MediaRecorder(v.captureStream(),{mimeType:type,videoBitsPerSecond:5e6});rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};rec.start(1000);let at=0,still=Date.now();
  for(;;){await new Promise(f=>setTimeout(f,200));if(job.stop||!v.isConnected||v.currentSrc!==src)break;if(v.ended||v.currentTime>=len-.12){good=true;break}
   if(v.currentTime<at-1)break;if(v.currentTime>at+.01){at=v.currentTime;still=Date.now()}else if(Date.now()-still>12000)break;if(v.paused)v.play().catch(()=>{});onText(say("Recording video ","ভিডিও রেকর্ড হচ্ছে ")+mins(at)+" / "+mins(len))}
  await new Promise(f=>{rec.onstop=f;rec.state==="inactive"?f():rec.stop()});
 }catch(e){good=false}finally{try{if(rec?.state==="recording")rec.stop();v.loop=was.loop;v.playbackRate=was.rate;if(v.isConnected&&v.currentSrc===src){v.currentTime=was.t;if(was.paused)v.pause();else v.play().catch(()=>{})}}catch(e){}}
 if(!good||!parts.length)return null;
 const b=new Blob(parts),t=parts[0].type.split(";")[0];let id="";for(let i=0;i<b.size;i+=3e6){const d=await asData(b.slice(i,i+3e6)),a=await send({do:"putPiece",id,data:d.slice(d.indexOf(",")+1),last:i+3e6>=b.size,type:t});if(!a?.id)return null;id=a.id}return{id};
}
// Videos come after the post is safe, and are added to it when they are here.
const films=new Set;
async function bringVideos(list,post,a){
 // It also stops by itself, at any step, when the extension was restarted.
 const job={text:say("Video…","ভিডিও…"),off:false,get stop(){return this.off||!live()},set stop(v){this.off=v}},set=t=>{job.text=t;progress()},got=[];a.job=job;films.add(job);progress();
 try{
  for(const{v,find}of list){if(job.stop)break;const f=await find;let[x]=await getVideos(f.ways||[],set,job);
   // A video that was never played has no address yet. A moment of playing gives it one.
   if(!x&&!job.stop&&v.isConnected&&!Y){const p=v.paused,m=v.muted;if(p&&v.play){v.muted=true;v.play().catch(()=>{})}await new Promise(f=>setTimeout(f,2500));const g=await findVideo(v,v.closest(ART)||null,post.link);if(p&&v.pause)v.pause();v.muted=m;f.id||=g.id;const old=new Set((f.ways||[]).map(w=>JSON.stringify(w)));if(!job.stop)[x]=await getVideos((g.ways||[]).filter(w=>!old.has(JSON.stringify(w))),set,job)}
   if(!x&&!job.stop&&f.id){const u=await askPage(f.id);if(u&&!job.stop)[x]=await getVideos([{url:u}],set,job)}
   // The helper, if it is there, can often get a public video by the address of its post.
   if(!x&&!job.stop&&!Y&&post.link)[x]=await getVideos([{page:post.link}],set,job);
   if(!x&&!job.stop&&!Y){job.rec=true;x=await record(v,set,job);job.rec=false}if(x)got.push(x)}
 }finally{films.delete(job)}
 if(films.size)progress();else{pill.hidden=true;tidy()}
 if(!live()){await new Promise(f=>setTimeout(f,2500));return tell(say("The post is saved, but not its video: Save to Dossier was updated meanwhile. Reload this page and press Save on the post again.","পোস্টটি সেভ আছে, ভিডিওটি আসেনি: এর মধ্যে Save to Dossier আপডেট হয়েছে। পেজটি রিলোড করে পোস্টে আবার সেভ চাপুন।"),null,15000)}
 if(a.gone)return;if(!got.length)return job.stop?0:job.why==="large"?tell(say("The video is too large to keep inside Dossier. The file is in the Dossier folder in Downloads.","ভিডিওটি Dossier-এর ভেতরে রাখার জন্য বেশি বড়। ফাইলটি Downloads-এর Dossier ফোল্ডারে আছে।"),null,12000):Y&&/^helper/.test(job.why)?tell(say("Saved. To get the video file too, one more thing has to be set up once.","সেভ হয়েছে। ভিডিও ফাইলও পেতে একবার একটি জিনিস সেট করতে হবে।"),h("button",{type:"button",onclick:()=>send({do:"setup"})},say("Set up","সেট করুন")),12000):tell(Y?whyY(job.why):NOVID(),null,12000);
 const r=await send({do:"save",post:{site,direct:true,who:post.who,text:post.text,link:post.link,to:a.post||0,toQ:a.id,videos:got,images:[],comments:[]}});
 if(r?.state==="gone")return;tell(!r?.ok?NOVID():r.state==="old"||r.state==="saved"?say("The video was added.","ভিডিওটি যোগ হয়েছে।"):say("The video is kept here. It goes into Dossier when you open it.","ভিডিওটি রাখা হয়েছে। Dossier খুললে সেখানে চলে যাবে।"),null,6000);
}
// Tries each way in turn until one works.
async function getVideos(ways,onText,job={}){
 const out=[];for(const way of ways){if(out.length||job.stop)break;const j=await send({do:"loadVideo",way});if(!j?.id)continue;
  for(;;){await new Promise(f=>setTimeout(f,400));if(job.stop){send({do:"stopVideo",id:j.id});break}const s=await send({do:"loading",id:j.id});if(!s||s.error){job.why=s?.error||"";break}if(s.done){out.push({id:j.id});break}onText(say("Video ","ভিডিও ")+(s.p!=null?s.joining?say("almost done","প্রায় শেষ"):Math.floor(s.p)+"%":s.total?Math.floor(s.got/s.total*100)+"%":(s.got/1048576).toFixed(1)+" MB"))}}
 return out;
}
const load=src=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=src});
// The picture the browser has already shown. If it cannot be read, the part of the screen that shows it is used.
async function picture(img){
 if(isFilm(img)){if(Y)return null;try{if(img.tagName!=="VIDEO")throw 0;for(let i=0;i<20&&img.readyState<2&&!img.poster;i++)await new Promise(f=>setTimeout(f,150));const c=document.createElement("canvas");c.width=img.videoWidth;c.height=img.videoHeight;if(c.width){c.getContext("2d").drawImage(img,0,0);return c.toDataURL("image/jpeg",.92)}}catch(e){}if(Y)return null;const p=X&&(img.poster||img.querySelector("img")?.src);if(p){const a=await send({do:"image",url:p});if(a?.url)return a.url}}
 else if(Y){for(const n of["maxresdefault","hq720","sddefault","hqdefault","mqdefault"]){const a=await send({do:"image",url:img.src.replace("hqdefault",n)});if(a?.url)return a.url}return null}
 else if(X){const u=new URL(img.currentSrc||img.src);if(u.searchParams.has("name")){u.searchParams.set("name","large");const a=await send({do:"image",url:u.href});if(a?.url)return a.url}}
 else try{const r=await fetch(img.currentSrc||img.src,{cache:"force-cache",credentials:"omit",signal:AbortSignal.timeout(12e3)}),b=await r.blob();if(r.ok&&/^image\//.test(b.type)&&b.size<8e6)return asData(b)}catch(e){}
 if(img.tagName==="IMG"){const a=await send({do:"image",url:img.currentSrc||img.src});if(a?.url)return a.url}
 try{
  const r=img.getBoundingClientRect(),x=Math.max(0,r.left),y=Math.max(0,r.top),w=Math.min(innerWidth,r.right)-x,h=Math.min(innerHeight,r.bottom)-y;if(w<80||h<80)return null;
  host.style.visibility="hidden";await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const s=await send({do:"shot"});host.style.visibility="";if(!s?.url)return null;
  const p=await load(s.url),k=p.width/innerWidth,c=document.createElement("canvas");c.width=w*k;c.height=h*k;c.getContext("2d").drawImage(p,x*k,y*k,w*k,h*k,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.92);
 }catch(e){host.style.visibility="";return null}
}

// The panel and the frame. Built without HTML strings, so nothing on the page can end up in it as code.
const h=(tag,o={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(o))k.startsWith("on")?e.addEventListener(k.slice(2),v):k in e&&k!=="list"?e[k]=v:e.setAttribute(k,v);e.append(...kids.flat().filter(x=>x||x===0));return e};
document.querySelectorAll("dossier-save").forEach(e=>e.remove());
const host=document.createElement("dossier-save"),root=host.attachShadow({mode:"closed"}),css=new CSSStyleSheet;
css.replaceSync(`:host{all:initial;--b:#fff;--t:#121214;--m:#65656b;--l:#00000014;--f:#f4f4f3;--up:#fff;--s:#121214;--st:#fff;--a:#c2410c;--sh:0 1px 2px #0000000f,0 18px 50px -8px #00000047,0 0 0 1px #00000012}:host(.dark){--b:#1b1b1e;--t:#f4f4f5;--m:#a6a6ad;--l:#ffffff17;--f:#28282c;--up:#45454b;--s:#f4f4f5;--st:#121214;--a:#ff9a66;--sh:0 18px 50px -8px #000c,0 0 0 1px #ffffff1c}
*{box-sizing:border-box;font:400 14px/1.45 system-ui,"Segoe UI","Noto Sans Bengali",sans-serif}
.ring{position:fixed;border:2px solid #ff7a33;border-radius:14px;box-shadow:0 0 0 5px #ff7a3333;transition:left .12s,top .12s,width .12s,height .12s;pointer-events:none;z-index:2147483646}
.pill{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;background:#121214f2;backdrop-filter:blur(14px);color:#fff;padding:10px 12px 10px 18px;border-radius:16px;box-shadow:0 14px 40px -6px #0008,0 0 0 1px #ffffff1f;animation:rise .18s ease-out;max-width:min(560px,90vw);font-weight:500;font-size:14.5px;display:flex;gap:14px;align-items:center;min-height:48px}.pill button{background:#fff;color:#121214;border:0;border-radius:10px;padding:7px 13px;font-weight:600;cursor:pointer;white-space:nowrap;font-weight:500}
.pill.notes{left:auto;right:20px;bottom:84px;transform:none;animation:up .18s ease-out;max-width:min(380px,calc(100vw - 32px))}.pill[hidden]{display:none}
.fab{position:fixed;z-index:2147483645;display:flex;height:36px;border-radius:18px;overflow:hidden;box-shadow:0 2px 10px #0006,0 0 0 1px #ffffff30;background:#0b0b0be6;touch-action:none;user-select:none;opacity:.86;transition:opacity .15s}.fab button{border:0;background:none;color:#fff;height:36px;padding:0 9px;font-weight:600;font-size:14px;display:flex;align-items:center;cursor:pointer;white-space:nowrap;overflow:hidden;transition:max-width .18s,padding .18s,opacity .18s}.fab button:hover{background:#ffffff1f}.fab button:disabled{cursor:default}.fab button:focus-visible{outline-offset:-3px;border-radius:18px}.fab i{width:18px;height:18px;flex:none;background:#ff7a33;clip-path:path("M2 1h7l2.500 3H11a6.500 6.500 0 0 1 0 13H2z")}.fab span{max-width:0;opacity:0;overflow:hidden;transition:max-width .18s,opacity .18s,margin .18s}.fab button+button{max-width:0;padding:0;opacity:0;justify-content:center}.fab.ok:not(:hover,.open) button:first-child::after{content:"✓";font-size:13px;margin-left:5px}
.fab:is(:hover,.open,:has(:focus-visible)){opacity:1}.fab:is(:hover,.open,:has(:focus-visible)) span{max-width:150px;opacity:1;margin:0 3px 0 7px}.fab:is(:hover,.open,:has(:focus-visible)) button+button{max-width:40px;width:38px;opacity:1;border-left:1px solid #ffffff2e}.fab.drag,.fab.drag button{cursor:grabbing}
@media(hover:none){.fab{opacity:1}.fab span{max-width:150px;opacity:1;margin:0 3px 0 7px}.fab button+button{max-width:44px;width:42px;opacity:1;border-left:1px solid #ffffff2e}}@media(prefers-reduced-motion:reduce){.fab,.fab *{transition:none!important}}
.done{position:fixed;left:20px;bottom:20px;z-index:2147483647;width:min(400px,calc(100vw - 32px));background:var(--b);color:var(--t);border-radius:20px;box-shadow:var(--sh);padding:14px 16px 16px;display:grid;gap:10px}.done header{padding:0}.done header b{font-size:15.5px;overflow-wrap:anywhere}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips button{border:0;background:var(--f);color:var(--t);border-radius:9px;padding:6px 11px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chips [aria-pressed=true]{background:var(--s);color:var(--st)}select{width:100%;border:1px solid var(--l);background:var(--b);color:var(--t);border-radius:10px;padding:8px 10px}.done.right{left:auto;right:20px}.done .soft{flex:1;height:38px}.done{width:min(350px,calc(100vw - 32px));padding:12px 14px 14px;animation:up .16s ease-out}.done header{gap:9px}.done header b{flex:1}.mark{width:22px;height:22px;flex:none;border-radius:50%;background:#1f9d63;color:#fff;display:grid;place-items:center;font-size:13px;font-weight:700}.mark.no{background:#ff7a33;color:#0b0b0b}.what{margin:0;border:solid var(--f);border-width:8px 11px;border-radius:12px;background:var(--f);font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.what strong{font-size:13px;font-weight:600}.chips .add{background:none;box-shadow:inset 0 0 0 1px var(--l);color:var(--m)}.done .mute .tiny{padding:0;font-size:13px}@keyframes up{from{opacity:0;transform:translateY(8px)}}@keyframes rise{from{opacity:0;transform:translate(-50%,8px)}}@media(prefers-reduced-motion:reduce){.done,.panel,.pill,.pill.notes{animation:none}.ring{transition:none}}
.keep{position:fixed;z-index:2147483645;border:0;border-radius:16px;background:#121214e6;color:#fff;height:32px;padding:0 13px 0 10px;font-weight:600;font-size:13.5px;cursor:pointer;display:flex;align-items:center;gap:6px;box-shadow:0 2px 10px #0006,0 0 0 1px #ffffff30}.keep::before{content:"";width:18px;height:18px;margin:0 -1px 0 0;background:#ff7a33;clip-path:path("M2 1h7l2.500 3H11a6.500 6.500 0 0 1 0 13H2z")}.keep:hover{background:#2c2c30}.keep.on{background:#ff7a33;color:#121214;padding:0 13px}.keep.on::before{display:none}.body>.chips{display:flex;flex-wrap:wrap;gap:6px}
.panel{position:fixed;top:68px;right:16px;width:min(372px,calc(100vw - 32px));max-height:calc(100vh - 84px);z-index:2147483647;background:var(--b);color:var(--t);border-radius:20px;box-shadow:var(--sh);display:flex;flex-direction:column;overflow:hidden;animation:up .18s ease-out}
header{display:flex;align-items:center;gap:9px;padding:14px 12px 10px 18px}header b{font-size:16px;font-weight:650;flex:1;letter-spacing:-.01em}.logo{width:18px;height:18px;flex:none;background:#ff7a33;clip-path:path("M2 1h7l2.500 3H11a6.500 6.500 0 0 1 0 13H2z")}
.body{overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--l) transparent;padding:2px 18px 16px;display:grid;gap:14px;flex:1;min-height:0}
label{display:grid;gap:5px;min-width:0}label>span,.cap{color:var(--m);font-size:12.5px;font-weight:500;margin:0}input,textarea{width:100%;min-width:0;border:1px solid transparent;background:var(--f);color:var(--t);border-radius:12px;padding:9px 12px;color-scheme:light;transition:border-color .12s,background .12s}input:hover,textarea:hover{border-color:var(--l)}input:focus,textarea:focus{outline:2px solid #ff7a33;outline-offset:-1px;background:var(--b)}:host(.dark) input,:host(.dark) textarea{color-scheme:dark}textarea{resize:vertical;min-height:96px;line-height:1.5}.panel [name],.whos input{font-weight:600}
.whos{display:grid;gap:7px}.part{display:grid;gap:8px;border-top:1px solid var(--l);padding-top:14px}.done .part{border:0;padding:0}.nums:empty{display:none}.seg.seg{display:flex;flex-wrap:nowrap;gap:2px;background:var(--f);border-radius:12px;padding:3px}.seg.seg button{flex:1;border:0;background:none;color:var(--m);border-radius:9px;padding:6px 10px;font-weight:500;font-size:13.5px;cursor:pointer;white-space:nowrap;transition:background .12s,color .12s}.seg.seg button:hover{color:var(--t)}.seg.seg [aria-pressed=true]{background:var(--up);color:var(--t);font-weight:600;box-shadow:0 1px 3px #0003}
:focus-visible{outline:2px solid #ff7a33;outline-offset:1px}.two{display:grid;grid-template-columns:1.25fr 1fr;gap:10px}
.link{border:0;background:var(--f);color:var(--t);border-radius:9px;padding:6px 12px;cursor:pointer}
.pics{display:flex;flex-wrap:wrap;gap:8px}.pics div{position:relative}.pics img{width:78px;height:78px;object-fit:cover;border-radius:12px;box-shadow:inset 0 0 0 1px var(--l);display:block;background:var(--f)}
.x{border:0;background:none;color:var(--m);cursor:pointer;border-radius:8px;width:30px;height:30px;font-size:18px;line-height:1;flex:none}.pics .x{position:absolute;top:3px;right:3px;width:24px;height:24px;background:#000b;color:#fff;font-size:15px}
.chk{display:flex;gap:9px;align-items:center;cursor:pointer}.chk input{width:17px;height:17px;flex:none;accent-color:#ff7a33;margin:0}.chk>span{color:var(--t);font-size:14px}.notes .pics{margin-top:5px}summary{cursor:pointer;font-weight:500}.notes>div{display:flex;gap:6px;justify-content:space-between;align-items:start;padding:5px 0;overflow-wrap:anywhere;white-space:pre-wrap}.notes b{font-weight:600}
ul{margin:0;padding:10px 12px 10px 28px;background:#ff7a331f;border-radius:12px;display:grid;gap:5px;font-size:13px}ul:empty{display:none}.mute{color:var(--m);font-size:13px;margin:0}.err{color:var(--a);margin:0}.err:empty{display:none}
footer{padding:12px 18px 14px;border-top:1px solid var(--l);display:grid;gap:9px}.row{display:flex;gap:8px}.go{flex:1;border:0;background:#ff7a33;color:#17120f;border-radius:12px;height:42px;font-weight:650;cursor:pointer;transition:filter .12s}.go:hover{filter:brightness(1.06)}.go:disabled{opacity:.55;cursor:default}.soft{border:0;background:var(--f);color:var(--t);border-radius:12px;height:42px;padding:0 14px;cursor:pointer;font-weight:500;transition:background .12s}.soft:hover,.x:hover,.chips:not(.seg) button:hover{background:var(--l)}.chips:not(.seg) [aria-pressed=true]:hover{background:var(--s)}.del{color:var(--a)}.del:disabled{opacity:.55;cursor:default}.panel .soft{white-space:nowrap}.tiny{border:0;background:none;color:var(--m);font-size:12.5px;text-decoration:underline;text-decoration-color:var(--l);text-underline-offset:3px;cursor:pointer;padding:2px;justify-self:start}.tiny:hover{color:var(--t)}[hidden]{display:none!important}`);
root.adoptedStyleSheets=[css];
const ring=h("div",{className:"ring",hidden:true}),pill=h("div",{className:"pill",role:"status",hidden:true});root.append(ring,pill);
const show=()=>{host.classList.toggle("dark",document.documentElement.classList.contains("__fb-dark-mode")||document.documentElement.hasAttribute("dark")||X&&/^rgba?\((\d|[1-4]\d),/.test(getComputedStyle(document.body).backgroundColor));if(!host.isConnected)document.documentElement.append(host)};
let pillEnd=0,card=null,cardEnd=0,news="";
const closeCard=()=>{clearTimeout(cardEnd);card?.remove();card=null;placeBar();tidy()};
// The window after saving goes to the side with more free room, so it does not lie over the comments.
const placeCard=el=>{const r=el?.isConnected&&el!==document.body&&el.getBoundingClientRect(),right=!!r&&innerWidth-r.right>r.left;card.classList.toggle("right",right);placeBar()};
const placeBar=()=>{noteBar.style.bottom=card?.classList.contains("right")?card.offsetHeight+34+"px":""};
// A message that changes often keeps its button (k names it), so a click that falls on a change still counts.
const put=(box,s,btn,k)=>{if(k&&box.kept===k&&!box.hidden){box.firstChild.textContent=s;return}box.kept=k||"";box.replaceChildren(h("span",{},s),...(btn?[btn]:[]))};
const tell=(s,btn,ms,k)=>{show();clearTimeout(pillEnd);put(pill,s,btn,k);pill.hidden=false;if(ms)pillEnd=setTimeout(()=>{pill.hidden=true;tidy()},ms)};
const tidy=()=>{if(!picking&&!S&&pill.hidden&&!card&&!fabOn&&!C&&noteBar.hidden&&keepBtn.hidden)host.remove()};

// The other comments of a post on X. X shows them a few at a time while the person scrolls; each one that comes on the screen is added to the saved post. Nothing is scrolled or opened here.
let C=null,barEnd=0;const noteBar=h("div",{className:"pill notes",role:"status",hidden:true});root.append(noteBar);
const bar=(s,btn,ms,k)=>{clearTimeout(barEnd);show();put(noteBar,s,btn,k);noteBar.hidden=false;if(ms)barEnd=setTimeout(()=>{noteBar.hidden=true;tidy()},ms)};
const anyNotes=p=>yt.notes==="all"&&(Y||X&&!!p?.com)&&!!p?.link&&!/^[0০]$/.test(p.com),onPage=u=>Y?postLink(location.href)===u:/^\/\w+\/status\/(\d+)\/?$/.exec(location.pathname)?.[1]===idOf(u);
// Where the comments chosen for a post go, for as long as this page is open.
const homes=new Map;
function collect(a,post,cut){
 endNotes(true);const id=idOf(post.link),was=homes.get(a.key),got=new Map([...(was&&!was.a.gone&&was.got||[]),...(post.comments||[]).filter(x=>x.id).map(x=>[x.id,sizeOf(x)])]),c=C={a,post,id,key:a.key,cut:cut||new Set,side:new Map,got,wait:new Map,at:Date.now(),last:0,sending:null,bad:0};
 for(const x of picksOf(a.key).values())if(x.old)got.set(x.id,Infinity);homes.set(a.key,{a,post,got});c.tick=setInterval(()=>noteTick(c),500);addEventListener("scroll",noteScroll,{capture:true,passive:true});noteTick(c);
}
let scrolled=0;const noteScroll=()=>{if(C&&!scrolled)scrolled=setTimeout(()=>{scrolled=0;if(C)noteTick(C)},120)};
function noteTick(c){
 if(C!==c)return;if(!live()||c.a.gone)return endNotes(true);
 if(yt.notes==="none"||!X&&!Y&&yt.notes!=="pick")return endNotes(true);
 if(yt.notes==="pick"){
  for(const[id,x]of picksOf(c.key))if(!x.old&&!((c.got.get(id)??-1)>=sizeOf(x))){c.got.set(id,sizeOf(x));c.wait.set(id,x);c.at=Date.now()}
  if(c.wait.size&&!c.sending&&Date.now()-c.last>2500)sendNotes(c);if(c.drawn)noteBar.hidden=true;c.drawn="";if(Date.now()-c.at>6e5)endNotes(true);return;
 }
 if(!onPage(c.post.link)){if(Y)return endNotes(true);noteBar.hidden=true;c.drawn="";c.off=[...document.querySelectorAll('article[data-testid="tweet"]')];c.from=0;if(Date.now()-c.at>6e5)endNotes(true);return}
 // Just after coming from another page, the posts of that page can still be there. They are not replies.
 if(c.off){c.from||=Date.now();if(Date.now()-c.from<800||c.off.some(e=>e.isConnected))return;c.off=null}
 const r=Y?{l:notesY()}:replies(c);let more=false;
 // A reply that was opened with "Show more" is sent again, whole.
 for(const x of r.l){const had=c.got.get(x.id);if(c.cut.has(key(x))||had>=sizeOf(x))continue;c.got.set(x.id,sizeOf(x));c.wait.set(x.id,x);more=true}
 if(more)c.at=Date.now();if(r.end)c.end2=true;
 if(c.wait.size&&!c.sending&&Date.now()-c.last>2500)sendNotes(c);
 // On YouTube the counter shows only beside the comments, not over the film.
 if(Y){const on=[...document.querySelectorAll("ytd-comment-view-model,ytd-comments")].some(e=>area(e)>9000);if(on)c.at=Date.now();else{noteBar.hidden=true;c.drawn="";if(Date.now()-c.at>6e5)endNotes(true);return}}
 const n=c.got.size,s=Y?say(`${n} comments are with the post. Scroll down or open replies, and those are added too.`,`পোস্টের সঙ্গে ${n}টি কমেন্ট আছে। নিচে স্ক্রল করুন বা রিপ্লাই খুলুন, সেগুলোও যোগ হবে।`):c.end2?say(`${n} comments. This is the end of the list.`,`${n}টি কমেন্ট। তালিকা এখানেই শেষ।`):say(`${n} of about ${c.post.com} comments. Scroll down and the rest are added.`,`${c.post.com}টির মতো কমেন্টের ${n}টি জমেছে। নিচে স্ক্রল করুন, বাকিগুলোও যোগ হবে।`);
 if(c.drawn!==s){c.drawn=s;bar(s,h("button",{type:"button",onclick:()=>endNotes()},say("Finish","শেষ")),0,"notes")}
 if(Date.now()-c.at>(c.end2?2e4:6e5))endNotes();
}
function sendNotes(c){
 if(c.sending||!c.wait.size)return c.sending;const l=[...c.wait.values()].slice(0,300);l.forEach(x=>c.wait.delete(x.id));c.last=Date.now();
 return c.sending=(async()=>{
  const r=await send({do:"save",post:{site,direct:true,more:true,at:Date.now(),who:c.post.who,text:c.post.text,link:c.post.link,to:c.a.post||0,toQ:c.a.id,images:[],mend:c.mended?[]:mendOf(c.el),comments:await withPics(l)}}).catch(()=>null);c.sending=null;
  if(r?.ok&&r.state!=="gone"){c.bad=0;c.a.post||=r.post;c.mended=true;memo(c.key);return true}
  if(r?.state==="gone")c.lost=true;else{for(const x of l)if(!c.wait.has(x.id))c.wait.set(x.id,x);c.bad++}
  if((c.lost||c.bad>2)&&!c.over){c.over=true;stopNotes(c);if(!c.a.gone)bar(c.lost?say("Stopped. The post is no longer in the case that is open in Dossier.","থেমে গেছে। Dossier-এ এখন যে কেস খোলা, পোস্টটি সেখানে নেই।"):say("The rest of the comments could not be saved. Reload this page and save the post again.","বাকি কমেন্ট সেভ হয়নি। পেজটি রিলোড করে পোস্টটি আবার সেভ করুন।"),null,9000)}return false})();
}
const stopNotes=c=>{clearInterval(c.tick);if(C===c){C=null;removeEventListener("scroll",noteScroll,true);noteBar.hidden=true;tidy()}};
async function endNotes(quiet){
 const c=C;if(!c)return;stopNotes(c);if(c.a.gone||!live())return;while(!c.over&&(c.sending||c.wait.size))await(c.sending||sendNotes(c));
 if(!quiet&&!c.over&&!C)bar(say(`Done. ${c.got.size} comments are with the post.`,`শেষ। পোস্টের সঙ্গে ${c.got.size}টি কমেন্ট আছে।`),null,5000);
}
addEventListener("pagehide",()=>{if(C&&live())sendNotes(C)});

// A button on the comment or reply under the mouse keeps just that one, or lets it go again.
let keepAt=null,keepBusy=false;const keepBtn=h("button",{type:"button",className:"keep",hidden:true,onclick:e=>{if(e.isTrusted&&keepAt)keepOne(keepAt)}});root.append(keepBtn);
const hideKeep=()=>{keepBtn.hidden=true;keepAt=null},filmBox=()=>SHORT()?inView([...document.querySelectorAll("ytd-reel-video-renderer")]):document.querySelector("ytd-watch-flexy:not([hidden]) #primary"),choosing=()=>yt.notes==="pick"&&!picking&&(fabOn||!!S),NOTE=Y?"ytd-comment-view-model":X?'article[data-testid="tweet"]':ART;
// On X the replies are posts like any other, so it is followed which ones stand under the post of this page. On the page of a reply, the saved post above it is the one that gets the comments.
let T=null,other=false;
function track(){
 const id=/^\/\w+\/status\/(\d+)\/?$/.exec(location.pathname)?.[1];if(!id){T=null;other=true;return null}
 if(T?.id!==id){T={id,link:postLink(location.href),side:new Map,els:true,from:Date.now(),off:T||other?[...document.querySelectorAll(NOTE)]:null,me:e=>{T.el=e;T.post||=readX(e).post},up:e=>{if(T.root)return;const k=keyOf(e);if(homes.get(k)&&!homes.get(k).a.gone||known(e))T.root=readX(e).post}}}
 if(T.off){const t=Date.now()-T.from;if(t<800||t<4000&&T.off.some(e=>e.isConnected))return null;T.off=null}
 T.l=replies(T).l;return T;
}
// The comment that an element shows, and the post it is for.
function spot(e){
 if(!e?.isConnected)return null;let n,o;
 if(Y){n=notesY([e])[0];o={key:postLink(location.href),el:filmBox()}}
 else if(X){const t=T;n=t?.l?.find(x=>x.e===e);if(!n)return null;const p=t.root||t.post;n={...n,re:t.root?t.id:"",rn:t.root?t.post?.who||"":""};delete n.e;o={key:p?.link||t.link,el:t.root?null:t.el,post:p}}
 else{const el=postAt(e);if(!el||el===e||!isNote(e))return null;n=note(e);if(!n.text&&!n.pics.length)return null;o={key:keyOf(el),el}}
 return n&&o.key?{...o,n:{...n,id:nid(n)}}:null;
}
function drawKeep(){
 for(const e of document.querySelectorAll(NOTE)){if(!e.dossierOn&&(!picks.size||!area(e)))continue;const o=choosing()&&spot(e),on=!!o&&!!keptIn(picksOf(o.key),o.n);if(on||e.dossierOn){e.style.boxShadow=on?"-4px 0 0 #ff7a33":"";e.dossierOn=on}}
 const o=keepAt&&spot(keepAt);if(!o)return hideKeep();
 const on=!!keptIn(picksOf(o.key),o.n);keepBtn.textContent=on?say("Kept ✓","রাখা হয়েছে ✓"):say("Keep","রাখুন");keepBtn.title=on?say("Click to let this comment go (Alt+K)","কমেন্টটি বাদ দিতে ক্লিক করুন (Alt+K)"):say("Keep this comment with its post in Dossier (Alt+K)","কমেন্টটি পোস্টের সঙ্গে Dossier-এ রাখুন (Alt+K)");keepBtn.classList.toggle("on",on);placeKeep();
}
// X and Facebook have buttons of their own in the corners, which stay free.
function placeKeep(){
 if(!keepAt)return;const r=keepAt.getBoundingClientRect();if(!keepAt.isConnected||r.bottom<70||r.top>innerHeight-30)return hideKeep();
 const right=Y?6:X?100:56;
 keepBtn.style.right=Math.max(8,innerWidth-r.right+right)+"px";keepBtn.style.top=(Y||X?Math.min(Math.max(r.top+(X?15:0),X?65:64),r.bottom-(X?45:34)):Math.min(r.bottom-34,innerHeight-40))+"px";
}
function hoverNote(t){
 if(t===host)return;const on=choosing();if(X&&on)track();const e=on?t?.closest?.(NOTE):null;
 if(on)loadKept(Y?{key:postLink(location.href),el:filmBox()}:X?T&&(T.root||T.post)?{key:(T.root||T.post).link,post:T.root||T.post}:null:(el=>el&&el!==document.body?{key:keyOf(el),el}:null)(postAt(t)));
 if(!e||!spot(e)){if(keepAt)hideKeep();if(picks.size)drawKeep();return}keepAt=e;show();keepBtn.hidden=false;drawKeep();
 // The small window after saving gets out of the way of the comment that is wanted.
 if(card){const a=card.getBoundingClientRect(),b=e.getBoundingClientRect();if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)closeCard()}
}
// Which comments of a saved post are kept already, from Dossier when it is open, or from what was noted here. So they are still marked after the page is loaded again.
const keptAsk=new Map,keptPost=new Map,memoOf=k=>site+"|"+k;
async function loadKept(o){
 if(!o?.key)return;const t=keptAsk.get(o.key);if(t===true||Date.now()-t<3000)return;keptAsk.set(o.key,Date.now());
 if(!homes.has(o.key)&&!(o.post?marks.has(linkKey(o.post.link)):o.el&&known(o.el)))return;keptAsk.set(o.key,true);if(homes.has(o.key))return;
 const p=o.post||(Y?{link:o.key}:read(o.el).post),r=await send({do:"kept",post:{site,link:p.link,who:p.who||"",text:p.text||""}}),{kept={}}=r?.ok?{}:await chrome.storage.local.get("kept").catch(()=>({}));if(homes.has(o.key))return;
 const l=picksOf(o.key);for(const id of r?.ok?r.ids:kept[memoOf(o.key)]||[])if(!l.has(id))l.set(id,{id,old:true});if(r?.post)keptPost.set(o.key,r.post);drawKeep();
}
async function memo(k){
 if(yt.notes!=="pick"||!X&&!Y&&/\|\d+$/.test(k||"|0"))return;
 try{const{kept={}}=await chrome.storage.local.get("kept"),me=memoOf(k);delete kept[me];const ids=[...picksOf(k).keys()];if(ids.length)kept[me]=ids;await chrome.storage.local.set({kept:Object.fromEntries(Object.entries(kept).slice(-150))})}catch(e){}
}
// The saved post that a chosen comment goes to, or nothing when it is not saved yet.
async function homeOf(o){
 if(C?.key===o.key&&!C.a.gone)return C;const w=homes.get(o.key);if(w&&!w.a.gone){collect(w.a,w.post);return C}
 if(!(o.post?marks.has(linkKey(o.post.link)):o.el&&known(o.el)))return null;
 const p={...(o.post||read(o.el).post),comments:[]};if(!X&&!Y){const m=await findMeta(o.el).catch(()=>null);if(m?.link&&!/\/posts\/|permalink|story/.test(p.link))p.link=m.link}
 collect({key:o.key,post:keptPost.get(o.key)},p);C.el=o.el;return C;
}
async function keepOne(e){
 let o=spot(e);if(!o||keepBusy)return;
 // The rest of a long comment is opened first, as Save does with the post itself.
 const cut=!X&&!Y&&!keptIn(picksOf(o.key),o.n)&&[...e.querySelectorAll('[role="button"]')].find(b=>b.closest(ART)===e&&b.tagName!=="A"&&MORE.test(text(b)));if(cut){keepBusy=true;cut.click();for(let i=0;i<15&&cut.isConnected;i++)await new Promise(f=>setTimeout(f,100));keepBusy=false;o=spot(e);if(!o)return}
 const n=o.n,l=picksOf(o.key),panel=S&&keyOf(S.el)===o.key,count=()=>say(`${l.size} ${l.size===1?"comment":"comments"} kept.`,`${l.size}টি কমেন্ট রাখা হয়েছে।`);
 keepBusy=true;try{
  const was=keptIn(l,n);if(was){
   l.delete(n.id);l.delete(byWords(n));if(panel){for(const[k,x]of S.notes)if(nid(x)===n.id)S.notes.delete(k);drawNotes();hints()}
   const w=homes.get(o.key),c=was.old||w&&!w.a.gone&&w.got.has(n.id)?await homeOf(o):null;
   if(c){while(c.sending)await c.sending;const sent=!c.wait.delete(n.id);if(sent&&!(await send({do:"after",op:"uncomment",value:{pk:n.pk,name:n.name,text:n.text},id:c.a.id,post:c.a.post}))?.ok){l.set(n.id,was);return bar(say("Could not take it out. Open Dossier and try again.","বাদ দেওয়া যায়নি। Dossier খুলে আবার চেষ্টা করুন।"),null,5000)}c.got.delete(n.id);c.got.delete(byWords(n));memo(o.key)}
   if(!panel)bar(say("Taken out. ","বাদ দেওয়া হয়েছে। ")+count(),null,2500);return;
  }
  if(!X&&!Y&&read(o.el).open==="private")return bar(say("This post is not public, so its comments are not kept.","এই পোস্টটি পাবলিক নয়, তাই কমেন্ট রাখা যাবে না।"),null,5000);
  l.set(n.id,n);if(panel)return S.busy||take(read(S.el));
  // Saved earlier: the comment goes to that post. Not saved yet: it waits for Save.
  if(o.el&&jobs.has(o.el))return;const c=await homeOf(o);if(c){noteTick(c);return bar(count(),null,2500)}
  const what=say(`${l.size} ${l.size===1?"comment":"comments"} chosen. `,`${l.size}টি কমেন্ট বাছা হয়েছে। `);
  o.el?.isConnected?bar(what+(Y?say("Now save the video.","এবার ভিডিওটি সেভ করুন।"):say("Now save the post.","এবার পোস্টটি সেভ করুন।")),h("button",{type:"button",onclick:()=>{noteBar.hidden=true;quick(o.el)}},say("Save","সেভ")),0,"keep "+o.key):bar(what+say("Go back up to the post and press Save.","ওপরে পোস্টে ফিরে সেভ চাপুন।"),null,6000);
 }finally{keepBusy=false;drawKeep()}
}
const HOW=()=>({pick:say("Rest the mouse on a comment or reply and press Keep.","কমেন্ট বা রিপ্লাইয়ের ওপর মাউস রেখে “রাখুন” চাপুন।"),all:X||Y?say("Every comment you scroll to is added.","স্ক্রল করলে যত কমেন্ট আসে, সব যোগ হয়।"):say("All comments that are open when you press Save are kept.","সেভ চাপার সময় যত কমেন্ট খোলা থাকে, সব রাখা হয়।"),none:say("No comments are kept.","কোনো কমেন্ট রাখা হয় না।")});
// The same three choices in the panel and in the small window after saving.
function noteChoice(after){
 const tip=h("p",{className:"mute"},HOW()[yt.notes]),row=h("div",{className:"chips seg",role:"group","aria-label":say("Comments","কমেন্ট")},[["pick",say("I choose","আমি বাছব")],["all",say("All","সব")],["none",say("None","একটিও না")]].map(([k,t])=>h("button",{type:"button","aria-pressed":String(yt.notes===k),onclick:e=>{for(const b of row.children)b.setAttribute("aria-pressed",String(b===e.currentTarget));setYt({notes:k});tip.textContent=HOW()[k];after?.()}},t)));
 return h("div",{className:"part"},h("p",{className:"cap"},say("Comments","কমেন্ট")),row,tip);
}
function ytChanged(){if(yt.notes!=="pick")hideKeep();drawKeep();if(C&&(yt.notes==="none"||!X&&!Y&&yt.notes!=="pick"))endNotes(true)}

// Step 1: point at a post.
let picking=false,now=null,xy=[0,0],S=null,fabOn=false;
const draw=e=>{const r=e?.isConnected&&e!==document.body&&e.getBoundingClientRect();ring.hidden=!r;if(r)Object.assign(ring.style,{left:r.left-3+"px",top:r.top-3+"px",width:r.width+6+"px",height:r.height+6+"px"})};
const look=()=>{now=postAt(document.elementFromPoint(...xy));draw(now)};
const move=e=>{xy=[e.clientX,e.clientY];look()};
const OPENS=/^(see more|আরও দেখুন|আরো দেখুন|view .*(comment|repl).*|.*\d+ (comments?|repl(y|ies))|most relevant|newest|all comments|.*(টি কমেন্ট|টি মন্তব্য|টি উত্তর).*|আরও .*(কমেন্ট|মন্তব্য|উত্তর).*|সব কমেন্ট.*|সবচেয়ে প্রাসঙ্গিক)$/i;
// Buttons that only open more of the text or the comments keep working while pointing.
const passes=e=>{if(e.target===host)return true;const b=e.target.closest?.('[role="button"],[role="menuitem"]');return b&&OPENS.test(text(b).replace(/\s+/g," "))};
const block=e=>{if(passes(e))return;e.preventDefault();e.stopImmediatePropagation()};
const EV=["pointerdown","mousedown","pointerup","mouseup"];
function endPick(){picking=false;now=null;ring.hidden=true;pill.hidden=true;removeEventListener("mousemove",move,true);removeEventListener("scroll",look,true);removeEventListener("click",choose,true);EV.forEach(k=>removeEventListener(k,block,true));tidy()}
function pick(note){
 closeCard(); closePanel();if(!picking){picking=true;addEventListener("mousemove",move,true);addEventListener("scroll",look,true);addEventListener("click",choose,true);EV.forEach(k=>addEventListener(k,block,true))}
 tell((note?note+" ":"")+say("Click the post you want to save.","যে পোস্টটি সেভ করবেন সেটিতে ক্লিক করুন।"),h("button",{type:"button",onclick:endPick},say("Cancel","বাতিল")));
}
function choose(e){
 if(passes(e))return;block(e);if(!e.isTrusted)return;move(e);
 if(!now)return pick(say("No post here.","এখানে কোনো পোস্ট নেই।"));openPanel(now);
}

// Step 2: see what was read, fix it, save it. The post stays usable, and what the person opens there is added here.
const key=c=>c.name+"\n"+(c.text||"\n"+(c.pk||""));
function openPanel(post){
 if(Y&&!fitsY())return void readyY().then(ok=>ok&&openPanel(post));
 const r=read(post);
 if(r.open==="private")return Y?tell(SHUT(),null,6000):pick(say("That post is not public, so it cannot be saved.","ওই পোস্টটি পাবলিক নয়, তাই সেভ করা যাবে না।"));
 endPick();closePanel();closeCard();hideFab();
 const s=S={el:post,key:X?r.post.link||keyOf(post):keyOf(post),v:{},own:new Set,notes:new Map,cut:new Set,cutPics:new Set,pics:[],films:[],seen:new Set,kind:r.person?"person":"company",busy:false,r};
 const field=(k,label,o={},tag="input")=>h("label",{},h("span",{},label),s[k]=h(tag,{autocomplete:"off",dir:"auto",...o,oninput:()=>{s.own.add(k);hints()}}));
 const kind=(k,t)=>h("button",{type:"button","aria-pressed":String(s.kind===k),onclick:e=>{s.kind=k;[...e.currentTarget.parentElement.children].forEach(b=>b.setAttribute("aria-pressed",String(b===e.currentTarget)))}},t);
 s.panel=h("section",{className:"panel",role:"dialog","aria-label":say("Save to Dossier","Dossier-এ সেভ")},
  h("header",{},h("i",{className:"logo"}),h("b",{},say("Save to Dossier","Dossier-এ সেভ")),h("button",{className:"x",type:"button","aria-label":say("Close","বন্ধ করুন"),onclick:()=>{closePanel();tidy()}},"×")),
  h("div",{className:"body"},
   s.hint=h("ul"),
   h("div",{className:"whos"},field("who",Y?say("Channel","চ্যানেল"):say("Who posted it","কে পোস্ট করেছে")),h("div",{className:"kind seg",role:"group"},kind("company",Y?say("Channel or company","চ্যানেল বা কোম্পানি"):say("Page or company","পেজ বা কোম্পানি")),kind("person",say("Person","ব্যক্তি")))),
   Y&&field("title",say("Title","শিরোনাম")),field("text",Y?say("Description","বর্ণনা"):say("Text","লেখা"),{rows:4},"textarea"),s.picBox=h("div",{className:"pics"}),s.addPic=h("button",{type:"button",className:"link",hidden:true,onclick:()=>addPics([...document.querySelectorAll(BIG)].filter(seen))},say("Add the open picture","খোলা ছবিটি যোগ করুন")),
   h("div",{className:"two"},field("date",say("Date","তারিখ"),{type:"date"}),field("time",say("Time","সময়"),{type:"time"})),
   field("topic",say("Topic (optional)","টপিক (ঐচ্ছিক)"),{list:"tp"}),h("datalist",{id:"tp"},topics.map(t=>h("option",{value:t}))),
   s.nums=h("p",{className:"nums mute"}),
   Y&&h("div",{className:"part"},h("p",{className:"cap"},say("What to keep","কী কী রাখবেন")),
    [["video",say("The video file","ভিডিও ফাইল")],["text",say("The description","বর্ণনা")]].map(([k,t])=>h("label",{className:"chk"},h("input",{type:"checkbox",checked:yt[k],onchange:e=>{setYt({[k]:e.target.checked});if(k==="text"&&postLink(location.href)===s.key){s.own.delete("text");s.text.value=""}if(k==="video")s.sizes.hidden=!yt.video;take(read(s.el))}}),h("span",{},t))).toSpliced(1,0,s.sizes=h("div",{hidden:!yt.video},sizeChoice()))),
   noteChoice(()=>{s.notes=new Map;s.cut=new Set;take(read(s.el));drawNotes();hints()}),
   s.noteBox=h("details",{className:"notes"}),s.picsOn=h("label",{className:"chk",hidden:true},h("input",{type:"checkbox",checked:picsToo,onchange:e=>{picsToo=e.target.checked;try{chrome.storage.local.set({notePics:picsToo})}catch(x){}drawNotes()}}),s.picsN=h("span"))),
  h("footer",{},s.err=h("p",{className:"err",role:"alert"}),h("div",{className:"row"},s.go=h("button",{type:"button",className:"go",onclick:()=>save(true)},say("Save","সেভ")),!Y&&h("button",{type:"button",className:"soft",onclick:()=>pick()},say("Pick another","অন্যটি বাছুন")),s.del=h("button",{type:"button",className:"soft del",title:say("Wrong post? Throw it away","ভুল পোস্ট? ফেলে দিন"),onclick:discard},say("Delete","মুছুন"))),
   h("div",{className:"row"},h("button",{type:"button",className:"tiny",onclick:()=>save(false)},say("Open in Dossier to add more","আরও তথ্য দিতে Dossier-এ খুলুন")),h("button",{type:"button",className:"tiny",onclick:report},say("Something missing?","কিছু বাদ পড়েছে?")))));
 root.append(s.panel);show();take(r);findMeta(post).then(m=>{if(S!==s)return;if(Y&&films0.has(s.key.slice(-11))&&postLink(location.href)===s.key){const x=read(s.el);if(x.open==="private"){closePanel();return tell(SHUT(),null,6000)}if(!s.own.has("text"))s.text.value="";if(x.live){s.films=[];s.pics=s.pics.filter(p=>!p.v)}take(x)}if(m.link&&!/\/posts\/|permalink|story/.test(s.v.link||""))s.meta=s.v.link=m.link;if(m.date&&!s.own.has("date")&&!s.own.has("time")){s.date.value=m.date;s.time.value=m.time;s.own.add("date").add("time")}hints()});s.go.focus();s.tick=setInterval(watch,900);
}
// The wrong post was clicked. Nothing of it stays: not what was read, nor the comments chosen for it. A post saved from this page a moment ago is taken back too. One saved earlier is left alone.
async function discard(){
 const s=S;if(!s||s.busy)return;const a=homes.get(s.key)?.a,mine=!!a?.id&&!a.gone&&a.state!=="old",old=!mine&&known(s.el);s.err.textContent="";
 if(mine){
  s.busy=s.del.disabled=s.go.disabled=true;const x=await send({do:"after",op:"undo",id:a.id,post:a.post});
  if(!x?.ok){if(S===s){s.busy=s.del.disabled=s.go.disabled=false;s.err.textContent=x?.busy?say("Close the open window in Dossier first.","আগে Dossier-এর খোলা উইন্ডোটি বন্ধ করুন।"):say("That did not work. Open Dossier and try there.","কাজ হয়নি। Dossier খুলে সেখানে চেষ্টা করুন।")}return}
  forget(a);
 }else if(!old){picks.delete(s.key);memo(s.key);drawKeep()}
 if(S===s)closePanel();
 old?tell(say("Closed. This post was saved earlier and is still in Dossier.","বন্ধ হয়েছে। পোস্টটি আগে সেভ করা, তাই Dossier-এ আছে।"),h("button",{type:"button",onclick:()=>{pill.hidden=true;tidy();send({do:"open"})}},say("Open Dossier","Dossier খুলুন")),8000):tell(mine?say("Deleted. The post is not saved.","মুছে ফেলা হয়েছে। পোস্টটি সেভ নেই।"):say("Deleted. Nothing was saved.","মুছে ফেলা হয়েছে। কিছুই সেভ হয়নি।"),null,4000);
}
// After a saved post was taken back: its button says Save again.
function forget(a){a.gone=true;if(C?.a===a)endNotes(true);picks.delete(a.key);homes.delete(a.key);memo(a.key);drawKeep();if(a.job)a.job.stop=true;for(const e of a.els||[])saved.delete(e);fabKnown=!!fabPost&&known(fabPost);label()}
function closePanel(){if(!S)return;S.stop=true;clearInterval(S.tick);S.panel.remove();S=null;hideKeep()}
function take(r){
 const s=S,back=s.r.other&&!r.other;
 // Another video plays now, as after the end of one. What was read of the first stays as it is.
 if(Y&&r.post.link!==s.key)return;s.r=r;
 for(const k of["who","title","text","date","time"]){const v=r.post[k];if(v&&s[k]&&!s.own.has(k)&&(k!=="text"||back||v.length>s.text.value.length)&&s[k].value!==v)s[k].value=v}
 for(const k of["like","com","share","views","link","title","profile"])if(r.post[k]&&!(k==="link"&&s.meta))s.v[k]=r.post[k];
 let more=false;for(const x of r.post.comments){const c={...x,pics:(x.pics||[]).filter(u=>!s.cutPics.has(pkOf(u)))},k=key(c),old=s.notes.get(k);if(s.cut.has(k)||!c.text&&!c.pics.length||old&&sizeOf(old)>=sizeOf(c))continue;s.notes.set(k,c);more=true}
 if(more||!s.noteBox.childElementCount)drawNotes();addPics([...r.pics,...r.vids]);hints();
}
function watch(){
 const s=S;if(!s||s.busy)return;
 const big=[...document.querySelectorAll(BIG)].filter(seen);s.addPic.hidden=!big.some(i=>!s.seen.has(i.currentSrc||i.src));
 if(!s.el.isConnected||s.el===document.body)return;
 // Facebook reuses parts of the page while scrolling. If another post is there now, leave what was read alone.
 if(!X&&!Y){const f=sign(s.el).slice(0,20);s.first??=f;if(f!==s.first)return}
 const r=read(s.el);if(s.r.post.who&&r.post.who!==s.r.post.who||!s.meta&&s.v.link&&r.post.link&&/\/posts\/|permalink|story|videos|reel/.test(s.v.link)&&r.post.link!==s.v.link)return;take(r);
}
async function addPics(l){
 const s=S;for(const i of l){const k=isFilm(i)?"video"+(s.r.vids.indexOf(i)):i.currentSrc||i.src;if(s.seen.has(k)||s.pics.length>=10)continue;s.seen.add(k);
  const p={data:null};if(isFilm(i)){p.v=i;s.films.push({v:i,find:findVideo(i,s.el,s.v.link||s.r.post.link)})}s.pics.push(p);p.wait=picture(i).then(d=>{p.data=d;if(!d){s.pics.splice(s.pics.indexOf(p),1);if(p.v)s.films.find(f=>f.v===p.v).keep=true;else s.missed=(s.missed||0)+1}if(S===s){drawPics();hints()}});await p.wait}
}
const drawPics=()=>S.picBox.replaceChildren(...S.pics.filter(p=>p.data).map(p=>h("div",{},h("img",{src:p.data,alt:""}),h("button",{type:"button",className:"x","aria-label":say("Remove picture","ছবি সরান"),onclick:()=>{S.pics.splice(S.pics.indexOf(p),1);drawPics()}},"×"))));
function drawNotes(){
 const s=S,n=s.notes.size,m=[...s.notes.values()].reduce((a,c)=>a+(c.pics?.length||0),0);s.noteBox.hidden=!n;s.picsOn.hidden=!m;s.picsN.textContent=say(`Keep the ${m===1?"picture":m+" pictures"} in the comments`,`কমেন্টের ${m}টি ছবিও রাখুন`);if(m&&!s.shown){s.shown=true;s.noteBox.open=true}
 s.noteBox.replaceChildren(h("summary",{},say(`${n} ${n===1?"comment":"comments"}`,`${n}টি কমেন্ট`)),...[...s.notes].map(([k,c])=>h("div",{},h("span",{dir:"auto"},h("b",{},c.name)," "+c.text,picsToo&&c.pics?.length?h("div",{className:"pics"},c.pics.map(u=>h("div",{},h("img",{src:u,alt:""}),h("button",{type:"button",className:"x","aria-label":say("Remove picture","ছবি সরান"),onclick:()=>{s.cutPics.add(pkOf(u));c.pics=c.pics.filter(x=>x!==u);if(!c.text&&!c.pics.length){s.notes.delete(k);s.cut.add(k);if(yt.notes==="pick")picksOf(keyOf(s.el)).delete(nid(c))}drawNotes();hints()}},"×")))):null),h("button",{type:"button",className:"x","aria-label":say("Remove comment","কমেন্ট সরান"),onclick:()=>{s.notes.delete(k);if(yt.notes==="pick"){picksOf(keyOf(s.el)).delete(nid(c));drawKeep()}else s.cut.add(k);drawNotes();hints()}},"×"))));
}
// Says only what is still missing, and how to get it.
function hints(){
 const s=S,r=s.r,l=[];
 if(r.open==="unknown")l.push(say("Could not tell if this post is public. Save it only if it is.","পোস্টটি পাবলিক কি না বোঝা যায়নি। পাবলিক হলে তবেই সেভ করুন।"));
 if(!X&&!Y&&many(s.el))l.push(say("Another post may be mixed in. Check the text and pictures.","অন্য পোস্টের কিছু মিশে থাকতে পারে। লেখা ও ছবি দেখে নিন।"));
 if(r.more&&!s.own.has("text"))l.push(Y?say("Part of the description is hidden. Click “…more” under the video.","বর্ণনার কিছু অংশ লুকানো। ভিডিওর নিচে “…more”-এ ক্লিক করুন।"):say("Part of the text is hidden. Click “See more” on the post.","লেখার কিছু অংশ লুকানো। পোস্টে “আরও দেখুন”-এ ক্লিক করুন।"));
 if(r.other&&!s.own.has("text"))l.push(say("This text is a translation. Click “See original” on the post to keep the real words.","এটি অনুবাদ করা লেখা। আসল লেখা রাখতে পোস্টে “মূল লেখা দেখুন”-এ ক্লিক করুন।"));
 if(Y&&r.live&&yt.video)l.push(NOTYET(r.live));
 if(!s.date.value)l.push(Y?say("No date was found for this video. Type it if you know it.","ভিডিওটির তারিখ পাওয়া যায়নি। জানা থাকলে লিখে দিন।"):say("No date yet. Rest the mouse on the time of the post, or type it.","তারিখ পাওয়া যায়নি। পোস্টের সময়ের ওপর মাউস রাখুন, অথবা লিখে দিন।"));
 if(r.left)l.push(say(`${r.left} more pictures. Open one on the post, then add it here.`,`আরও ${r.left}টি ছবি আছে। পোস্টে একটি খুলে এখানে যোগ করুন।`));
 if(s.missed)l.push(Y?say("The picture of this video could not be read. The rest can still be saved.","ভিডিওটির ছবি পড়া যায়নি। বাকি সব সেভ করা যাবে।"):say("Some pictures could not be read. Drag them into Dossier after saving.","কিছু ছবি পড়া যায়নি। সেভ করার পর সেগুলো টেনে Dossier-এ নিন।"));
 if(s.v.com&&!/^[0০]/.test(s.v.com)&&!s.notes.size&&yt.notes==="all")l.push(Y?say(`${s.v.com} comments. Scroll down to them and they are added here.`,`${s.v.com}টি কমেন্ট আছে। নিচে স্ক্রল করলে এখানে যোগ হয়ে যাবে।`):say(`${s.v.com} comments. Open the ones you want on the post and they are added here.`,`${s.v.com}টি কমেন্ট আছে। যেগুলো চান পোস্টে খুলুন, এখানে যোগ হয়ে যাবে।`));
 if(s.last!==l.join()){s.last=l.join();s.hint.replaceChildren(...l.map(t=>h("li",{},t)))}
 const v=s.v;s.nums.textContent=[v.like&&say(v.like+" likes",v.like+" লাইক"),v.com&&say(v.com+" comments",v.com+" কমেন্ট"),v.share&&say(v.share+" shares",v.share+" শেয়ার"),v.views&&say(v.views+" views",v.views+" ভিউ")].filter(Boolean).join(" · ");
}
// What happened, and what can still be done about it without leaving Facebook.
function told(a,lack,noVid,unsure){
 const head=a.state==="old"?a.other?say("Already saved, but with other words or pictures.","আগে সেভ করা, কিন্তু অন্য লেখা বা ছবিসহ।"):a.video?say("Already saved. The video was added.","আগেই সেভ করা ছিল। ভিডিওটি যোগ হয়েছে।"):a.added?say(`Already saved. New comments added: ${a.added}.`,`আগেই সেভ করা ছিল। নতুন ${a.added}টি কমেন্ট যোগ হয়েছে।`):Y?say("You already saved this video.","এই ভিডিও আগেই সেভ করা আছে।"):say("You already saved this post.","এই পোস্ট আগেই সেভ করা আছে।"):
  a.state==="saved"?a.board?say(`Saved in “${a.board}”.`,`“${a.board}”-এ সেভ হয়েছে।`):say("Saved to Dossier.","Dossier-এ সেভ হয়েছে।"):
  a.state==="busy"?say("Saved. Waiting for Dossier.","সেভ হয়েছে। Dossier-এর অপেক্ষায়।"):a.state==="stuck"?say("Kept here. Dossier could not take it.","রাখা হয়েছে, কিন্তু Dossier নিতে পারেনি।"):say("Saved.","সেভ হয়েছে।");
 const done=a.state==="saved"||a.state==="old";
 if(!films.size)pill.hidden=true;if(/^keep /.test(noteBar.kept||""))noteBar.hidden=true;closeCard();show();
 const c=card=h("section",{className:"done",role:"dialog","aria-label":say("Saved post","সেভ করা পোস্ট")}),wait=()=>{clearTimeout(cardEnd);cardEnd=setTimeout(()=>{if(card!==c)return;if(c.matches(":hover")||root.activeElement&&c.contains(root.activeElement))wait();else closeCard()},noVid?14000:9000)};
 const more=[a.state==="busy"?say("A window is open in Dossier. The post goes in when you close it.","Dossier-এ একটি উইন্ডো খোলা আছে। বন্ধ করলে পোস্টটি ঢুকবে।"):a.state==="stuck"?say("Its disk may be full. Look there, then reload it; the post is tried again.","ডিস্ক হয়তো ভরে গেছে। Dossier দেখে রিলোড করুন, তখন আবার চেষ্টা হবে।"):!done&&say("It goes into Dossier when you open it.","Dossier খুললে সেখানে চলে যাবে।"),a.state!=="old"&&lack.length&&say("Not included: ","আসেনি: ")+lack.join(", ")+".",unsure&&say("Could not tell if it is public.","পাবলিক কি না বোঝা যায়নি।"),noVid&&a.state!=="old"&&NOVID()].filter(Boolean).join(" ");
 const title=h("b",{role:"status"},head),err=h("p",{className:"err",role:"alert"}),after=async(op,value)=>{wait();err.textContent="";const x=await send({do:"after",op,value,id:a.id,post:a.post});if(!x?.ok)err.textContent=x?.busy?say("Close the open window in Dossier first.","আগে Dossier-এর খোলা উইন্ডোটি বন্ধ করুন।"):say("That did not work. Open Dossier and try there.","কাজ হয়নি। Dossier খুলে সেখানে চেষ্টা করুন।");return!!x?.ok};
 let topic=a.topic||"";const chips=h("div",{className:"chips",role:"group","aria-label":say("Topic","টপিক")}),input=h("input",{hidden:true,placeholder:say("Name of the topic","টপিকের নাম"),"aria-label":say("Topic","টপিক"),autocomplete:"off",dir:"auto",list:"tp2",onchange:()=>{const v=input.value.trim();if(v)set(v)}});
 const draw=()=>chips.replaceChildren(...[...new Set([topic,...topics].filter(Boolean))].slice(0,4).map(t=>h("button",{type:"button",dir:"auto","aria-pressed":String(t===topic),onclick:()=>set(t===topic?"":t)},t)),h("button",{type:"button",className:"add","aria-expanded":String(!input.hidden),onclick:()=>{input.hidden=!input.hidden;wait();if(!input.hidden)input.focus()}},say("+ Topic","+ টপিক")));
 const set=async t=>{if(await after("topic",t)){topic=t;input.value="";input.hidden=true;if(t)topics=[t,...topics.filter(x=>x!==t)];draw()}};draw();
 const go=h("button",{type:"button",className:"soft",onclick:()=>{closeCard();send({do:"open",show:done?a.post:0})}},done?say("See it","দেখুন"):say("Open Dossier","Dossier খুলুন"));
 const undo=a.state==="old"?!a.other?null:h("button",{type:"button",className:"go",onclick:async e=>{const b=e.currentTarget;b.disabled=true;if(await after("fix")){closeCard();tell(say("Put right. The post now has these words and pictures.","ঠিক হয়েছে। পোস্টে এখন এই লেখা ও ছবি আছে।"),null,5000)}else b.disabled=false}},say("Put it right","ঠিক করুন")):h("button",{type:"button",className:"soft",onclick:async()=>{undo.disabled=true;if(await after("undo")){forget(a);closeCard();tell(say("Taken back. The post is not saved.","বাতিল হয়েছে। পোস্টটি সেভ নেই।"),null,4000)}else undo.disabled=false}},say("Undo","বাতিল"));
 const move=done&&cases.length>1?h("select",{"aria-label":say("Case","কেস"),onchange:async()=>{const o=move.selectedOptions[0];if(films.has(a.job)){move.value=String(a.case);err.textContent=say("Wait until the video is here, then move it.","ভিডিও আসা পর্যন্ত অপেক্ষা করুন, তারপর সরান।");return}move.disabled=true;if(C?.a===a)await endNotes(true);if(await after("move",+move.value)){homes.delete(a.key);title.textContent=say(`Moved to “${o.text}”.`,`“${o.text}”-এ সরানো হয়েছে।`);body.remove();move.remove();undo?.remove();go.remove();page?.remove()}else{move.value=String(a.case);move.disabled=false}}},cases.map(x=>h("option",{value:String(x.id),selected:x.id===a.case},x.name||say("My research board","আমার বোর্ড")))):null;
 const body=h("div",{style:"display:grid;gap:8px"},chips,input,h("datalist",{id:"tp2"},topics.map(t=>h("option",{value:t}))));
 const away=X&&!!a.data.com&&!/^[0০]$/.test(a.data.com)&&!!a.data.link&&!onPage(a.data.link),page=away&&yt.notes!=="none"?h("button",{type:"button",className:"soft",onclick:()=>{
  if(films.has(a.job)){err.textContent=say("Wait until the video is here.","ভিডিও আসা পর্যন্ত অপেক্ষা করুন।");return wait()}
  const id=idOf(a.data.link),l=[...document.querySelectorAll(`a[href*="/status/${id}"]`)].find(x=>idOf(x.href)===id&&x.querySelector("time"));if(!l){err.textContent=say("Open the post and press Save there.","পোস্টটি খুলে সেখানে সেভ চাপুন।");return wait()}
  closeCard();if(yt.notes==="all")collect(a,a.data,a.cut);l.click()}},yt.notes==="pick"?say(`Choose comments (${a.data.com})`,`কমেন্ট বাছুন (${a.data.com})`):say(`Add its comments (${a.data.com})`,`কমেন্টগুলোও নিন (${a.data.com})`)):null;
 const notes=noteChoice(()=>{wait();if(page){page.hidden=yt.notes==="none";page.textContent=yt.notes==="pick"?say(`Choose comments (${a.data.com})`,`কমেন্ট বাছুন (${a.data.com})`):say(`Add its comments (${a.data.com})`,`কমেন্টগুলোও নিন (${a.data.com})`)}if(anyNotes(a.data)&&!C&&onPage(a.data.link))collect(a,a.data,a.cut)});
 const words1=[a.data.who,(a.data.text||a.data.title||"").replace(/\s+/g," ").slice(0,140)].filter(Boolean),what=words1.length?h("p",{className:"what",dir:"auto"},h("strong",{},words1[0]),words1[1]?" "+words1[1]:""):null;
 // How comments are kept is one line. The choice itself opens from it.
 const noteTip=h("span",{},HOW()[yt.notes]),noteSet=h("div",{hidden:true,style:"display:grid;gap:8px"},notes,!shots&&h("button",{type:"button",className:"tiny",onclick:()=>send({do:"setup"})},say("Keep a screenshot of each post too","প্রতিটি পোস্টের স্ক্রিনশটও রাখুন"))),noteLine=h("p",{className:"mute"},noteTip," ",h("button",{type:"button",className:"tiny",onclick:()=>{noteLine.hidden=true;noteSet.hidden=false;wait();noteSet.querySelector("button").focus()}},say("Change","বদলান")));
 c.append(...[h("header",{},h("span",{className:a.other||a.state==="stuck"?"mark no":"mark","aria-hidden":"true"},a.other||a.state==="stuck"?"!":"✓"),title,h("button",{className:"x",type:"button","aria-label":say("Close","বন্ধ করুন"),onclick:closeCard},"×")),what,more&&h("p",{className:"mute"},more),body,move,noteLine,noteSet,err,h("div",{className:"row"},...[undo,page||go].filter(Boolean))].filter(Boolean));
 if(news)c.append(h("button",{type:"button",className:"tiny",onclick:()=>{closeCard();send({do:"update"})}},say("A new version of this extension is ready. Update","এক্সটেনশনের নতুন ভার্সন এসেছে। আপডেট করুন")));else send({do:"fresh"}).then(r=>{news=r?.version||""});
 root.append(c);placeCard(a.els?.[0]);wait();homes.set(a.key,{a,post:a.data,got:new Map([...(homes.get(a.key)?.got||[]),...(a.data.comments||[]).filter(x=>x.id).map(x=>[x.id,sizeOf(x)])])});memo(a.key);if(yt.notes==="pick"?picksOf(a.key).size:anyNotes(a.data)&&onPage(a.data.link))collect(a,a.data,a.cut);
}
// How large the video file should be. The same choice is in the extension's window.
let want="";
function sizeChoice(){
 const row=h("div",{className:"chips seg",role:"group","aria-label":say("Video size","ভিডিওর সাইজ")},["1080","720","480"].map(k=>h("button",{type:"button","aria-pressed":String((/^\d+$/.test(want||"")?want:"1080")===k),onclick:e=>{want=k;try{chrome.storage.local.set({want:k})}catch(x){}for(const b of row.children)b.setAttribute("aria-pressed",String(b===e.currentTarget))}},k+"p")));return row;
}
const SHUT=()=>say("This video is private, so it cannot be saved.","ভিডিওটি প্রাইভেট, তাই সেভ করা যাবে না।"),NOTYET=k=>k==="now"?say("This is live now, so the video file is not kept. Save it again when it has ended.","এটি এখন লাইভ, তাই ভিডিও ফাইল রাখা হবে না। শেষ হলে আবার সেভ করুন।"):say("This video has not started yet, so there is no video file to keep.","ভিডিওটি এখনো শুরু হয়নি, তাই রাখার মতো ভিডিও ফাইল নেই।");
// Why YouTube did not give the file, in plain words.
const whyY=w=>say("The details are saved, but not the video file. ","বিস্তারিত সেভ হয়েছে, কিন্তু ভিডিও ফাইল নয়। ")+(/members?[- ]only|join this channel/i.test(w)?say("It is only for members of the channel.","এটি শুধু চ্যানেলের মেম্বারদের জন্য।"):/confirm your age|age[- ]restricted|inappropriate/i.test(w)?say("YouTube asks for an age check for it.","এটির জন্য YouTube বয়স যাচাই করতে চায়।"):/not a bot|sign in/i.test(w)?say("YouTube asks for a sign-in. Try again later.","YouTube সাইন ইন চাইছে। পরে আবার চেষ্টা করুন।"):/country|region/i.test(w)?say("It is blocked in this country.","এটি এই দেশে বন্ধ।"):/private|unavailable|removed/i.test(w)?say("YouTube says it is not available.","YouTube বলছে এটি আর নেই।"):say("Try again later, or add the file to the post in Dossier.","পরে আবার চেষ্টা করুন, অথবা ফাইলটি Dossier-এর পোস্টে যোগ করুন।"));
const NOVID=()=>say("The video itself could not be read, so one still was kept. Download it another way and drop the file into the post in Dossier.","আসল ভিডিওটি পড়া যায়নি, একটি স্থির ছবি রাখা হয়েছে। অন্যভাবে নামিয়ে ফাইলটি Dossier-এর পোস্টে যোগ করুন।");
async function save(direct){
 const s=S;if(!s||s.busy)return;s.err.textContent="";
 if(!s.who.value.trim()){s.err.textContent=Y?say("Add the name of the channel.","চ্যানেলের নাম লিখুন।"):say("Add who posted this.","কে পোস্ট করেছে লিখুন।");return s.who.focus()}
 if(!s.text.value.trim()&&!s.pics.length&&!s.films.length){s.err.textContent=say("Add some text or a picture first.","আগে কিছু লেখা বা ছবি দিন।");return s.text.focus()}
 s.busy=true;s.go.disabled=s.del.disabled=true;s.go.textContent=say("Saving…","সেভ হচ্ছে…");await Promise.all(s.pics.map(p=>p.wait));
 const films=s.films.filter(f=>(!Y||yt.video)&&(f.keep||s.pics.some(p=>p.v===f.v))),images=await putImages(s.pics.map(p=>p.data).filter(Boolean)),here=!Y||postLink(location.href)===s.key,[shot]=await putImages([here&&s.el.isConnected&&await shotPost(s.el)].filter(Boolean));if(S!==s)return;s.go.textContent=say("Saving…","সেভ হচ্ছে…");
 const a=await send({do:"save",post:{site,direct,at:Date.now(),kind:s.kind,...s.v,...(s.title?{title:s.title.value.trim()}:{}),who:s.who.value.trim(),text:s.text.value.trim(),date:s.date.value,time:s.time.value,topic:s.topic.value.trim(),mend:here?mendOf(s.el):[],comments:await withPics([...s.notes.values()]),images,shot,missed:s.missed||0}});
 if(S!==s)return;
 if(!a?.ok){s.busy=false;s.go.disabled=s.del.disabled=false;s.go.textContent=say("Save","সেভ");s.err.textContent=say("Could not save. Copy anything you typed, reload this page and try again.","সেভ হয়নি। কিছু লিখে থাকলে কপি করে রাখুন, পেজ রিলোড করে আবার চেষ্টা করুন।");return}
 closePanel();if(!direct)return tidy();
 const el=s.el;saved.set(el,Y?s.key:sign(el));a.els=[el];a.data={who:s.who.value.trim(),text:s.text.value.trim(),link:s.v.link||"",com:s.v.com||"",comments:[...s.notes.values()]};a.cut=s.cut;a.key=s.key;told(a,[],false,false);if(films.length&&!a.film)bringVideos(films,{who:s.who.value.trim(),text:s.text.value.trim(),link:s.v.link||""},a);
}
// The shape of the post without its words, names or addresses, for finding out why something was not read.
async function report(){
 const out=[],walk=(e,d)=>{if(out.length>900||d>45)return;const a=["role","dir","aria-posinset","data-pagelet","data-ad-rendering-role","data-ad-preview","data-ad-comet-preview","data-visualcompletion"].filter(k=>e.hasAttribute(k)).map(k=>`${k}=${e.getAttribute(k).replace(/\d+/g,"0").slice(0,40)}`),l=/^(comment|reply|shared with|like|all reactions)/i.exec(e.getAttribute("aria-label")||"");if(l)a.push("label="+l[0]);else if(e.hasAttribute("aria-label"))a.push("label");const n=[...e.childNodes].filter(x=>x.nodeType===3).reduce((n,x)=>n+x.data.trim().length,0);if(a.length||n||/^(A|IMG|VIDEO|H\d)$/.test(e.tagName))out.push(" ".repeat(d)+e.tagName.toLowerCase()+(a.length?` [${a.join("; ")}]`:"")+(n?` text:${n}`:""));for(const c of e.children)walk(c,d+1)};
 walk(S.el,0);const s=S;
 try{await navigator.clipboard.writeText("Save to Dossier report\n"+out.join("\n"));s.err.textContent=say("A report was copied. It has no names or text. Paste it to the person who looks after Dossier.","একটি রিপোর্ট কপি হয়েছে। এতে কোনো নাম বা লেখা নেই। যিনি Dossier দেখাশোনা করেন তাকে পেস্ট করে দিন।")}catch(e){s.err.textContent=say("The report could not be copied.","রিপোর্ট কপি করা যায়নি।")}
}
// Facebook has one-key shortcuts, such as L for like. Typing in the panel must never reach them.
for(const k of["keydown","keypress","keyup"])addEventListener(k,e=>{
 if(k==="keydown"&&e.key==="Escape"&&(picking||S&&e.target===host)){e.preventDefault();e.stopImmediatePropagation();picking?endPick():(closePanel(),tidy());return}
 if(k==="keydown"&&e.key==="Escape"&&card&&!S){closeCard();return}
 if(e.target===host){e.stopImmediatePropagation();if(k==="keydown"&&e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();save(true)}}
},true);
// An open post on Facebook pulls the cursor back into itself, which would make the panel impossible to type in.
for(const k of["focusin","focusout"])addEventListener(k,e=>{if(e.target===host||e.relatedTarget===host)e.stopImmediatePropagation()},true);
for(const k of["pointerdown","mousedown","mouseup","click"])host.addEventListener(k,e=>e.stopPropagation());

// Start: go straight to the post when it is clear which one is meant, otherwise ask.
async function begin(){
 if(picking)return endPick();if(S){closePanel();return tidy()}
 const hint=window.dossierHint;window.dossierHint=null;let el=null;
 // On YouTube only the video that is open can be saved, so there is nothing to point at.
 if(Y){const u=hint?.link&&postLink(hint.link),v=postLink(location.href),b=v&&(!u||u.slice(-11)===v.slice(-11))&&filmBox();return b?openPanel(b):tell(say("Open the video first, then save it from its own page.","আগে ভিডিওটি খুলুন, তারপর সেই পেজ থেকে সেভ করুন।"),null,5000)}
 if(hint?.src)el=[...document.images].find(i=>i.currentSrc===hint.src||i.src===hint.src);
 if(!el&&hint?.link)el=[...document.links].find(a=>a.href===hint.link);
 if(!el&&hint?.sel)el=getSelection().anchorNode?.parentElement;
 if(!el&&X&&postLink(location.href))el=[...document.querySelectorAll("article a[href*='/status/']")].find(a=>postLink(a.href)===postLink(location.href));
 if(!el&&!X){const m=[...document.querySelectorAll('[role="dialog"]')].filter(d=>seen(d)&&(d.querySelector(MSG)||ends(d))).pop()||(postLink(location.href)?document.querySelector('[role="main"]'):null);el=m?.querySelector(MSG)||m?.matches('[role="dialog"]')&&[...m.querySelectorAll('[role="button"][aria-label]')].find(b=>mine(b)&&ONCE.some(r=>r.test(b.getAttribute("aria-label").trim())))||(VIEWER.test(location.pathname)?document.querySelector(BIG+",video"):null)}
 const post=el&&postAt(el);post?openPanel(post):pick();
}
window.dossierPick=begin;

// The Save button on a post. It only finds where the post is; the post is read when the button is clicked.
let fabKnown=false,fabSign="",twice=0,fabPost=null,fabWait=0,fabHide=0;const jobs=new Map,saved=new WeakMap,sign=p=>Y?postLink(location.href):clean((p.querySelector(MSG)||!X&&opening(p)||p.querySelector(NAME+",h2,h3,h4"))?.textContent).replace(CUT,"").slice(0,60);
// The same keys the app makes from what it holds. The words are a second way, for when Facebook hides the link.
const linkKey=u=>u.replace(/^https?:\/\/(www\.|m\.|web\.)?/i,"").replace(/\/$/,"").toLowerCase(),wordKey=(who,t)=>{const l=(t||"").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,"").slice(0,40);return l.length<15?"":who.trim().toLowerCase()+"|"+l};
function known(p){
 if(saved.has(p)&&saved.get(p)===sign(p))return true;if(!marks.size||p===document.body)return false;if(Y)return marks.has(linkKey(postLink(location.href)));if(X){const a=[...p.querySelectorAll("a[href*='/status/'] time")][0]?.closest("a"),u=postLink(a?.href||location.href);return!!u&&marks.has(linkKey(u))}
 const who=text(p.querySelector(NAME+",h2,h3,h4")?.querySelector("strong")||p.querySelector(NAME)).split("\n")[0],k=wordKey(who,[...p.querySelectorAll(MSG)].map(words).find(Boolean)?.replace(/(…|\.\.\.)?\s*(see more|আরও দেখুন|আরো দেখুন)$/i,""));if(k&&marks.has(k))return true;
 for(const a of p.querySelectorAll("a[href]")){if(a.closest(ART)&&isNote(a.closest(ART)))continue;const u=postLink(a.href);if(u&&/\/posts\/|permalink|story|videos|reel/.test(u))return marks.has(linkKey(u))}return false;
}
const fabText=h("span"),fabMain=h("button",{type:"button",onclick:e=>{if(e.isTrusted&&fabPost)quick(fabPost)}},h("i"),fabText),fabMore=h("button",{type:"button",onclick:e=>{if(e.isTrusted&&fabPost&&!jobs.has(fabPost)){const p=fabPost;hideFab();openPanel(p)}}},"⋯"),fab=h("div",{className:"fab",hidden:true},fabMain,fabMore);root.append(fab);
// The button can be dragged to any place on the post. It stays there on every post of the site, also after the page is loaded again.
let fabAt={},drag=null,dragged=0;
const putFab=v=>{const n={...fabAt};if(v)n[site]=v;else delete n[site];fabAt=n;chrome.storage.local.set({fabAt:n}).catch(()=>{});placeFab()},boxOf=()=>fabPost===document.body?{left:0,right:innerWidth,top:50,bottom:innerHeight}:fabPost.getBoundingClientRect();
fab.addEventListener("pointerdown",e=>{if(e.button||!fabPost)return;const r=fab.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:r.left,t:r.top,on:false}});
addEventListener("pointermove",e=>{const d=drag;if(!d||e.pointerId!==d.id)return;if(!e.buttons)return void(drag=null);const x=e.clientX-d.x,y=e.clientY-d.y;if(!d.on){if(Math.hypot(x,y)<6)return;d.on=true;fab.classList.add("drag","open");fab.setPointerCapture?.(d.id)}
 fab.style.right="auto";fab.style.left=Math.min(Math.max(8,d.l+x),innerWidth-fab.offsetWidth-8)+"px";fab.style.top=Math.min(Math.max(8,d.t+y),innerHeight-44)+"px"},true);
const dropFab=e=>{const d=drag;drag=null;if(!d?.on)return;dragged=Date.now();fab.classList.remove("drag");label();if(e.type==="pointercancel"||!fabPost?.isConnected)return placeFab();
 const f=fab.getBoundingClientRect(),b=boxOf(),l=Math.max(0,b.left),r=Math.min(innerWidth,b.right),left=(f.left+f.right)/2<(l+r)/2,was=fabAt[site];putFab({s:left?"l":"r",x:Math.round(left?f.left-b.left:b.right-f.right),y:Math.round(f.top-Math.max(b.top,50))});
 tell(say("The button stays here from now on.","বাটনটি এখন থেকে এখানেই থাকবে।"),h("button",{type:"button",onclick:()=>{putFab(was);pill.hidden=true;tidy()}},say("Put it back","আগের জায়গায় নিন")),5000)};
addEventListener("pointerup",dropFab,true);addEventListener("pointercancel",dropFab,true);
// Letting go after a drag is not a click.
fab.addEventListener("click",e=>{if(Date.now()-dragged<350){e.stopImmediatePropagation();e.preventDefault()}},true);
const label=()=>{if(!fabPost)return;const j=jobs.get(fabPost);fabMain.disabled=!!j;fab.classList.toggle("open",!!j);fab.classList.toggle("ok",!j&&fabKnown);fabText.textContent=j?j.text:fabKnown?say("Saved ✓","সেভ আছে ✓"):say("Save","সেভ");fabMain.title=Y?say("Save this video to Dossier. Drag to move the button.","ভিডিওটি Dossier-এ সেভ করুন। টেনে বাটনটি সরানো যায়।"):say("Save this post to Dossier. Drag to move the button.","পোস্টটি Dossier-এ সেভ করুন। টেনে বাটনটি সরানো যায়।");fabMore.title=say("Check it before saving","সেভের আগে দেখে নিন");fabMore.setAttribute("aria-label",fabMore.title)};
const hideFab=()=>{fab.hidden=true;fabPost=null};
function placeFab(){
 if(!fabPost||drag?.on)return;if(!fabPost.isConnected)return hideFab();const whole=fabPost===document.body,r=whole?{top:60,bottom:innerHeight,right:innerWidth}:fabPost.getBoundingClientRect();
 if(r.bottom<110||r.top>innerHeight-40)return hideFab();
 // Left of the menu and close buttons that Facebook puts in the corner.
 const at=fabAt[site];fab.style.left=fab.style.right="auto";
 if(at){const b=boxOf(),k=Math.min(Math.max(8,at.s==="l"?b.left+at.x:innerWidth-b.right+at.x),innerWidth-44);fab.style[at.s==="l"?"left":"right"]=k+"px";fab.style.top=Math.max(8,Math.min(Math.max(b.top,50)+at.y,b.bottom-44,innerHeight-44))+"px";return}
 const slim=!whole&&r.right-r.left<420;fab.style.right=Math.max(8,innerWidth-r.right+(slim?8:100))+"px";fab.style.top=Math.min(Math.max(r.top+(slim?52:14),64),r.bottom-46)+"px";
}
function hover(x,y){
 if(!live()){fabOn=false;host.setAttribute("data-old","");hideFab();tidy();return}if(!fabOn&&!S||picking||drag?.on)return;const t=document.elementFromPoint(x,y);hoverNote(t);if(S||!fabOn)return;if(t===host){clearTimeout(fabHide);fabHide=0;return}
 let p=fabPost&&fabPost!==document.body&&fabPost.contains(t)?fabPost:postAt(t);if(p&&!Y&&!p.querySelector(NAME+",h2,h3,h4")&&(X||!ends(p)))p=null;
 if(!p){if(fabPost&&!fabHide)fabHide=setTimeout(()=>{fabHide=0;hideFab()},500);return}
 clearTimeout(fabHide);fabHide=0;
 // A reply on X that can be kept has only that button, so it is not mistaken for a post of its own. On its own page it can be saved alone.
 if(X&&p===keepAt)return hideFab();const now=sign(p);if(p!==fabPost||!fabKnown||now!==fabSign)fabKnown=known(p);fabSign=now;fabPost=p;
 if(!twice&&[...document.querySelectorAll("dossier-save:not([data-old])")].some(e=>e!==host)){twice=1;tell(say("Two copies of Save to Dossier are on, so there are two buttons. Remove the old one on the chrome://extensions page.","Save to Dossier-এর দুটি কপি চালু আছে, তাই দুটি বাটন। chrome://extensions পেজে গিয়ে পুরনোটি সরান।"),h("button",{type:"button",onclick:()=>{pill.hidden=true;tidy()}},say("OK","ঠিক আছে")))}
 label();show();fab.hidden=false;placeFab();placeKeep();
}
// Always looks at where the mouse is now, also when the page moves under a mouse that stands still.
let mouse=null;const again=()=>{if((fabOn||S)&&mouse&&!fabWait)fabWait=setTimeout(()=>{fabWait=0;hover(...mouse)},80)};
addEventListener("mousemove",e=>{mouse=[e.clientX,e.clientY];again()},{capture:true,passive:true});
addEventListener("scroll",()=>{if(fabPost)placeFab();if(keepAt)placeKeep();again()},{capture:true,passive:true});
// Without a mouse: a tap on a touch screen, or the keyboard. Alt+K keeps the comment that has the button.
addEventListener("pointerup",e=>{if(e.pointerType!=="mouse"){mouse=[e.clientX,e.clientY];again()}},{capture:true,passive:true});
addEventListener("focusin",e=>{if(e.target!==host&&e.target.closest?.(NOTE)&&choosing()&&e.target.matches(":focus-visible"))hoverNote(e.target)},true);
addEventListener("keydown",e=>{if(e.isTrusted&&e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==="KeyK"&&keepAt&&!e.target.closest?.("input,textarea,[contenteditable=true]")){e.preventDefault();e.stopImmediatePropagation();keepOne(keepAt)}},true);
// Leaving the page would stop a video that is still coming.
addEventListener("beforeunload",e=>{if(live()&&films.size)e.preventDefault()});
const progress=()=>{const l=[...films];if(l.length)tell(l.map(j=>j.text).join(", ")+". "+(l.some(j=>j.rec)?say("Keep the video on the screen until it is done.","শেষ না হওয়া পর্যন্ত ভিডিওটি স্ক্রিনে রাখুন।"):say("Keep this page open until it is done.","শেষ না হওয়া পর্যন্ত পেজটি খোলা রাখুন।")),h("button",{type:"button",onclick:()=>{films.forEach(j=>{j.stop=true})}},say("Skip video","ভিডিও বাদ দিন")),0,"film")};
// One click: open the rest of this post's text, read the post, save it. Several posts can be on their way at once.
async function quick(post){
 if(jobs.has(post))return;if(!live()){host.remove();return alert(say("Save to Dossier was updated. Reload this page to use it.","Save to Dossier আপডেট হয়েছে। ব্যবহার করতে পেজটি রিলোড করুন।"))}
 const job={text:say("Saving…","সেভ হচ্ছে…")};jobs.set(post,job);label();const mark=sign(post),where=keyOf(post);
 const set=t=>{job.text=t;if(fabPost===post)label()},end=()=>{jobs.delete(post);label()},panel=()=>{end();hideFab();openPanel(post)};
 try{
  if(Y){if(!await readyY()||keyOf(post)!==where)return end();await learnY();if(keyOf(post)!==where)return end()}
  let r=read(post);
  if(r.open==="private"){end();return tell(Y?SHUT():say("This post is not public, so it was not saved.","এই পোস্টটি পাবলিক নয়, তাই সেভ হয়নি।"),null,5000)}
  // The link and the full date appear only while the mouse is near them, so what was read first is kept.
  if(r.more){const n=r.post.text.length,was=r,first=r.post,y=scrollY,same=t=>t.replace(/\s+/g," ").slice(0,20);r.more.forEach(b=>b.tagName!=="A"&&b.click());for(let i=0;i<15;i++){await new Promise(f=>setTimeout(f,100));r=read(post);if(!r.more)break}// Facebook may have put another post in the same place meanwhile.
   if(r.post.who!==first.who||n>30&&same(r.post.text)!==same(first.text))r={...was,more:null};if(r.post.text.length<n)r.post.text=first.text;for(const k of["who","link","date","time"])r.post[k]||=first[k]
   // YouTube's description is closed again, so the reader stays where they were.
   if(Y){const less=[...post.querySelectorAll("#description-inline-expander #collapse")].find(seen);if(less){less.click();r.more=null;for(let i=0;i<4;i++){scrollTo(0,y);await new Promise(f=>setTimeout(f,60))}}}}
  const m=Y?{}:await findMeta(post);if(m.date){r.post.date=m.date;r.post.time=m.time}if(m.link&&!/\/posts\/|permalink|story/.test(r.post.link))r.post.link=m.link;
  // The edge of the post could not be told: the person looks first.
  if(!X&&!Y&&many(post))return panel();
  const list=[...r.pics,...r.vids].slice(0,10);if(!r.post.who||!r.post.text&&!list.length)return panel();
  const [shot]=await putImages([await shotPost(post)].filter(Boolean));
  const vids=list.filter(isFilm).map(v=>({v,find:findVideo(v,post,r.post.link)}));await Promise.all(vids.map(x=>x.find));
  const stills=[];let missed=0;for(const i of list){const d=await picture(i);if(d)stills.push(d);else if(!isFilm(i))missed++}
  const images=await putImages(stills);missed+=stills.length-images.length;if(!r.post.text&&!images.length&&!vids.length)return panel();
  const a=await send({do:"save",post:{direct:true,at:Date.now(),kind:r.person?"person":"company",...r.post,mend:Y&&keyOf(post)!==where?[]:mendOf(post),comments:await withPics(r.post.comments||[]),images,shot,missed}});
  if(!a?.ok){end();return tell(say("Could not save. The browser may be out of space. Reload this page and try again.","সেভ হয়নি। ব্রাউজারে জায়গা কম থাকতে পারে। পেজটি রিলোড করে আবার চেষ্টা করুন।"),null,7000)}
  saved.set(post,Y?where:sign(post)||mark);if(fabPost===post)fabKnown=!Y||keyOf(post)===where;end();a.els=[post];a.data=r.post;a.key=where;
  told(a,[r.live&&yt.video&&(r.live==="now"?say("the video file, because it is live now","ভিডিও ফাইল, কারণ এটি এখন লাইভ"):say("the video file, because it has not started","ভিডিও ফাইল, কারণ এটি শুরু হয়নি")),!r.post.date&&say("date","তারিখ"),!r.post.link&&say("link","লিংক"),r.more&&say("part of the text","লেখার কিছু অংশ"),r.other&&say("the original words, this is a translation","মূল লেখা, এটি অনুবাদ"),missed&&say("a picture","একটি ছবি"),r.left&&say(r.left+" pictures",r.left+"টি ছবি"),shots&&!shot&&say("screenshot","স্ক্রিনশট")].filter(Boolean),false,r.open==="unknown");if(vids.length&&!a.film)bringVideos(vids,r.post,a);
 }catch(e){end();tell(say("Could not read this post. Try the ⋯ button.","পোস্টটি পড়া যায়নি। ⋯ বাটন দিয়ে চেষ্টা করুন।"),null,6000)}
}
const learn=d=>{if("button"in d)fabOn=!!window.dossierAuto&&d.button!==false;if("lang"in d&&d.lang)bn=d.lang==="bn";if("topics"in d)topics=d.topics||[];if("want"in d)want=d.want;if("cases"in d)cases=d.cases||[];if("fabAt"in d&&!drag){fabAt=d.fabAt||{};placeFab()}if("shots"in d)shots=!!d.shots;if(KEEP in d){Object.assign(yt,d[KEEP]||{});ytChanged()}if("notePics"in d)picsToo=d.notePics!==false;if("marks"in d)marks=new Set(Object.values(d.marks||{}).flat())};
const know=()=>chrome.storage.local.get({button:true,fabAt:{},lang:"",topics:[],cases:[],shots:false,notePics:true,[KEEP]:{},want:"",marks:{}}).then(async o=>learn({...o,...await chrome.storage.session.get(["topics","cases","marks"]).catch(()=>({}))}),()=>{});
try{chrome.storage.onChanged.addListener((c,area)=>{if(area&&area!=="local"&&!(area==="session"&&(c.marks||c.topics||c.cases)))return;learn(Object.fromEntries(Object.entries(c).map(([k,v])=>[k,v.newValue])));if(c.button&&c.button.newValue===false)endNotes(true);if(!fabOn){hideFab();if(picking)endPick();tidy()}else if(fabPost&&c.marks){fabKnown=known(fabPost);label()}})}catch(e){}
if(window.dossierAuto){
 know();
}else know().then(begin);
send({do:"fresh"}).then(r=>{news=r?.version||""});
})();
