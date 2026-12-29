importScripts('scan.js');

async function captureTab(tab){
  const key='sheet-'+crypto.randomUUID();
  let capture;
  try{
    if(!/^https?:|^file:/.test(tab.url||'')) throw Error();
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:scanPage});
    if(!result)throw Error();
    capture={...result,tab:tab.id};
  }catch{
    capture={error:'Open a regular website with a table and click Rowport again. Chrome restricts access to internal pages and some protected tabs.'};
  }
  try{
    await chrome.storage.session.set({[key]:capture});
  }catch{
    await chrome.storage.session.set({[key]:{error:'Session storage is full. Close older Rowport tabs or try a smaller page.'}});
  }
  try{
    const view=await chrome.tabs.create({url:chrome.runtime.getURL('desk.html#'+key)});
    await chrome.storage.session.set({['tab-'+view.id]:key});
  }catch{await chrome.storage.session.remove(key)}
}
chrome.action.onClicked.addListener(captureTab);
chrome.tabs.onRemoved.addListener(async id=>{
  const ref='tab-'+id;
  const key=(await chrome.storage.session.get(ref))[ref];
  if(key)await chrome.storage.session.remove([key,ref]);
});