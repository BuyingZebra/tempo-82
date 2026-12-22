'use strict';
(()=>{
// Example routines, indexed by local weekday. Each exercise has its own rest in seconds.
// Lists and their completion meters derive their size from the data.
const routines=[
  ['SUNDAY','MOBILITY',[
    ['Hip Circles','2 × 8/SIDE',30],['Wall Slides','2 × 10',30],
    ['Bird Dog','3 × 8/SIDE',45],['Calf Stretch','2 × 30 S/SIDE',30]
  ]],
  ['MONDAY','FULL BODY STRENGTH',[
    ['Back Squat','3 × 8 · 95 LB',120],['Bench Press','3 × 8 · 75 LB',120],
    ['Single-Arm Row','3 × 10/SIDE · 20 LB',90],['Single-Leg RDL','3 × 8/SIDE · 15 LB',90],
    ['Suitcase Carry','3 × 30 M/SIDE · 25 LB',60],['Pallof Press','3 × 10/SIDE · 15 LB',60]
  ]],
  ['TUESDAY','RUN INTERVALS',[
    ['Warm-Up Walk','5 MIN',30],['Easy Jog','5 MIN',60],['Run Intervals','6 × 1 MIN',90],
    ['Cool-Down Walk','5 MIN',30],['Calf Stretch','2 × 30 S/SIDE',30]
  ]],
  ['WEDNESDAY','UPPER BODY',[
    ['Push-Ups','3 × 10',60],['Lat Pulldown','3 × 8',90],['Shoulder Press','3 × 8',90],
    ['Seated Row','3 × 10',90],['Face Pull','3 × 12',60],['Biceps Curl','3 × 10',60],
    ['Triceps Press','3 × 10',60],['Dead Hang','2 × 30 S',60]
  ]],
  ['THURSDAY','WALK AND STRETCH',[
    ['Easy Walk','10 MIN',30],['Brisk Walk','20 MIN',60],['Hip Flexor Stretch','2 × 30 S/SIDE',30]
  ]],
  ['FRIDAY','LOWER BODY',[
    ['Goblet Squat','4 × 8',90],['Hip Thrust','3 × 10',90],['Step-Up','3 × 8/SIDE',60],
    ['Hamstring Curl','3 × 10',60],['Calf Raise','3 × 12',45],['Side Plank','3 × 30 S/SIDE',45],
    ['Farmer Carry','3 × 30 M',90]
  ]],
  ['SATURDAY','CIRCUIT',[
    ['Jump Rope','3 × 45 S',30],['Air Squat','3 × 12',30],['Push-Ups','3 × 10',30],
    ['Reverse Lunge','3 × 8/SIDE',30],['Mountain Climbers','3 × 30 S',30],['Glute Bridge','3 × 12',30],
    ['Bear Crawl','3 × 10 M',30],['Dead Bug','3 × 8/SIDE',30],['Plank','3 × 30 S',30],
    ['Easy Walk','5 MIN',60]
  ]]
];
const list=$('exerciseList');
const storageKey='tempo82.training.v1';
let stored={};
try{stored=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
const week=routines.map(([day,name,items])=>{
  const old=stored[day]||{};
  const exercises=items.map(([title,dose,rest])=>({title,dose,rest,done:old.done?.includes?.(title)===true}));
  const selected=Math.max(0,exercises.findIndex(ex=>ex.title===old.selected));
  return {day,name,exercises,selected,scroll:0};
});
let day=new Date().getDay();
const current=()=>week[day];
const active=()=>current().exercises[current().selected];
function save(){
  const snapshot={};
  for(const workout of week)snapshot[workout.day]={
    selected:workout.exercises[workout.selected]?.title,
    done:workout.exercises.filter(ex=>ex.done).map(ex=>ex.title)
  };
  try{localStorage.setItem(storageKey,JSON.stringify(snapshot))}catch{}
}

// The rest display uses the stopwatch's segmented digit cells and matrix labels.
const restFace=$('restReadout');
const digits=svg('g',restFace,{transform:'translate(20 0) skewX(-6)'});
const cells=[0,96,232,328].map(x=>digitCell(digits,x,86,180));
for(const cy of [57,126])svg('circle',digits,{cx:207,cy,r:12});
const panel={
  day:matrixLabel($('weekday'),31),
  title:matrixLabel($('workoutName'),54),
  caption:matrixLabel($('restCaption'),30),
  completion:matrixLabel($('completed'),34),
  bar:secondScale($('progress'))
};
for(const id of ['workoutName','completed'])$(id).querySelector('svg').setAttribute('preserveAspectRatio','none');
function updateProgress(){
  const items=current().exercises;
  const count=items.filter(ex=>ex.done).length;
  panel.completion.write(pad(count)+'/'+pad(items.length)+' DONE');
  panel.bar.write(items.length?Math.round(count*panel.bar.ticks.length/items.length):0);
}

let remaining=0, deadline=0, wake, configured=0;
const timeLeft=()=>deadline?Math.max(0,deadline-Date.now()):remaining;
function showRest(){
  clearTimeout(wake);
  const ms=timeLeft();
  if(deadline&&!ms){
    deadline=remaining=0;
    $('trainingNotice').textContent='Rest complete';
  }
  const seconds=Math.ceil(ms/1000);
  const mm=pad(Math.floor(seconds/60)),ss=pad(seconds%60);
  [...mm+ss].forEach((digit,i)=>cells[i].show(digit));
  restFace.setAttribute('aria-label','Rest '+mm+':'+ss);
  panel.caption.write(ms===0?'DONE':'REST');
  $('restToggle').setAttribute('aria-label',deadline?'Stop rest':'Start rest');
  if(deadline)wake=setTimeout(showRest,ms%1000+5);
}
function loadRest(){
  deadline=0;
  configured=(active()?.rest??60)*1000;
  remaining=configured;
  $('trainingNotice').textContent='';
  showRest();
}
function toggleRest(){
  if(deadline){
    remaining=timeLeft();deadline=0;
  }else{
    if(!remaining)remaining=configured;
    deadline=Date.now()+remaining;
    $('trainingNotice').textContent='';
  }
  showRest();
}
function adjustRest(delta){
  const left=timeLeft();
  // Never increase a nearly finished countdown with the minus key.
  if(delta<0 && left<=15000)return;
  const next=Math.max(15000,Math.min(5999000,left+delta*1000));
  $('trainingNotice').textContent='';
  if(deadline)deadline=Date.now()+next;
  else{
    if(remaining===configured||!remaining)configured=next;
    remaining=next;
  }
  showRest();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)showRest()});
window.addEventListener('pageshow',showRest);

function element(type,cls,text){
  const el=document.createElement(type);
  el.className=cls;
  if(text!=null)el.textContent=text;
  return el;
}
function displayDay(){
  const workout=current();
  panel.day.write(workout.day);
  panel.title.write(workout.name);
  list.replaceChildren();
  workout.exercises.forEach((ex,i)=>{
    const row=element('div','exercise');
    const pick=element('button','pick');
    pick.setAttribute('aria-pressed',String(i===workout.selected));
    const info=element('span','details');
    info.append(element('span','name',ex.title),element('span','dose',ex.dose+' · '+ex.rest+' S REST'));
    pick.append(element('span','num',pad(i+1)),info);
    const check=element('button','check');
    check.setAttribute('role','checkbox');
    check.setAttribute('aria-label',ex.title+' complete');
    check.setAttribute('aria-checked',String(ex.done));
    pick.addEventListener('click',()=>{
      if(workout.selected===i)return;
      list.querySelector('.pick[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      workout.selected=i;
      pick.setAttribute('aria-pressed','true');
      loadRest();
      save();
    });
    check.addEventListener('click',()=>{
      ex.done=!ex.done;
      check.setAttribute('aria-checked',String(ex.done));
      updateProgress();
      save();
    });
    row.append(pick,check);
    list.append(row);
  });
  list.scrollTop=workout.scroll;
  updateProgress();
  loadRest();
}
function changeDay(delta){
  current().scroll=list.scrollTop;
  day=(day+delta+week.length)%week.length;
  displayDay();
}
$('dayMinus').onclick=()=>changeDay(-1);
$('dayPlus').onclick=()=>changeDay(1);
$('restMinus').onclick=()=>adjustRest(-15);
$('restPlus').onclick=()=>adjustRest(15);
$('restToggle').onclick=toggleRest;
$('restReset').onclick=loadRest;
displayDay();

// The deck slides horizontally. Leave native vertical list scrolling to the browser.
const deck=$('deck');
const panes=[$('chronoPage'),$('trainingPage')];
const dots=[$('goChrono'),$('goTraining')];
function position(offset=0){
  deck.style.transform='translate3d(calc('+(-100*page)+'% + '+offset+'px),0,0)';
}
function selectPage(next){
  const old=page;
  page=Math.max(0,Math.min(1,next));
  deck.classList.remove('dragging');
  position();
  if(old===page)return;
  panes[old].inert=true;
  panes[page].inert=false;
  dots[old].removeAttribute('aria-current');
  dots[page].setAttribute('aria-current','page');
  if(page===1){cancelAnimationFrame(frame);showRest()}
  else refresh();
}
dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));
// Track touch events separately. Safari can cancel a pointer sequence as soon
// as it considers a pan. Only prevent a native gesture after horizontal intent.
let drag=null, suppressUntil=0;
function begin(id,x,y){
  suppressUntil=0;
  // The header and card viewport share a scaled, stationary housing.
  // Convert screen-space movement into the deck's local units.
  const width=deck.getBoundingClientRect().width;
  drag={id,x,y,start:performance.now(),axis:null,width,units:deck.clientWidth/width};
}
function move(id,x,y){
  if(!drag||drag.id!==id)return false;
  const dx=x-drag.x,dy=y-drag.y;
  const ax=Math.abs(dx),ay=Math.abs(dy);
  if(!drag.axis){
    if(Math.max(ax,ay)<10)return false;
    if(ay>ax*1.45&&ay>=14)drag.axis='y';
    else if(ax>ay*1.08)drag.axis='x';
    else return false; // Wait for a clearer direction.
  }
  if(drag.axis!=='x')return false;
  deck.classList.add('dragging');
  const outside=page===0?dx>0:dx<0;
  const travel=Math.min(drag.width,Math.abs(dx))*Math.sign(dx);
  position(travel*drag.units*(outside ? .12 : 1));
  return true;
}
function finish(id,x,y,canceled=false){
  if(!drag||drag.id!==id)return;
  const dx=x-drag.x,dy=y-drag.y;
  const distance=Math.abs(dx),elapsed=performance.now()-drag.start;
  const threshold=Math.max(30,Math.min(56,drag.width*.085));
  const flick=distance>=22&&elapsed<=230;
  const swipe=!canceled&&drag.axis!=='y'&&distance>Math.abs(dy)*1.04&&
    (distance>=threshold||flick);
  if(canceled||drag.axis||Math.max(distance,Math.abs(dy))>=12)
    suppressUntil=performance.now()+480;
  drag=null;
  selectPage(swipe?page-Math.sign(dx):page);
}
function cancelGesture(){
  if(drag)finish(drag.id,drag.x,drag.y,true);
}
const touchEvents='ontouchstart' in window;
if(touchEvents){
  stage.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){cancelGesture();return}
    const t=e.touches[0];
    begin(t.identifier,t.clientX,t.clientY);
  },{passive:true});
  stage.addEventListener('touchmove',e=>{
    if(e.touches.length!==1){cancelGesture();return}
    const t=e.touches[0];
    if(move(t.identifier,t.clientX,t.clientY)&&e.cancelable)e.preventDefault();
  },{passive:false});
  stage.addEventListener('touchend',e=>{
    for(const t of e.changedTouches)finish(t.identifier,t.clientX,t.clientY);
  },{passive:true});
  stage.addEventListener('touchcancel',cancelGesture,{passive:true});
}
function usePointer(e){return e.isPrimary&&(!touchEvents||e.pointerType!=='touch')}
stage.addEventListener('pointerdown',e=>{
  if(usePointer(e)&&e.button===0)begin(e.pointerId,e.clientX,e.clientY);
});
window.addEventListener('pointermove',e=>{
  if(usePointer(e)&&move(e.pointerId,e.clientX,e.clientY)&&e.buttons&&
    !stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
});
window.addEventListener('pointerup',e=>{
  if(usePointer(e))finish(e.pointerId,e.clientX,e.clientY);
});
window.addEventListener('pointercancel',e=>{
  if(usePointer(e))finish(e.pointerId,e.clientX,e.clientY,true);
});
window.addEventListener('blur',cancelGesture);
window.addEventListener('pagehide',cancelGesture);
stage.addEventListener('click',event=>{
  if(event.detail&&performance.now()<suppressUntil){
    event.preventDefault();
    event.stopImmediatePropagation();
  }
},true);
window.addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();
    selectPage(event.key==='ArrowRight'?1:0);
  }
});
})();
