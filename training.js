'use strict';
// The training screen: shows the selected exercise and the rest countdown, and
// handles their keys.
const Training=(()=>{
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const appVisible=()=>!document.hidden&&!$('receipt').open;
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
// A tap on it opens the log (receipt-workout.js).
const nameKey=$('workoutName');
let nameStep;
function showTitle(){
  clearTimeout(nameStep);
  const title=Days.exercise().title.toUpperCase();
  const pace=title.match(/^(.+) ([0-9.-]+ MPH)$/);
  const lines=pace&&title.length>titleCapacity?pace.slice(1):wrapTitle(title);
  const overflow=lines.length>2;
  nameKey.setAttribute('aria-label',title+', view workout log');
  let offset=0;
  function draw(){
    clearTimeout(nameStep);
    panel.title.write(lines.slice(offset,offset+2));
    if(overflow&&!reduceMotion.matches&&appVisible())
      nameStep=setTimeout(advance,2500);
  }
  function advance(){
    offset=(offset+1)%(lines.length-1);
    draw();
  }
  draw();
}
reduceMotion.addEventListener('change',showTitle);

// ---- Rest alarm: the bell on the glass blinks until the next key, and three pings sound once. A tap on the bell turns both off, and crosses it out.
const alarmToggle=$('alarmToggle'),alarmKey='tempo82.visualAlarm.v1';
alarmToggle.setAttribute('aria-pressed',String(Store.read(alarmKey).enabled!==false));
const alarmOn=()=>alarmToggle.getAttribute('aria-pressed')==='true';
alarmToggle.onclick=()=>{
  const enabled=!alarmOn();
  alarmToggle.setAttribute('aria-pressed',String(enabled));
  Store.write(alarmKey,{enabled});
  if(!enabled)Chime.quiet();
  syncAlarm();
};
// Only the bell electrode flashes. The button and its background stay lit.
let alarmBlink=null, over=false;
function syncAlarm(){
  alarmBlink?.cancel();
  alarmBlink=null;
  const active=over&&alarmOn();
  alarmToggle.classList.toggle('complete',active);
  if(!active||reduceMotion.matches||!appVisible())return;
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
  const wall=Date.now(),{deadline}=Rest;
  if(Rest.finish(wall)){
    notice('Rest complete');
    // Back in the app long after the rest was over, it is too late for a sound.
    if(alarmOn()&&wall-deadline<1500)Chime.play();else Chime.rest();
  }
  Awake.keep(Rest.running());
  storeRest();
  const ms=Rest.left(wall),cs=Math.ceil(ms/10),counting=Rest.running();
  restClock.write(cs,counting?-1:0);
  // Spoken labels follow whole seconds while counting, as on the stopwatch.
  const second=counting?Math.ceil(cs/100):-1;
  if(second<0||second!==spokenSecond)restFace.setAttribute('aria-label','Rest '+format(cs));
  spokenSecond=second;
  if(over!==Rest.over){
    over=Rest.over;
    syncAlarm();
  }
  const action=counting?'Stop rest':'Start rest';
  if(restToggle.getAttribute('aria-label')!==action)restToggle.setAttribute('aria-label',action);
  if(counting&&!document.hidden&&!$('receipt').open)wake=requestAnimationFrame(showRest);
}
// The end comes on time also while the countdown is not drawn: with the receipt open, or behind another window.
let end;
function awaitEnd(){
  clearTimeout(end);
  if(Rest.running())end=setTimeout(()=>{showRest();awaitEnd()},Rest.left(Date.now())+5);
}
// A page reload keeps a running rest and its day. Closing the app does not.
function storeRest(){
  if(storedDeadline===Rest.deadline)return;
  storedDeadline=Rest.deadline;
  awaitEnd();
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
  Chime.quiet();
  act();
  notice('');
  showRest();
}
// The keys set this exercise's rest time, for today. A countdown in progress moves with it.
function adjustRest(change){
  const wall=Date.now();
  if(!Rest.canAdjust(change,wall))return;
  Chime.quiet();
  Rest.adjust(change,wall);
  notice('');
  Days.change('rest',Rest.preset/1000);
  showRest();
}

// ---- Day and exercise
function showNumbers(){
  const ex=Days.exercise(),{exercises}=Days.current();
  panel.sets(ex.checkOnly?'':pad(ex.sets),'SETS');
  panel.amount(Plan.amountDigits(ex),Plan.unitLabel(ex));
  // No weight shows nothing, but that cannot be seen to blink.
  panel.weight(ex.load||Edit.editing('weightTarget')?String(ex.load||0):'','WEIGHT');
  for(const [id,label,sign,delta] of [['previousExercise','Previous','Decrease',-1],['nextExercise','Next','Increase',1]])
    $(id).setAttribute('aria-label',Edit.on()?sign+' '+Edit.words():label+' exercise, '+exercises[Days.beside(delta)].title);
}
Edit.onChange=showNumbers;
function showDay(fresh){
  Edit.stop();
  const workout=Days.current(),ex=Days.exercise();
  panel.day.write(workout.day.slice(0,3));
  $('weekday').setAttribute('aria-label',workout.day);
  showTitle();
  showNumbers();
  // Another exercise leaves a running rest alone. Another day does not.
  if(fresh||!Rest.running()){
    Chime.quiet();
    Rest.prepare(ex.rest*1000);
    notice('');
    showRest();
  }else Rest.setPreset(ex.rest*1000);
}
function sync(){
  showRest();
  if(over)syncAlarm();
  if(!document.hidden&&Rest.running()&&alarmOn())Chime.ready();
  showTitle();
}

// Nothing below is connected unless the days could be opened.
Days.onChange=showDay;
Days.open();
resumeRest();

// PREV and NEXT are - and + while a number blinks (edit.js).
const step=delta=>Edit.on()?Edit.press($(delta<0?'previousExercise':'nextExercise'),delta):Days.selectBeside(delta);
const keys={
  dayMinus:()=>Days.step(-1),
  dayPlus:()=>Days.step(1),
  previousExercise:()=>step(-1),
  nextExercise:()=>step(1),
  restMinus:()=>adjustRest(-15000),
  restPlus:()=>adjustRest(15000),
  restToggle:wall=>pressRest(()=>Rest.toggle(wall)),
  restReset:wall=>pressRest(()=>Rest.reset(wall))
};
// The rest counts from the moment the finger landed, by the clock on the wall.
Controls.onPress(Object.keys(keys).map($),(id,at)=>keys[id](Date.now()-Math.round(performance.now()-at)),
  Object.fromEntries(['dayMinus','dayPlus','previousExercise','nextExercise','restMinus','restPlus'].map(id=>[id,'step'])));
// Once per press: a `pointerup` comes just before the `touchend`, and an iPhone would be held up twice.
for(const type of ['touchend','click','keyup'])window.addEventListener(type,()=>{Rest.running()&&alarmOn()?Chime.ready():Chime.rest()});
document.addEventListener('visibilitychange',()=>{sync();if(document.hidden&&!Rest.running())Chime.rest()});
window.addEventListener('pageshow',sync);
// For the log of touches: what could be in the way of a press.
Touches.state(()=>[`page ${Swipe.page()+1} at ${Math.round($('deck').scrollLeft)}`,`card at ${Math.round($(Swipe.page()?'trainer':'face').getBoundingClientRect().left)}`,
  Rest.running()?'rest on':Rest.over?'rest over':'rest off',`sound ${Chime.sound?.state||'none'}`,Awake.lock&&!Awake.lock.released?'screen kept on':'',
  Timer.running?'stopwatch on':'',Edit.on()?'a number blinks':'',$('receipt').open?'receipt open':''].filter(Boolean).join(', '));
$('receipt').addEventListener('close',()=>{if(!$('receipt').open)sync()});

// Back after hours away: today's receipt, and no timer.
window.addEventListener('tempo:reopen',()=>{
  Days.open();
  showDay(true);
});
return {
  pauseTitle(){clearTimeout(nameStep)}
};
})();
