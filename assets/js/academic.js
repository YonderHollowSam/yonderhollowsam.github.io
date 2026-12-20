// On phones the shared header already reserves a second row for section links.
const phoneLayout=matchMedia('(max-width:700px)');
const sections=document.querySelector('.academic-sections');
function placeSections(){
  if(phoneLayout.matches)document.querySelector('.header-inner').append(sections);
  else document.querySelector('.profile-links').prepend(sections);
}
placeSections();
phoneLayout.addEventListener('change',placeSections);

const downloadStatus=document.getElementById('profile-toast');
let clearStatus;
document.getElementById('export-profile').addEventListener('click',()=>{
  clearTimeout(clearStatus);
  downloadStatus.textContent='TXT download requested.';
  clearStatus=setTimeout(()=>{downloadStatus.textContent='';},3000);
});
