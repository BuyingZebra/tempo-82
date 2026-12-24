'use strict';
(()=>{
// Swiping is set up before anything reads saved data, so it always works.
// The training screen joins in once it has started.
let trainer=null;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
// The scroll position is the only source of truth, including interrupted
// smooth scrolls. Touch and trackpad motion belong entirely to the browser.
const deck=$('deck');
const panes=[$('face'),$('trainer')];
const dots=[$('goChrono'),$('goTraining')];
const extent=()=>deck.scrollWidth-deck.clientWidth;
let mouse=null,blocked=false,settled=0,regain;
function redrawClocks(){
  if(!cardsMoving&&!slip.dialog.open)clocks.forEach(clock=>clock.layout());
}

function followScroll(){
  const width=extent();
  if(!width)return;
  const x=deck.scrollLeft;
  const next=x>=width/2?1:0;
  // Allow for subpixel rounding at the two snap points.
  const between=x>1&&x<width-1;
  if(between&&!cardsMoving){
    cardsMoving=true;
    // Wake the other clock as soon as its card starts to appear.
    if(page===0)trainer?.showRest();
    else if(!frame)repaint();
  }
  if(next!==page){
    panes[page].inert=true;
    dots[page].removeAttribute('aria-current');
    page=next;
    panes[page].inert=false;
    dots[page].setAttribute('aria-current','page');
  }
  if(between)return;
  cardsMoving=false;
  if(!mouse?.dragging)deck.classList.remove('dragging');
  if(settled===page)return;
  settled=page;
  // A clock that was off screen may still share the glass's layer, so its ticks
  // would repaint the glass. Drawn afresh once in view, it has its own again.
  clearTimeout(regain);
  regain=setTimeout(redrawClocks,150);
  // Reset the scrolling exercise title only once the outgoing card is hidden.
  trainer?.syncPanel();
  if(page===0)refresh();
}
deck.addEventListener('scroll',followScroll,{passive:true});
window.addEventListener('pageshow',followScroll);

function selectPage(next){
  deck.scrollTo({left:next*extent(),behavior:reduceMotion.matches?'instant':'smooth'});
  // Also handle an instant jump or a drag that already reached its endpoint.
  followScroll();
}
dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));
window.addEventListener('keydown',event=>{
  if(slip.dialog.open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();
    selectPage(event.key==='ArrowRight'?1:0);
  }
});

// Mouse dragging needs explicit support. Temporarily free the native snap
// points while the mouse is held, then scroll to the nearest page.
deck.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  blocked=cardsMoving;
  // Prepare an offscreen running clock before the first native scroll frame.
  if(!cardsMoving){
    if(page===0)trainer?.prepare();
    if(page===1&&Timer.running)paint();
  }
  if(e.pointerType==='mouse'){
    mouse={id:e.pointerId,x:e.clientX,y:e.clientY,origin:deck.scrollLeft,dragging:false};
  }
});
window.addEventListener('pointermove',e=>{
  if(!mouse||e.pointerId!==mouse.id||!e.buttons)return;
  const dx=e.clientX-mouse.x;
  if(!mouse.dragging){
    if(Math.abs(dx)<8||Math.abs(dx)<=Math.abs(e.clientY-mouse.y))return;
    blocked=mouse.dragging=true;
    deck.setPointerCapture(e.pointerId);
    deck.classList.add('dragging');
  }
  deck.scrollLeft=mouse.origin-dx;
});
function finishMouse(e){
  if(!mouse||e&&e.pointerId!==mouse.id)return;
  const drag=mouse;
  mouse=null;
  if(!drag.dragging)return;
  if(e?.type==='pointerup')deck.scrollLeft=drag.origin+drag.x-e.clientX;
  selectPage(deck.scrollLeft>=extent()/2?1:0);
}
window.addEventListener('pointerup',finishMouse);
window.addEventListener('pointercancel',e=>{
  if(e.isPrimary)blocked=true;
  finishMouse(e);
});
window.addEventListener('blur',()=>finishMouse());

// Suppress clicks after a swipe. Pointer feedback already ran on contact.
deck.addEventListener('click',event=>{
  if(event.detail&&(blocked||cardsMoving)){
    event.preventDefault();
    event.stopImmediatePropagation();
    return;
  }
  const key=event.target.closest('.small,.big');
  if(!key||event.detail)return;
  key.classList.add('held');
  lift(key,40);
},true);

// Planned targets and performed sets are independent. Keep a dated snapshot
// once training starts, so future edits never rewrite a session in progress.
const {paper,el,group,txt,pair,rule,button,cmd,close,begin:printSlip,message,dateLabel}=slip;
const storageFull='Storage full. Changes are temporary.';
// Damaged text is copied before anything may replace it. If there is no room for
// the copy, the original is locked instead.
const locked=new Set();
function rescue(key){
  const copy='tempo82.damaged.'+key.replace('tempo82.','');
  try{
    const text=localStorage.getItem(key);
    if(localStorage.getItem(copy)!==text)localStorage.setItem(copy,text);
    locked.delete(key);
  }catch{locked.add(key)}
}
const isRecord=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
function read(key){
  let text=null;
  try{text=localStorage.getItem(key)}catch{}
  if(text===null)return {};
  try{
    const value=JSON.parse(text);
    if(isRecord(value))return value;
  }catch{}
  rescue(key);
  return {};
}
function write(key,value){
  try{
    if(locked.has(key))throw new Error('Damaged original not copied yet');
    localStorage.setItem(key,JSON.stringify(value));
    return true;
  }catch{
    if(slip.dialog.open)message(storageFull);
    else alert('Unable to save on this device. Changes are temporary.');
    return false;
  }
}
// The usable exercises of a saved list, or nothing when there are none.
const isExercise=t=>isRecord(t)&&typeof t.title==='string'&&!!t.title.trim()&&
  Number.isInteger(t.sets)&&t.sets>0&&t.sets<100&&[t.amount,t.rest,t.load??0].every(Number.isFinite)&&
  typeof (t.unit??'')==='string'&&typeof (t.display??'')==='string';
const isSet=s=>s===null||isRecord(s)&&Number.isFinite(s.amount)&&Number.isFinite(s.load);
function usable(list,key){
  if(list===undefined)return;
  const rows=Array.isArray(list)?list.filter(isExercise):[];
  let damaged=!rows.length||rows.length!==list.length;
  for(const row of rows){
    if(row.actual==null||Array.isArray(row.actual)&&row.actual.every(isSet))continue;
    delete row.actual;
    damaged=true;
  }
  if(damaged)rescue(key);
  return rows.length?rows:undefined;
}
const position=(selected,list)=>Number.isInteger(selected)&&selected>=0&&selected<list.length?selected:0;
const readReceipt=key=>{
  const saved=read(key);
  return {exercises:usable(saved.exercises,key),selected:saved.selected};
};
function readPlans(){
  const saved=read(planKey);
  return Object.fromEntries(dayNames.map(day=>[day,usable(saved[day],planKey)]).filter(([,plan])=>plan));
}
function target([title,dose,rest,display]){
  const [,sets='1',amount,unit='',side='',load='0']=dose.match(/^(?:(\d+) × )?(\d+)(?: (MIN|M|S))?(\/SIDE)?(?: · (\d+) LB)?$/);
  return {title,sets:+sets,amount:+amount,unit,side,load:+load,rest,display};
}
const strength={
  MONDAY:['FULL BODY STRENGTH',[
    ['Back Squat','4 × 5 · 140 LB',150],['Bench Press','4 × 5 · 135 LB',150],
    ['Single-Arm DB Row','3 × 10/SIDE · 40 LB',90],['Kickstand RDL','3 × 8/SIDE · 25 LB',90],
    ['Suitcase Carry','3 × 30 M/SIDE · 55 LB',90],['Pallof Press','3 × 10/SIDE · 30 LB',60]
  ]],
  WEDNESDAY:['HYPERTROPHY + POWER',[
    ['Box or Broad Jump','3 × 3',90],['Rear-Foot Elevated Split Squat','3 × 8/SIDE · 25 LB',90],
    ['Leg Press','3 × 10 · 200 LB',90],['Incline DB Press','3 × 10 · 40 LB',90],
    ['Chest-Supported Row','3 × 10 · 40 LB',90],['Hamstring Curl','3 × 12 · 130 LB',60],
    ['Standing Calf Raise','3 × 15',60],['Dead Hang','3 × 30 S',60],
    ['Reverse Crunch','3 × 12',60]
  ]],
  FRIDAY:['STRENGTH + CALISTHENICS',[
    ['Med Ball Chest Throw','3 × 5 · 15 LB',60],['Deadlift','3 × 4 · 175 LB',180],
    ['Overhead Press','3 × 8 · 70 LB',120],['Lat Pulldown','3 × 10 · 115 LB',90],
    ['Pull-Ups','3 × 3',120],['Half-Kneeling Landmine Press','3 × 8/SIDE · 25 LB',60],
    ['Face Pull','3 × 15 · 70 LB',60],['Side Plank','2 × 45 S/SIDE',60]
  ]]
};
// Work targets and recovery presets are independent. Each row follows the plan.
function intervals(saturday){
  return [
    target(['Warm-Up Run 6.5 MPH','5 MIN',15]),
    target(saturday?['Intervals 9.0-9.5 MPH','8 × 1 MIN',60]:['Intervals 9.5-10 MPH','10 × 30 S',30]),
    target(['Rest','3 MIN',15]),
    target(['Bike or Stair Machine Hard','3 × 1 MIN',15]),
    {...target(['Inverted Rows','3 × 25 S',15]),countReps:true},
    {...target(['Push-Ups','3 × 25 S',15]),countReps:true},
    target(['Front and Back Falls','3 × 3',15]),
    target(['Heavy Carry','3 × 15 M · 50 LB',120]),
    target(['Cooldown Walk','5 MIN',15])
  ];
}
function schedule(day){
  if(strength[day]){
    const [name,rows]=strength[day];
    return [name,[target(['Mace Warm-Up','2 MIN · 10 LB',15]),target(['Stair Machine','6 MIN',60]),
      ...rows.map(target),target(['Run 7.5-8.5 MPH','500 M',180])]];
  }
  if(day==='THURSDAY')return ['RECOVERY',[target(['Easy Jog or Walk','20 MIN',15])]];
  if(day==='SUNDAY')return ['REST',[{...target(['Rest Day','1',15]),checkOnly:true}]];
  return day==='SATURDAY'?['PARE SESSION A',intervals(true)]:['PARE SESSION B',intervals(false)];
}
const mmss=n=>pad(Math.floor(n/60))+':'+pad(n%60);
// Keep stored routine details intact while displaying only the task quantities.
function amountLabel({unit},reps='REPS'){
  return unit==='S'?'SEC':unit||reps;
}
const prescription=t=>t.checkOnly?'':(t.sets>1?t.sets+' X ':'')+(t.display||t.amount)+(t.unit?' '+amountLabel(t):'');
const loadText=t=>t.load?t.load+' LB':'';
const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const planKey='tempo82.plans.v1';
const dayNames=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
let plans=readPlans();
// Each day of the week has one receipt. It stays until that day comes around
// again, so it is filed under the latest such date, today included.
function receiptDate(index){
  const date=new Date();
  date.setHours(12,0,0,0);
  date.setDate(date.getDate()-(date.getDay()-index+7)%7);
  return date;
}
const receiptKey=date=>'tempo82.log.'+dateKey(date);
function openDay(index){
  const day=dayNames[index],date=receiptDate(index),storage=receiptKey(date);
  const [name,defaults]=schedule(day);
  defaults.forEach(ex=>ex.routineVersion=41);
  const plan=plans[day]||defaults;
  const saved=readReceipt(storage);
  const exercises=saved.exercises||plan.map(t=>({...t,done:false}));
  return {day,date,name,plan,storage,exercises,selected:position(saved.selected,exercises),unsaved:false};
}
// There is no history. Drop replaced receipts and records of early versions.
function purge(){
  try{
    const oldest=receiptKey(receiptDate((new Date().getDay()+1)%7));
    for(const name of Object.keys(localStorage)){
      if(/^tempo82\.log\.\d{4}-\d\d-\d\d$/.test(name)&&name<oldest||
         /^tempo82\.(training\.v1$|migrated\.v1$|backup\.v40\.)/.test(name))localStorage.removeItem(name);
    }
  }catch{}
}
purge();
let week=dayNames.map((_,index)=>openDay(index));
let day=new Date().getDay();
const current=()=>week[day];
const active=()=>current().exercises[current().selected];
// A second open copy may have logged other sets since the last render.
// Selection alone must never replace performed sets or completion flags.
// After a failed save, or if the lists differ, this copy's own list counts.
function save(index=-1,actual=false,rest=false){
  const workout=current(),{storage,selected,exercises}=workout;
  const saved=workout.unsaved?null:readReceipt(storage).exercises;
  const matches=saved?.length===exercises.length&&saved.every((t,i)=>t.title===exercises[i].title);
  const latest=matches?saved:exercises;
  if(index>=0){
    latest[index].done=exercises[index].done;
    if(actual)latest[index].actual=exercises[index].actual;
    if(rest)latest[index].rest=exercises[index].rest;
  }
  for(const [i,item] of latest.entries()){
    exercises[i].done=item.done;
    exercises[i].actual=item.actual;
  }
  workout.unsaved=!write(storage,{selected,exercises:latest});
  return !workout.unsaved;
}
// The rest display shares the lap display's exact cells, marks and viewBox.
const restFace=$('restReadout');
const restClock=timeDisplay(restFace);
const titleCapacity=19;
const panel={
  day:$('weekday'),
  title:matrixLabel($('nameWindow'),titleCapacity),
  sets:targetDisplay($('setsTarget'),2),
  amount:targetDisplay($('amountTarget'),2),
  weight:targetDisplay($('weightTarget'),3)
};

// Same 80 x 180 master and 95-unit pitch as the lap clock. Reserve a
// hundreds cell even for light weights. Wider saved values scale as a group.
function targetDisplay(node,capacity){
  const face=svg('svg',node,{'aria-hidden':'true'});
  const row=svg('g',face,{transform:'translate(19 0) skewX(-6)'});
  const cells=[];
  const point=svg('circle',row,{cy:167,r:12});
  const special=svg('text',face,{x:150,y:118,'text-anchor':'middle','font-size':78});
  const legend=el('div');
  node.append(legend);
  const word=legendWord(legend);
  return (value,unit)=>{
    const custom=value==='MAX';
    row.style.display=custom?'none':'';
    special.textContent=custom?value:'';
    const [whole,fraction='']=value.split('.');
    const digits=whole.padStart(capacity,' ')+fraction;
    const width=custom?300:95*digits.length+4+(fraction?42:0);
    face.setAttribute('viewBox','0 0 '+width+' 180');
    face.setAttribute('width',Math.min(224,width*113/180));
    point.style.display=fraction?'':'none';
    const boundary=digits.length-fraction.length;
    point.setAttribute('cx',boundary*95+13);
    while(cells.length<digits.length)cells.push(digitCell(row,0,80,180));
    cells.forEach((cell,i)=>{
      cell.group.style.display=i<digits.length?'':'none';
      if(i>=digits.length)return;
      cell.place(i*95+(i>=boundary?42:0),80);
      cell.show(digits[i]);
    });
    word(unit);
    legend.classList.toggle('ghost',!value);
    node.setAttribute('aria-label',value?value+' '+unit:(node.id==='weightTarget'?'No weight':''));
    node.setAttribute('role','img');
  };
}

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
  const title=active().title.toUpperCase();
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
    if(overflow&&!reduceMotion.matches&&page===1&&!document.hidden&&!slip.dialog.open)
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
const alarmToggle=$('alarmToggle'),alarmKey='tempo82.visualAlarm.v1';
alarmToggle.setAttribute('aria-pressed',String(read(alarmKey).enabled!==false));
alarmToggle.onclick=()=>{
  const enabled=alarmToggle.getAttribute('aria-pressed')!=='true';
  alarmToggle.setAttribute('aria-pressed',String(enabled));
  write(alarmKey,{enabled});
  syncAlarm();
};
let remaining=0, deadline=0, wake, configured=0;
// A page reload keeps a running rest. Closing the app does not.
const restKey='tempo82.rest.v1';
let storedDeadline=null;
function storeRest(){
  if(storedDeadline===deadline)return;
  storedDeadline=deadline;
  try{
    if(deadline)sessionStorage.setItem(restKey,JSON.stringify({deadline,day}));
    else sessionStorage.removeItem(restKey);
  }catch{}
}
function savedRest(){
  try{
    const rest=JSON.parse(sessionStorage.getItem(restKey)),left=rest?.deadline-Date.now();
    if(left>0&&left<=5999000&&week[rest.day])return rest;
  }catch{}
}
const restToggle=$('restToggle');
let spokenSecond=-1;
const timeLeft=()=>deadline?Math.max(0,deadline-Date.now()):remaining;
// Only the bell electrode flashes. The button and its background stay lit.
let alarmBlink=null, atZero=false;
function syncAlarm(){
  alarmBlink?.cancel();
  alarmBlink=null;
  const active=atZero&&alarmToggle.getAttribute('aria-pressed')==='true';
  alarmToggle.classList.toggle('complete',active);
  if(!active||reduceMotion.matches||document.hidden||page!==1||slip.dialog.open)return;
  alarmBlink=$('alarmIcon').animate([
    {opacity:1,easing:'step-end'},{offset:.5,opacity:parseFloat(getComputedStyle(alarmToggle).getPropertyValue("--off")),easing:'step-end'},{opacity:1}
  ],{duration:1000,iterations:Infinity});
}
reduceMotion.addEventListener('change',syncAlarm);
function showRest(){
  cancelAnimationFrame(wake);
  const ms=timeLeft();
  if(deadline&&!ms){
    deadline=remaining=0;
    $('trainingNotice').textContent='Rest complete';
  }
  storeRest();
  const cs=Math.ceil(ms/10);
  restClock.write(cs);
  // Spoken labels follow whole seconds while counting, as on the stopwatch.
  const second=deadline?Math.ceil(cs/100):-1;
  if(second<0||second!==spokenSecond)restFace.setAttribute('aria-label','Rest '+format(cs));
  spokenSecond=second;
  if(atZero!==(ms===0)){
    atZero=ms===0;
    syncAlarm();
  }
  const action=deadline?'Stop rest':'Start rest';
  if(restToggle.getAttribute('aria-label')!==action)restToggle.setAttribute('aria-label',action);
  if(deadline&&(page===1||cardsMoving)&&!document.hidden&&!slip.dialog.open)wake=requestAnimationFrame(showRest);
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
// Back to this exercise's rest time. Only STOP stops a running countdown.
function resetRest(){
  remaining=configured;
  if(deadline)deadline=Date.now()+configured;
  $('trainingNotice').textContent='';
  showRest();
}
// The keys set this exercise's rest time. A countdown in progress moves with it.
function adjustRest(delta){
  const now=Date.now();
  const left=(deadline?Math.max(0,deadline-now):remaining)||(delta>0?configured:0);
  const change=delta*1000;
  if(left+change<0)return;
  // The preset minimum applies only to future resets, never to time left.
  remaining=Math.min(5999000,left+change);
  configured=Math.max(15000,Math.min(5999000,configured+change));
  if(deadline)deadline=now+remaining;
  $('trainingNotice').textContent='';
  saveRest(configured/1000);
  showRest();
}
// Keep the new rest time for today and for future sessions.
function saveRest(rest){
  const workout=current(),index=workout.selected,ex=active();
  ex.rest=rest;
  if(!save(index,false,true))return;
  const latest=readPlans();
  const plan=(latest[workout.day]||workout.plan).slice();
  const pos=plan.findIndex(t=>t.title===ex.title);
  if(pos<0)return;
  plan[pos]={...plan[pos],rest};
  if(write(planKey,{...latest,[workout.day]:plan}))workout.plan=plans[workout.day]=plan;
}
function syncPanel(){
  showRest();
  if(atZero)syncAlarm();
  showTitle();
}
document.addEventListener('visibilitychange',syncPanel);
window.addEventListener('pageshow',syncPanel);

function lcdAmount(ex){
  if(ex.checkOnly)return '';
  if(ex.display==='MAX')return 'MAX';
  const range=/^(\d+)-(\d+)$/.exec(ex.display);
  return pad(range?Math.round((Number(range[1])+Number(range[2]))/2):ex.amount);
}

function displayDay(reset=true){
  const workout=current(),ex=active();
  panel.day.textContent=workout.day.slice(0,3);
  panel.day.setAttribute('aria-label',workout.day);
  showTitle();
  panel.sets(ex.checkOnly?'':pad(ex.sets),'SETS');
  panel.amount(lcdAmount(ex),amountLabel(ex));
  panel.weight(ex.load?String(ex.load):'','WEIGHT');
  const following=workout.exercises[(workout.selected+1)%workout.exercises.length];
  $('nextExercise').setAttribute('aria-label','Next exercise, '+following.title);
  if(reset||!deadline)loadRest();
  else configured=ex.rest*1000;
}
function changeDay(delta){
  day=(day+delta+week.length)%week.length;
  // After midnight, the new day's receipt must be a fresh one.
  if(current().storage!==receiptKey(receiptDate(day)))week[day]=openDay(day);
  displayDay();
}
function select(index){
  if(index!==current().selected){
    current().selected=index;
    displayDay(false);
  }
}
function complete(index,value,advance=false,actual=false){
  const workout=current();
  workout.exercises[index].done=value;
  save(index,actual);
  if(advance&&value){
    for(let offset=1;offset<workout.exercises.length;offset++){
      const next=(index+offset)%workout.exercises.length;
      if(!workout.exercises[next].done){select(next);break}
    }
  }
  if(advance)save();
}
$('dayMinus').onclick=()=>changeDay(-1);
$('dayPlus').onclick=()=>changeDay(1);
$('restMinus').onclick=()=>adjustRest(-15);
$('restPlus').onclick=()=>adjustRest(15);
$('restToggle').onclick=toggleRest;
$('restReset').onclick=resetRest;
// Step through every exercise and wrap to the first. Completion is set in the log.
$('nextExercise').onclick=()=>{
  select((current().selected+1)%current().exercises.length);
  save();
};
const resumed=savedRest();
if(resumed)day=resumed.day;
displayDay();
if(resumed){
  deadline=resumed.deadline;
  showRest();
}
trainer={showRest,syncPanel,prepare(){if(deadline)showRest()}};
// Back after hours away: today's receipt, and no timer. An open receipt is put away.
window.addEventListener('tempo:reopen',()=>{
  if(paper.oninput)close();
  purge();
  plans=readPlans();
  week=dayNames.map((_,index)=>openDay(index));
  day=new Date().getDay();
  displayDay();
});

// Use real fields, keeping the bracket characters and all values on the
// printer's character grid. Inputs use the phone's numeric keypad.
function numeric(label,value,max,min=1,decimal=false){
  const field=el('input');
  field.type='text';
  field.inputMode=decimal?'decimal':'numeric';
  field.value=value;
  field.setAttribute('aria-label',label);
  field.autocomplete='off';
  field.addEventListener('focus',()=>field.select());
  field.addEventListener('keydown',e=>{if(e.key==='Enter')field.blur()});
  field.read=()=>{
    const raw=field.value.trim().replace(',','.');
    const n=Number(raw);
    if(!(decimal?/^\d{1,4}(\.\d{1,2})?$/:/^\d+$/.test(raw))||n<min||n>max){
      field.focus();
      message(label+' '+min+' TO '+max);
      throw new RangeError('Invalid receipt value');
    }
    return n;
  };
  return field;
}
function bracket(field){
  const wrap=el('span','bracket');
  wrap.append('[',field,']');
  return wrap;
}
function validate(action){
  try{action()}catch(e){if(!(e instanceof RangeError))throw e}
}
let dirty=false;
function allowExit(){
  if(dirty&&!confirm('Discard unsaved edits?'))return false;
  dirty=false;
  return true;
}
function track(){
  dirty=false;
  paper.oninput=()=>{dirty=true};
}
function log(open=-1,focus=-1){
  const workout=current(),items=workout.exercises;
  const scroll=slip.dialog.open?paper.scrollTop:0;
  printSlip(workout.name,workout.day,dateLabel(workout.date),allowExit);
  track();
  const entries=[];
  items.forEach((ex,i)=>{
    const mark=button(ex.done?'[X]':'[ ]',()=>{
      complete(i,!ex.done);
      mark.textContent=ex.done?'[X]':'[ ]';
      mark.setAttribute('aria-checked',ex.done);
      count.textContent=completed();
    },'mark');
    mark.setAttribute('role','checkbox');
    mark.setAttribute('aria-label',ex.title+' complete');
    mark.setAttribute('aria-checked',ex.done);
    const pick=button('',()=>{
      if(!allowExit())return;
      select(i);
      save();
      log(i===open?-1:i,i);
    },'pick');
    pick.setAttribute('aria-expanded',i===open);
    pick.append(txt(pad(i+1)+' '+ex.title),el('span','amt',loadText(ex)||prescription(ex).replaceAll(' X ','X')));
    entries.push(pick);
    paper.append(group('entry',mark,pick));
    if(open===i)paper.append(setEditor(ex,i));
  });
  const completed=()=>pad(items.filter(item=>item.done).length)+' / '+pad(items.length);
  const count=txt(completed());
  paper.append(rule(),group('row',txt('Completed'),count),rule(true),
    group('commands',cmd('Edit routine',()=>{if(allowExit())editPlan(Math.max(0,workout.plan.findIndex(t=>t.title===active().title)))}),
    cmd('Close',()=>{if(allowExit())close()})));
  paper.scrollTop=scroll;
  if(focus>=0)entries[focus].focus({preventScroll:true});
  if(open>=0){
    const block=paper.querySelector('.details');
    const top=block.offsetTop-entries[open].offsetHeight;
    if(block.offsetTop+block.offsetHeight>paper.scrollTop+paper.clientHeight||top<paper.scrollTop)
      paper.scrollTop=top;
  }
  if(workout.unsaved)message(storageFull);
}
function setEditor(ex,i){
  const go=cmd('Go',()=>{if(allowExit())close()});
  if(ex.checkOnly)return group('details',go);
  const hasWeight=!!ex.load||!ex.unit;
  const fieldsClass=hasWeight?'fields':'fields timed';
  const details=group('details',pair('> '+prescription(ex),'REST '+mmss(ex.rest)),rule(),
    group(fieldsClass+' caption',txt('SET'),txt(ex.countReps?'REPS':amountLabel(ex)),...(hasWeight?[txt('LB')]:[])));
  const fields=Array.from({length:ex.sets},(_,index)=>{
    const rec=ex.actual?.[index]||ex;
    const label='Set '+(index+1)+' ';
    const amount=numeric(label+(ex.countReps?'reps':ex.unit||'reps'),ex.countReps&&rec===ex?0:rec.amount,9999,0);
    const load=numeric(label+'weight in pounds',rec.load,9999,0,true);
    load.style.width='5.5ch';
    details.append(group(fieldsClass,txt(pad(index+1)),bracket(amount),...(hasWeight?[bracket(load)]:[])));
    return {amount,load};
  });
  details.append(group('commands',go,cmd('Cancel',()=>log(-1,i)),cmd('Log sets',()=>validate(()=>{
    ex.actual=fields.map(({amount,load})=>({amount:amount.read(),load:load.read()}));
    complete(i,true,true,true);
    log(-1,i);
  }))),rule());
  return details;
}
function editPlan(index){
  const workout=current();
  const t=(readPlans()[workout.day]||workout.plan)[index];
  printSlip('Edit routine',workout.day,pad(index+1)+' / '+pad(workout.plan.length),allowExit);
  track();
  const prev=button('[<]',()=>{if(allowExit())editPlan(index-1)});
  const next=button('[>]',()=>{if(allowExit())editPlan(index+1)});
  prev.disabled=!index;
  next.disabled=index===workout.plan.length-1;
  prev.setAttribute('aria-label','Previous exercise');
  next.setAttribute('aria-label','Next exercise');
  paper.append(group('row',prev,el('p','',t.title),next),rule());
  function step(label,initial,min,max,delta,unit='',decimal=false){
    const field=numeric(label,initial,max,min,decimal);
    const change=by=>{
      const n=Number(field.value.replace(',','.'));
      field.value=Math.max(min,Math.min(max,Math.round(((Number.isFinite(n)?n:initial)+by)*100)/100));
      dirty=true;
    };
    const minus=button('[-]',()=>change(-delta)),plus=button('[+]',()=>change(delta));
    minus.setAttribute('aria-label','Decrease '+label);
    plus.setAttribute('aria-label','Increase '+label);
    const value=el('span','value');
    if(unit)field.classList.add('short');
    value.append(field,unit);
    paper.append(group('steps',txt(label),minus,value,plus));
    return field;
  }
  const sets=t.checkOnly?null:step('Sets',t.sets,1,99,1);
  const amount=t.checkOnly?null:step(amountLabel(t,'Reps'),t.amount,t.display==='MAX'?0:1,9999,1);
  const load=!t.checkOnly&&(t.load||!t.unit)?step('Load LB',t.load,0,9999,5,'',true):null;
  const rest=step('Rest sec',t.rest,15,5999,15);
  paper.append(rule(),el('p','note','Future sessions only'),rule(true),
    group('commands',cmd('Cancel',()=>log()),cmd('Save plan',()=>validate(()=>{
      const updated={...t,sets:sets?.read()??t.sets,amount:amount?.read()??t.amount,load:load?.read()??0,rest:rest.read()};
      if(updated.amount!==t.amount)delete updated.display;
      const latest=readPlans();
      const plan=(latest[workout.day]||workout.plan).slice();
      plan[index]=updated;
      save();
      if(!write(planKey,{...latest,[workout.day]:plan}))return;
      workout.plan=plans[workout.day]=plan;
      log();
      message('Saved for future sessions');
    }))));
}
$('openLog').onclick=()=>{
  const workout=current();
  const saved=workout.unsaved?null:readReceipt(workout.storage).exercises;
  if(saved){
    workout.exercises=saved;
    if(!active()){workout.selected=0;displayDay(false)}
  }
  log();
  clearTimeout(nameStep);
};
slip.dialog.addEventListener('close',()=>{if(!slip.dialog.open){paper.oninput=null;dirty=false;syncPanel();clearTimeout(regain);regain=setTimeout(redrawClocks,150)}});
})();
