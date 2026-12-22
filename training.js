'use strict';
(()=>{
// Example routines, indexed by local weekday. Each exercise has its own rest in seconds.
// The log and the display read from the same exercise targets.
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
const pressExample=target(['Single-Arm Dumbbell Press','3 × 10/SIDE · 100 LB',90]);
const week=routines.map(([day,name,items],index)=>{
  const date=new Date(weekStart);
  date.setDate(date.getDate()+(index+6)%7);
  const storage='tempo82.log.'+dateKey(date);
  const cached=read(storage);
  const old=read('tempo82.migrated.v1')[day]?{}:legacy[day]||{};
  // Preserve existing Tuesday plans and active logs, including their indexes.
  const saved=cached.exercises||plans[day];
  const sessionB=day==='TUESDAY' && (saved
    ? saved[0]?.title===pressExample.title
    : !old.selected&&!old.done?.length);
  const defaults=items.map(target);
  if(sessionB){
    name='PARE SESSION B';
    defaults.unshift(pressExample);
  }
  const plan=plans[day]||defaults;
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
// The rest display shares the split display's exact cells, marks and viewBox.
const restFace=$('restReadout');
const restClock=timeDisplay(restFace);
const panel={
  day:matrixLabel($('weekday'),badgeTextHeight),
  routine:matrixLabel($('routineName'),30),
  title:matrixLabel($('nameWindow'),60),
  caption:matrixLabel($('restCaption'),badgeTextHeight),
  sets:targetDisplay($('setsTarget'),2,160),
  amount:targetDisplay($('amountTarget'),2,340),
  weight:targetDisplay($('weightTarget'),3,160)
};

// Same 80 x 180 master and 95-unit pitch as the split clock. Reserve a
// hundreds cell even for light weights. Wider saved values scale as a group.
function targetDisplay(node,capacity,maxWidth){
  const face=svg('svg',node,{'aria-hidden':'true'});
  const row=svg('g',face,{transform:'translate(19 0) skewX(-6)'});
  const cells=[];
  const point=svg('circle',row,{cy:167,r:12});
  const legend=el('div');
  node.append(legend);
  return (value,unit)=>{
    const [whole,fraction='']=value.split('.');
    const digits=whole.padStart(capacity,' ')+fraction;
    const width=95*digits.length+4+(fraction?42:0);
    face.setAttribute('viewBox','0 0 '+width+' 180');
    face.setAttribute('width',Math.min(maxWidth,width*100/180));
    point.style.display=fraction?'':'none';
    const boundary=digits.length-fraction.length;
    point.setAttribute('cx',boundary*95+13);
    while(cells.length<digits.length)cells.push(digitCell(row,0,80,180));
    cells.forEach((cell,i)=>{
      cell.group.style.display=i<digits.length?'':'none';
      if(i>=digits.length)return;
      cell.place(i*95+(i>=boundary?42:0),80);
      const blank=digits[i]===' ';
      cell.group.style.opacity=blank?'var(--off)':'1';
      cell.show(blank?'8':digits[i]);
    });
    legend.textContent=unit;
    node.setAttribute('aria-label',value?value+' '+unit:'No weight');
    node.setAttribute('role','img');
  };
}

// Advance a single 14-cell window only while the training card is visible.
const nameKey=$('workoutName'), columns=14;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let nameStep;
function showTitle(){
  clearTimeout(nameStep);
  const title=active().title.toUpperCase();
  const overflow=title.length>columns;
  const scroll=overflow&&!reduceMotion.matches;
  nameKey.tabIndex=scroll?0:-1;
  nameKey.setAttribute('aria-disabled',!scroll);
  nameKey.setAttribute('aria-label',title+(scroll?', replay exercise name':''));
  if(!scroll){
    panel.title.write(title);
    return;
  }
  let offset=0;
  function step(){
    panel.title.write(title.slice(offset,offset+columns));
    if(page!==1||document.hidden||slip.dialog.open)return;
    if(offset+columns<title.length){
      nameStep=setTimeout(step,offset===0?2000:200);
      offset++;
    }else{
      nameStep=setTimeout(()=>panel.title.write(title.slice(0,columns)),2000);
    }
  }
  step();
}
nameKey.onclick=showTitle;
reduceMotion.addEventListener('change',showTitle);
let remaining=0, deadline=0, wake, configured=0;
const timeLeft=()=>deadline?Math.max(0,deadline-Date.now()):remaining;
function showRest(){
  cancelAnimationFrame(wake);
  const ms=timeLeft();
  if(deadline&&!ms){
    deadline=remaining=0;
    $('trainingNotice').textContent='Rest complete';
  }
  const cs=Math.ceil(ms/10);
  restClock.write(cs);
  restFace.setAttribute('aria-label','Rest '+format(cs));
  panel.caption.write(ms===0?'DONE':'REST');
  $('restToggle').setAttribute('aria-label',deadline?'Stop rest':'Start rest');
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
function syncPanel(){
  showRest();
  showTitle();
}
document.addEventListener('visibilitychange',syncPanel);
window.addEventListener('pageshow',syncPanel);

function displayDay(reset=true){
  const workout=current(),ex=active();
  panel.day.write(workout.day.slice(0,3));
  panel.routine.write(workout.name.slice(0,20));
  showTitle();
  panel.sets(pad(ex.sets),'SETS');
  panel.amount(pad(ex.amount),(ex.unit||'REPS')+ex.side);
  panel.weight(ex.load?String(ex.load):'','LB');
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
    $('markDone').disabled=workout.exercises.every(item=>item.done);
  }
  log();
  clearTimeout(nameStep);
};
slip.dialog.addEventListener('close',()=>{if(!slip.dialog.open){paper.oninput=null;dirty=false;syncPanel()}});

// One unit of travel is the width of the scaled viewport. Keep the header fixed.
const deck=$('deck');
const panes=[$('chronoPage'),$('trainingPage')];
const dots=[$('goChrono'),$('goTraining')];
const translate=p=>'translate3d('+(-100*p)+'%,0,0)';
let slide=null,drag=null,suppressUntil=0;

// While both cards are visible, keep both clocks current. The hidden one
// stops painting automatically on its next frame when the slide finishes.
function startMotion(){
  if(cardsMoving)return;
  cardsMoving=true;
  if(page===0)showRest();
  else if(!frame)repaint();
}
function takePosition(){
  if(!slide)return page;
  // Interrupt the compositor exactly where the last slide is visible.
  const box=deck.getBoundingClientRect();
  const pos=(deck.parentElement.getBoundingClientRect().left-box.left)/box.width;
  deck.style.transform=translate(pos);
  slide.onfinish=null;
  slide.cancel();
  slide=null;
  return pos;
}
function selectPage(next,from=takePosition(),speed=0){
  const old=page;
  const target=Math.max(0,Math.min(1,next));
  const distance=Math.abs(target-from);
  deck.style.transform=translate(target);
  if(!reduceMotion.matches&&distance>.001){
    startMotion();
    // Match the release speed to the initial tangent, then coast to rest.
    // Page buttons and slow releases start gently, without a velocity jump.
    const duration=240+320*Math.sqrt(distance);
    const slope=Math.max(0,Math.min(1,speed*duration*.32/(target-from)));
    slide=deck.animate([{transform:translate(from)},{transform:translate(target)}],{
      duration,easing:'cubic-bezier(.32,'+slope+',.32,1)'
    });
    slide.onfinish=()=>{slide=null;cardsMoving=false};
  }else cardsMoving=false;
  if(old===target)return;
  page=target;
  panes[old].inert=true;
  panes[page].inert=false;
  dots[old].removeAttribute('aria-current');
  dots[page].setAttribute('aria-current','page');
  syncPanel();
  if(page===0)refresh();
}
dots.forEach((dot,i)=>dot.onclick=()=>selectPage(i));

function begin(id,x,y){
  suppressUntil=0;
  drag={id,x,y,axis:null,width:deck.getBoundingClientRect().width,
    samples:[{x,time:performance.now()}]};
}
// Use the last 90 ms, so a pause or reversal before release matters.
function sample(x){
  const samples=drag.samples,time=performance.now();
  while(samples.length>1&&time-samples[1].time>=90)samples.shift();
  const first=samples[0];
  samples.push({x,time});
  return (first.x-x)/Math.max(16,time-first.time);
}
function move(id,x,y){
  if(!drag||drag.id!==id||drag.width<=0)return false;
  const dx=x-drag.x,dy=y-drag.y;
  const ax=Math.abs(dx),ay=Math.abs(dy);
  if(!drag.axis){
    if(Math.max(ax,ay)<10)return false;
    if(ay>ax*1.25){drag.axis='y';return false}
    if(ax<=ay*1.1)return false;
    drag.axis='x';
    drag.origin=takePosition();
    startMotion();
  }
  if(drag.axis!=='x')return false;
  sample(x);
  const pos=drag.origin-dx/drag.width;
  // Apply light resistance at the outside edges, never between cards.
  drag.pos=pos<0?pos*.12:pos>1?1+(pos-1)*.12:pos;
  deck.style.transform=translate(drag.pos);
  return true;
}
function finish(id,x,y,canceled=false){
  if(!drag||drag.id!==id)return;
  const dx=x-drag.x,dy=y-drag.y;
  // A short flick can reach touchend with no intermediate move event.
  if(!canceled&&!drag.axis&&Math.abs(dx)>=22)move(id,x,y);
  const {axis,width,pos}=drag;
  const speed=sample(x);
  drag=null;
  if(canceled||axis||Math.max(Math.abs(dx),Math.abs(dy))>=12)
    suppressUntil=performance.now()+480;
  // Taps and vertical gestures leave any in-flight slide alone.
  if(axis!=='x')return;
  let target=page;
  if(!canceled){
    const flick=Math.abs(dx)>=22&&Math.abs(speed)>=.45;
    if(flick)target=speed>0?1:0;
    else if(page===0&&pos>=.25)target=1;
    else if(page===1&&pos<=.75)target=0;
  }
  selectPage(target,pos,canceled?0:speed/width);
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
