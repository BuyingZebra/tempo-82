'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false,drag=null,blocked=false;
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
$('buildVersion').textContent='V74 D';
paint(0);
finish();
function slide(next,instant){
  cancelAnimationFrame(frame);
  moving=true;
  tell(next,'prepare');
  tell(next,'wake');
  const start=performance.now(),from=position;
  function tick(now){
    const t=instant||reduced.matches||from===next?1:Math.min(1,Math.max(0,(now-start)/360));
    paint(from+(next-from)*(1-(1-t)**2));
    if(t<1)frame=requestAnimationFrame(tick);
    else {mark(next);finish()}
  }
  tick(start);
}
function selectPage(next,instant=false){
  if(drag?.active&&!instant)return;
  drag=null;
  slide(next,instant);
}
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
function hold(e){
  cancelAnimationFrame(frame);
  drag.active=blocked=moving=true;
  drag.origin=position;
  drag.width=deck.clientWidth+24;
  if(e.pointerType!=='touch')deck.setPointerCapture(e.pointerId);
  tell(0,'wake');
  tell(1,'wake');
}
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||drag)return;
  blocked=false;
  drag={id:e.pointerId,x:e.clientX,active:false};
  // Catch a moving card immediately, even before the finger moves.
  if(moving)hold(e);
});
deck.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=drag.x-e.clientX;
  if(!drag.active){
    if(Math.abs(dx)<=6)return;
    hold(e);
  }
  const target=drag.origin+dx/drag.width;
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>paint(target));
});
function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;
  drag=null;
  if(!d.active)return;
  cancelAnimationFrame(frame);
  if(e.type==='pointerup'){
    paint(d.origin+(d.x-e.clientX)/d.width);
    slide(Number(position>=.5),false);
  }else slide(page,false);
}
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
// Touch stays on its original target. Only handle loss on the deck itself.
deck.addEventListener('lostpointercapture',e=>{if(e.target===deck)release(e)});
window.addEventListener('blur',()=>{if(drag)release({pointerId:drag.id})});
deck.addEventListener('click',e=>{if(e.detail&&blocked){blocked=false;e.preventDefault();e.stopImmediatePropagation();return}const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();