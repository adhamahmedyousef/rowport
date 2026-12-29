async function scanPage(request){
  const current=location.href;
  let root=document,base=document.baseURI,url=current;
  const dtNext='button.dt-paging-button.next[data-dt-idx="next"][aria-controls][type=button]';
  if(request){
    if(current!==request.start)throw Error('Source changed');
    if(request.table){
      const control=[...document.querySelectorAll(dtNext)].find(b=>b.getAttribute('aria-controls')===request.table);
      const target=document.getElementById(request.table);
      if(!target?.matches('table')||!control||control.disabled||control.getAttribute('aria-disabled')==='true'||!control.closest('.dt-paging')||!control.getClientRects().length)throw Error('Missing Next');
      const text=()=>target.querySelector('tbody')?.textContent;
      const before=text();
      if(request.before!==before)throw Error('Source changed');
      control.click();
      let timer=0;
      while(text()===before||!text()||target.querySelector('.dt-empty')){
        if(++timer>70)throw Error('No change');
        await new Promise(r=>setTimeout(r,150));
      }
    }else{
      const endpoint=new URL(request.url);
      if(!/^https?:$/.test(endpoint.protocol)||endpoint.origin!==location.origin||endpoint.username||endpoint.password)throw Error('Different origin');
      const response=await fetch(endpoint,{mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))throw Error('Page unavailable');
      const reader=response.body.getReader(),decoder=new TextDecoder();
      let bytes=0,html='';
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        if((bytes+=value.length)>5000000){await reader.cancel();throw Error('Page too large')}
        html+=decoder.decode(value,{stream:true});
      }
      const template=document.createElement('template');
      template.innerHTML=html+decoder.decode();
      root=template.content;
      root.querySelectorAll('script,style,noscript,iframe,object,template').forEach(n=>n.remove());
      url=response.url;
      base=new URL(root.querySelector('base[href]')?.getAttribute('href')||url,url).href;
    }
  }
  const live=root===document;
  // Only rendered elements in the top document. Never read forms, cookies or page scripts.
  const sources=[],tableSelector='table,[role=table],[role=grid],[role=treegrid]';
  const shown=el=>!el.closest('[hidden],[inert],[aria-hidden=true], [style*="display:none" i], [style*="display: none" i]') && (!live||el.getClientRects().length>0&&getComputedStyle(el).visibility==='visible');
  const text=el=>((live?el?.innerText:el?.textContent)??'').replace(/\s+/g,' ').trim();
  const MAX=10000,COLS=120;
  let space=1800000,truncated=false;
  const take=(arr,row)=>{
    if(arr.length>=MAX||row.length>COLS||row.some(v=>v.length>32767))return false;
    const cost=row.reduce((n,x)=>n+8+x.length,0);
    if(cost>space)return false;
    space-=cost;
    arr.push(row);
    return true;
  };
  for(const el of root.querySelectorAll(tableSelector)){
    if(!shown(el)||el.getAttribute('role')==='presentation')continue;
    if(sources.length>=24||space<=0){truncated=true;break}
    const heading=text(el.caption)||el.getAttribute('aria-label')||text(root.getElementById(el.getAttribute('aria-labelledby')))||(/^H[1-6]$/.test(el.previousElementSibling?.tagName)?text(el.previousElementSibling):'');
    const grid=[],carry=[];
    let width=0,head=0,limited=false;
    for(const tr of el.querySelectorAll('tr,[role=row]')){
      if(tr.closest(tableSelector)!==el||!shown(tr))continue;
      const cells=[...tr.querySelectorAll('th,td,[role=cell],[role=columnheader],[role=gridcell],[role=rowheader]')].filter(c=>c.closest('tr,[role=row]')===tr&&shown(c));
      if(!cells.length)continue;
      const row=[];
      carry.forEach((entry,i)=>{if(entry?.left>0){row[i]=entry.value;entry.left--}});
      let j=0;
      for(const c of cells){
        while(row[j]!==undefined)j++;
        const dx=Math.max(1,Number(c.getAttribute('aria-colspan'))||c.colSpan||1);
        const dy=Number(c.getAttribute('aria-rowspan'))||c.rowSpan||1;
        if(j+dx>COLS){limited=true;break}
        const v=text(c);
        for(let i=0;i<dx;i++){
          row[j]=v;
          if(dy>1)carry[j]={left:dy-1,value:v};
          j++;
        }
      }
      if(limited)break;
      const isHeader=!!tr.closest('thead')||cells.every(c=>c.matches('th:not([scope=row]),[role=columnheader]'));
      if(tr.closest('tfoot')&&head&&grid.slice(0,head).some(h=>JSON.stringify(h)===JSON.stringify(row)))continue;
      if(isHeader&&head===grid.length)head++;
      width=Math.max(width,row.length);
      if(!take(grid,Array.from({length:row.length},(_,i)=>row[i]??''))){limited=true;break}
    }
    if(limited)truncated=true;
    if(!width||grid.length<=head)continue;
    if(grid.length*width>250000){truncated=true;continue}
    const columns=Array.from({length:width},(_,c)=>[...new Set(grid.slice(0,head).map(r=>r[c]).filter(Boolean))].join(' / ')||'Column '+(c+1));
    const rows=grid.slice(head).map(r=>Array.from({length:width},(_,i)=>r[i]??'')).filter(r=>r.some(Boolean));
    const dt=live&&el.id&&[...root.querySelectorAll(dtNext)].find(b=>b.getAttribute('aria-controls')===el.id&&b.closest('.dt-paging'));
    const paging=dt?{table:el.id,before:el.querySelector('tbody')?.textContent,more:!dt.disabled&&dt.getAttribute('aria-disabled')!=='true'}:null;
    if(rows.length)sources.push({paging,name:(heading||'Table '+(sources.length+1)).slice(0,90),columns,rows,head:!!head});
  }
  const links=[];
  for(const link of root.querySelectorAll('a[href]')){
    if(!shown(link))continue;
    let u;try{u=new URL(link.getAttribute('href'),base)}catch{continue}
    if(!/^https?:$/.test(u.protocol))continue;
    u.username=u.password='';
    if(!take(links,[text(link)||link.getAttribute('aria-label')||u.hostname,u.href])){truncated=true;break}
  }
  if(links.length)sources.push({name:'Page links',columns:['Link text','URL'],rows:links,head:true,links:true});
  const here=new URL(url);
  here.hash='';
  const normal=a=>{
    if(!a||!shown(a)||a.closest('.disabled,[aria-disabled=true],[disabled]')||a.hasAttribute('download'))return;
    try{
      const dest=new URL(a.getAttribute('href'),base);
      dest.hash='';
      if(/^https?:$/.test(dest.protocol)&&dest.origin===here.origin&&!dest.username&&!dest.password&&dest.href!==here.href)return dest.href;
    }catch{}
  };
  let next=null;
  for(const pager of root.querySelectorAll('.pagination,.pager,.paging,nav[aria-label*="pagination" i]')){
    const anchors=[...pager.querySelectorAll('a[href]')];
    const currentNo=Number(text(pager.querySelector('[aria-current=page],.active,.current'))||
       ['page_num','page','p'].map(k=>here.searchParams.get(k)).find(Boolean)||1);
    const numbered=anchors.filter(a=>/^\d+$/.test(text(a)));
    const nextNumber=normal(numbered.find(a=>Number(text(a))===currentNo+1));
    const labeled=anchors.find(a=>a.matches('[rel~=next],.next a,a.next')||/^(next|next page|التالي|›|»)/i.test(a.getAttribute('aria-label')||text(a)));
    next=nextNumber||normal(labeled);
    if(next)break;
  }
  if(!next)next=normal(root.querySelector('a[rel~=next],li.next > a[href],a.next[href],a[aria-label="Next page" i]'))||null;
  return {title:document.title.slice(0,120),host:location.hostname||'Local file',sources,truncated,url,next};
}