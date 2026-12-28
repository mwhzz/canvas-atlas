// Districts: [name, longitude, latitude]. OLD_NAMES maps Bangla names used by early backups.
const DISTRICTS="Panchagarh;88.6 26.3|Thakurgaon;88.4 26|Nilphamari;88.9 25.9|Lalmonirhat;89.4 25.95|Kurigram;89.7 25.75|Dinajpur;88.7 25.6|Rangpur;89.25 25.65|Gaibandha;89.55 25.3|Joypurhat;89.05 25.1|Naogaon;88.75 24.85|Bogura;89.35 24.85|Chapainawabganj;88.25 24.65|Rajshahi;88.6 24.4|Natore;89 24.4|Sirajganj;89.6 24.45|Pabna;89.3 24.05|Sherpur;90 25.05|Jamalpur;89.9 24.8|Mymensingh;90.4 24.7|Netrokona;90.8 24.9|Sunamganj;91.35 24.95|Sylhet;91.9 24.9|Moulvibazar;91.8 24.45|Habiganj;91.4 24.35|Kishoreganj;90.85 24.4|Tangail;89.95 24.3|Gazipur;90.4 24.1|Narsingdi;90.75 23.95|Dhaka;90.35 23.75|Narayanganj;90.6 23.6|Munshiganj;90.45 23.45|Manikganj;89.95 23.85|Brahmanbaria;91.1 23.95|Cumilla;91.1 23.45|Chandpur;90.75 23.2|Lakshmipur;90.8 22.9|Noakhali;91.1 22.75|Feni;91.4 22.95|Khagrachhari;91.95 23.1|Rangamati;92.2 22.7|Chattogram;91.85 22.35|Bandarban;92.3 21.95|Cox's Bazar;92 21.45|Kushtia;89.05 23.9|Meherpur;88.7 23.75|Chuadanga;88.85 23.55|Jhenaidah;89.15 23.45|Magura;89.45 23.45|Rajbari;89.55 23.75|Faridpur;89.85 23.5|Shariatpur;90.35 23.2|Madaripur;90.1 23.2|Gopalganj;89.85 23|Narail;89.5 23.15|Jashore;89.15 23.15|Satkhira;89.05 22.6|Khulna;89.45 22.65|Bagerhat;89.8 22.6|Pirojpur;89.98 22.55|Barishal;90.35 22.7|Jhalokati;90.18 22.55|Bhola;90.7 22.45|Patuakhali;90.35 22.3|Barguna;90.05 22.15".split("|").map(s=>{const[n,c]=s.split(";");return[n,...c.split(" ").map(Number)]});
const OLD_NAMES="পঞ্চগড়,ঠাকুরগাঁও,নীলফামারী,লালমনিরহাট,কুড়িগ্রাম,দিনাজপুর,রংপুর,গাইবান্ধা,জয়পুরহাট,নওগাঁ,বগুড়া,চাঁপাইনবাবগঞ্জ,রাজশাহী,নাটোর,সিরাজগঞ্জ,পাবনা,শেরপুর,জামালপুর,ময়মনসিংহ,নেত্রকোণা,সুনামগঞ্জ,সিলেট,মৌলভীবাজার,হবিগঞ্জ,কিশোরগঞ্জ,টাঙ্গাইল,গাজীপুর,নরসিংদী,ঢাকা,নারায়ণগঞ্জ,মুন্সিগঞ্জ,মানিকগঞ্জ,ব্রাহ্মণবাড়িয়া,কুমিল্লা,চাঁদপুর,লক্ষ্মীপুর,নোয়াখালী,ফেনী,খাগড়াছড়ি,রাঙ্গামাটি,চট্টগ্রাম,বান্দরবান,কক্সবাজার,কুষ্টিয়া,মেহেরপুর,চুয়াডাঙ্গা,ঝিনাইদহ,মাগুরা,রাজবাড়ী,ফরিদপুর,শরীয়তপুর,মাদারীপুর,গোপালগঞ্জ,নড়াইল,যশোর,সাতক্ষীরা,খুলনা,বাগেরহাট,পিরোজপুর,বরিশাল,ঝালকাঠি,ভোলা,পটুয়াখালী,বরগুনা".split(",");

// Stroke icons on a 24px grid.
const ICONS={
 gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>',
 select:'<path d="M5 3.5l14 7.2-6.2 2L10.300 19z"/>',
 hand:'<path d="M8 12.500V6a1.500 1.500 0 013 0v5m0-6.500a1.500 1.500 0 013 0V11m0-5a1.500 1.500 0 013 0v7m0-3.500a1.500 1.500 0 013 0V15a6 6 0 01-6 6h-1.500a6 6 0 01-4.700-2.300L4.300 15a1.600 1.600 0 012.500-2L8 14.300"/>',
 post:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>',
 note:'<path d="M5 6h14M5 10.500h9M5 15h14M5 19.500h6"/>',
 profile:'<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c.8-4 3.800-6 7.500-6s6.700 2 7.500 6"/>',
 lock:'<rect x="5.500" y="10.500" width="13" height="9.500" rx="2"/><path d="M8.500 10.500V8a3.500 3.500 0 017 0v2.500"/>',
 globe:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>', phone:'<path d="M8.500 4H5.500A1.500 1.500 0 004 5.600C4.500 13.500 10.500 19.500 18.400 20a1.500 1.500 0 001.600-1.500v-3l-4-1.500-1.800 1.800a12 12 0 01-6-6L10 8z"/>', mail:'<rect x="3.500" y="5.500" width="17" height="13" rx="2.500"/><path d="M4.500 7.500l7.500 5.500 7.500-5.500"/>', car:'<path d="M4 16v-3.500l2-5A2 2 0 017.900 6h8.200A2 2 0 0118 7.500l2 5V16zM4.500 12h15"/><circle cx="7.500" cy="16.500" r="1.800"/><circle cx="16.500" cy="16.500" r="1.800"/>', clock:'<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', folder:'<path d="M3.500 18V6.500A1.500 1.500 0 015 5h4.500l2 2.500H19A1.500 1.500 0 0120.500 9v9a1.500 1.500 0 01-1.500 1.500H5A1.500 1.500 0 013.500 18z"/>', play:'<path d="M8 5.500v13l10.500-6.500z"/>', up:'<path d="M7 14l5-5 5 5"/>', check:'<path d="M5.500 12.500l4.300 4.300L18.500 8"/>',
 table:'<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="M4 10h16M10 10v9"/>', steps:'<path d="M10 6h10M10 12h10M10 18h10M4.500 6h1M4.500 12h1M4.500 18h1"/>', cube:'<path d="M12 3.500l7.500 4.200v8.600L12 20.500l-7.500-4.200V7.700zM4.500 7.700L12 12l7.500-4.300M12 12v8.500"/>', book:'<path d="M12 6.500C10 5 7 4.700 4 5v13.500c3-.3 6 0 8 1.500 2-1.500 5-1.800 8-1.500V5c-3-.3-6 0-8 1.500zM12 6.500V20"/>',
 topic:'<path d="M9.500 4L7.500 20M16.500 4l-2 16M4.500 9h16M3.500 15h16"/>',
 links:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
 board:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9.500" r="1.500"/><path d="M4.500 17l4.500-4 3 2.500 4-4.500 4 4"/>',
 connect:'<circle cx="6" cy="17" r="2.500"/><circle cx="18" cy="7" r="2.500"/><path d="M8.500 17C15 17 9 7 15.500 7"/>',
 arrange:'<rect x="3.500" y="4" width="7" height="16" rx="2"/><rect x="13.500" y="4" width="7" height="7" rx="2"/><rect x="13.500" y="14" width="7" height="6" rx="2"/>',
 report:'<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',
 posts:'<rect x="4" y="4" width="16" height="6.500" rx="2"/><rect x="4" y="13.500" width="16" height="6.500" rx="2"/>',
 map:'<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.300"/>',
 more:'<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="2.600"/>',
 down:'<path d="M7 10l5 5 5-5"/>', plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>', save:'<path d="M12 4v11M7 10.500l5 5 5-5M5 19.500h14"/>', pen:'<path d="M5 19l1-4L16 5l3 3L9 18z"/>', close:'<path d="M6 6l12 12M18 6L6 18"/>',
 undo:'<path d="M8.500 5L4 9.500 8.500 14M4.500 9.500H15a5 5 0 010 10h-3"/>',
 redo:'<path d="M15.500 5L20 9.500 15.500 14M19.500 9.500H9a5 5 0 000 10h3"/>',
 side:'<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><path d="M14.500 4.500v15"/>',
 wide:'<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
 search:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>',
 like:'<path d="M12 20S4 15 4 9.300A4.300 4.300 0 0112 7a4.300 4.300 0 018 2.300C20 15 12 20 12 20z"/>',
 comment:'<path d="M20 11.500a7.500 7.500 0 01-11 6.600L4 19.500l1.400-4.500A7.500 7.500 0 1120 11.500z"/>',
 share:'<path d="M13 5l7 6.500-7 6.500v-4c-5 0-7.500 1.500-9 4 .3-5 3-8.500 9-9z"/>',
 sun:'<circle cx="12" cy="12" r="3.800"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>',
 moon:'<path d="M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z"/>',
 out:'<path d="M8 16L17 7M9.500 7H17v7.500"/>'
};
// How sure you are of something, and how good its source is.
const TRUST={yes:"Confirmed",likely:"Likely",maybe:"Possible",doubt:"Doubtful",no:"False"},SOURCE={a:"Reliable",b:"Usually reliable",c:"Fairly reliable",d:"Not usually reliable",e:"Not reliable",f:"Cannot be judged"};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Made-up companies and people, so the app can be explored before adding real ones.
function sampleBoard(){
 const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString("en-CA")};
 // Draws a simple garment on a backdrop.
 const art=(shape,a,b,c,w=800,h=800)=>{
  const v=document.createElement("canvas");v.width=w;v.height=h;const x=v.getContext("2d"),k=Math.min(w,h)/400;
  const l=x.createLinearGradient(0,0,w,h);l.addColorStop(0,a);l.addColorStop(1,b);x.fillStyle=l;x.fillRect(0,0,w,h);
  x.fillStyle="#ffffff1c";x.beginPath();x.arc(w*.5,h*.52,175*k,0,7);x.fill();x.translate(w/2-200*k,h/2-200*k);x.scale(k,k);
  const p=new Path2D({shirt:"M150 90l-70 35-35 90 45 20 22-45v130h176V190l22 45 45-20-35-90-70-35c-12 26-88 26-100 0z",coat:"M155 70l-65 35-35 180 42 10 20-90v150h75V120l8 30 8-30v235h75V205l20 90 42-10-35-180-65-35-45 40z",drape:"M120 70c60 30 110 25 165-5l25 60c-20 60-10 130 15 215-90 25-170 25-255 0 45-90 60-165 50-270z",bag:"M95 160h210l22 170H73zM145 160c0-90 110-90 110 0h-18c0-62-74-62-74 0z",shoe:"M70 235c40 10 70-20 85-60 35 45 90 70 165 80 22 5 25 30 22 50H72z"}[shape]);
  x.shadowColor="#0005";x.shadowBlur=24;x.shadowOffsetY=12;x.fillStyle=c;x.fill(p);x.shadowColor="transparent";x.save();x.clip(p);x.strokeStyle="#ffffff38";x.lineWidth=5;for(let i=-400;i<800;i+=26){x.beginPath();x.moveTo(i,0);x.lineTo(i+(shape==="drape"?160:0),400);x.stroke()}x.restore();
  return putMedia(dataBlob(v.toDataURL("image/jpeg",.86)),w,h)};
 const A=(platform,handle,followers)=>({platform,handle,url:"",followers});
 const profiles=[
  [1,"Tantika Studio","company","Fashion brand","Bangladesh","Handloom clothing from Tangail weavers.",[A("facebook","tantikastudio",184000),A("instagram","tantika.studio",62400),A("youtube","tantikastudio",21800)]],
  [2,"Nodi & Thread","company","Fashion brand","Bangladesh","Street and winter wear made in Dhaka.",[A("facebook","nodiandthread",96000),A("tiktok","nodiandthread",143000)]],
  [3,"Mehrin Alo","person","Fashion designer","Bangladesh","Designs jamdani for everyday use.",[A("instagram","mehrin.alo",38700),A("x","mehrinalo",9200),A("linkedin","mehrin-alo",5400)]],
  [4,"Rangrez House","company","Fashion brand","India","Block print label from Jaipur.",[A("instagram","rangrezhouse",211000),A("youtube","rangrezhouse",87000),A("facebook","rangrezhouse",130000)]],
  [5,"Kabir Sethi","person","Fashion designer","India","Menswear and textile reuse.",[A("x","kabirsethi",27600),A("linkedin","kabir-sethi",18300)]],
  [6,"Thread Report","company","Fashion media","India","Weekly notes on South Asian fashion.",[A("youtube","threadreport",312000),A("x","threadreport",45100)]]
 ].map(([id,name,type,field,country,bio,accounts])=>({id,name,type,field,country,bio,avatar:null,accounts}));
 let id=100;const posts=[];
 const P=(profile,platform,topic,d,text,like,com,share,o={})=>posts.push({id:++id,profile,platform,topic,date:day(d),title:"",text,like,com,share,views:0,area:"",link:"",media:[],comments:[],...o})&&id;
 const C=(name,text,like)=>({id:++id+1000,name,text,like});
 P(1,"facebook","Handloom revival",1,"শীতের নতুন তাঁতের শাল চলে এসেছে। প্রতিটি শাল বুনতে সময় লাগে তিন দিন। #তাঁত #শীত",4200,610,980,{area:"Tangail",media:[art("drape","#e9d8bd","#b98a5a","#7c1f2b",1000,750)],comments:[C("Sadia R.","দাম কত? ঢাকার বাইরে ডেলিভারি হবে?",84),C("Imran H.","The maroon one is beautiful.",31)]});
 P(3,"instagram","Handloom revival",2,"Jamdani, but for a normal Tuesday. Light enough for the office. #jamdani #slowfashion",3100,142,265,{area:"Dhaka",media:[art("shirt","#dfe9e2","#8fb3a3","#0f5c4d")],comments:[C("nusrat.k","Finally something I can wear to work",57)]});
 P(4,"instagram","Handloom revival",3,"Forty blocks, six colours, one bedspread turned jacket. #blockprint",8700,320,1100,{media:[art("coat","#f7d9c4","#e58a5b","#2a3f77")]});
 P(2,"tiktok","Winter streetwear",1,"3 ways to wear one oversized jacket #winterfit #dhakastreet",18400,702,2300,{area:"Dhaka",views:264000,media:[art("coat","#1b2a4a","#0b0f1c","#ff7a33",720,1280)]});
 P(5,"x","Winter streetwear",2,"Everyone is making puffers. Nobody is making a good wool overshirt under 3,000. That is the gap this winter.",2400,188,410,{views:96000,comments:[C("Arjun M.","Would buy two today.",40)]});
 P(6,"youtube","Winter streetwear",4,"We visited five markets in Dhaka and Delhi to see what young buyers are wearing.",12600,934,0,{title:"What South Asia is wearing this winter: 5 street markets compared",views:418000,media:[art("coat","#ffb27a","#c2410c","#14201d",1280,720)]});
 P(3,"linkedin","Sustainable materials",5,"We replaced plastic buttons with coconut shell in one small batch. Cost went up 4%. Returns went down. Sharing the numbers in the comments.",870,96,54,{media:[art("shirt","#e7ecd6","#a9b77a","#5b4327",1200,700)]});
 P(1,"youtube","Handloom revival",6,"Inside a Tangail weaving room, from yarn to finished saree.",5300,288,0,{title:"How a Tangail saree is made in 12 days",views:91000,media:[art("drape","#0f5c4d","#062b24","#f2c14e",1280,720)]});
 P(2,"facebook","Winter streetwear",7,"হুডি রিস্টক! সাইজ M থেকে XXL। ইনবক্সে অর্ডার করুন।",2900,1240,310,{area:"Dhaka",media:[art("shirt","#d9dbe3","#9aa0b4","#23262f"),art("coat","#f0e2d0","#cda97f","#5a2d1a")]});
 P(5,"linkedin","Sustainable materials",8,"Cutting-room waste is about 15% of the fabric we pay for. We now turn ours into bags. Happy to share the pattern files.",1900,143,220,{media:[art("bag","#dbe6ee","#8aa9bd","#1f4a63",1200,800)]});
 P(3,"x","Handloom revival",9,"Weavers are not a “craft story”. They are a supply chain. Pay on time.",1300,77,390,{views:41000});
 P(4,"facebook","Sustainable materials",11,"Natural indigo vat number 12 is ready. Studio visits open every Saturday.",3600,210,340,{media:[art("shoe","#cfd8ea","#6f86b8","#1d2f63",1000,700)]});
 const notes=[{id:9001,topic:"Handloom revival"},{id:9002,topic:"Winter streetwear"}].map(n=>({x:0,y:0,...n}));
 // Cards on the canvas: two posts for each of the two topics, plus notes.
 const pick=[["Handloom revival","facebook"],["Handloom revival","instagram"],["Winter streetwear","youtube"],["Winter streetwear","x"]].map(([t,k])=>posts.find(p=>p.topic===t&&p.platform===k));
 const cards=pick.map((p,i)=>({id:9100+i,pid:p.id,x:0,y:0}));
 return{name:tx("Sample library","নমুনা লাইব্রেরি"),profiles,posts,notes:[...notes,...cards,{id:9201,text:"Idea: comments ask about price and delivery first. Put both in the first line of our next post.",x:0,y:0},{id:9202,kind:"links",items:["https://example.com/handloom-report","https://example.com/winter-buyers"],x:0,y:0}],
  links:[[9001,9100],[9001,9101],[9002,9102],[9002,9103],[9102,9201],[9103,9202]]};
}
