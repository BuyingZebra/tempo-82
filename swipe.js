'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false,settleTimer,drag=null,blocked=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const extent=()=>deck.scrollWidth-deck.clientWidth;
function finish(){clearTimeout(settleTimer);moving=false;panes.forEach((p,i)=>p.inert=i!==page);tell(0,'settle');tell(1,'settle')}
function sync(){const next=deck.scrollLeft>=extent()/2?1:0;if(next!==page){page=next;dots.forEach((d,i)=>i===page?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'))}if(!moving){moving=true;tell(0,'wake');tell(1,'wake')}clearTimeout(settleTimer);if(!drag)settleTimer=setTimeout(finish,180)}
function selectPage(next,instant=false){next=Math.max(0,Math.min(1,next));moving=true;tell(next,'prepare');tell(next,'wake');deck.scrollTo({left:next*extent(),behavior:instant||reduced.matches?'instant':'smooth'});if(instant){sync();finish()}else{clearTimeout(settleTimer);settleTimer=setTimeout(finish,900)}}
deck.addEventListener('scroll',sync,{passive:true});
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('pointerdown',e=>{blocked=false;if(e.pointerType!=='mouse'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,left:deck.scrollLeft,active:false}});
deck.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;if(!drag.active&&Math.abs(e.clientX-drag.x)>6){drag.active=true;blocked=true;deck.setPointerCapture(e.pointerId);deck.classList.add('dragging')}if(drag.active)deck.scrollLeft=drag.left+drag.x-e.clientX});
function release(e){if(!drag||e.pointerId!==drag.id)return;const active=drag.active;drag=null;deck.classList.remove('dragging');if(active)selectPage(deck.scrollLeft>=extent()/2?1:0)}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);deck.addEventListener('lostpointercapture',release);
deck.addEventListener('click',e=>{if(e.detail&&blocked){blocked=false;e.preventDefault();e.stopImmediatePropagation();return}const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();