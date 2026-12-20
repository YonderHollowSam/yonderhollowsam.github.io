const games={
ds1:{title:'Dark Souls',genre:'Action RPG',image:'darksouls1ptd',caption:'Dark Souls: Prepare to Die Edition',setting:'Lordran',focus:'Connected level design',description:'An interconnected world built around exploration, patient combat and the discovery of shortcuts. Firelink Shrine sits at the center of many of its routes.'},
ds1r:{title:'Dark Souls Remastered',genre:'Action RPG',image:'darksouls1remastered',caption:'Dark Souls Remastered',setting:'Lordran',focus:'A return to the original world',description:'The remastered edition of Dark Souls. The same journey through Lordran, with its branching routes, distant landmarks and familiar bonfires.'},
ds2:{title:'Dark Souls II',genre:'Action RPG',image:'darksouls2',caption:'Dark Souls II',setting:'Drangleic',focus:'Exploration and character builds',description:'A journey across Drangleic, beginning at the coastal settlement of Majula. Its different regions leave plenty of room to experiment with weapons and character builds.'},
ds3:{title:'Dark Souls III',genre:'Action RPG',image:'irithyll',caption:'Irithyll of the Boreal Valley',setting:'Lothric',focus:'Exploration and combat',description:'A journey through Lothric and the lands around it. Bonfires, shortcuts and interlinked paths give shape to its ruined world. Irithyll is one of its quieter, colder places.'},
eldenring:{title:'Elden Ring',genre:'Action RPG',image:'eldenring',caption:'Elden Ring',setting:'The Lands Between',focus:'Open-world exploration',description:'An open landscape connects castles, underground regions and smaller dungeons. Distant buildings and changes in terrain often become the next destination.'},
sekiro:{title:'Sekiro: Shadows Die Twice',genre:'Action adventure',image:'sekiro',caption:'Sekiro: Shadows Die Twice',setting:'Ashina',focus:'Deflection and movement',description:'A shinobi crosses a war-torn Ashina. Deflection, posture and the grappling hook give its sword fights and traversal a different rhythm from the Souls games.'},
wukong:{title:'Black Myth: Wukong',genre:'Action RPG',image:'wukong',caption:'Black Myth: Wukong',setting:'A world inspired by Journey to the West',focus:'Boss encounters and environments',description:'The Destined One travels through landscapes drawn from Chinese mythology. Staff combat, transformations and encounters with familiar legends shape the journey.'}
};
const indexButtons=[...document.querySelectorAll('.game-row')];
const gameIndex=document.querySelector('.game-index');
const {srcset:initialSources,sizes:initialSizes}=document.getElementById('game-art');
let pendingImage;
const gameFilter=document.getElementById('game-filter');
const gameTitle=document.getElementById('game-title');
const openArt=document.getElementById('open-art');
const artDialog=document.getElementById('art-dialog');
const artMessage=document.getElementById('art-message');
const shelfButtons=[...document.querySelectorAll('.shelf-grid [data-game]')];
let selected='ds3';
let category='all';
let requestId=0;
const reduceArtwork=matchMedia('(prefers-reduced-motion: reduce)');
let artworkFade;
function finishArtworkFade(){
  artworkFade?.finish();
  artworkFade=null;
}
reduceArtwork.addEventListener('change',finishArtworkFade);
window.addEventListener('pagehide',finishArtworkFade);
let enlargeWhenReady=false;
let artEntry=null;

function alignGameIndex(){
  if(gameIndex.scrollWidth<=gameIndex.clientWidth)return;
  const item=gameIndex.querySelector('[aria-pressed=true]').getBoundingClientRect();
  const list=gameIndex.getBoundingClientRect();
  gameIndex.scrollLeft+=item.left-list.left+(item.width-list.width)/2;
}

function gameUrl(expanded=false){
  const url=new URL(location.href);
  const params=new URLSearchParams();
  if(selected!=='ds3')params.set('game',selected);
  if(category!=='all')params.set('filter',category);
  if(expanded)params.set('art','1');
  url.hash=params.toString();
  return url;
}

function showArtwork(image,item,animate){
  const previous=document.getElementById('game-art');
  image.alt=item.caption;
  image.id='game-art';
  image.width=1920;
  image.height=1080;
  // Keep the previous image underneath until the decoded replacement is opaque.
  openArt.querySelector('.previous-art')?.remove();
  finishArtworkFade();
  previous.removeAttribute('id');
  previous.className='previous-art';
  previous.setAttribute('aria-hidden','true');
  previous.before(image);
  if(animate && image.animate && !reduceArtwork.matches){
    const fade=image.animate([{opacity:0},{opacity:1}],{duration:180,easing:'cubic-bezier(.2,.72,.22,1)'});
    artworkFade=fade;
    const cleanup=()=>{
      previous.remove();
      if(artworkFade===fade)artworkFade=null;
    };
    fade.finished.then(cleanup,cleanup);
  }else previous.remove();
}

async function selectGame(key,filter,{fromShelf=false,restore=false,expanded=false}={}){
  const request=++requestId;
  // A superseded decode must neither take priority nor replace a newer choice.
  if(pendingImage){
    pendingImage.removeAttribute('srcset');
    pendingImage.removeAttribute('src');
    pendingImage=null;
  }
  enlargeWhenReady=false;
  const item=games[key];
  const changed=selected!==key||category!==filter;
  artMessage.hidden=true;
  if(selected!==key){
    const image=new Image();
    pendingImage=image;
    image.decoding='async';
    image.fetchPriority='high';
    if(key==='ds3'){
      image.sizes=initialSizes;
      image.srcset=initialSources;
    }
    openArt.setAttribute('aria-busy','true');
    image.src='assets/images/games/'+item.image+'.webp';
    try{
      await image.decode();
    }catch{
      if(request!==requestId)return;
      openArt.removeAttribute('aria-busy');
      gameFilter.value=category;
      artMessage.textContent='Could not load artwork for '+item.title+'. Select the game to try again.';
      artMessage.hidden=false;
      if(restore)setLibraryHistory('replace',gameUrl());
      return;
    }finally{
      if(pendingImage===image)pendingImage=null;
    }
    if(request!==requestId)return;
    showArtwork(image,item,!restore);
  }
  openArt.removeAttribute('aria-busy');
  selected=key;
  category=filter;
  gameFilter.value=filter;
  gameTitle.textContent=item.title;
  document.getElementById('game-genre').textContent=item.genre;
  document.getElementById('art-caption').textContent=item.caption;
  document.getElementById('game-description').textContent=item.description;
  document.getElementById('game-setting').textContent=item.setting;
  document.getElementById('game-focus').textContent=item.focus;
  openArt.setAttribute('aria-label','Enlarge '+item.title+' artwork');
  for(const button of indexButtons){
    button.hidden=filter!=='all'&&button.dataset.category!==filter;
    button.setAttribute('aria-pressed',String(button.dataset.game===key));
  }
  for(const button of shelfButtons)button.setAttribute('aria-pressed',String(button.dataset.game===key));
  const count=indexButtons.filter(button=>!button.hidden).length;
  document.getElementById('filter-status').textContent=item.title+' selected. '+count+' games in this view.';
  document.title=item.title+' — M. Example';
  if(!restore&&changed)setLibraryHistory('push',gameUrl());
  alignGameIndex();
  if(fromShelf&&!enlargeWhenReady){
    const rect=gameTitle.getBoundingClientRect();
    gameTitle.focus({preventScroll:true});
    if(rect.top<0||rect.bottom>innerHeight)gameTitle.scrollIntoView({block:'start',behavior:'instant'});
  }
  if(expanded)enlargeArtwork(true);
  else if(enlargeWhenReady&&document.activeElement===openArt)enlargeArtwork();
}

function restoreGame(){
  artEntry=null;
  if(artDialog.open)artDialog.close();
  const params=new URLSearchParams(location.hash.slice(1));
  const filter=[...gameFilter.options].some(opt=>opt.value===params.get('filter'))?params.get('filter'):'all';
  const choices=indexButtons.filter(button=>filter==='all'||button.dataset.category===filter);
  const button=choices.find(row=>row.dataset.game===(params.get('game')||'ds3'))||choices[0];
  selectGame(button.dataset.game,filter,{restore:true,expanded:params.get('art')==='1'});
}

for(const button of indexButtons)button.addEventListener('click',()=>selectGame(button.dataset.game,category));
for(const button of shelfButtons)button.addEventListener('click',()=>{
  const row=indexButtons.find(entry=>entry.dataset.game===button.dataset.game);
  selectGame(button.dataset.game,row.hidden?'all':category,{fromShelf:true});
});
gameFilter.addEventListener('change',()=>{
  const filter=gameFilter.value;
  const visible=indexButtons.filter(row=>filter==='all'||row.dataset.category===filter);
  const target=visible.find(row=>row.dataset.game===selected)||visible[0];
  selectGame(target.dataset.game,filter);
});
window.addEventListener('popstate',restoreGame);
window.addEventListener('pageshow',event=>{if(event.persisted)restoreGame();});
function enlargeArtwork(restore=false){
  if(openArt.hasAttribute('aria-busy')){
    enlargeWhenReady=true;
    openArt.focus({preventScroll:true});
    return;
  }
  const item=games[selected],image=document.getElementById('dialog-art');
  // The enlarged view always uses the full file, independent of the shelf's srcset.
  image.src=document.getElementById('game-art').src;
  image.alt=item.caption;
  document.getElementById('dialog-caption').textContent=item.caption;
  artEntry=restore?Boolean(history.state?.fromGame):
    setLibraryHistory('push',gameUrl(true),{fromGame:true});
  showSiteDialog(artDialog,openArt);
}
openArt.addEventListener('click',()=>enlargeArtwork());
artDialog.addEventListener('close',()=>{
  if(artDialog.open||artEntry===null)return;
  const pushed=artEntry;
  artEntry=null;
  if(pushed)history.back();
  else setLibraryHistory('replace',gameUrl());
});
restoreGame();
// Keep the same player available below the collection on small screens.
const music=document.querySelector('.audio-panel');
const mediaQuery=matchMedia('(max-width:700px)');
function placeMusic(){if(mediaQuery.matches){music.classList.add('mobile-music');document.querySelector('.library-main').append(music);}else{music.classList.remove('mobile-music');document.querySelector('.library-sidebar').append(music);}}
mediaQuery.addEventListener('change',placeMusic);placeMusic();
if('ResizeObserver' in window)new ResizeObserver(alignGameIndex).observe(gameIndex);
else window.addEventListener('resize',alignGameIndex);
