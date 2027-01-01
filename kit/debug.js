'use strict';
// Shows how the screen is put together: a coloured box with a name around every part that has a
// data-debug-label, and a dotted one where a press on a button counts. The same as in the IDG calculator. It only looks, and
// never changes the layout. It lies apart from the page, and is there only while that stands still.
// The outermost part also has data-debug-outer, and its name in the other corner.
const Debug=(()=>{
const colors=['#ff1744','#00e5ff','#76ff03','#ff9100','#d500f9','#ffff00','#00b0ff','#ff4081','#00e676','#651fff','#ff6d00','#18ffff','#c6ff00','#f50057','#00bfa5','#ffab00','#7c4dff','#ff5252','#69f0ae','#ffd740'];
let overlay=null,sheet=null,timer=0,before='',drawn=false;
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
const find=()=>[...document.querySelectorAll('[data-debug-label]')].map(element=>({element,rect:element.getBoundingClientRect()}))
  .filter(({rect})=>rect.width>0&&rect.height>0&&rect.right>=0&&rect.bottom>=0&&rect.left<=innerWidth&&rect.top<=innerHeight);
// Ten times a second it looks whether anything has moved. While it does, nothing is drawn.
const pause=100;
function look(){
  const parts=find(),now=[innerWidth,innerHeight,...parts.map(({rect})=>[rect.left,rect.top,rect.width,rect.height].join())].join('|');
  if(now!==before)clear();
  else if(!drawn)draw(parts);
  before=now;
  timer=setTimeout(look,pause);
}
function clear(){
  sheet.replaceChildren();
  drawn=false;
}
function draw(parts){
  drawn=true;
  const areas=[...document.querySelectorAll('button')].filter(b=>!overlay.contains(b)).map(touchArea).filter(Boolean);
  sheet.replaceChildren(...areas,...parts.map(box));
  const taken=[];
  for(const label of sheet.querySelectorAll('.kitLabel'))settle(label,taken);
}
const isOn=()=>!!overlay;
function show(on){
  if(on===isOn())return;
  if(on){
    overlay=document.createElement('div');
    overlay.id='kitOverlay';
    sheet=document.createElement('div');
    sheet.setAttribute('aria-hidden','true');
    overlay.append(sheet);
    if(typeof Touches!=='undefined')overlay.append(copyKey());
    document.body.append(overlay);
    before='';drawn=false;
    window.addEventListener('scroll',clear,true);   // a slide begins: at once, not at the next look
    look();
  }else{
    window.removeEventListener('scroll',clear,true);
    clearTimeout(timer);
    overlay.remove();
    overlay=sheet=null;
  }
}
return {show,isOn};
})();
