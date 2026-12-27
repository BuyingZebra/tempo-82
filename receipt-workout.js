'use strict';
// Read-only snapshot of the selected day.
(()=>{
const {dialog,paper,el,group,txt,pair,close,begin,message,dateLabel}=slip;
const storageFull='Storage full. Changes are temporary.';
Store.onFail=()=>{
  if(dialog.open)message(storageFull);
  else alert('Unable to save on this device. Changes are temporary.');
};
function printHeader({date}){
  const logo=document.querySelector('#face header svg').cloneNode(true);
  logo.setAttribute('viewBox','83 265 1450 188');
  logo.querySelector('rect:last-child').remove();
  logo.lastElementChild.remove();
  logo.querySelector('g[fill-rule]').setAttribute('transform','translate(-54 -137) scale(1.04 1.38)');
  logo.querySelectorAll('rect,g[fill-rule]').forEach(n=>n.setAttribute('fill','currentColor'));
  const brand=paper.querySelector('.imprint');
  brand.classList.add('thermal');
  brand.replaceChildren(logo);
  brand.setAttribute('aria-label','TEMPO-82');
  const thursday=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));
  thursday.setUTCDate(thursday.getUTCDate()+4-(thursday.getUTCDay()||7));
  const week=1+Math.floor((thursday-Date.UTC(thursday.getUTCFullYear(),0,1))/604800000);
  // The log has no session timestamp.
  paper.querySelector('.rule').replaceWith(pair('WEEK '+pad(week),'START --:--'));
}
function printExercise(pick,ex){
  const speed=ex.title.match(/ ([\d.-]+) MPH$/i);
  const name=(speed?ex.title.slice(0,-speed[0].length):ex.title)
    .replace(/\b[A-Z][a-z]+/g,(word,i)=>i?word.toLowerCase():word);
  const unit=ex.unit?' '+Plan.unitLabel(ex).toLowerCase():'';
  const dose=(ex.display||ex.amount)+unit+(ex.side||'').toLowerCase();
  const single=ex.sets===1&&!ex.load&&ex.unit;
  const amount=single?dose:Plan.loadText(ex).toLowerCase();
  const detail=speed&&single?speed[1]+' mph':single?'1 set':ex.sets+' x '+dose;
  pick.append(txt(name),el('span','amt',ex.checkOnly?'':amount));
  if(!ex.checkOnly)pick.append(el('span','dose',detail),
    el('span','amt',speed&&single&&ex.unit==='M'?'':'Rest '+mmss(ex.rest).replace(/^0/,'')));
}
function printFooter(){
  // Decorative preview only. No session data or link is encoded.
  const stamp=el('canvas');
  stamp.width=stamp.height=21;
  stamp.setAttribute('aria-hidden','true');
  const ink=stamp.getContext('2d');
  ink.fillStyle='#262627';
  for(let y=0;y<21;y++)for(let x=0;x<21;x++){
    const a=Math.min(x,20-x),b=Math.min(y,20-y);
    if(a<8&&b<8&&(x<8||y<8)){
      const d=Math.max(Math.abs(a-3),Math.abs(b-3));
      if(d===3||d<2)ink.fillRect(x,y,1,1);
    }else if((x*31+y*17+x*y*7+x*x)%23<11)ink.fillRect(x,y,1,1);
  }
  return group('sharePreview',stamp,el('strong','','Scan to copy this workout'),
    el('p','','Includes exercises, sets, reps, weights, distances, durations and rest times.'),
    el('p','','Your copy starts with all boxes unchecked.'),el('small','','Sharing preview only'));
}
$('openLog').onclick=event=>{
  // Touch and mouse dismissal should not restore a keyboard ring to LOG.
  if(event.detail>0)event.currentTarget.blur();
  Days.refresh();
  const workout=Days.current();
  begin(workout.name,workout.day,dateLabel(workout.date).slice(0,-2)+workout.date.getFullYear());
  printHeader(workout);
  for(const ex of workout.exercises){
    const mark=el('span',ex.done?'mark done':'mark');
    mark.setAttribute('role','img');
    mark.setAttribute('aria-label',ex.done?'Completed':'Incomplete');
    const info=el('div','pick');
    printExercise(info,ex);
    paper.append(group('entry',mark,info));
  }
  paper.append(printFooter());
  if(workout.unsaved)message(storageFull);
  Training.pauseTitle();
};
window.addEventListener('tempo:reopen',()=>{
  if(dialog.open&&paper.querySelector('.thermal'))close();
});
})();
