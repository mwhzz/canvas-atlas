// What makes a saved Facebook post wrong or incomplete: who may see it, whose words they are, its link, its pictures, its counts, its comments.
const S=require(process.env.DOSSIER_TESTS?process.env.DOSSIER_TESTS+"/start.cjs":"./start.cjs"),{chromium}=S.playwright,fs=require("fs");let bad=0;const ok=(n,c,x)=>{console.log(c?"ok  ":"FAIL",n,c?"":JSON.stringify(x)?.slice(0,700));if(!c)bad++};
const EXT=process.env.EXT||S.root+"/extension",F="https://www.facebook.com/",img=(n,w=300)=>`<img src="https://scontent.xx.fbcdn.net/${n}.jpg" width=${w} height=200>`;
const bar='<div><div role="button" aria-label="Like"><span>Like</span></div><div role="button" aria-label="Leave a comment"><span>Comment</span></div><div role="button" aria-label="Send this to friends or post it on your profile."><span>Share</span></div></div>';
const head=(id,who,day,m=1,see="Public",href=`${F}p${id}/posts/${id}`)=>`<div><h4${m?' data-ad-rendering-role="profile_name"':""}><a href="${F}p${id}"><strong>${who}</strong></a></h4>${day?`<a href="${href}" aria-label="${day}">day</a>`:""}<span aria-label="Shared with ${see}"> . </span></div>`;
const body=(t,m=1)=>`<div${m?' data-ad-rendering-role="story_message"':""}>${t.split("|").map(x=>`<div dir="auto">${x}</div>`).join("")}</div>`;
const card=(id,h,b,x="",counts="",notes="")=>`<div id="c${id}" style="width:560px;padding:8px;margin:14px 0;border:1px solid #ccc;background:#fff"><div>${h}${b}<div>${x}</div></div><div>${counts}${bar}<div>${notes}</div></div></div>`;
const wrap=(x,lang="en")=>`<!doctype html><html lang="${lang}"><body style="margin:0;background:#eee"><div role="main" style="margin-left:60px">${x}</div></body></html>`;
const shop=(m=1)=>`<div style="border:1px solid #999">${head(900,"DHEU","9 April 2026 at 08:00",m)}${body("ENDLESS STYLE! Dress your way, a long text of the shop that is shared here",m)}${img("shop1")}</div>`;
const note=(id,name,inner,by=`<a href="${F}${name}"><span dir="auto">${name}</span></a>`)=>`<div role="article" aria-label="Comment by ${name} 2 hours ago" id="n${id}" style="min-height:70px">${by}${inner}<div role="button">Like</div><a href="${F}p1/posts/1?comment_id=${id}">2h</a></div>`;
const D="20 December 2026 at 10:30",plain=(id,t,x,c,n)=>card(id,head(id,"Page "+id,D),body(t),x,c,n);
const long="This comment starts here and goes on for a while",P={
 friends:["",wrap(card(1,head(1,"A Friend",D,1,"Your friends"),body("Only for my friends to read"),shop()))],
 shared:["",wrap(card(1,head(1,"Sharer","",0),body("This is a lie, do not buy",0),shop(0)))],
 below:["p1/posts/1",wrap(plain(1,"The post that was opened",img("a"))+plain(2,"Another post further down the page",img("b")))],
 anon:["",wrap(plain(1,"A post in a group",img("a"),"",note(501,"Anonymous participant",`<div dir="auto"><a href="${F}rahim">Rahim Uddin</a> took the money</div>`,'<span dir="auto">Anonymous participant</span>')))],
 cut:["",wrap(plain(1,"A post with a long comment",img("a"),"",note(502,"Asha",`<div dir="auto" id="lc">${long}… <div role="button" onclick="setTimeout(()=>{lc.textContent='${long} and this is its end'},150)">See more</div></div>`)))],
 lines:["",wrap(plain(1,`Price list today|Rice 50|Dal 100… <span role="button" id="sm" onclick="this.closest('[data-ad-rendering-role]').innerHTML='<div dir=auto>Price list today</div><div dir=auto>Rice 50</div><div dir=auto>Dal 100</div><div dir=auto>Oil 180 and sugar 120 in every shop of the town</div>'">See more</span>`,img("a"),"",note(503,"Bela",'<div dir="auto">The chosen one</div>')))],
 slow:["",wrap(plain(1,"A post whose second picture is still loading",img("a",240)+img("slow",240)))],
 counts:["",wrap(plain(1,"আজকের খবর এখানে পড়ুন সবাই",img("a"),'<div><div>সব প্রতিক্রিয়া:</div><div>১.২ হাজার</div><div>৩.৪ হাজারটি কমেন্ট</div><div>৫৬টি শেয়ার</div></div>'),"bn")],
 links:["",wrap(plain(1,`Read it at <a href="${F}groups/123456789/posts/987654321/?__cft__[0]=AZ&__tn__=-UK">${F}groups/12345…</a> today`,img("a")))],
 pre:["",wrap(plain(1,`<span style="white-space:pre-wrap">First line <img alt="🔥" width=16 height=16 src="https://static.xx.fbcdn.net/e.png">\nSecond line\n\nThird line</span>`,img("a")))],
 trans:["",wrap(plain(1,`The road is closed today</div><div><div role="button">See original</div><span> · </span><div role="button">Rate this translation</div>`,img("a")))],
 photos:["bdnews24/photos/a.100/200300/?type=3",wrap(card(1,head(1,"Page 1",D,1,"Public",F+"bdnews24/photos/a.100/200300/?type=3&__cft__[0]=x"),body("The words of an older photo"),img("a").replace("<img",'<img data-visualcompletion="media-vc-image"')))],
 live:["watch/live/?ref=x&v=333444",wrap(card(1,head(1,"Page 1",D,1,"Public",F+"p1"),body("The words of a live film"),img("a")))]};
(async()=>{const X=S.out+"/extf"+(process.env.EXT?"o":"");fs.rmSync(X,{recursive:true,force:true});fs.cpSync(EXT,X,{recursive:true});fs.writeFileSync(X+"/pick.js",fs.readFileSync(X+"/pick.js","utf8").replace('mode:"closed"','mode:"open"').replace(/e\.isTrusted&&/g,""));
const c=await chromium.launchPersistentContext(fs.mkdtempSync(S.out+"/pf"),{channel:"chromium",headless:true,viewport:{width:1200,height:1000},args:["--disable-extensions-except="+X,"--load-extension="+X]});
let now="",hold=0;await c.route(F+"**",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:P[now][1]}));await c.route("https://*.fbcdn.net/**",async r=>{if(/slow/.test(r.request().url())&&!hold++)await new Promise(f=>setTimeout(f,3500));await r.fulfill({headers:{"access-control-allow-origin":"*"},contentType:"image/jpeg",body:fs.readFileSync(S.media+"pic.jpg")}).catch(()=>{})});await c.route("https://mwhzz.github.io/**",r=>r.fulfill({contentType:"text/html",body:"<p>"}));
const sw=c.serviceWorkers()[0]||await c.waitForEvent("serviceworker");await new Promise(f=>setTimeout(f,300));await sw.evaluate(()=>chrome.storage.local.set({keepFb:{notes:"pick"}}));const p=await c.newPage(),errs=[];p.on("pageerror",e=>errs.push(e.message));
const sh=(f,a)=>p.evaluate(`(${f})(document.querySelector("dossier-save")?.shadowRoot,${JSON.stringify(a)})`),press=s=>sh((r,s)=>{const b=r?.querySelector(s);b?.click();return!!b},s),said=()=>sh(r=>r?[...r.querySelectorAll(".pill:not([hidden]) span,.done")].map(x=>x.textContent).join(" | "):"");
const open=async k=>{now=k;await p.goto(F+P[k][0],{waitUntil:"domcontentloaded"});await p.waitForTimeout(900)},over=async s=>{const e=p.locator(s).first(),b=await e.boundingBox();await p.mouse.move(b.x+20,b.y+6);await p.mouse.move(b.x+24,b.y+9);await p.waitForTimeout(450)};
const all=()=>sw.evaluate(async()=>await waiting()),save=async(at="#c1 h4")=>{const n=(await all()).length;await over(at);if(!await press(".fab:not([hidden]) button"))return{none:true};await p.waitForTimeout(2300);const l=await all();return l.length>n?l.at(-1):{none:true,said:await said()}},keep=async s=>{await over(s);await press(".keep:not([hidden])");await p.waitForTimeout(700)};
let q;await open("friends");q=await save();ok("a post for friends only is not saved, also when it shares a public one",q.none&&/not public/.test(q.said),q);
await open("shared");q=await save();ok("a shared post without marks: the words of each stay their own",/^This is a lie, do not buy\n\nShared from DHEU:\nENDLESS STYLE!/.test(q.text)&&q.who==="Sharer"&&!q.date,q);
await open("below");q=await save("#c2 h4");ok("another post on the page of an opened one has its own link",/p2\/posts\/2$/.test(q.link),q);
await open("anon");await keep("#n501");q=await save();ok("a comment without a name is not put in the name of who it is about",q.comments?.[0]?.name==="Anonymous participant",q.comments);
await open("cut");await keep("#n502");q=await save();ok("a long comment is kept whole",q.comments?.[0]?.text===long+" and this is its end",q.comments);
await open("lines");await keep("#n503");await p.locator("#sm").click();await p.waitForTimeout(300);q=await save();ok("a chosen comment stays chosen after See more on the post",q.comments?.length===1&&/town$/.test(q.text),q);
await open("slow");q=await save();ok("a picture that is still loading is not left out in silence",q.images?.length===2||/Not included:.*a picture/.test(await said()),[q.images,await said()]);
await open("counts");q=await save();ok("thousands in Bangla",q.like==="১.২ হাজার"&&q.com==="৩.৪ হাজার"&&/^৫৬/.test(q.share),[q.like,q.com,q.share]);
await open("links");q=await save();ok("a shortened link to Facebook itself is whole",q.text==="Read it at "+F+"groups/123456789/posts/987654321/ today",q.text);
await open("pre");q=await save();ok("lines stay lines when there is an emoji",q.text==="First line 🔥\nSecond line\n\nThird line",q.text);
await open("trans");q=await save();ok("the buttons under a translation are not part of the text",q.text==="The road is closed today",q.text);
ok("and it says that this is a translation",/is a translation/.test(await said()),await said());
await open("photos");q=await save();ok("the link of a photo in an album of a page",/photos\/a\.100\/200300/.test(q.link)&&q.date==="2026-12-20",[q.link,q.date]);
await open("live");q=await save();ok("the link of a live film",/v=333444/.test(q.link),q.link);
ok("no page errors",!errs.length,errs);await c.close();console.log(bad?bad+" FAILED":"ALL OK");process.exit(bad?1:0)})().catch(e=>{console.log("STOP",e);process.exit(1)});
