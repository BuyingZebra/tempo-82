'use strict';
// Moving between the two cards. They sit on one strip and only the strip moves: with the
// tabs, the arrow keys, or a finger on the LCD. The keys below the LCD never move it.
const Swipe=(()=>{
const deck=$('deck'),track=$('cardTrack'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=document.querySelectorAll('.glass');
const slop=8;    // px a finger may wander and still be a tap
const flick=.35; // px per ms at release that carries the card over
let page=0;
let grip=null;   // the finger on the LCD: where it began, and the strip if it has been taken
let dragged=false;
$('buildVersion').textContent='V81';

// 0 is the stopwatch, 1 is training, and anything between is on the way.
const place=at=>{track.style.transform='translateX('+-50*at+'%)'};
const position=()=>-new DOMMatrix(getComputedStyle(track).transform).e/deck.clientWidth;
// `how` is '' for the tabs' slide, 'let-go' after a drag, or 'held' to follow at once.
const motion=how=>{track.className=how};

function settle(next,how){
  page=next;
  motion(how);
  place(page);
  panes.forEach((pane,i)=>pane.inert=i!==page);
  dots.forEach((dot,i)=>i===page?dot.setAttribute('aria-current','page'):dot.removeAttribute('aria-current'));
}
function selectPage(next,instant=false){
  if(next===page&&!instant&&!grip)return;
  grip=null;
  settle(next,instant?'held':'');
}

function onScreen(e){
  return [...screens].some(screen=>{
    const r=screen.getBoundingClientRect();
    return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  });
}
// Takes the strip where it is, even halfway through a slide.
function take(e){
  grip.from=position();
  grip.x=e.clientX;
  dragged=grip.taken=true;
  motion('held');
  place(grip.from);
}
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return;
  dragged=false;
  grip=null;
  if(e.button!==0||!onScreen(e))return;
  grip={id:e.pointerId,x:e.clientX,y:e.clientY,taken:false,trail:[]};
  if(Math.abs(position()-page)>.002)take(e);
});
window.addEventListener('pointermove',e=>{
  if(e.pointerId!==grip?.id)return;
  if(!e.buttons)return letGo(e);
  if(!grip.taken){
    const dx=Math.abs(e.clientX-grip.x),dy=Math.abs(e.clientY-grip.y);
    if(Math.max(dx,dy)<slop)return;
    // Up or down is not a swipe.
    if(dy>dx){grip=null;return}
    take(e);
  }
  grip.trail=grip.trail.filter(p=>e.timeStamp-p.t<80);
  grip.trail.push({x:e.clientX,t:e.timeStamp});
  const at=grip.from+(grip.x-e.clientX)/deck.clientWidth,edge=Math.max(0,Math.min(1,at));
  // Past the last card the strip gives a little.
  place(edge+(at-edge)*.2);
});
function letGo(e){
  if(e.pointerId!==grip?.id)return;
  const {taken,trail}=grip;
  grip=null;
  if(!taken)return;
  // A finger that rested before letting go has no speed left.
  const recent=trail.filter(p=>e.timeStamp-p.t<80),first=recent[0],last=recent.at(-1);
  const speed=last?.t>first?.t?(first.x-last.x)/(last.t-first.t):0;
  const next=e.type==='pointerup'&&Math.abs(speed)>flick?+(speed>0):+(position()>=.5);
  settle(next,'let-go');
}
window.addEventListener('pointerup',letGo);
window.addEventListener('pointercancel',letGo);

dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{
  if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  e.preventDefault();
  selectPage(+(e.key==='ArrowRight'));
});
deck.addEventListener('click',e=>{
  // The end of a drag is not a tap on whatever lies under the finger.
  if(e.detail&&dragged){dragged=false;e.preventDefault();e.stopImmediatePropagation();return}
  const key=e.target.closest('.small,.big');
  if(key&&!e.detail)Controls.flash(key);
},true);
$('receipt').addEventListener('close',()=>setTimeout(()=>{
  if(!$('receipt').open)LCD.relayout(true);
},150));
return {selectPage,page:()=>page};
})();
