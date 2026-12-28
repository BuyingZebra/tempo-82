'use strict';
// Fits the instrument to the screen, and shows it whole. Runs before anything is drawn.
(()=>{
const stage=$('stage');
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const scale=Math.min(w/988,h/1660,.565);
  // 1rem is 100 units of the card. Only the cards use it.
  document.documentElement.style.fontSize=100*scale+'px';
}
fit();
const refit=()=>{fit();LCD.relayout()};
// Digits without a case around them would look broken, so wait until its pictures are ready.
stage.style.visibility='hidden';
Promise.allSettled(['chronograph','training','window'].map(name=>{
  const picture=new Image();
  picture.src='case/'+name+'.webp';
  return picture.decode();
})).then(()=>{stage.style.visibility=''});
if(window.ResizeObserver)new ResizeObserver(refit).observe(stage);else window.addEventListener('resize',refit);
})();
