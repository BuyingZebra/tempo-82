'use strict';
// Read-only snapshot of the selected day.
(()=>{
const {dialog,paper,el,group,txt,close,begin,message,dateLabel}=slip;
const storageFull='Storage full. Changes are temporary.';
Store.onFail=()=>{
  if(dialog.open)message(storageFull);
  else alert('Unable to save on this device. Changes are temporary.');
};
function printHeader({date,day}){
  const logo=document.querySelector('#face header svg').cloneNode(true);
  logo.setAttribute('viewBox','83 265 1450 188');
  logo.querySelector('rect:last-child').remove();
  logo.lastElementChild.remove();
  logo.querySelector('g[fill-rule]').setAttribute('transform','translate(-54 -137) scale(1.04 1.38)');
  logo.querySelectorAll('rect,g[fill-rule]').forEach(n=>n.setAttribute('fill','currentColor'));
  const brand=paper.querySelector('.imprint');
  brand.classList.add('thermal');
  brand.replaceChildren(logo,el('div','signature','QUARTZ CHRONOGRAPH'));
  brand.setAttribute('aria-label','TEMPO-82');
  const thursday=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate()+4-(thursday.getUTCDay()||7));
  const week=1+Math.floor((thursday-Date.UTC(thursday.getUTCFullYear(),0,1))/604800000);
  paper.querySelector('.row').replaceChildren(txt(day+' '+dateLabel(date).slice(0,-2)+date.getFullYear()));
  paper.querySelector('.rule').replaceWith(group('row',txt('WEEK '+pad(week))));
}
function printExercise(pick,ex){
  const speed=ex.title.match(/ ([\d.-]+) MPH$/i);
  const single=ex.sets===1&&!ex.load&&ex.unit;
  const name=speed&&single?ex.title.slice(0,-speed[0].length):ex.title;
  const unit=ex.unit?' '+Plan.unitLabel(ex):'';
  const dose=(ex.display||ex.amount)+unit+(ex.side||'');
  const amount=single?dose:Plan.loadText(ex);
  pick.append(txt(name.toUpperCase()),el('span','amt',ex.checkOnly?'':amount));
  if(ex.checkOnly)return;
  const detail=speed&&single?speed[1]+' MPH':single?'1 SET':ex.sets+' x '+dose;
  const line=group('dose',txt(detail));
  if(!(speed&&single&&ex.unit==='M'))line.append(txt('REST '+mmss(ex.rest).replace(/^0/,'')));
  pick.append(line);
}
function printTotals({exercises,day}){
  const counts=new Map();
  for(const ex of exercises){
    if(ex.checkOnly)continue;
    let category='STRENGTH';
    if(/warm-up|^stair machine$/i.test(ex.title))category='WARM-UP';
    else if(/^run /i.test(ex.title))category='FINISHER';
    else if(/^cooldown/i.test(ex.title))category='COOLDOWN';
    else if(day==='THURSDAY'||ex.title==='Rest')category='RECOVERY';
    else if(day==='TUESDAY'||day==='SATURDAY')category='CONDITIONING';
    counts.set(category,(counts.get(category)||0)+1);
  }
  const summary=group('summary');
  let total=0;
  for(const [category,count] of counts){
    total+=count;
    if(counts.size>1)summary.append(group('row',txt(category),txt(pad(count))));
  }
  summary.append(group('row total',txt('TOTAL EXERCISES'),txt(pad(total))));
  return summary;
}
function printFooter({date,day}){
  // Decorative preview only. No session data or link is encoded.
  const stamp=el('canvas');
  stamp.width=stamp.height=21;
  stamp.setAttribute('aria-hidden','true');
  const ink=stamp.getContext('2d');
  ink.fillStyle=getComputedStyle(paper).color;
  for(let y=0;y<21;y++)for(let x=0;x<21;x++){
    const a=Math.min(x,20-x),b=Math.min(y,20-y);
    if(a<8&&b<8&&(x<8||y<8)){
      const d=Math.max(Math.abs(a-3),Math.abs(b-3));
      if(d===3||d<2)ink.fillRect(x,y,1,1);
    }else if((x*31+y*17+x*y*7+x*x)%23<11)ink.fillRect(x,y,1,1);
  }
  const runner=document.querySelector('#face .runner').cloneNode(true);
  runner.setAttribute('class','receiptRunner');
  const copy=group('copy',el('div','','ROUTINE COPY'),
    el('div','',day.slice(0,3)+' '+dateLabel(date)),
    el('div','','Includes weights and rest times.'),
    el('div','','Checks reset on copy.'),el('small','','Sharing preview only'));
  return group('sharePreview',stamp,copy,runner);
}
$('openLog').onclick=event=>{
  // Touch and mouse dismissal should not restore a keyboard ring to LOG.
  if(event.detail>0)event.currentTarget.blur();
  Days.refresh();
  const workout=Days.current();
  begin(workout.name,'','');
  printHeader(workout);
  for(const ex of workout.exercises){
    const mark=el('span',ex.done?'mark done':'mark');
    mark.setAttribute('role','img');
    mark.setAttribute('aria-label',ex.done?'Completed':'Incomplete');
    const info=el('div','pick');
    printExercise(info,ex);
    paper.append(group('entry',mark,info));
  }
  paper.append(printTotals(workout));
  if(workout.exercises.some(ex=>!ex.checkOnly))paper.append(printFooter(workout));
  if(workout.unsaved)message(storageFull);
  Training.pauseTitle();
};
window.addEventListener('tempo:reopen',()=>{
  if(dialog.open&&paper.querySelector('.thermal'))close();
});
})();
