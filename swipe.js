'use strict';
// Moving between the two cards. A finger on the LCD scrolls them, and the phone does all of
// that by itself: following, holding, letting go. The tabs and arrow keys slide them.
const Swipe=(()=>{
const deck=$('deck'),cards=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let page=0;

// The card out of sight takes no keyboard focus and is not read aloud. `inert` would do
// the same, but it makes the browser draw both cards again.
function show(next){
  page=next;
  dots.forEach((dot,i)=>i===page?dot.setAttribute('aria-current','page'):dot.removeAttribute('aria-current'));
  cards.forEach((card,i)=>{
    if(i!==page&&card.contains(document.activeElement))document.activeElement.blur();
    card.setAttribute('aria-hidden',i!==page);
    for(const button of card.querySelectorAll('button'))button.tabIndex=i===page?0:-1;
  });
}
const offset=()=>new DOMMatrix(getComputedStyle(cards[0]).transform).e;
// Where the cards are in their slide, in px from their place, and how fast, in px per ms.
function motion(){
  const slide=cards[0].getAnimations()[0],now=slide?.currentTime,at=offset();
  if(!(now>0))return {at,speed:0};
  const step=Math.min(now,8);
  slide.currentTime=now-step;
  const before=offset();
  slide.currentTime=now;
  return {at,speed:(at-before)/step};
}
const move=x=>({transform:`translateX(${x}px)`});
// From rest a slide starts gently. One that is turned round keeps the speed it had, like a
// weight on a spring that does not bounce: it slows down, turns and comes to rest. The pull
// builds up from nothing, so the turn begins without a tug.
function slideFrom(at,speed){
  if(!speed)return [[move(at),move(0)],{duration:800,easing:'cubic-bezier(.45,0,.2,1)'}];
  // Stiffer when it is nearly there and fast, so that it does not run past.
  const pull=Math.max(.014,at*speed<0?Math.min(.03,-speed/at):0);
  const time=12/pull,steps=Math.ceil(time/12);
  const frames=Array.from({length:steps+1},(_,i)=>{
    const t=time*i/steps;
    return move(i<steps?(at+(speed+pull*at)*t+(speed+pull*at/2)*pull*t*t)*Math.exp(-pull*t):0);
  });
  return [frames,{duration:time,easing:'linear'}];
}
// Goes to the card at once, but starts it from where it was seen, so the slide runs
// without any help from the app.
function selectPage(next,instant=false){
  const {at,speed}=motion();
  const target=next*deck.clientWidth,start=target-deck.scrollLeft+at;
  show(next);
  deck.scrollLeft=target;
  const still=instant||reduced.matches||!start&&!speed,slide=still?null:slideFrom(start,speed);
  for(const card of cards){
    card.getAnimations().forEach(old=>old.cancel());
    if(slide)card.animate(...slide);
  }
}
show(0);
deck.addEventListener('scroll',()=>{
  const next=+(deck.scrollLeft>deck.clientWidth/2);
  if(next!==page)show(next);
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
  const key=e.target.closest('.keycap');
  if(key&&!e.detail)Controls.flash(key);
},true);
$('receipt').addEventListener('close',()=>setTimeout(()=>{
  if(!$('receipt').open)LCD.relayout(true);
},150));
// At rest: one card lies exactly in its place, and none is on its way.
Debug.rest(()=>Math.abs(deck.scrollLeft-page*deck.clientWidth)<1&&!cards.some(card=>card.getAnimations().length));
return {page:()=>page};
})();
