'use strict';
// Opening, leaving and returning to the app, its offline copy and the DEBUG key.
// Being away this long counts as closing the app.
const closeAfter=3*3600000;
function app_comeBack(){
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

// Activate a downloaded release when the app is safe to reload.
if ('serviceWorker' in navigator && window.isSecureContext) {
  let pendingUpdate=false, reloading=false, registration;
  const hadController=!!navigator.serviceWorker.controller;
  const safe=()=>!document.hidden&&!Timer.running&&!Rest.running()&&
    !$('receipt').open&&!document.querySelector('#debugPanel[open]')&&
    $('debugButton').textContent.trim()!=='STOP';
  function applyUpdate(){
    if(!pendingUpdate||reloading||!safe())return;
    reloading=true;
    Stopwatch.save();
    location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    pendingUpdate=true;applyUpdate();
  });
  async function checkUpdate(){
    if(!registration||!navigator.onLine)return;
    try{await registration.update()}catch(error){console.warn('TEMPO update check failed',error)}
    applyUpdate();
  }
  window.addEventListener('load',async()=>{
    try{
      registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      await checkUpdate();
    }catch(error){console.warn('TEMPO offline mode unavailable',error)}
  },{once:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdate()});
  window.addEventListener('online',checkUpdate);
  window.addEventListener('pageshow',checkUpdate);
  window.addEventListener('focus',checkUpdate);
  // Only poll while an update is pending; never keep an idle rendering loop alive.
  document.addEventListener('click',()=>{if(pendingUpdate)setTimeout(applyUpdate,500)});
  document.addEventListener('close',()=>{if(pendingUpdate)setTimeout(applyUpdate,500)},true);
}
