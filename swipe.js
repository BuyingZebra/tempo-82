'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const track=$('cardTrack');
let page=0;
$('buildVersion').textContent='V79 T';

// Both displays manage their own updates. Navigation moves only the parent.
function selectPage(next,instant=false){
  if(next===page&&!instant)return;
  page=next;
  if(instant)track.classList.add('snap');
  track.style.transform=page?'translateX(-50%)':'translateX(0)';
  if(instant){
    void track.offsetWidth;
    track.classList.remove('snap');
  }
  panes.forEach((pane,i)=>pane.inert=i!==page);
  dots.forEach((dot,i)=>i===page?dot.setAttribute('aria-current','page'):dot.removeAttribute('aria-current'));
}
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('click',e=>{const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
$('receipt').addEventListener('close',()=>setTimeout(()=>{
  if(!$('receipt').open)LCD.relayout(true);
},150));
return {selectPage,page:()=>page};
})();
