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

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', {
        scope: './', updateViaCache: 'none'
      });
      // Check again when a long-lived Home Screen window returns to the foreground.
      // Never reload in the middle of a workout.
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(() => {});
      });
    } catch (error) {
      console.warn('TEMPO offline mode unavailable', error);
    }
  }, { once: true });
}
