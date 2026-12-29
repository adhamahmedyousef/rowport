'use strict';
const $=id=>document.getElementById(id);
function el(tag,txt,css){
 const x=document.createElement(tag);
 if(txt!==undefined)x.textContent=txt;
 if(css)x.className=css;
 return x;
}
const icons={
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 copy:'M9 9h11v12H9zM5 15H3V3h11v2',
 grid:'M3 4h18v16H3zM3 10h18M10 10v10',
 link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 privacy:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 prev:'M14 6l-6 6 6 6',next:'M10 6l6 6-6 6',
 sort:'M8 19V5l-4 4M16 5v14l4-4',
 up:'M12 20V4l-6 6M12 4l6 6',down:'M12 4v16l-6-6M12 20l6-6',
 source:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18'
};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('aria-hidden','true');p.setAttribute('d',icons[key]);svg.append(p);return svg;
}
for(const key of ['copy','export','privacy','reset','prev','next'])$(key).prepend(icon(key));
document.querySelector('.search').prepend(icon('search'));
let origin,src,cols,rows,selected,numeric,visible,result,order,dir,page,timer;
const size=12,collator=new Intl.Collator(undefined,{numeric:true});
function notify(msg){
 $('toast').textContent=msg;$('toast').hidden=false;
 clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3100);
}
function warn(msg){
 $('message').textContent=msg;$('message').hidden=false;
}
function selectSource(i){
 src=origin.sources[i];
 Array.from($('sources').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 $('heading').textContent=src.name;
 $('filter').value='';$('dedupe').checked=false;
 $('promoteLabel').hidden=src.head;$('promote').checked=false;
 selected=src.columns.map(()=>true);configure();if(typeof showPaging==="function")showPaging();
}
function configure(){
 const first=$('promote').checked;
 cols=src.columns.map((c,i)=>first&&src.rows[0][i]||c);
 rows=first?src.rows.slice(1):src.rows;
 numeric=cols.map((c,i)=>!/\b(ids?|skus?|code|phone|zip|postal|account|barcode|isbn|ean|upc)\b/i.test(c)
   &&rows.some(r=>r[i]!=='' )&&rows.every(r=>!r[i]||(/^-?(0|[1-9]\d*)(\.\d+)?$/.test(r[i])&&r[i].replace(/\D/g,'').length<=15)));
 order=-1;fields();
}
function fields(){
 $('fields').replaceChildren();
 cols.forEach((c,i)=>{
   const l=el('label'),box=el('input');
   box.type='checkbox';box.checked=selected[i];box.setAttribute('aria-label',c);
   box.onchange=()=>{selected[i]=box.checked;update()};
   l.title=c;l.append(box,el('span',c),el('small',numeric[i]?'#':'Aa'));$('fields').append(l);
 });
 update();
}
function update(){
 visible=cols.map((_,i)=>i).filter(i=>selected[i]);
 $('all').textContent=visible.length===cols.length?'Clear all':'Select all';
 if(!selected[order])order=-1;
 const query=$('filter').value.trim().toLowerCase(),unique=$('dedupe').checked,seen=new Set();
 result=visible.length?rows.filter(r=>{
   if(query&&!visible.some(i=>r[i].toLowerCase().includes(query)))return false;
   if(!unique)return true;
   const key=JSON.stringify(visible.map(i=>r[i]));
   if(seen.has(key))return false;
   seen.add(key);return true;
 }):[];
 if(order!==-1)result.sort((a,b)=>dir*(numeric[order]?Number(a[order])-Number(b[order]):collator.compare(a[order],b[order])));
 page=0;paint();
}
const grid=document.querySelector('.grid');
function paint(){
 const n=result.length,start=page*size,end=Math.min(n,start+size),pages=Math.max(1,Math.ceil(n/size));
 $('stats').textContent=`${n.toLocaleString('en-US')} row${n===1?'':'s'}  ·  ${visible.length} column${visible.length===1?'':'s'}`;
 $('range').textContent=n?`Showing ${start+1} to ${end} of ${n} rows`:'No rows selected';
 $('page').textContent=`${page+1} / ${pages}`;
 $('prev').disabled=!page;$('next').disabled=page+1===pages;
 $('export').disabled=$('copy').disabled=!n;
 const tr=el('tr');tr.append(el('th','#'));
 for(const i of visible){
   const th=el('th',undefined,numeric[i]?'num':''),b=el('button',cols[i]);
   th.setAttribute('aria-sort',order!==i?'none':dir===1?'ascending':'descending');
   b.append(icon(order!==i?'sort':dir===1?'up':'down'));
   b.onclick=()=>{dir=order===i?-dir:1;order=i;update()};
   th.append(b);tr.append(th);
 }
 document.querySelector('thead').replaceChildren(tr);
 const body=document.querySelector('tbody');body.replaceChildren();
 if(!n){
   const line=el('tr'),empty=el('td',visible.length?'No matches. Try a different search or reset the filters.':'Select at least one column to preview data.','empty');
   empty.colSpan=visible.length+1;line.append(empty);body.append(line);
 }
 for(let j=start;j<end;j++){
   const line=el('tr');line.append(el('td',String(j+1)));
   for(const i of visible){
     const v=result[j][i],td=el('td',v,numeric[i]?'num':'');
     if(/^(status|state)$/i.test(cols[i])&&/^(completed|processing|refunded|pending|on-hold|cancelled|failed)$/i.test(v))
       td.replaceChildren(el('span',v,'pill '+v.toLowerCase()));
     td.title=v;line.append(td);
   }
   body.append(line);
 }
 grid.scrollTop=0;
}
$('all').onclick=()=>{selected.fill(visible.length!==cols.length);fields()};
$('filter').oninput=$('dedupe').onchange=update;
$('promote').onchange=configure;
$('reset').onclick=()=>selectSource(origin.sources.indexOf(src));
$('prev').onclick=()=>{page--;paint()};$('next').onclick=()=>{page++;paint()};
const project=row=>visible.map(i=>row[i]);
$('copy').onclick=async()=>{
 const safe=v=>/^\s*[=+@-]/.test(v)&&!/^-\d+(\.\d+)?$/.test(v)?"'"+v:v;
 try{
   await navigator.clipboard.writeText([cols,...result].map(r=>project(r).map(v=>safe(v.replace(/[\r\n\t]/g,' '))).join('\t')).join('\n'));
   notify('Table copied with headers');
 }catch{notify('Clipboard blocked. Use Export Excel instead.')}
};
$('export').onclick=()=>{
 try{
   const blob=workbook(project(cols),result.map(project),project(numeric));
   const a=el('a');a.href=URL.createObjectURL(blob);
   a.download=(src.name.replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,65)||'Rowport')+'.xlsx';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);notify('Excel export started');
 }catch{notify('Export failed. Try fewer rows or columns.')}
};
async function openDesk(){
 const key=location.hash.slice(1);
 origin=window.ROWPORT_DEMO||(await chrome.storage.session.get(key))[key];
 if(!origin)return warn('This session has expired. Open the source tab and click Rowport again.');
 if(origin.error)return warn(origin.error);
 $('source').append(icon('source'),el('span',window.ROWPORT_DEMO?'Demo / '+origin.title:origin.host));
 $('source').title=origin.title;
 if(!origin.sources.length)return warn(origin.truncated?'Table too large to capture. Try a smaller table.':'No visible tables or web links found. Load the data on the page first, then click Rowport again.');
 if(origin.truncated)warn('Partial capture. Some data exceeded the preview limits and is not included in exports.');
 $('layout').hidden=false;
 origin.sources.forEach((s,i)=>{
   const b=el('button');b.append(icon(s.links?'link':'grid'),el('span',s.name),el('small',s.rows.length));
   b.onclick=()=>selectSource(i);$('sources').append(b);
 });
 selectSource(0);
}
openDesk().catch(()=>warn('Could not load this capture. Click Rowport again on the source tab.'));