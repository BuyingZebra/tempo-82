'use strict';
// Fits the instrument to the screen. Runs before anything is drawn.
(()=>{
const stage=$('stage');
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const scale=Math.min(w/988,h/1660,.565);
  stage.style.setProperty('--s',scale);
  stage.style.setProperty('--u',scale+'px');
  // Use a whole CSS pixel for the page boundary, even at fractional zoom.
  stage.style.setProperty('--track',Math.round(930*scale)+'px');
}
fit();
const refit=()=>{fit();LCD.relayout()};
if(window.ResizeObserver)new ResizeObserver(refit).observe(stage);else window.addEventListener('resize',refit);
})();
