'use strict';
// The keys' own behaviour: how they move under a finger, and when a press counts.
// What a key does belongs to the part it controls.
const Controls={
  // Calls action(id, time) for each tap, with the time the finger went down.
  onTap(buttons,action){
    for(const button of buttons){
      // Capture the original press time. Commit once the gesture is known to be a tap.
      let pressedAt;
      button.addEventListener('pointerdown',e=>{
        if(!e.isPrimary||e.button!==0)return;
        const now=performance.now();
        pressedAt=e.timeStamp>0&&Math.abs(now-e.timeStamp)<1000?Math.min(now,e.timeStamp):now;
      });
      button.addEventListener('click',e=>{
        const timestamp=e.detail&&pressedAt!=null?pressedAt:performance.now();
        action(button.id,timestamp);
        pressedAt=null;
      });
    }
  },
  // Keyboard shortcuts, as {code: button id}, while canUse() allows them.
  onKeyboard(shortcuts,canUse,action){
    window.addEventListener('keydown',e=>{
      if(!canUse()||e.metaKey||e.ctrlKey||e.altKey||!shortcuts[e.code])return;
      if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
      e.preventDefault();
      if(!e.repeat){
        const b=$(shortcuts[e.code]);
        b.classList.add('down');
        action(b.id,performance.now());
        setTimeout(()=>b.classList.remove('down'),controls_shown);
      }
    });
  },
  // Shows a key pressed for a moment, for clicks without a touch.
  flash(key){
    key.classList.add('held');
    controls_lift(key,controls_shown);
  },
  releaseAll(){
    controls_held.clear();
    for(const key of document.querySelectorAll('.keycap.held,.keycap.down')){
      controls_lift(key);
      key.classList.remove('down');
    }
  }
};
// Touch browsers can defer :active during horizontal scroll recognition.
// Move the cap immediately, leaving action dispatch to the tap handlers above.
// How long a press is shown at least, in ms: the way down (style.css) and a moment there.
const controls_shown=95;
const controls_held=new Map(), controls_timers=new WeakMap();
function controls_lift(key,delay=0){
  clearTimeout(controls_timers.get(key));
  if(delay>0)controls_timers.set(key,setTimeout(()=>key.classList.remove('held'),delay));
  else key.classList.remove('held');
}
function controls_release(event){
  const hit=controls_held.get(event.pointerId);
  if(!hit)return;
  controls_held.delete(event.pointerId);
  // A tap can be shorter than the key's way down. Let it arrive.
  controls_lift(hit.key,event.type==='pointerup'?controls_shown-(performance.now()-hit.at):0);
}
$('deck').addEventListener('pointerdown',event=>{
  const key=event.target.closest('.keycap');
  if(!event.isPrimary||event.button!==0||!key)return;
  // A new primary contact supersedes a lost release from the same pointer.
  controls_release(event);
  clearTimeout(controls_timers.get(key));
  controls_held.set(event.pointerId,{key,at:performance.now()});
  key.classList.add('held');
},{passive:true});
for(const type of ['pointerup','pointercancel','lostpointercapture'])
  window.addEventListener(type,controls_release,true);
window.addEventListener('blur',()=>Controls.releaseAll());
window.addEventListener('pagehide',()=>Controls.releaseAll());
document.addEventListener('visibilitychange',()=>Controls.releaseAll());
// A completed tap also ends feedback if the browser missed pointerup.
$('deck').addEventListener('click',event=>{
  for(const [id,hit] of controls_held){
    if(hit.key.contains(event.target)){
      controls_held.delete(id);
      controls_lift(hit.key);
    }
  }
},true);
