'use strict';
// Shows how the screen is put together: a coloured box with a name around every part that has a
// data-debug-label. The same as in the IDG calculator. It only looks, and never changes the layout.
// The outermost part also has data-debug-outer, and its name in the other corner.
const Debug=(()=>{
const colors=['#ff1744','#00e5ff','#76ff03','#ff9100','#d500f9','#ffff00','#00b0ff','#ff4081','#00e676','#651fff','#ff6d00','#18ffff','#c6ff00','#f50057','#00bfa5','#ffab00','#7c4dff','#ff5252','#69f0ae','#ffd740'];
let overlay=null,frame=0,drawn='';
function box({element,rect},index){
  const box=document.createElement('div'),label=document.createElement('span');
  box.className='kitBox';
  box.style.cssText=`left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  box.style.setProperty('--color',colors[index%colors.length]);
  label.className='kitLabel';
  label.classList.toggle('outer','debugOuter' in element.dataset);
  label.textContent=element.dataset.debugLabel;
  box.append(label);
  return box;
}
// A name stands on top of its box, or just inside if there it would be off the screen. Then it slides
// on along its own line until it is in sight and clear of the names before it.
function settle(label,taken){
  const isOut=({left,top,right,bottom})=>left<0||top<0||right>innerWidth||bottom>innerHeight;
  if(!label.classList.contains('outer'))label.classList.toggle('inside',isOut(label.getBoundingClientRect()));
  const {left,top,width,height}=label.getBoundingClientRect(),turned=height>width;
  let x=Math.max(0,Math.min(left,innerWidth-width)),y=Math.max(0,Math.min(top,innerHeight-height)),other;
  while(other=taken.find(o=>x<o.x+o.width&&x+width>o.x&&y<o.y+o.height&&y+height>o.y)){
    if(turned)y=other.y+other.height+2;else x=other.x+other.width+2;
  }
  label.style.translate=`${x-left}px ${y-top}px`;
  taken.push({x,y,width,height});
}
// It follows everything that moves, but draws anew only when something did.
function draw(){
  frame=requestAnimationFrame(draw);
  const parts=[...document.querySelectorAll('[data-debug-label]')].map(element=>({element,rect:element.getBoundingClientRect()}))
    .filter(({rect})=>rect.width>0&&rect.height>0&&rect.right>=0&&rect.bottom>=0&&rect.left<=innerWidth&&rect.top<=innerHeight);
  const now=[innerWidth,innerHeight,...parts.map(({rect})=>[rect.left,rect.top,rect.width,rect.height].join())].join('|');
  if(now===drawn)return;
  drawn=now;
  overlay.replaceChildren(...parts.map(box));
  const taken=[];
  for(const label of overlay.querySelectorAll('.kitLabel'))settle(label,taken);
}
const isOn=()=>!!frame;
function show(on){
  if(on===isOn())return;
  if(on){
    overlay=document.createElement('div');
    overlay.id='kitOverlay';
    overlay.setAttribute('aria-hidden','true');
    document.body.append(overlay);
    draw();
  }else{
    cancelAnimationFrame(frame);
    overlay.remove();
    frame=0;drawn='';
  }
}
return {show,isOn};
})();
