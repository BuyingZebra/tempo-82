'use strict';
// For an app that fills the screen and never scrolls as a whole. An iPhone that is turned sideways and back can leave such a page
// scrolled by the height of its clock (62 px, TEMPO-82 1.1.8, iOS 18/27): what is seen stays, but a press counts that much lower.
// So the page is put back at once, and looked at again for a while, as the phone may do it late.
const Still=(()=>{
const again=[0,100,300,600,1000,2000];   // ms after a turn
let timers=[];
function hold(){
  const zoomed=window.visualViewport&&visualViewport.scale>1.01;
  // A keyboard on the screen moves the page on purpose, and so do two fingers.
  if(zoomed||document.activeElement?.matches?.('input,textarea,select,[contenteditable]')||!scrollX&&!scrollY)return;
  const was=`${Math.round(scrollX)},${Math.round(scrollY)}`;
  window.scrollTo({left:0,top:0,behavior:'instant'});
  if(typeof Touches!=='undefined')Touches.note(`~ page was scrolled ${was}, put back to ${Math.round(scrollX)},${Math.round(scrollY)}`);
}
function watch(){
  timers.forEach(clearTimeout);
  timers=again.map(ms=>setTimeout(hold,ms));
}
window.addEventListener('scroll',hold,{passive:true});
for(const type of ['resize','orientationchange','pageshow','focus'])window.addEventListener(type,watch);
window.visualViewport?.addEventListener('resize',watch);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)watch()});
// The last chance: this press may have gone wrong, the next one does not.
window.addEventListener('pointerdown',hold,{capture:true,passive:true});
watch();
return {hold};
})();
