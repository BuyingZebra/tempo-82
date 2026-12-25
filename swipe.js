'use strict';
// One CSS transition, as in IDG. Gestures select a destination, not a render loop.
const Swipe=(()=>{
const deck=$('deck'),track=$('cardTrack');
const panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[];const tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false,gesture=null,blocked=false,settleTimer;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function finish(){
  clearTimeout(settleTimer);moving=false;
  panes.forEach((p,i)=>p.inert=i!==page);
  tell(0,'settle');tell(1,'settle');
}
function selectPage(next,instant=false){
  next=Math.max(0,Math.min(1,next));
  if(next===page&&!moving&&!instant)return;
  clearTimeout(settleTimer);
  moving=true;
  tell(next,'prepare');tell(next,'wake');
  page=next;
  dots.forEach((d,i)=>i===page?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'));
  track.style.transition=instant?'none':'';
  track.style.transform=page?'translateX(calc(-100% - 24px))':'translateX(0)';
  if(instant||reduced.matches){finish();return}
  settleTimer=setTimeout(finish,850);
}
track.addEventListener('transitionend',e=>{if(e.target===track&&e.propertyName==='transform')finish()});
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  blocked=false;gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
},{passive:true});
window.addEventListener('pointerup',e=>{
  if(!gesture||e.pointerId!==gesture.id)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;gesture=null;
  if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)*1.25){
    blocked=true;selectPage(dx<0?1:0);
  }
},{passive:true});
window.addEventListener('pointercancel',()=>{gesture=null});
deck.addEventListener('click',e=>{
  if(e.detail&&blocked){blocked=false;e.preventDefault();e.stopImmediatePropagation();return}
  const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key);
},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();
