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
// Planned targets and performed sets are independent. Keep a dated snapshot
// once training starts, so future edits never rewrite a session in progress.
const {paper,el,group,txt,pair,rule,button,cmd,close,begin:printSlip,message,dateLabel}=slip;
function read(key){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
function write(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{
    if(slip.dialog.open)message('Storage full. Changes are temporary.');
    else alert('Unable to save on this device. Changes are temporary.');
    return false;
  }
}
function target([title,dose,rest]){
  const [,sets='1',amount,unit='',side='',load='0']=dose.match(/^(?:(\d+) × )?(\d+)(?: (MIN|M|S))?(\/SIDE)?(?: · (\d+) LB)?$/);
  return {title,sets:+sets,amount:+amount,unit,side,load:+load,rest};
}
const mmss=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const prescription=t=>(t.sets>1?t.sets+' X ':'')+t.amount+(t.unit?' '+t.unit:'')+t.side;
const loadText=t=>t.load?t.load+' LB':'';
const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const planKey='tempo82.plans.v1';
const plans=read(planKey);
const legacy=read('tempo82.training.v1');
const weekStart=new Date();
weekStart.setHours(12,0,0,0);
weekStart.setDate(weekStart.getDate()-(weekStart.getDay()+6)%7);
const week=routines.map(([day,name,items],index)=>{
  const date=new Date(weekStart);
  date.setDate(date.getDate()+(index+6)%7);
  const storage='tempo82.log.'+dateKey(date);
  const cached=read(storage);
  const old=read('tempo82.migrated.v1')[day]?{}:legacy[day]||{};
  const plan=plans[day]||items.map(target);
  const exercises=cached.exercises||plan.map(t=>({...t,done:!!old.done?.includes(t.title)}));
  const selected=cached.selected??Math.max(0,exercises.findIndex(ex=>ex.title===old.selected));
  const workout={day,date,name,plan,storage,exercises,selected,scroll:0};
  if(old.selected||old.done?.length){
    if(write(storage,{exercises,selected}))write('tempo82.migrated.v1',{...read('tempo82.migrated.v1'),[day]:true});
  }
  return workout;
});
let day=new Date().getDay();
const current=()=>week[day];
const active=()=>current().exercises[current().selected];
// A second open copy may have logged other sets since the last render.
// Selection alone must never replace performed sets or completion flags.
function save(index=-1,actual=false){
  const {storage,selected,exercises}=current();
  const saved=read(storage);
  const latest=saved.exercises||exercises;
  if(index>=0){
    latest[index].done=exercises[index].done;
    if(actual)latest[index].actual=exercises[index].actual;
  }
  for(const [i,item] of latest.entries()){
    if(!exercises[i])continue;
    exercises[i].done=item.done;
    exercises[i].actual=item.actual;
  }
  return write(storage,{selected,exercises:latest});
}
// The rest display uses the stopwatch's segmented digit cells and matrix labels.
const restFace=$('restReadout');
const digits=svg('g',restFace,{transform:'translate(20 0) skewX(-6)'});
const cells=[0,96,232,328].map(x=>digitCell(digits,x,86,180));
for(const cy of [57,126])svg('circle',digits,{cx:207,cy,r:12});
const panel={
  day:matrixLabel($('weekday'),31),
  ordinal:matrixLabel($('ordinal'),31),
  dose:matrixLabel($('dose'),34),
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

function displayDay(reset=true){
  const workout=current(),ex=active();
  panel.day.write(workout.day);
  panel.title.write(ex.title.toUpperCase());
  panel.ordinal.write(pad(workout.selected+1)+' / '+pad(workout.exercises.length));
  panel.dose.write(prescription(ex)+(ex.load?'  '+loadText(ex):''));
  updateProgress();
  const key=$('markDone');
  key.setAttribute('aria-label','Mark '+ex.title+' done');
  key.disabled=workout.exercises.every(item=>item.done);
  if(reset||!deadline)loadRest();
  else configured=ex.rest*1000;
}
function changeDay(delta){
  day=(day+delta+week.length)%week.length;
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
  updateProgress();
  $('markDone').disabled=workout.exercises.every(item=>item.done);
  if(advance)save();
}
$('dayMinus').onclick=()=>changeDay(-1);
$('dayPlus').onclick=()=>changeDay(1);
$('restMinus').onclick=()=>adjustRest(-15);
$('restPlus').onclick=()=>adjustRest(15);
$('restToggle').onclick=toggleRest;
$('restReset').onclick=loadRest;
$('markDone').onclick=()=>complete(current().selected,true,true);
displayDay();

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
    group('commands',cmd('Edit routine',()=>{if(allowExit())editPlan(workout.selected)}),
    cmd('Close',()=>{if(allowExit())close()})));
  paper.scrollTop=scroll;
  if(focus>=0)entries[focus].focus({preventScroll:true});
  if(open>=0){
    const block=paper.querySelector('.details');
    const top=block.offsetTop-entries[open].offsetHeight;
    if(block.offsetTop+block.offsetHeight>paper.scrollTop+paper.clientHeight||top<paper.scrollTop)
      paper.scrollTop=top;
  }
}
function setEditor(ex,i){
  const hasWeight=!!ex.load||!ex.unit;
  const fieldsClass=hasWeight?'fields':'fields timed';
  const details=group('details',pair('> '+prescription(ex),'REST '+mmss(ex.rest)),rule(),
    group(fieldsClass+' caption',txt('SET'),txt((ex.unit||'REPS')+ex.side),...(hasWeight?[txt('LB')]:[])));
  const fields=Array.from({length:ex.sets},(_,index)=>{
    const rec=ex.actual?.[index]||ex;
    const label='Set '+(index+1)+' ';
    const amount=numeric(label+(ex.unit||'reps'),rec.amount,9999,0);
    const load=numeric(label+'weight in pounds',rec.load,9999,0,true);
    load.style.width='5.5ch';
    details.append(group(fieldsClass,txt(pad(index+1)),bracket(amount),...(hasWeight?[bracket(load)]:[])));
    return {amount,load};
  });
  details.append(group('commands',cmd('Cancel',()=>log(-1,i)),cmd('Log sets',()=>validate(()=>{
    ex.actual=fields.map(({amount,load})=>({amount:amount.read(),load:load.read()}));
    complete(i,true,true,true);
    log(-1,i);
  }))),rule());
  return details;
}
function editPlan(index){
  const workout=current();
  const t=(read(planKey)[workout.day]||workout.plan)[index];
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
  const sets=step('Sets',t.sets,1,99,1);
  const amount=step((t.unit||'Reps')+t.side,t.amount,1,9999,1);
  const load=t.load||!t.unit?step('Load LB',t.load,0,9999,5,'',true):null;
  const rest=step('Rest sec',t.rest,15,5999,15);
  paper.append(rule(),el('p','note','Future sessions only'),rule(true),
    group('commands',cmd('Cancel',()=>log()),cmd('Save plan',()=>validate(()=>{
      const updated={...t,sets:sets.read(),amount:amount.read(),load:load?.read()??0,rest:rest.read()};
      const latest=read(planKey);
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
  const update=read(workout.storage);
  if(update.exercises){
    workout.exercises=update.exercises;
    updateProgress();
    $('markDone').disabled=workout.exercises.every(item=>item.done);
  }
  log();
};
slip.dialog.addEventListener('close',()=>{if(!slip.dialog.open){paper.oninput=null;dirty=false}});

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
  if(slip.dialog.open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='ArrowRight'||event.key==='ArrowLeft'){
    event.preventDefault();
    selectPage(event.key==='ArrowRight'?1:0);
  }
});
})();
