'use strict';
// One composited track; timer rendering remains independent of navigation.
const Swipe=(()=>{
const deck=$('deck'),panes=[$('face'),$('trainer')],dots=[$('goChrono'),$('goTraining')];
const track=document.createElement('div');track.className='cardTrack';
while(deck.firstChild)track.append(deck.firstChild);deck.append(track);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const screens=[];const tell=(i,step)=>screens[i]?.[step]?.();
let page=0,moving=false,drag=null,blocked=false,position=0,goal=0,animation=0,regain;
const width=()=>deck.clientWidth||1;
const clamp=x=>Math.max(0,Math.min(1,x));
function draw(x){position=clamp(x);track.style.transform='translate3d('+(-position*100)+'%,0,0)'}
function current(){const m=new DOMMatrixReadOnly(getComputedStyle(track).transform);return clamp(-m.m41/width())}
function wake(){if(!moving){moving=true;tell(1-page,'wake')}}
function settle(next){
 clearTimeout(animation);animation=0;track.style.transition='none';draw(next);
 const old=page;page=next;moving=false;
 panes.forEach((p,i)=>{p.inert=i!==page;if(i===page)dots[i].setAttribute('aria-current','page');else dots[i].removeAttribute('aria-current')});
 if(old!==page){tell(1,'settle');tell(0,'settle')}
}
function selectPage(next,instant=false){
 next=next?1:0;const from=current();clearTimeout(animation);
 track.style.transition='none';draw(from);goal=next;
 if(instant||reduced.matches||Math.abs(from-next)<.001){settle(next);return}
 wake();void track.offsetWidth;
 track.style.transition='transform 280ms cubic-bezier(.2,.75,.25,1)';draw(next);
 animation=setTimeout(()=>settle(next),330);
}
track.addEventListener('transitionend',e=>{if(e.target===track&&e.propertyName==='transform'&&!drag&&animation)settle(goal)});
function redrawSoon(forceLayer=false){clearTimeout(regain);regain=setTimeout(()=>{if(!moving&&!$('receipt').open)LCD.relayout(forceLayer)},150)}
$('receipt').addEventListener('close',()=>redrawSoon(true));
dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));
window.addEventListener('keydown',e=>{if($('receipt').open||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectPage(e.key==='ArrowRight'?1:0)}});
deck.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 blocked=moving;const from=current();
 if(moving){clearTimeout(animation);animation=0;track.style.transition='none';draw(from)}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,from,lastX:e.clientX,lastT:performance.now(),velocity:0,active:false};
});
window.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.active){if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(dy))return;drag.active=true;blocked=true;wake();Controls.releaseAll();deck.setPointerCapture(e.pointerId)}
 const now=performance.now();if(now>drag.lastT)drag.velocity=(e.clientX-drag.lastX)/(now-drag.lastT);
 drag.lastX=e.clientX;drag.lastT=now;draw(drag.from-dx/width());
},{passive:true});
function finish(e){
 if(!drag||(e&&e.pointerId!==drag.id))return;
 const d=drag;drag=null;
 if(d.active||moving){const v=e?.type==='pointerup'&&performance.now()-d.lastT<100?d.velocity:0;selectPage(clamp(position-v*.15)>=.5?1:0)}
}
window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('blur',()=>finish());
deck.addEventListener('click',e=>{if(e.detail&&(blocked||moving)){e.preventDefault();e.stopImmediatePropagation();return}const key=e.target.closest('.small,.big');if(key&&!e.detail)Controls.flash(key)},true);
return {join(i,steps){screens[i]=steps},redrawSoon,selectPage,page:()=>page,moving:()=>moving,shows:i=>page===i||moving};
})();
