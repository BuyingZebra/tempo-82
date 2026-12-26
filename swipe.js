'use strict';
// Moving between the two cards. A finger on the LCD scrolls them, and the phone does all of
// that by itself: following, holding, letting go. The tabs and arrow keys slide them.
const Swipe=(()=>{
const deck=$('deck'),cards=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let page=0,resting;
$('buildVersion').textContent='V83';

function show(next){
  page=next;
  dots.forEach((dot,i)=>i===page?dot.setAttribute('aria-current','page'):dot.removeAttribute('aria-current'));
}
// Only the shown card can be used. Waits until the cards are still, since this touches
// everything on them.
function rest(){
  clearTimeout(resting);
  cards.forEach((card,i)=>card.inert=i!==page);
}
function restSoon(ms){
  clearTimeout(resting);
  resting=setTimeout(rest,ms);
}
// Goes to the card at once, but starts it from where it was seen, so the slide runs
// without any help from the app.
function selectPage(next,instant=false){
  const seen=deck.scrollLeft-new DOMMatrix(getComputedStyle(cards[0]).transform).e;
  const target=next*deck.clientWidth;
  show(next);
  deck.scrollLeft=target;
  for(const card of cards){
    card.getAnimations().forEach(slide=>slide.cancel());
    if(!instant&&!reduced.matches&&seen!==target)
      card.animate({transform:[`translateX(${target-seen}px)`,'none']},{duration:800,easing:'cubic-bezier(.45,0,.2,1)'});
  }
  if(instant)rest();else restSoon(850);
}
deck.addEventListener('scroll',()=>{
  const next=+(deck.scrollLeft>deck.clientWidth/2);
  if(next!==page)show(next);
  restSoon(cards[0].getAnimations().length?850:200);
},{passive:true});
dots.forEach((dot,i)=>dot.onclick=()=>{if(i!==page||deck.scrollLeft!==i*deck.clientWidth)selectPage(i)});
window.addEventListener('keydown',e=>{
  if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
  e.preventDefault();
  const next=+(e.key==='ArrowRight');
  if(next!==page)selectPage(next);
});
deck.addEventListener('click',e=>{
  const key=e.target.closest('.small,.big');
  if(key&&!e.detail)Controls.flash(key);
},true);
$('receipt').addEventListener('close',()=>setTimeout(()=>{
  if(!$('receipt').open)LCD.relayout(true);
},150));
return {selectPage,page:()=>page};
})();
