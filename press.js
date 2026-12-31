'use strict';
// How a key moves. Its picture has all its depths, one below the other. While `held` or `down` is on the key, it goes down,
// and otherwise up, through those pictures without fading. The step is always a whole one, picked here: left to CSS,
// Safari slides along the picture like a film.
const press_down=70, press_up=150;   // ms for the whole way
const press_steps=getComputedStyle(document.documentElement).getPropertyValue('--steps')-1;   // places.css
const press_still=matchMedia('(prefers-reduced-motion:reduce)');
for(const key of document.querySelectorAll('.keycap')){
  const picture=key.querySelector('i');
  let place=0,from=0,goal=0,since=0,moving=false;   // 0 is up, 1 is down
  function frame(now){
    // Down it gives way, then meets the stop. Up the spring pushes hardest at the start, and it settles.
    const time=press_still.matches?0:(goal?press_down:press_up)*Math.abs(goal-from), t=time?Math.min(1,Math.max(0,(now-since)/time)):1;
    place=from+(goal-from)*(goal?t**1.6:1-(1-t)**3);
    picture.style.setProperty('--step',Math.round(place*press_steps));
    moving=t<1;
    if(moving)requestAnimationFrame(frame);
  }
  new MutationObserver(()=>{
    const next=key.classList.contains('held')||key.classList.contains('down')?1:0;
    if(next===goal)return;
    // Let go halfway, and it turns around from where it is.
    goal=next;from=place;since=performance.now();
    if(!moving){moving=true;requestAnimationFrame(frame)}
  }).observe(key,{attributes:true,attributeFilter:['class']});
}
