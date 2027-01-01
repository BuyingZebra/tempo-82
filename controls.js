'use strict';
// The keys' own behaviour: how they move under a finger, and when a press counts. Both are at once.
// What a key does belongs to the part it controls.
const Controls={
  // Calls action(id, time) the moment a finger lands on a key, with that time. Not when it lets go: a tired hand holds on,
  // slides off or rests its palm on the screen, and then the browser makes no click of it, or a late one.
  // kinds says which keys differ, as {id: kind}. `step` goes one further with every press and may be tapped fast.
  // `release` cannot be undone, so it acts when the finger lets go, and only if that is still on the key.
  onPress(buttons,action,kinds={}){
    const act=(id,at)=>{
      const began=performance.now();
      action(id,at);
      Touches.note(`-> ${id} counted${controls_took(began)}`);
    };
    for(const button of buttons){
      const fingers=new Set(), kind=kinds[button.id], [bounce,rebound]=controls_again[kind==='step'?'step':'other'];
      let pressed=-Infinity, released=-Infinity;
      button.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        const at=controls_when(e);
        fingers.add(e.pointerId);
        // A shaking finger that hits twice means it once.
        if(at-pressed<bounce||at-released<rebound){
          Touches.note(`-- ${button.id} left out: ${Math.round(at-pressed)} ms after the last press, ${Math.round(at-released)} ms after letting go`);
          return;
        }
        pressed=at;
        if(kind!=='release')act(button.id,at);
      });
      for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
        if(!fingers.delete(e.pointerId))return;
        // When the finger let go, not when a busy phone says so: a quick next press would be taken for a shaking finger.
        released=controls_when(e);
        if(kind==='release'&&type==='pointerup'&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))act(button.id,released);
      },true);
      // Clicks without a finger: the keyboard, or a screen reader. The click after a press has been dealt with.
      button.addEventListener('click',e=>{
        if(!e.detail||!fingers.size&&performance.now()-released>700)act(button.id,performance.now());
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
// Move the cap immediately.
// How long a press is shown at least, in ms: the way down (press.js) and a moment there.
const controls_shown=95;
// A second hit on a key counts only this long after the last one, and after letting go, in ms.
const controls_again={step:[90,20],other:[200,50]};
const controls_took=began=>{const ms=Math.round(performance.now()-began);return ms>20?`, and took ${ms} ms`:''};
const controls_when=e=>{const now=performance.now();return e.timeStamp>0&&Math.abs(now-e.timeStamp)<1000?Math.min(now,e.timeStamp):now};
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
  // Another finger may still be on it.
  for(const other of controls_held.values())if(other.key===hit.key)return;
  // A tap can be shorter than the key's way down. Let it arrive.
  controls_lift(hit.key,event.type==='pointerup'?controls_shown-(performance.now()-hit.at):0);
}
$('deck').addEventListener('pointerdown',event=>{
  const key=event.target.closest('.keycap');
  if(event.button!==0||!key)return;
  // A new contact supersedes a lost release from the same pointer.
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
