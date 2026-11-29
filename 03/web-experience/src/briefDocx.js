// WordprocessingML parts in an uncompressed ZIP, suitable for an offline browser.
const encode = new TextEncoder()
const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
function crc32(data){
 let crc=0xffffffff
 for(const byte of data){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 return (crc^0xffffffff)>>>0
}
function header(size,fill){const bytes=new Uint8Array(size);const view=new DataView(bytes.buffer);fill((i,n)=>view.setUint16(i,n,true),(i,n)=>view.setUint32(i,n,true));return bytes}
function zip(parts){
 const files=[],central=[];let offset=0,centralSize=0
 for(const [filename,text] of Object.entries(parts)){
  const name=encode.encode(filename),data=encode.encode(text),crc=crc32(data)
  const local=header(30,(u,l)=>{l(0,0x04034b50);u(4,20);u(12,0x21);l(14,crc);l(18,data.length);l(22,data.length);u(26,name.length)})
  const entry=header(46,(u,l)=>{l(0,0x02014b50);u(4,20);u(6,20);u(14,0x21);l(16,crc);l(20,data.length);l(24,data.length);u(28,name.length);l(42,offset)})
  files.push(local,name,data);central.push(entry,name);offset+=local.length+name.length+data.length;centralSize+=entry.length+name.length
 }
 const n=Object.keys(parts).length
 const end=header(22,(u,l)=>{l(0,0x06054b50);u(8,n);u(10,n);l(12,centralSize);l(16,offset)})
 return new Blob([...files,...central,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
const metadata='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
function paragraph(text,style=''){
 const size=style==='title'?36:style==='heading'?26:21
 return '<w:p><w:pPr><w:spacing w:after="'+(style?160:95)+'"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:eastAsia="微软雅黑"/>'+(style?'<w:b/><w:color w:val="762D40"/>':'')+'<w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+xml(text)+'</w:t></w:r></w:p>'
}
function table(lines){
 const cols=lines[0].length, width=Math.floor(8800/cols)
 const borders=['top','left','bottom','right','insideH','insideV'].map(s=>'<w:'+s+' w:val="single" w:sz="4" w:color="DCCFCA"/>').join('')
 return '<w:tbl><w:tblPr><w:tblW w:w="8800" w:type="dxa"/><w:tblBorders>'+borders+'</w:tblBorders></w:tblPr><w:tblGrid>'+lines[0].map(()=>'<w:gridCol w:w="'+width+'"/>').join('')+'</w:tblGrid>'+lines.map((line,i)=>'<w:tr>'+(i===0?'<w:trPr><w:tblHeader/></w:trPr>':'')+line.map(s=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/>'+(i===0?'<w:shd w:fill="EFE2E0"/>':'')+'</w:tcPr>'+paragraph(s)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>'
}
export function makeDocx(brief){
 const document=paragraph(brief.title,'title')+brief.notes.map(s=>paragraph(s)).join('')+brief.tables.map(t=>paragraph(t.title,'heading')+table(t.lines)).join('')
 return zip({
  '[Content_Types].xml':metadata+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':metadata+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':metadata+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+document+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1280" w:right="1440" w:bottom="1280" w:left="1440"/></w:sectPr></w:body></w:document>'
 })
}
