'use strict';
// Changing today's numbers, as on a watch of 1982: hold SETS, REPS or WEIGHT until it blinks. PREV and NEXT are then - and +.
// A tap on a number ends it, and so does doing nothing for a while, so that the keys never stay - and + by accident.
const edit_steps={S:5,M:5,MIN:1};   // by unit. Repetitions go by 1
const Edit=(()=>{
const hold=500, slip=12;           // ms, and px that a finger may move meanwhile: further is a swipe
const idle=5000;                   // ms without a touch
const repeat=450, every=110;       // ms: a key that is held goes on
const still=matchMedia('(prefers-reduced-motion: reduce)');
// Which value, and by how much one press changes it. Amounts go by their unit.
const numbers={
  setsTarget:{field:'sets',step:()=>1,least:()=>1,most:99},
  amountTarget:{field:'amount',step:ex=>edit_steps[ex.unit]||1,least(ex){return this.step(ex)},most:995},
  weightTarget:{field:'load',step:()=>5,least:()=>0,most:995}
};
let node=null, blink=null, ending, going, touch=null;
const number=()=>numbers[node.id];
const canEdit=()=>!Days.exercise().checkOnly;

function begin(next){
  if(!canEdit())return;
  stop();
  node=next;
  node.classList.add('editing');
  Touches.note(`~ ${node.id} blinks`);
  api.onChange();
  flash();
  wait();
}
function stop(){
  clearTimeout(ending);clearTimeout(going);
  if(!node)return;
  blink?.cancel();
  blink=null;
  node.classList.remove('editing');
  node=null;
  Touches.note('~ blinking over');
  api.onChange();
}
function wait(){
  clearTimeout(ending);
  ending=setTimeout(()=>touch?wait():stop(),idle);
}
// Starts lit, so that a new value is seen at once.
function flash(){
  blink?.cancel();
  blink=still.matches?null:node.firstElementChild.animate([{opacity:1,easing:'step-end'},{offset:.5,opacity:0,easing:'step-end'},{opacity:1}],
    {duration:1000,iterations:Infinity});
}
// One step down or up. Returns whether there is more to do.
function change(delta){
  const ex=Days.exercise(),{field,most}=number(),step=number().step(ex);
  const now=field==='amount'?Plan.amount(ex):ex[field]||0,next=now+delta*step;
  wait();
  flash();
  if(delta<0?next<number().least(ex):next>most)return false;
  const saved=Days.change(field,next);
  api.onChange();
  return saved;
}

for(const id of Object.keys(numbers)){
  const button=$(id);
  button.addEventListener('pointerdown',e=>{
    if(e.button!==0||touch)return;
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,began:false,timer:setTimeout(()=>{
      if(!touch||touch.id!==e.pointerId)return;
      touch.began=true;
      begin(button);
    },hold)};
  });
  // The keyboard, or a screen reader.
  button.addEventListener('click',e=>{if(!e.detail)node===button?stop():begin(button)});
  button.addEventListener('contextmenu',e=>e.preventDefault());
}
window.addEventListener('pointermove',e=>{
  if(touch?.id===e.pointerId&&!touch.began&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>slip)drop();
},{passive:true});
window.addEventListener('pointercancel',e=>{if(touch?.id===e.pointerId)drop()});
window.addEventListener('pointerup',e=>{
  if(touch?.id!==e.pointerId)return;
  const {began}=touch;
  drop();
  // The finger that started it is no tap.
  if(node)began?wait():stop();
});
function drop(){clearTimeout(touch?.timer);touch=null}
// Anything else than editing ends it.
$('deck').addEventListener('scroll',()=>{if(!Swipe.page()){drop();stop()}},{passive:true});
for(const type of ['pagehide','blur'])window.addEventListener(type,()=>{drop();stop()});
document.addEventListener('visibilitychange',()=>{drop();stop()});

const api={
  onChange(){},       // a number was changed, or began or ended blinking
  stop,
  on(){return !!node},
  editing(id){return node?.id===id},
  // What a key does now, in words: 'load by 5'.
  words(){return number().field.replace('load','weight')+' by '+number().step(Days.exercise())},
  // PREV and NEXT. Held, they go on by themselves.
  press(key,delta){
    clearTimeout(going);
    if(!change(delta))return;
    const more=()=>{if(node&&key.classList.contains('held')&&change(delta))going=setTimeout(more,every)};
    going=setTimeout(more,repeat);
  }
};
return api;
})();
