'use strict';
// A log of the last touches, to find out what a phone does with them: where a finger landed, which button it got, and whether
// the press counted. It only listens. It stays on the phone, and holds no content of the app. The debug view has a button to copy it.
const Touches=(()=>{
const most=1100,place='kit.touches:'+location.pathname;   // lines: about 200 touches. All apps of one site share their storage.
let lines=[],states=[],shown='',mine=false;
try{lines=JSON.parse(localStorage.getItem(place))||[]}catch{}
const nameOf=e=>e?.closest?.('button,a')?.id||e?.id||e?.tagName?.toLowerCase()||'nothing';
const clock=()=>new Date().toTimeString().slice(0,8)+'.'+String(Date.now()%1000).padStart(3,'0');
function write(text){
  lines.push(clock()+' '+text);
  if(lines.length>most)lines.splice(0,lines.length-most);
}
// What the page and the app are like, when that has changed.
function state(){
  const v=visualViewport,round=n=>Math.round(n*100)/100;
  const now=[`window ${innerWidth}x${innerHeight}`,`scrolled ${round(scrollX)},${round(scrollY)}`,
    v?`zoom ${round(v.scale)} at ${round(v.offsetLeft)},${round(v.offsetTop)}`:'',document.hidden?'hidden':'',
    ...states.map(say=>{try{return say()}catch{return '?'}})].filter(Boolean).join(', ');
  if(now!==shown)write('= '+(shown=now));
}
// The button that is seen at a point, by its own box, whatever the browser says was hit.
function seenAt(x,y){
  for(const button of document.querySelectorAll('button')){
    const r=button.getBoundingClientRect();
    if(r.width&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)return button.id;
  }
  return 'none';
}
const isMine=e=>!!e.target?.closest?.('#debug,#kitOverlay');
const late=e=>{const ms=Math.round(performance.now()-e.timeStamp);return ms>30||ms<0?` ${ms} ms late`:''};
function onPointer(e){
  if(isMine(e))return;
  const at=`#${e.pointerId} ${Math.round(e.clientX)},${Math.round(e.clientY)}`;
  if(e.type==='pointerdown'){
    state();
    write(`down ${at} on ${nameOf(e.target)}, seen ${seenAt(e.clientX,e.clientY)}${late(e)}`);
  }else write(`${e.type==='click'?'click':e.type.slice(7)} ${at} on ${nameOf(e.target)}${late(e)}`);
}
// The older way in which a phone reports the same finger. If only one of the two comes, that is the fault.
function onTouch(e){
  if(isMine(e))return;
  const t=e.changedTouches[0];
  write(`${e.type} ${Math.round(t.clientX)},${Math.round(t.clientY)} on ${nameOf(e.target)}, ${e.touches.length} on the screen${late(e)}`);
}
const quietly={capture:true,passive:true};
for(const type of ['pointerdown','pointerup','pointercancel','click'])window.addEventListener(type,onPointer,quietly);
for(const type of ['touchstart','touchend','touchcancel'])window.addEventListener(type,onTouch,quietly);
function keep(){try{localStorage.setItem(place,JSON.stringify(lines))}catch{}}
document.addEventListener('visibilitychange',()=>{write(document.hidden?'left':'back');if(document.hidden)keep()});
window.addEventListener('pagehide',keep);
write('opened '+new Date().toDateString());
return {
  note:write,                         // the app adds what it did
  state(say){states.push(say)},       // and what it is like: say() gives a few words
  text(){state();return (document.getElementById('version')?.textContent||'')+'\n'+navigator.userAgent+'\n'+lines.join('\n')}
};
})();
