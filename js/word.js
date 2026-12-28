// The report as a Word file, written here without any other program. It is the paper as it stands on the screen: the same words, tables,
// links and pictures, so code names and what was left out hold here too. Nothing about the writer or the computer goes into the file.
const CRC32=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?c>>>1^0xedb88320:c>>>1;t[i]=c>>>0}return b=>{let c=0xffffffff;for(let i=0;i<b.length;i++)c=c>>>8^t[(c^b[i])&255];return(c^0xffffffff)>>>0}})();
function zipOf(files){
 const out=[],list=[];let at=0;const head=(sig,n,b,crc,extra)=>{const d=new DataView(new ArrayBuffer(extra?46:30)),o=extra?2:0;d.setUint32(0,sig,true);if(extra)d.setUint16(4,20,true);d.setUint16(4+o,20,true);d.setUint16(6+o,0x800,true);d.setUint16(12+o,0x21,true);d.setUint32(14+o,crc,true);d.setUint32(18+o,b.length,true);d.setUint32(22+o,b.length,true);d.setUint16(26+o,n.length,true);if(extra)d.setUint32(42,at,true);return new Uint8Array(d.buffer)};
 for(const[name,v]of files){const n=utf(name),b=typeof v==="string"?utf(v):v,crc=CRC32(b);list.push(head(0x02014b50,n,b,crc,true),n);const h=head(0x04034b50,n,b,crc);out.push(h,n,b);at+=h.length+n.length+b.length}
 const size=list.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,at,true);return[...out,...list,new Uint8Array(e.buffer)];
}
const xmlText=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
async function wordOf(root,mark=""){
 const WIDE=9638,EMU=635,box=root.getBoundingClientRect(),cs0=getComputedStyle(root),inner=Math.max(200,box.width-parseFloat(cs0.paddingLeft)-parseFloat(cs0.paddingRight)),rels=[],pics=[];let no=0;
 const BLOCK=/^(P|DIV|H[1-6]|SECTION|HEADER|FOOTER|ARTICLE|UL|OL|LI|FIGURE|FIGCAPTION|BLOCKQUOTE|DL|DT|DD)$/,RTL=/^[^\p{L}]*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/u;
 const hex=c=>{const m=c.match(/[\d.]+/g);return m&&/^rgb/.test(c)?m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,"0")).join(""):"141413"};
 // Bangla and its neighbours get a font every Windows has. Word asks for that by name.
 const props=(st,own,rtl)=>`<w:rPr>${own?'<w:rFonts w:ascii="Nirmala UI" w:hAnsi="Nirmala UI" w:cs="Nirmala UI" w:hint="cs"/>':""}${st.b?"<w:b/><w:bCs/>":""}${st.i?"<w:i/><w:iCs/>":""}<w:color w:val="${st.c}"/><w:sz w:val="${st.s}"/><w:szCs w:val="${st.s}"/>${st.u?'<w:u w:val="single"/>':""}${rtl?"<w:rtl/>":""}${own?"<w:cs/>":""}</w:rPr>`;
 const words1=(t,st)=>t.split(/([\u0900-\u0dff\u200c\u200d]+(?:[ ,.\-–]+[\u0900-\u0dff\u200c\u200d]+)*)/).map((x,i)=>x?`<w:r>${props(st,i%2===1,RTL.test(x))}<w:t xml:space="preserve">${xmlText(x)}</w:t></w:r>`:"").join("");
 const styleOf=e=>{const s=getComputedStyle(e);return{b:+s.fontWeight>=600,i:s.fontStyle==="italic",u:e.tagName==="A",c:hex(s.color),s:Math.max(14,Math.min(64,Math.round(parseFloat(s.fontSize)*1.5))),pre:/^(pre|break)/.test(s.whiteSpace)}};
 async function picture(i){
  const r=i.getBoundingClientRect(),id=+i.dataset.m;if(!id||!i.naturalWidth)return"";let b=await mediaGet(id).catch(()=>null);if(!b)return"";
  if(!/^image\/(jpeg|png|gif)$/.test(b.type)){const c=document.createElement("canvas");c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0);b=await new Promise(k=>c.toBlob(k,"image/jpeg",.9));if(!b)return""}
  const k=pics.length+1,name=`image${k}.${{"image/png":"png","image/gif":"gif"}[b.type]||"jpeg"}`;pics.push([`word/media/${name}`,new Uint8Array(await b.arrayBuffer())]);rels.push(["image","media/"+name]);
  const w=Math.max(20,Math.min(1,(r.width||i.naturalWidth)/inner)*WIDE),h=w*i.naturalHeight/i.naturalWidth,q=h>12000?12000/h:1,x=`cx="${Math.round(w*q*EMU)}" cy="${Math.round(h*q*EMU)}"`;
  return`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent ${x}/><wp:docPr id="${++no}" name="Picture ${no}" descr="${xmlText(i.alt||"")}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${no}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${rels.length}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${x}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>`;
 }
 const par=(runs,o,text)=>`<w:p><w:pPr>${o.h?`<w:pStyle w:val="${o.h}"/><w:keepNext/>`:""}${RTL.test(text)?"<w:bidi/>":""}<w:spacing w:before="${o.h?{Title:0,Heading1:300,Heading2:160}[o.h]:0}" w:after="${o.cell?20:o.li?40:90}"/>${o.li?`<w:ind w:left="${o.li*340}" w:hanging="220"/>`:""}</w:pPr>${o.li&&!o.used?(o.used=true,words1("•  ",{c:"6a6a66",s:20})):""}${runs}</w:p>`;
 async function blocks(el,o){
  const l=[];let runs="",text="";const flush=()=>{if(runs.trim())l.push(par(runs,o,text));runs=text=""};
  const go1=async n=>{
   if(n.nodeType===3){const st=styleOf(n.parentElement);let t=n.data;if(st.pre){t.split("\n").forEach((x,i)=>{if(i)runs+="<w:r><w:br/></w:r>";if(x)runs+=words1(x,st)});text+=t;return}t=t.replace(/\s+/g," ");if(!text||/\s$/.test(text))t=t.trimStart();if(t){runs+=words1(t,st);text+=t}return}
   if(n.nodeType!==1||getComputedStyle(n).display==="none")return;const T=n.tagName;
   if(T==="BR"){runs+="<w:r><w:br/></w:r>";text+=" "}else if(T==="IMG"){const p=await picture(n);if(p){runs+=p;text+=" "}}
   else if(T==="TABLE"){flush();l.push(await table(n))}
   else if(BLOCK.test(T)){flush();const h={H1:"Title",H2:"Heading1",H3:"Heading2"}[T];l.push(...await blocks(n,{...o,h:h||"",li:T==="LI"?(o.li||0)+1:o.li,used:T==="LI"?false:o.used}));if(T==="HEADER")l.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="1" w:color="141413"/></w:pBdr><w:spacing w:after="120"/></w:pPr></w:p>')}
   else if(T==="A"&&safeUrl(n.getAttribute("href"))){const was=runs;runs="";for(const x of n.childNodes)await go1(x);rels.push(["hyperlink",safeUrl(n.getAttribute("href"))]);runs=runs?`${was}<w:hyperlink r:id="rId${rels.length}">${runs}</w:hyperlink>`:was}
   else for(const x of n.childNodes)await go1(x);
  };
  for(const n of el.childNodes)await go1(n);flush();return l;
 }
 async function table(t){
  const rows=[...t.rows].filter(r=>r.cells.length);if(!rows.length)return"";const most=rows.reduce((a,r)=>r.cells.length>a.cells.length?r:a),w=[...most.cells].map(c=>c.getBoundingClientRect().width||1),all=w.reduce((a,b)=>a+b,0),W=w.map(x=>Math.max(300,Math.round(x/all*WIDE)));let s="";
  for(const r of rows){let i=0,c1="";const head=r.parentElement.tagName==="THEAD";for(const c of r.cells){const n=c.colSpan||1,cw=W.slice(i,i+n).reduce((a,b)=>a+b,0)||W.at(-1);i+=n;c1+=`<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>${n>1?`<w:gridSpan w:val="${n}"/>`:""}</w:tcPr>${(await blocks(c,{cell:true})).join("")||"<w:p/>"}</w:tc>`}while(i<W.length)c1+=`<w:tc><w:tcPr><w:tcW w:w="${W[i++]}" w:type="dxa"/></w:tcPr><w:p/></w:tc>`;
   s+=`<w:tr><w:trPr><w:cantSplit/>${head?"<w:tblHeader/>":""}</w:trPr>${c1}</w:tr>`}
  const line=k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="E3E3DF"/>`;
  return`<w:tbl><w:tblPr><w:tblW w:w="${W.reduce((a,b)=>a+b,0)}" w:type="dxa"/><w:tblBorders>${line("bottom")}${line("insideH")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${W.map(x=>`<w:gridCol w:w="${x}"/>`).join("")}</w:tblGrid>${s}</w:tbl><w:p><w:pPr><w:spacing w:after="0" w:line="120" w:lineRule="exact"/></w:pPr></w:p>`;
 }
 const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"',XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',T="http://schemas.openxmlformats.org/officeDocument/2006/relationships/",CT="application/vnd.openxmlformats-officedocument.wordprocessingml.";
 const body=(await blocks(root,{})).join(""),edge=(k,page)=>`${XML}<w:${k} ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${mark?words1(mark,{b:true,c:"141413",s:20}):""}${page?`${mark?words1("   ",{c:"6a6a66",s:18}):""}<w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="6a6a66"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>`:""}</w:p></w:${k}>`;
 const heads=[["Title",44],["Heading1",30],["Heading2",23]].map(([n,s],i)=>`<w:style w:type="paragraph" w:styleId="${n}"><w:name w:val="${i?"heading "+i:"Title"}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>${i?`<w:outlineLvl w:val="${i-1}"/>`:""}</w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="${s}"/><w:szCs w:val="${s}"/></w:rPr></w:style>`).join("");
 const n=rels.length;rels.push(["styles","styles.xml"],["header","header1.xml"],["footer","footer1.xml"]);
 return new Blob(zipOf([
  ["[Content_Types].xml",`${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="${CT}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}styles+xml"/><Override PartName="/word/header1.xml" ContentType="${CT}header+xml"/><Override PartName="/word/footer1.xml" ContentType="${CT}footer+xml"/></Types>`],
  ["_rels/.rels",`${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${T}officeDocument" Target="word/document.xml"/></Relationships>`],
  ["word/document.xml",`${XML}<w:document ${NS}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId${n+2}"/><w:footerReference w:type="default" r:id="rId${n+3}"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ["word/_rels/document.xml.rels",`${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.map(([t,to],i)=>`<Relationship Id="rId${i+1}" Type="${T}${t}" Target="${xmlText(to)}"${t==="hyperlink"?' TargetMode="External"':""}/>`).join("")}</Relationships>`],
  ["word/styles.xml",`${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Nirmala UI"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="en-US" w:bidi="bn-BD"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${heads}</w:styles>`],
  ["word/header1.xml",edge("hdr")],["word/footer1.xml",edge("ftr",true)],...pics]),{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"});
}
async function saveWord(){
 const b=caseEl.querySelector("[data-act=saveWord]"),paper1=caseEl.querySelector("#paper .paper");if(!paper1)return;b.disabled=true;
 try{await paperPics();const root=paper1.cloneNode(true);root.querySelectorAll(":scope>.mark").forEach(x=>x.remove());paper1.after(root);const file=await wordOf(root,rp().mark).finally(()=>root.remove()),name=(typeof writeHide==="function"?writeHide(rp().title||db.name):rp().title||db.name);
  const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=(fileName(name)||"report")+".docx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);toast("The Word file is in your downloads")}
 catch(e){console.warn("Word file",e);toast("The Word file could not be made")}b.disabled=false;
}
ACT.saveWord=saveWord;
