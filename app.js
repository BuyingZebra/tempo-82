'use strict';
// Opening, leaving and returning to the app, and the DEBUG key.
// Being away this long counts as closing the app.
const closeAfter=3*3600000;

// A new release takes over with a reload, but never under someone's hands: only while the app has
// not been touched since it was opened or returned to, and nothing is running.
let app_touched=false;
for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{app_touched=true},{capture:true,passive:true});
Update.waitWhile(()=>app_touched||Timer.running||Rest.running()||!!document.querySelector('dialog[open]'));

function app_comeBack(){
  app_touched=false;
  if(Stopwatch.comeBack()>=closeAfter){
    Stopwatch.clear(performance.now());
    Stopwatch.save();
    window.dispatchEvent(new Event('tempo:reopen'));
  }
  Stopwatch.refresh();
}
window.addEventListener('pagehide',()=>Stopwatch.leave());
window.addEventListener('pageshow',e=>{if(e.persisted)app_comeBack()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return Stopwatch.leave();
  LCD.relayout();
  app_comeBack();
});
Stopwatch.restore(closeAfter);
Stopwatch.refresh();

// The debug code is fetched on first use. Until then only the button exists.
$('debugButton').onclick=()=>{
  if(typeof debug!=='undefined')return debug.open();
  const code=document.createElement('script');
  code.src='debug.js';
  code.onload=()=>debug.open();
  code.onerror=()=>code.remove();
  document.body.append(code);
};

// The reference screen is not kept offline. Without a connection, stay in the app.
$('lcdLink').onclick=e=>{if(!navigator.onLine)e.preventDefault()};
