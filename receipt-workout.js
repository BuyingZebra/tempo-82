'use strict';
// The workout receipt: the day's exercises on paper, the sets performed, and the
// form that edits the routine. To be replaced by the receipt redesign.
(()=>{
const {dialog,paper,el,group,txt,pair,rule,button,cmd,close,begin,message,dateLabel}=slip;
const storageFull='Storage full. Changes are temporary.';
Store.onFail=()=>{
  if(dialog.open)message(storageFull);
  else alert('Unable to save on this device. Changes are temporary.');
};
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
  const workout=Days.current(),items=workout.exercises;
  const scroll=slip.dialog.open?paper.scrollTop:0;
  begin(workout.name,workout.day,dateLabel(workout.date),allowExit);
  track();
  const entries=[];
  items.forEach((ex,i)=>{
    const mark=button(ex.done?'[X]':'[ ]',()=>{
      Days.complete(i,!ex.done);
      mark.textContent=ex.done?'[X]':'[ ]';
      mark.setAttribute('aria-checked',ex.done);
      count.textContent=completed();
    },'mark');
    mark.setAttribute('role','checkbox');
    mark.setAttribute('aria-label',ex.title+' complete');
    mark.setAttribute('aria-checked',ex.done);
    const pick=button('',()=>{
      if(!allowExit())return;
      Days.select(i);
      Days.save();
      log(i===open?-1:i,i);
    },'pick');
    pick.setAttribute('aria-expanded',i===open);
    pick.append(txt(pad(i+1)+' '+ex.title),el('span','amt',Plan.loadText(ex)||Plan.prescription(ex).replaceAll(' X ','X')));
    entries.push(pick);
    paper.append(group('entry',mark,pick));
    if(open===i)paper.append(setEditor(ex,i));
  });
  const completed=()=>pad(items.filter(item=>item.done).length)+' / '+pad(items.length);
  const count=txt(completed());
  paper.append(rule(),group('row',txt('Completed'),count),rule(true),
    group('commands',cmd('Edit routine',()=>{if(allowExit())editPlan(Math.max(0,workout.plan.findIndex(t=>t.title===Days.exercise().title)))}),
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
  const details=group('details',pair('> '+Plan.prescription(ex),'REST '+mmss(ex.rest)),rule(),
    group(fieldsClass+' caption',txt('SET'),txt(ex.countReps?'REPS':Plan.unitLabel(ex)),...(hasWeight?[txt('LB')]:[])));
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
    Days.logSets(i,fields.map(({amount,load})=>({amount:amount.read(),load:load.read()})));
    log(-1,i);
  }))),rule());
  return details;
}
function editPlan(index){
  const workout=Days.current();
  const t=(Plan.readSaved()[workout.day]||workout.plan)[index];
  begin('Edit routine',workout.day,pad(index+1)+' / '+pad(workout.plan.length),allowExit);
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
  const amount=t.checkOnly?null:step(Plan.unitLabel(t,'Reps'),t.amount,t.display==='MAX'?0:1,9999,1);
  const load=!t.checkOnly&&(t.load||!t.unit)?step('Load LB',t.load,0,9999,5,'',true):null;
  const rest=step('Rest sec',t.rest,15,5999,15);
  paper.append(rule(),el('p','note','Future sessions only'),rule(true),
    group('commands',cmd('Cancel',()=>log()),cmd('Save plan',()=>validate(()=>{
      const updated={...t,sets:sets?.read()??t.sets,amount:amount?.read()??t.amount,load:load?.read()??0,rest:rest.read()};
      if(updated.amount!==t.amount)delete updated.display;
      Days.save();
      if(!Days.changePlan(()=>index,()=>updated))return;
      log();
      message('Saved for future sessions');
    }))));
}
$('openLog').onclick=()=>{
  Days.refresh();
  log();
  Training.pauseTitle();
};
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  paper.oninput=null;
  dirty=false;
});
// Back after hours away: an open workout receipt is put away.
window.addEventListener('tempo:reopen',()=>{if(paper.oninput)close()});
})();
