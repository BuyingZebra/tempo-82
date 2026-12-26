'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

function finish(){moving=false;panes.forEach((p,i)=>p.inert=i!==page);tell(0,'settle');tell(1,'settle')}
const track=$('cardTrack');
let position=0,frame=0;
function paint(value){
  position=Math.max(0,Math.min(1,value));
  track.style.transform='translateX(calc('+(-100*position)+'% - '+(24*position)+'px))';
}
function mark(next){
  page=next;
  dots.forEach((d,i)=>i===page?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'));
}
deck.classList.add('direct');
$('buildVersion').textContent='V77 T';
paint(0);
finish();
function slide(next,instant){
  cancelAnimationFrame(frame);
  moving=true;
  tell(next,'prepare');
  tell(next,'wake');
  const start=performance.now(),from=position;
  function tick(now){
    const t=instant||reduced.matches||from===next?1:Math.min(1,Math.max(0,(now-start)/480));
    const eased=t*t*(3-2*t);
    paint(from+(next-from)*eased);
    if(t<1)frame=requestAnimationFrame(tick);
    else {mark(next);finish()}
  }
  tick(start);
}
function selectPage(next,instant=false){
  slide(next,instant);
}
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('click',e=>{const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();
