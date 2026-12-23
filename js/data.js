// Districts: [name, longitude, latitude]. OLD_NAMES maps Bangla names used by early backups.
const DISTRICTS="Panchagarh;88.6 26.3|Thakurgaon;88.4 26|Nilphamari;88.9 25.9|Lalmonirhat;89.4 25.95|Kurigram;89.7 25.75|Dinajpur;88.7 25.6|Rangpur;89.25 25.65|Gaibandha;89.55 25.3|Joypurhat;89.05 25.1|Naogaon;88.75 24.85|Bogura;89.35 24.85|Chapainawabganj;88.25 24.65|Rajshahi;88.6 24.4|Natore;89 24.4|Sirajganj;89.6 24.45|Pabna;89.3 24.05|Sherpur;90 25.05|Jamalpur;89.9 24.8|Mymensingh;90.4 24.7|Netrokona;90.8 24.9|Sunamganj;91.35 24.95|Sylhet;91.9 24.9|Moulvibazar;91.8 24.45|Habiganj;91.4 24.35|Kishoreganj;90.85 24.4|Tangail;89.95 24.3|Gazipur;90.4 24.1|Narsingdi;90.75 23.95|Dhaka;90.35 23.75|Narayanganj;90.6 23.6|Munshiganj;90.45 23.45|Manikganj;89.95 23.85|Brahmanbaria;91.1 23.95|Cumilla;91.1 23.45|Chandpur;90.75 23.2|Lakshmipur;90.8 22.9|Noakhali;91.1 22.75|Feni;91.4 22.95|Khagrachhari;91.95 23.1|Rangamati;92.2 22.7|Chattogram;91.85 22.35|Bandarban;92.3 21.95|Cox's Bazar;92 21.45|Kushtia;89.05 23.9|Meherpur;88.7 23.75|Chuadanga;88.85 23.55|Jhenaidah;89.15 23.45|Magura;89.45 23.45|Rajbari;89.55 23.75|Faridpur;89.85 23.5|Shariatpur;90.35 23.2|Madaripur;90.1 23.2|Gopalganj;89.85 23|Narail;89.5 23.15|Jashore;89.15 23.15|Satkhira;89.05 22.6|Khulna;89.45 22.65|Bagerhat;89.8 22.6|Pirojpur;89.98 22.55|Barishal;90.35 22.7|Jhalokati;90.18 22.55|Bhola;90.7 22.45|Patuakhali;90.35 22.3|Barguna;90.05 22.15".split("|").map(s=>{const[n,c]=s.split(";");return[n,...c.split(" ").map(Number)]});
const OLD_NAMES="পঞ্চগড়,ঠাকুরগাঁও,নীলফামারী,লালমনিরহাট,কুড়িগ্রাম,দিনাজপুর,রংপুর,গাইবান্ধা,জয়পুরহাট,নওগাঁ,বগুড়া,চাঁপাইনবাবগঞ্জ,রাজশাহী,নাটোর,সিরাজগঞ্জ,পাবনা,শেরপুর,জামালপুর,ময়মনসিংহ,নেত্রকোণা,সুনামগঞ্জ,সিলেট,মৌলভীবাজার,হবিগঞ্জ,কিশোরগঞ্জ,টাঙ্গাইল,গাজীপুর,নরসিংদী,ঢাকা,নারায়ণগঞ্জ,মুন্সিগঞ্জ,মানিকগঞ্জ,ব্রাহ্মণবাড়িয়া,কুমিল্লা,চাঁদপুর,লক্ষ্মীপুর,নোয়াখালী,ফেনী,খাগড়াছড়ি,রাঙ্গামাটি,চট্টগ্রাম,বান্দরবান,কক্সবাজার,কুষ্টিয়া,মেহেরপুর,চুয়াডাঙ্গা,ঝিনাইদহ,মাগুরা,রাজবাড়ী,ফরিদপুর,শরীয়তপুর,মাদারীপুর,গোপালগঞ্জ,নড়াইল,যশোর,সাতক্ষীরা,খুলনা,বাগেরহাট,পিরোজপুর,বরিশাল,ঝালকাঠি,ভোলা,পটুয়াখালী,বরগুনা".split(",");

// Stroke icons on a 24px grid.
const ICONS={
 select:'<path d="M5 3.5l14 7.2-6.2 2L10.300 19z"/>',
 hand:'<path d="M8 12.500V6a1.500 1.500 0 013 0v5m0-6.500a1.500 1.500 0 013 0V11m0-5a1.500 1.500 0 013 0v7m0-3.500a1.500 1.500 0 013 0V15a6 6 0 01-6 6h-1.500a6 6 0 01-4.700-2.300L4.300 15a1.600 1.600 0 012.500-2L8 14.300"/>',
 post:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h5"/>',
 note:'<path d="M5 6h14M5 10.500h9M5 15h14M5 19.500h6"/>',
 topic:'<path d="M9.500 4L7.500 20M16.500 4l-2 16M4.500 9h16M3.500 15h16"/>',
 links:'<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
 board:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9.500" r="1.500"/><path d="M4.500 17l4.500-4 3 2.500 4-4.500 4 4"/>',
 connect:'<circle cx="6" cy="17" r="2.500"/><circle cx="18" cy="7" r="2.500"/><path d="M8.500 17C15 17 9 7 15.500 7"/>',
 arrange:'<rect x="3.500" y="4" width="7" height="16" rx="2"/><rect x="13.500" y="4" width="7" height="7" rx="2"/><rect x="13.500" y="14" width="7" height="6" rx="2"/>',
 report:'<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',
 posts:'<rect x="4" y="4" width="16" height="6.500" rx="2"/><rect x="4" y="13.500" width="16" height="6.500" rx="2"/>',
 map:'<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.300"/>',
 more:'<path d="M5.500 12h.01M12 12h.01M18.500 12h.01" stroke-width="2.600"/>',
 down:'<path d="M7 10l5 5 5-5"/>', plus:'<path d="M12 5v14M5 12h14"/>', close:'<path d="M6 6l12 12M18 6L6 18"/>',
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
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// A made-up board so the app can be explored before adding real posts.
function sampleBoard(){
 const day=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toLocaleDateString("en-CA")};
 const P=[
  ["Rannaghor Weekly","শীতের পিঠা নিয়ে নতুন সিরিজ শুরু। ভাপা, চিতই আর পাটিসাপটার রেসিপি এক পোস্টে।","Winter pitha","Dhaka",1,4200,610,980],
  ["Pitha Para","Live from a village pitha fair. People are asking for the date of the next one.","Winter pitha","Tangail",3,2600,420,510],
  ["North Kitchen Notes","Date molasses price comparison across three local markets.","Winter pitha","Rajshahi",5,1500,380,290],
  ["Roadside Riders","Two-day bike route to the tea gardens, with fuel cost and stay details.","Weekend travel","Sylhet",2,3100,270,640],
  ["Slow Boat Stories","Sunrise reel from the haor. Best watch time of the month so far.","Weekend travel","Sunamganj",6,2200,140,430],
  ["Sea Side Diary","Off-season hotel deals. Comments are mostly about family rooms.","Weekend travel","Cox's Bazar",8,1300,350,160],
  ["Tant Ghor","Handloom shawl styling in one minute. High share rate from students.","Local fashion","Narayanganj",4,1900,180,520],
  ["Campus Closet","Thrift winter jackets under 800 taka, sorted by size.","Local fashion","Chattogram",9,1100,240,210]];
 const posts=P.map(([name,text,topic,area,d,like,com,share],i)=>({id:i+1,name,text,topic,area,date:day(d),like,com,share,link:""}));
 const swatch=(a,b,c)=>{const v=document.createElement("canvas");v.width=v.height=200;const g=v.getContext("2d");
  const l=g.createLinearGradient(0,0,200,200);l.addColorStop(0,a);l.addColorStop(1,b);g.fillStyle=l;g.fillRect(0,0,200,200);
  g.fillStyle=c;g.beginPath();g.arc(130,120,54,0,7);g.fill();return v.toDataURL("image/jpeg",.8)};
 const notes=[{id:101,topic:"Winter pitha",x:0,y:0},{id:102,topic:"Weekend travel",x:0,y:0},{id:103,topic:"Local fashion",x:0,y:0},
  ...posts.map(p=>({id:200+p.id,pid:p.id,x:0,y:0})),
  {id:301,text:"Next step: make one pitha reel and one travel carousel. Post both on Thursday evening and compare shares.",x:0,y:0},
  {id:302,kind:"links",items:["https://example.com/pitha-fair","https://example.com/tea-garden-route"],x:0,y:0},
  {id:303,kind:"board",items:[swatch("#07342d","#1f7a5c","#ff7a33"),swatch("#ff7a33","#7d2208","#ffd9bf"),swatch("#ffd9bf","#ff9d66","#3a1608"),swatch("#14201d","#07342d","#e9f3d0")],x:0,y:0}];
 const links=[...posts.map(p=>[{"Winter pitha":101,"Weekend travel":102,"Local fashion":103}[p.topic],200+p.id]),[204,301],[205,302],[206,303]];
 return{name:"Sample board",posts,notes,links};
}
