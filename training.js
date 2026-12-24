'use strict';
// The training screen: shows the selected exercise and the rest countdown, and
// handles their keys.
const Training=(()=>{
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const inView=()=>Swipe.page()===1&&!document.hidden&&!$('receipt').open;
const notice=text=>{$('trainingNotice').textContent=text};
// The rest display shares the lap display's exact cells, marks and viewBox.
const restFace=$('restReadout');
const restClock=LCD.clock(restFace);
LCD.corner($('restCaption')).write('REST');
const titleCapacity=19;
const panel={
  day:LCD.tab($('weekday')),
  title:LCD.label($('nameWindow'),titleCapacity),
  sets:LCD.target($('setsTarget'),2),
  amount:LCD.target($('amountTarget'),2),
  weight:LCD.target($('weightTarget'),3)
};

// ---- Exercise name
// Keep whole words together. Only unusually long words need a hard break.
function wrapTitle(text){
  const lines=[];
  let line='';
  for(let word of text.trim().split(/\s+/)){
    if(line && line.length+1+word.length>titleCapacity){
      lines.push(line);
      line='';
    }
    while(word.length>titleCapacity){
      lines.push(word.slice(0,titleCapacity));
      word=word.slice(titleCapacity);
    }
    line+=(line?' ':'')+word;
  }
  return [...lines,line];
}
const nameKey=$('workoutName');
let nameStep;
function showTitle(){
  clearTimeout(nameStep);
  const title=Days.exercise().title.toUpperCase();
  const pace=title.match(/^(.+) ([0-9.-]+ MPH)$/);
  const lines=pace&&title.length>titleCapacity?pace.slice(1):wrapTitle(title);
  const overflow=lines.length>2;
  nameKey.tabIndex=overflow?0:-1;
  nameKey.setAttribute('aria-disabled',!overflow);
  nameKey.setAttribute('aria-label',title+(overflow?', advance exercise name':''));
  let offset=0;
  function draw(){
    clearTimeout(nameStep);
    panel.title.write(lines.slice(offset,offset+2));
    if(overflow&&!reduceMotion.matches&&inView())
      nameStep=setTimeout(advance,2500);
  }
  function advance(){
    offset=(offset+1)%(lines.length-1);
    draw();
  }
  nameKey.onclick=overflow?advance:null;
  draw();
}
reduceMotion.addEventListener('change',showTitle);

// ---- Rest alarm
const alarmToggle=$('alarmToggle'),alarmKey='tempo82.visualAlarm.v1';
alarmToggle.setAttribute('aria-pressed',String(Store.read(alarmKey).enabled!==false));
alarmToggle.onclick=()=>{
  const enabled=alarmToggle.getAttribute('aria-pressed')!=='true';
  alarmToggle.setAttribute('aria-pressed',String(enabled));
  Store.write(alarmKey,{enabled});
  syncAlarm();
};
// Only the bell electrode flashes. The button and its background stay lit.
let alarmBlink=null, atZero=false;
function syncAlarm(){
  alarmBlink?.cancel();
  alarmBlink=null;
  const active=atZero&&alarmToggle.getAttribute('aria-pressed')==='true';
  alarmToggle.classList.toggle('complete',active);
  if(!active||reduceMotion.matches||!inView())return;
  alarmBlink=$('alarmIcon').animate([
    {opacity:1,easing:'step-end'},{offset:.5,opacity:parseFloat(getComputedStyle(alarmToggle).getPropertyValue("--off")),easing:'step-end'},{opacity:1}
  ],{duration:1000,iterations:Infinity});
}
reduceMotion.addEventListener('change',syncAlarm);

// ---- Rest countdown
const restToggle=$('restToggle'),restKey='tempo82.rest.v1';
let wake, spokenSecond=-1, storedDeadline=null;
function showRest(){
  cancelAnimationFrame(wake);
  const wall=Date.now();
  if(Rest.finish(wall))notice('Rest complete');
  storeRest();
  const ms=Rest.left(wall),cs=Math.ceil(ms/10),counting=Rest.running();
  restClock.write(cs,counting?-1:0);
  // Spoken labels follow whole seconds while counting, as on the stopwatch.
  const second=counting?Math.ceil(cs/100):-1;
  if(second<0||second!==spokenSecond)restFace.setAttribute('aria-label','Rest '+format(cs));
  spokenSecond=second;
  if(atZero!==(ms===0)){
    atZero=ms===0;
    syncAlarm();
  }
  const action=counting?'Stop rest':'Start rest';
  if(restToggle.getAttribute('aria-label')!==action)restToggle.setAttribute('aria-label',action);
  if(counting&&Swipe.shows(1)&&!document.hidden&&!$('receipt').open)wake=requestAnimationFrame(showRest);
}
// A page reload keeps a running rest and its day. Closing the app does not.
function storeRest(){
  if(storedDeadline===Rest.deadline)return;
  storedDeadline=Rest.deadline;
  Store.writeSession(restKey,Rest.running()?{deadline:Rest.deadline,day:Days.day}:null);
}
function resumeRest(){
  const saved=Store.readSession(restKey);
  if(!Rest.canLoad(saved,Date.now())||!Days.week[saved.day])return showDay(true);
  Days.show(saved.day);
  Rest.load(saved);
  showRest();
}
function pressRest(act){
  act(Date.now());
  notice('');
  showRest();
}
// The keys set this exercise's rest time. A countdown in progress moves with it.
function adjustRest(change){
  const wall=Date.now();
  if(!Rest.canAdjust(change,wall))return;
  Rest.adjust(change,wall);
  notice('');
  Days.setRest(Rest.preset/1000);
  showRest();
}

// ---- Day and exercise
function showDay(fresh){
  const workout=Days.current(),ex=Days.exercise();
  panel.day.write(workout.day.slice(0,3));
  $('weekday').setAttribute('aria-label',workout.day);
  showTitle();
  panel.sets(ex.checkOnly?'':pad(ex.sets),'SETS');
  panel.amount(Plan.amountDigits(ex),Plan.unitLabel(ex));
  panel.weight(ex.load?String(ex.load):'','WEIGHT');
  $('nextExercise').setAttribute('aria-label','Next exercise, '+Days.following().title);
  // Another exercise leaves a running rest alone. Another day does not.
  if(fresh||!Rest.running()){
    Rest.prepare(ex.rest*1000);
    notice('');
    showRest();
  }else Rest.setPreset(ex.rest*1000);
}
function sync(){
  showRest();
  if(atZero)syncAlarm();
  showTitle();
}

// Nothing below is connected unless the days could be opened.
Days.onChange=showDay;
Days.open();
resumeRest();

$('dayMinus').onclick=()=>Days.step(-1);
$('dayPlus').onclick=()=>Days.step(1);
$('nextExercise').onclick=()=>Days.selectNext();
$('restMinus').onclick=()=>adjustRest(-15000);
$('restPlus').onclick=()=>adjustRest(15000);
restToggle.onclick=()=>pressRest(wall=>Rest.toggle(wall));
$('restReset').onclick=()=>pressRest(wall=>Rest.reset(wall));
document.addEventListener('visibilitychange',sync);
window.addEventListener('pageshow',sync);
$('receipt').addEventListener('close',()=>{if(!$('receipt').open)sync()});

// Back after hours away: today's receipt, and no timer.
window.addEventListener('tempo:reopen',()=>{
  Days.open();
  showDay(true);
});
Swipe.join(1,{wake:showRest,prepare(){if(Rest.running())showRest()},settle:sync});
return {
  pauseTitle(){clearTimeout(nameStep)}
};
})();
