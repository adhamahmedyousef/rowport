'use strict';
// Store-only ZIP with UTF-8 entries. No external code or network requests.
function archive(entries){
 const crcTable=Uint32Array.from({length:256},(_,i)=>{
   for(let j=0;j<8;j++)i=(i>>>1)^(i&1?0xedb88320:0);
   return i>>>0;
 });
 const encoder=new TextEncoder(),files=[],directory=[];
 const u16=n=>[n&255,n>>8&255],u32=n=>[...u16(n),...u16(n>>>16)];
 let size=0,dir=0;
 for(const [name,source] of Object.entries(entries)){
   const bytes=encoder.encode(source),path=encoder.encode(name);
   let crc=0xffffffff;
   for(const b of bytes)crc=crcTable[(crc^b)&255]^(crc>>>8);
   const meta=[...u16(20),...u16(2048),0,0,0,0,33,0,...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(path.length),0,0];
   const local=Uint8Array.from([80,75,3,4,...meta,...path]);
   const record=Uint8Array.from([80,75,1,2,20,0,...meta,0,0,0,0,0,0,0,0,0,0,...u32(size),...path]);
   files.push(local,bytes);directory.push(record);size+=local.length+bytes.length;dir+=record.length;
 }
 return new Blob([...files,...directory,Uint8Array.from([80,75,5,6,0,0,0,0,...u16(directory.length),...u16(directory.length),...u32(dir),...u32(size),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function colName(i){
 let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;
 return s;
}
const xml=v=>String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/_x[0-9a-f]{4}_/gi,s=>'_x005F_'+s.slice(1)).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function workbook(headers,rows,numeric){
 const prefix='http://schemas.openxmlformats.org/',ns=prefix+'spreadsheetml/2006/main',rel=prefix+'officeDocument/2006/relationships',rels=prefix+'package/2006/relationships',type='application/vnd.openxmlformats-officedocument.spreadsheetml';
 const cols=headers.map((h,c)=>{
    const width=Math.min(55,Math.max(13,h.length+6,...rows.slice(0,120).map(r=>r[c].length+3)));
    return `<col min="${c+1}" max="${c+1}" width="${width}" customWidth="1"/>`;
 }).join('');
 const content=[headers,...rows].map((r,i)=>`<row r="${i+1}" ht="${i?20:26}" customHeight="1">${r.map((v,j)=>{
   const address=colName(j)+(i+1);
   // Explicitly typed text prevents formula execution and preserves leading zeroes.
   return i&&numeric[j]&&v!==''?`<c r="${address}" t="n"><v>${Number(v)}</v></c>`:`<c r="${address}" t="inlineStr" s="${i?0:1}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
 }).join('')}</row>`).join('');
 return archive({
  '[Content_Types].xml':`<Types xmlns="${prefix}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`,
  '_rels/.rels':`<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${rels}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml':`<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF204CD6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  'xl/worksheets/sheet1.xml':`<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${content}</sheetData><autoFilter ref="A1:${colName(headers.length-1)}${rows.length+1}"/></worksheet>`
 });
}