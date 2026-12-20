// The source credits are already expanded for direct links without JavaScript.
function revealTopic(){
  const topic=document.getElementById(location.hash.slice(1));
  if(!topic?.matches('.about-paper details'))return;
  topic.open=true;
  topic.querySelector('summary').focus({preventScroll:true});
  topic.scrollIntoView({block:'start'});
}
if(location.hash!=='#sources')document.getElementById('sources').open=false;
revealTopic();
window.addEventListener('hashchange',revealTopic);
