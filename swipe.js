'use strict';
// Swiping between the stopwatch and the training screen. It reads no saved data
// and starts before the screens do, so it works even if one of them cannot.
// The scroll position is the only source of truth, including interrupted
// smooth scrolls. Touch and trackpad motion belong entirely to the browser.
const Swipe=(()=>{
const deck=$('deck');
const panes=[$('face'),$('trainer')];
const dots=[$('goChrono'),$('goTraining')];
const extent=()=>deck.scrollWidth-deck.clientWidth;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let mouse=null,blocked=false,settled=0,regain;
let page=0,moving=false;
// What each screen does as it is swiped. A screen joins once it has started.
const screens=[];
const tell=(index,step)=>screens[index]?.[step]?.();
// Opening a receipt can also put the clocks back into the glass's layer, so the
// same is done after one closes. Without it, every tick repaints the glass.
function redrawSoon(forceLayer=false){
  clearTimeout(regain);
  regain=setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150);
}

const deferInert=()=>['inert','combined'].includes(document.documentElement.dataset.visualTest);
function syncInert(){panes.forEach((pane,i)=>pane.inert=i!==page)}
function followScroll(){
  const width=extent();
  if(!width)return;
  const x=deck.scrollLeft;
  const next=x>=width/2?1:0;
  // Allow for subpixel rounding at the two snap points.
  const between=x>1&&x<width-1;
  if(between&&!moving){
    moving=true;
    // Wake the other clock as soon as its card starts to appear.
    tell(1-page,'wake');
  }
  if(next!==page){
    if(!deferInert())panes[page].inert=true;
    dots[page].removeAttribute('aria-current');
    page=next;
    if(!deferInert())panes[page].inert=false;
    dots[page].setAttribute('aria-current','page');
  }
  if(between)return;
  moving=false;
  syncInert();
  if(!mouse?.dragging)deck.classList.remove('dragging');
  if(settled===page)return;
  settled=page;
  // A clock that was off screen may still share the glass's layer, so its ticks
  // would repaint the glass. Drawn afresh once in view, it has its own again.
  if(document.documentElement.dataset.visualTest!=='relayout')redrawSoon();
  // Reset the scrolling exercise title only once the outgoing card is hidden.
  tell(1,'settle');
  tell(0,'settle');
}
deck.addEventListener('scroll',followScroll,{passive:true});
window.addEventListener('pageshow',followScroll);
$('receipt').addEventListener('close',()=>{if(!$('receipt').open)redrawSoon(true)});

function selectPage(next){
  deck.scrollTo({left:next*extent(),behavior:reduceMotion.matches?'instant':'smooth'});
  // Also handle an instant jump or a drag that already reached its endpoint.
  followScroll();
}
dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));
window.addEventListener('keydown',event=>{
  if($('receipt').open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();
    selectPage(event.key==='ArrowRight'?1:0);
  }
});

// Mouse dragging needs explicit support. Temporarily free the native snap
// points while the mouse is held, then scroll to the nearest page.
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  blocked=moving;
  // Prepare an offscreen running clock before the first native scroll frame.
  if(!moving){
    tell(1-page,'prepare');
  }
  if(e.pointerType==='mouse'){
    mouse={id:e.pointerId,x:e.clientX,y:e.clientY,origin:deck.scrollLeft,dragging:false};
  }
});
window.addEventListener('pointermove',e=>{
  if(!mouse||e.pointerId!==mouse.id||!e.buttons)return;
  const dx=e.clientX-mouse.x;
  if(!mouse.dragging){
    if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(e.clientY-mouse.y))return;
    blocked=mouse.dragging=true;
    deck.setPointerCapture(e.pointerId);
    deck.classList.add('dragging');
  }
  deck.scrollLeft=mouse.origin-dx;
});
function finishMouse(e){
  if(!mouse||e&&e.pointerId!==mouse.id)return;
  const drag=mouse;
  mouse=null;
  if(!drag.dragging)return;
  if(e?.type==='pointerup')deck.scrollLeft=drag.origin+drag.x-e.clientX;
  selectPage(deck.scrollLeft>=extent()/2?1:0);
}
window.addEventListener('pointerup',finishMouse);
window.addEventListener('pointercancel',e=>{
  if(e.isPrimary)blocked=true;
  finishMouse(e);
});
window.addEventListener('blur',()=>finishMouse());

// Suppress clicks after a swipe. Pointer feedback already ran on contact.
deck.addEventListener('click',event=>{
  if(event.detail&&(blocked||moving)){
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  const key=event.target.closest('.small,.big');
  if(!key||event.detail)return;
  Controls.flash(key);
},true);

return {
  join(index,steps){screens[index]=steps},   // wake, prepare and settle
  redrawSoon,
  syncInert,
  prepareBoth(){tell(0,'wake');tell(1,'wake')},
  page:()=>page,
  moving:()=>moving,
  // Whether a screen can be seen, even in part.
  shows:index=>page===index||moving||document.documentElement.dataset.visualTest==='wake'
};
})();
