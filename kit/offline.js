'use strict';
// The offline copy. Runs in the app's own sw.js, which names the app and lists its files, each with a
// mark of its content. A device takes a release only once all of it has arrived and every mark fits.
const Offline=(()=>{
const root=self.registration.scope;
const at=file=>new URL(file,root);
async function markOf(body){
  const sum=new Uint8Array(await crypto.subtle.digest('SHA-256',body));
  return Array.from(sum.slice(0,4),byte=>byte.toString(16).padStart(2,'0')).join('');
}
async function fetchAll(copy,files){
  const cache=await caches.open(copy);
  try{
    await Promise.all(Object.entries(files).map(async([file,mark])=>{
      const answer=await fetch(new Request(at(file),{cache:'no-cache'}));
      if(!answer.ok||await markOf(await answer.clone().arrayBuffer())!==mark)throw new Error(file);
      await cache.put(at(file),answer);
    }));
  }catch(error){await caches.delete(copy);throw error}
}
async function takeOver(copy,prefix,earlier){
  // Several apps can share one address: only this app's own old copies go.
  for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==copy||earlier&&old.startsWith(earlier))await caches.delete(old);
  await self.clients.claim();
}
async function serve(copy,file,request){
  const kept=await(await caches.open(copy)).match(at(file));
  return kept||fetch(request);
}
// `before` is for an app that kept its own offline copy before it had the kit: how the name of that copy begins.
// Its page cannot say when to take over, and decides for itself when to reload.
function start(name,files,before){
  const prefix=name+' ',copy=prefix+files['index.html'],earlier=before&&before+root;
  self.addEventListener('install',event=>event.waitUntil((async()=>{
    await fetchAll(copy,files);
    if(earlier&&(await caches.keys()).some(old=>old.startsWith(earlier)))await self.skipWaiting();
  })()));
  self.addEventListener('activate',event=>event.waitUntil(takeOver(copy,prefix,earlier)));
  self.addEventListener('message',event=>{if(event.data==='take over')self.skipWaiting()});
  self.addEventListener('fetch',event=>{
    const {url,method}=event.request;
    if(method!=='GET'||!url.startsWith(root))return;
    const file=new URL(url).pathname.slice(new URL(root).pathname.length)||'index.html';
    if(Object.hasOwn(files,file))event.respondWith(serve(copy,file,event.request));
  });
}
return {start};
})();
