'use strict';
// The offline copy and new releases. `sw.js` keeps the files and holds the release number.
// A new release takes over with a reload, but never under someone's hands: only while the
// app has not been touched since it was opened or returned to, and nothing is running.
const Update=(()=>{
const worker=window.isSecureContext&&navigator.serviceWorker;
let waiting=false,touched=false;

const canReload=()=>waiting&&!touched&&!document.hidden&&!Timer.running&&!Rest.running()&&!document.querySelector('dialog[open]');
function apply(){
  if(!canReload())return;
  waiting=false;
  Stopwatch.save();
  location.reload();
}
// The number of the copy this page came from. While a newer one is being stored there are two.
async function showVersion(){
  const numbers=(await caches.keys()).filter(name=>name.startsWith('tempo82:')).map(name=>parseInt(name.split(':').pop()));
  if(!numbers.length)return;
  const number=Math.min(...numbers);
  $('buildVersion').textContent='V'+number;
  $('buildVersion').setAttribute('aria-label','Installed build '+number);
}
async function start(){
  try{
    let installed=!!worker.controller;
    worker.addEventListener('controllerchange',()=>{
      // The first copy ever stored is the page already on the screen.
      if(!installed){installed=true;showVersion();return}
      waiting=true;
      apply();
    });
    await showVersion();
    const registration=await worker.register('./sw.js',{scope:'./',updateViaCache:'none'});
    const check=()=>{if(navigator.onLine)registration.update().catch(()=>{})};
    check();
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)return;
      touched=false;
      apply();
      check();
    });
  }catch(error){
    console.warn('TEMPO offline mode unavailable',error);
  }
}
for(const type of ['pointerdown','keydown'])window.addEventListener(type,()=>{touched=true},{capture:true,passive:true});
if(worker)window.addEventListener('load',start,{once:true});
return {canReload};
})();
