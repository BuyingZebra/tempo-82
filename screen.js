'use strict';
// Fits the instrument to the screen. Runs before anything is drawn.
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
if(window.ResizeObserver)new ResizeObserver(refit).observe(stage);else window.addEventListener('resize',refit);
})();
