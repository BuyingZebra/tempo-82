'use strict';
// Shows how the screen is put together: a coloured box with a name around every part that has a
// data-debug-label, and a dotted one where a press on a button counts. The same as in the IDG calculator. It only looks, and
// never changes the layout. It lies apart from the page, and is there only while that stands completely still: nothing has moved
// by any amount, nothing is on its way, no finger has moved that is still down, and the app says that it is at rest.
// The outermost part also has data-debug-outer, and its name in the other corner.
const Debug=(()=>{
const colors=['#ff1744','#00e5ff','#76ff03','#ff9100','#d500f9','#ffff00','#00b0ff','#ff4081','#00e676','#651fff','#ff6d00','#18ffff','#c6ff00','#f50057','#00bfa5','#ffab00','#7c4dff','#ff5252','#69f0ae','#ffd740'];
let overlay=null,sheet=null,frame=0,before='',since=0,dragged=false;
const rests=[];                          // what the app adds: each says whether it is at rest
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
// Where a press on a button counts: from its middle outward, for as long as the browser still says that it is the one hit.
function touchArea(button){
  const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const hits=(x,y)=>button.contains(document.elementFromPoint(x,y));
  if(!r.width||!hits(x,y))return null;
  const reach=(dx,dy)=>{
    let inside=0,outside=Math.max(r.width,r.height)+80;
    while(outside-inside>.5){const d=(inside+outside)/2;hits(x+dx*d,y+dy*d)?inside=d:outside=d}
    return inside;
  };
  const left=reach(-1,0),right=reach(1,0),top=reach(0,-1),bottom=reach(0,1),area=document.createElement('div');
  area.className='kitTouch';
  area.style.cssText=`left:${x-left}px;top:${y-top}px;width:${left+right}px;height:${top+bottom}px`;
  return area;
}
// Copies the log of touches (touches.js), if the app has one.
function copyKey(){
  const key=document.createElement('button');
  key.type='button';key.id='kitCopy';key.textContent='Copy touch log';
  key.onclick=async()=>{
    let done=true;
    try{await navigator.clipboard.writeText(Touches.text())}catch{
      const field=document.createElement('textarea');
      field.value=Touches.text();field.readOnly=true;overlay.append(field);field.select();
      done=document.execCommand('copy');field.remove();
    }
    key.textContent=done?'Copied':'Could not copy';
    setTimeout(()=>{key.textContent='Copy touch log'},1500);
  };
  return key;
}
// Only what is on the screen. What just touches its edge belongs to a page beside it.
const find=()=>[...document.querySelectorAll('[data-debug-label]')].map(element=>({element,rect:element.getBoundingClientRect()}))
  .filter(({rect})=>rect.width>0&&rect.height>0&&rect.right>1&&rect.bottom>1&&rect.left<innerWidth-1&&rect.top<innerHeight-1);
// An animation that takes a part along, even if it has not got anywhere yet.
const moves=['transform','translate','scale','rotate','left','top','width','height'];
const onItsWay=parts=>document.getAnimations().some(a=>a.playState==='running'&&a.effect?.target&&
  parts.some(({element})=>a.effect.target.contains(element))&&a.effect.getKeyframes().some(k=>moves.some(m=>m in k)));
// It looks at every frame, before that is shown. What has moved is never seen with boxes around it.
const quiet=250;                         // ms without any movement before they are drawn
function look(now){
  frame=requestAnimationFrame(look);
  const parts=find(),v=window.visualViewport;
  const places=[innerWidth,innerHeight,v?.scale,v?.offsetLeft,v?.offsetTop,...parts.map(({rect})=>[rect.left,rect.top,rect.width,rect.height].join())].join('|');
  if(places!==before||dragged||onItsWay(parts)||!rests.every(rest=>rest())){before=places;clear()}
  else if(overlay.hidden&&performance.now()-since>=quiet)draw(parts);
}
function clear(){
  since=performance.now();
  if(overlay.hidden)return;
  overlay.hidden=true;
  sheet.replaceChildren();
}
function draw(parts){
  const areas=[...document.querySelectorAll('button')].filter(b=>!overlay.contains(b)).map(touchArea).filter(Boolean);
  overlay.hidden=false;
  sheet.replaceChildren(...areas,...parts.map(box));
  const taken=[];
  for(const label of sheet.querySelectorAll('.kitLabel'))settle(label,taken);
}
// A finger that moves may be about to slide the page: gone before the page follows, and until the finger is off the screen.
function drag(e){
  if(overlay.contains(e.target))return;
  dragged=true;clear();
}
function letGo(e){
  if(e.touches.length)return;
  if(dragged)clear();
  dragged=false;
}
const quietly={capture:true,passive:true},watched=[['touchmove',drag],['touchend',letGo],['touchcancel',letGo],['scroll',clear],['wheel',clear],['resize',clear]];
const isOn=()=>!!overlay;
function show(on){
  if(on===isOn())return;
  if(on){
    overlay=document.createElement('div');
    overlay.id='kitOverlay';
    overlay.hidden=true;
    sheet=document.createElement('div');
    sheet.setAttribute('aria-hidden','true');
    overlay.append(sheet);
    if(typeof Touches!=='undefined')overlay.append(copyKey());
    document.body.append(overlay);
    before='';since=0;dragged=false;
    for(const [type,act] of watched)window.addEventListener(type,act,quietly);
    frame=requestAnimationFrame(look);
  }else{
    for(const [type,act] of watched)window.removeEventListener(type,act,quietly);
    cancelAnimationFrame(frame);
    overlay.remove();
    overlay=sheet=null;
  }
}
return {show,isOn,rest(say){rests.push(say)}};   // rest: say() is true while the app is at rest
})();
