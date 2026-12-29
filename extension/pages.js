'use strict';
let collecting=false,stop=false;
$('badge').append(icon('grid'));
const collected=new WeakMap();
function record(){
 if(!collected.has(src)){
   const first=origin.url?.split('#')[0];
   collected.set(src,{next:src.paging?src.paging.more:window.ROWPORT_DEMO&&src!==origin.sources[0]?null:origin.next,dt:src.paging,count:1,visited:new Set([first]),samples:new Set([JSON.stringify(src.rows)]),note:''});
 }
 return collected.get(src);
}
function showPaging(){
 if(!src)return;
 const state=record();
 $('collect').hidden=!state.next&&state.count===1&&!state.note;
 const last=state.count===20||!state.next;
 $('limit').min=state.count+1;
 if(!collecting&&+$('limit').value<=state.count)$('limit').value=Math.min(20,state.count+3);
 $('maxLabel').hidden=collecting||last;
 $('gather').hidden=last&&!collecting;
 $('gather').textContent=collecting?(stop?'Stopping…':'Stop'):state.count===1?'Collect pages':'Continue';
 $('gather').disabled=stop;
 $('pagingTitle').textContent=collecting?'Collecting pages':state.count>1?`${state.count} pages collected`:'Collect more pages';
 $('progress').textContent=collecting?`Page ${state.count}  ·  ${src.rows.length} rows collected`:state.note||
   (state.dt?'Advances the table in your original tab. Keep it open.':'Includes this page. Keep the original tab open.');
 for(const b of $('sources').children)b.disabled=collecting;
 $('reset').disabled=collecting;
}
async function loadNext(s){
 if(window.ROWPORT_DEMO)return window.ROWPORT_DEMO.pages[s.count-1];
 const args={start:origin.url,url:s.next,table:s.dt?.table,before:s.dt?.before};
 const [{result:next}]=await chrome.scripting.executeScript({target:{tabId:origin.tab},func:scanPage,args:[args]});
 if(!next)throw Error();
 return next;
}
$('gather').onclick=async()=>{
 if(collecting){stop=true;showPaging();return}
 if(!$('limit').reportValidity())return;
 const cap=Number($('limit').value),s=record();
 if(!s.next||cap<=s.count||cap>20)return;
 collecting=true;showPaging();
 const index=origin.sources.indexOf(src);
 try{
   while(s.count<cap&&s.next&&!stop){
     if(!s.dt&&s.visited.has(s.next)){s.note='Stopped at a repeated page.';s.next=null;break}
     if(s.count>1||window.ROWPORT_DEMO)await new Promise(r=>setTimeout(r,window.ROWPORT_DEMO?450:1100));
     if(stop)break;
     const data=await loadNext(s);
     if(stop&&!s.dt)break;
     if(data.truncated){s.note='Next page exceeded capture limits. Only complete pages are included.';s.next=null;break}
     const matches=data.sources.filter(x=>!!x.links===!!src.links&&JSON.stringify(x.columns)===JSON.stringify(src.columns)&&(!s.dt||x.paging?.table===s.dt.table));
     const incoming=matches.length===1?matches[0]:matches.find(x=>x.name===src.name&&x===data.sources[index]);
     if(!incoming){s.note='Table structure changed. Check the collected rows.';s.next=null;break}
     const key=JSON.stringify(incoming.rows);
     if(s.samples.has(key)){s.note='Stopped at a repeated table. No repeated page added.';s.next=null;break}
     if(src.rows.length+incoming.rows.length>10000||JSON.stringify(src.rows).length+key.length>2200000){
       s.note='Size limit reached. Only complete pages are included.';s.next=null;break;
     }
     s.samples.add(key);s.visited.add(s.next);
     s.count++;
     s.dt=incoming.paging;
     s.next=s.dt?s.dt.more:data.next;
     src.rows=src.rows.concat(incoming.rows);
     $('sources').children[index].querySelector('small').textContent=src.rows.length;
     const sort=order;configure();order=sort;update();showPaging();
   }
   if(!s.note||s.next)s.note=stop?'Stopped. Collected rows are ready to export.':!s.next?'No more pages detected.':s.count===20?'Reached the 20-page limit.':'Reached your page limit. You can continue collecting.';
 }catch{
   s.note='Could not load the next page. Check the original tab. Your rows are still available.';
 }finally{collecting=stop=false;showPaging()}
};
showPaging();