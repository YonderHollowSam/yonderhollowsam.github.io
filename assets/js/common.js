document.querySelectorAll('a[target="_blank"]').forEach(link => { link.rel='noopener noreferrer'; });
// Remember only the last hobby page. No network request or personal data.
const nightLinks=document.querySelectorAll('[data-night-link]');
const currentPage=location.pathname.split('/').pop();
function syncNightLinks(){
  try {
    const pages=['games.html','anime.html'];
    if(pages.includes(currentPage))localStorage.setItem('last-night-page',currentPage);
    const previous=localStorage.getItem('last-night-page');
    if(pages.includes(previous))nightLinks.forEach(link=>link.href=previous);
  } catch {}
}
syncNightLinks();
window.addEventListener('pageshow',event=>{if(event.persisted)syncNightLinks();});

// Preserve fragment-based library state when using the keyboard shortcut link.
document.querySelector('.skip-link')?.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const destination=document.getElementById(event.currentTarget.hash.slice(1));
  if(!destination)return;
  event.preventDefault();
  destination.tabIndex=-1;
  destination.focus({preventScroll:true});
  destination.scrollIntoView({block:'start'});
});

// History writes can be denied for local files. Controls must still work.
function setLibraryHistory(mode,url,state=null){
  try{
    if(mode==='push')history.pushState(state,'',url);
    else history.replaceState(state,'',url);
    return true;
  }catch{return false;}
}
function showSiteDialog(dialog,opener){
  // Tapping a button does not always move focus to it before showModal().
  const box=opener.getBoundingClientRect();
  // A small change in scale follows the tapped cover, even on narrow screens.
  const anchor=fraction=>Math.min(95,Math.max(5,100*fraction))+'%';
  dialog.style.setProperty('--open-x',anchor((box.left+box.width/2)/innerWidth));
  dialog.style.setProperty('--open-y',anchor((box.top+box.height/2)/innerHeight));
  opener.focus({preventScroll:true});
  dialog.showModal();
  dialog.scrollTop=0;
}
function pauseMedia(){document.querySelectorAll('audio,video').forEach(media=>media.pause());}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseMedia();});
window.addEventListener('pagehide',pauseMedia);
document.querySelectorAll('[data-audio-select]').forEach(select=>{
  const audio=document.getElementById(select.dataset.audioSelect);
  select.addEventListener('change',()=>{audio.pause();audio.src=select.value;audio.load();});
});
document.querySelectorAll('dialog').forEach(dialog=>{
  dialog.querySelector('[data-close]')?.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
});
