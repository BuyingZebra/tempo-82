'use strict';
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const screens=[],tell=(i,s)=>screens[i]?.[s]?.();
let page=0,moving=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');

const track=$('cardTrack');
const first=track.firstElementChild;
let target=0,frame=0,timeout,started=false,last=0;
const samples=[];
$('buildVersion').textContent='V78 T';

function finish(){
  if(started)samples[0].gap=Math.max(samples[0].gap,performance.now()-last);
  clearTimeout(timeout);
  cancelAnimationFrame(frame);
  page=target;
  moving=started=false;
  panes.forEach((p,i)=>p.inert=i!==page);
  tell(0,'settle');
  tell(1,'settle');
}
first.addEventListener('transitionend',e=>{
  if(started&&e.target===first&&e.propertyName==='transform')finish();
});
function selectPage(next,instant=false){
  if(!instant&&target===next)return;
  const reversing=started;
  cancelAnimationFrame(frame);
  clearTimeout(timeout);
  target=next;
  moving=true;
  started=false;
  dots.forEach((d,i)=>i===next?d.setAttribute('aria-current','page'):d.removeAttribute('aria-current'));
  const tap=performance.now();
  tell(next,'wake');
  if(instant||reduced.matches||document.hidden){
    track.classList.add('snap');
    track.classList.toggle('training',!!next);
    void track.offsetWidth;
    track.classList.remove('snap');
    finish();
    return;
  }
  if(!reversing&&next===page){finish();return}
  const sample={to:next?'Training':'Stopwatch',wake:performance.now()-tap,delay:0,gap:0};
  function start(){
    started=true;
    last=performance.now();
    sample.delay=last-tap;
    samples.unshift(sample);
    samples.length=Math.min(samples.length,6);
    track.classList.toggle('training',!!next);
    // Observe callback spacing only. CSS controls both transforms.
    function measure(){
      const now=performance.now();
      sample.gap=Math.max(sample.gap,now-last);
      last=now;
      frame=requestAnimationFrame(measure);
    }
    frame=requestAnimationFrame(measure);
    timeout=setTimeout(finish,860);
  }
  // Allow a paint opportunity after updating the incoming LCD.
  if(reversing)start();
  else frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(start)});
}
finish();
dots.forEach((d,i)=>d.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('click',e=>{const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
function redrawSoon(forceLayer=false){setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
return {timings:()=>samples.slice(),join(i,s){screens[i]=s},selectPage,redrawSoon,page:()=>page,moving:()=>moving,shows:i=>i===page||moving};
})();
