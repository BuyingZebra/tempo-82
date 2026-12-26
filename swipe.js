'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
const track=$('cardTrack');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let page=0,target=0,moving=false,fallback;
$('buildVersion').textContent='V75 T';

function finish(){
  clearTimeout(fallback);
  page=target;
  moving=false;
  panes.forEach((pane,i)=>pane.inert=i!==page);
  tell(0,'settle');
  tell(1,'settle');
}
track.addEventListener('transitionend',e=>{
  if(moving&&e.target===track&&e.propertyName==='transform')finish();
});
function selectPage(next,instant=false){
  if(!instant&&next===target)return;
  clearTimeout(fallback);
  target=next;
  moving=true;
  panes.forEach(pane=>pane.inert=true);
  dots.forEach((dot,i)=>i===next?dot.setAttribute('aria-current','page'):dot.removeAttribute('aria-current'));
  tell(next,'prepare');
  tell(next,'wake');
  const snap=instant||reduced.matches;
  if(snap)track.style.transition='none';
  track.style.transform=next?'translateX(-50%)':'translateX(0)';
  if(snap){
    void track.offsetWidth;
    track.style.transition='';
    finish();
  }else{
    // A reversal before the first paint may produce no transitionend.
    fallback=setTimeout(finish,850);
  }
}
finish();
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('click',e=>{
  const key=e.target.closest('.small,.big');
  if(key&&!e.detail)Controls.flash(key);
},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();