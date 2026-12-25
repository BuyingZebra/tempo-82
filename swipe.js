'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false,settleTimer,drag=null,blocked=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const extent=()=>deck.scrollWidth-deck.clientWidth;
function finish(){clearTimeout(settleTimer);moving=false;panes.forEach((p,i)=>p.inert=i!==page);tell(0,'settle');tell(1,'settle')}
const track=$('cardTrack');
let direct=true,position=0,frame=0;
function paint(value){
  position=Math.max(0,Math.min(1,value));
  track.style.transform='translateX(calc('+(-100*position)+'% - '+(24*position)+'px))';
}
function mark(next){
  page=next;
  dots.forEach((d,i)=>i===page?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'));
}
function mode(value){
  cancelAnimationFrame(frame);
  clearTimeout(settleTimer);
  drag=null;
  direct=value;
  deck.classList.toggle('direct',direct);
  deck.classList.remove('dragging');
  $('buildVersion').textContent=direct?'V73 D':'V73 N';
  if(direct){deck.scrollLeft=0;paint(page)}
  else {track.style.transform='';deck.scrollLeft=page*extent()}
  finish();
}
function slide(next,instant){
  cancelAnimationFrame(frame);
  moving=true;
  tell(next,'prepare');
  tell(next,'wake');
  const start=performance.now(),from=position;
  function tick(now){
    const t=instant||reduced.matches||from===next?1:Math.min(1,Math.max(0,(now-start)/210));
    paint(from+(next-from)*(1-(1-t)**3));
    if(t<1)frame=requestAnimationFrame(tick);
    else {mark(next);finish()}
  }
  tick(start);
}
mode(true);
function sync(){if(direct)return;const next=deck.scrollLeft>=extent()/2?1:0;if(next!==page){page=next;dots.forEach((d,i)=>i===page?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'))}if(!moving){moving=true;tell(0,'wake');tell(1,'wake')}clearTimeout(settleTimer);if(!drag)settleTimer=setTimeout(finish,180)}
function selectPage(next,instant=false){next=Math.max(0,Math.min(1,next));if(direct)return slide(next,instant);moving=true;tell(next,'prepare');tell(next,'wake');deck.scrollTo({left:next*extent(),behavior:instant||reduced.matches?'instant':'smooth'});if(instant){sync();finish()}else{clearTimeout(settleTimer);settleTimer=setTimeout(finish,900)}}
deck.addEventListener('scroll',sync,{passive:true});
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||(!direct&&e.pointerType!=='mouse'))return;
  blocked=false;
  drag={id:e.pointerId,x:e.clientX,left:deck.scrollLeft,active:false};
});
deck.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=drag.x-e.clientX;
  if(!drag.active){
    if(Math.abs(dx)<=6)return;
    drag.active=blocked=true;
    deck.setPointerCapture(e.pointerId);
    if(direct){
      cancelAnimationFrame(frame);
      drag.origin=position;
      drag.width=deck.clientWidth+24;
      moving=true;
      tell(0,'wake');tell(1,'wake');
    }else deck.classList.add('dragging');
  }
  if(direct){
    drag.target=drag.origin+dx/drag.width;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>paint(drag.target));
  }else deck.scrollLeft=drag.left+dx;
});
function release(e){
  if(!drag||e.pointerId!==drag.id)return;
  const d=drag;
  drag=null;
  if(!d.active)return;
  if(direct){
    cancelAnimationFrame(frame);
    paint(d.target);
    slide(e.type==='pointerup'?Number(position>=.5):page,false);
  }else{
    deck.classList.remove('dragging');
    selectPage(deck.scrollLeft>=extent()/2?1:0);
  }
}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);deck.addEventListener('lostpointercapture',release);
deck.addEventListener('click',e=>{if(e.detail&&blocked){blocked=false;e.preventDefault();e.stopImmediatePropagation();return}const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {mode,direct:()=>direct,join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();