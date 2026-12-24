'use strict';
// The stopwatch screen: shows the timer and the laps, and handles its four keys.
const Stopwatch=(()=>{
// Fixed legends and divider are each a single shaped element on the glass.
const face={
  mode:LCD.badge($('mode')),
  splitLabel:LCD.lapWindow($('tag'),$('splitNumber')),
  total:LCD.clock($('total'),[$('hoursUnit'),$('minutesUnit'),$('secondsUnit')]),
  interval:LCD.clock($('memory')),
  scale:LCD.scale($('scale')),
  fixed:Object.fromEntries(['hoursUnit','minutesUnit','secondsUnit','divider']
    .map(id=>[id,LCD.part($(id))]))
};
Object.values(face.fixed).forEach(part=>part.drive(true));
LCD.corner($('tag')).write('LAP');
// The frame rate controls repaint frequency only. Laps come from the input time.
const recallMs=5000;
let frame=0, lastRead=-1;

const announce=text=>{$('live').textContent=text};
// Each key asks the timer or the laps to act, then says what happened.
const keys={
  start(now){
    Laps.endReview();
    if(Timer.running){
      Timer.stop(now);
      return 'Stopped at '+format(Timer.hundredths(now));
    }
    // The first lap begins with a fresh start, not with a resume.
    if(!Timer.hasTime()&&!Laps.count())face.splitLabel.blink();
    Timer.start(now);
    return 'Running';
  },
  split(now){
    if(Laps.held){
      Laps.release();
      face.splitLabel.blink();
      return 'Current lap '+(Laps.count()+1);
    }
    const index=Laps.mark(Timer.hundredths(now));
    return 'Lap '+(index+1)+' held, '+format(Laps.lengthOf(index));
  },
  recall(){
    if(Laps.recall(Timer.running?Date.now()+recallMs:0))
      return 'Lap '+(Laps.reviewing+1)+', '+format(Laps.lengthOf(Laps.reviewing));
    return Laps.held?'Held lap '+Laps.count():'Current lap '+(Laps.count()+1);
  },
  reset(now){
    Stopwatch.clear(now);
    return 'Reset';
  }
};
// Why a key cannot act now, if it cannot.
const refusals={
  split:()=>!Laps.held&&!Timer.running&&'Start first',
  recall:()=>!Laps.count()&&'No laps',
  reset:()=>!Timer.canReset()&&'Stop before resetting'
};

return {
  paint(now=performance.now()){
    const cs=Timer.hundredths(now);
    const counting=Timer.running?1:0;
    face.total.write(cs,counting);
    // Positions 0–59 include the current second. Every minute starts on mark 0.
    const seconds=Math.floor(cs/100);
    face.scale.write(seconds%60);
    const selected=Laps.shown();
    if(selected>=0)face.interval.write(Laps.lengthOf(selected));
    else face.interval.write(Laps.current(cs),counting);
    if(!Timer.running||seconds!==lastRead){
      $('timeText').textContent=format(cs);
      lastRead=seconds;
    }
  },
  repaint(){
    frame=0;
    if(!Swipe.shows(0))return;
    this.paint();
    if(Timer.running&&!document.hidden&&Swipe.shows(0)&&!$('receipt').open)frame=requestAnimationFrame(()=>this.repaint());
  },
  refresh(){
    const {running}=Timer,{held}=Laps,selected=Laps.shown();
    const active=Timer.hasTime()||Laps.count()>0;
    const number=selected>=0?selected+1:active?Laps.count()+1:0;
    // Name the action the key offers next.
    face.mode.write(running?'STOP':'START');
    face.splitLabel.write(pad(number));
    $('split').setAttribute('aria-label',held?'Release':'Lap');
    $('split').title=held?'Show the current lap':'Record and hold the lap';
    $('reset').disabled=!Timer.canReset();
    $('reset').title=running?'Stop before resetting':'Reset to zero';
    $('start').setAttribute('aria-label',running?'Stop':active?'Start, resume timing':'Start');
    cancelAnimationFrame(frame);
    this.repaint();
  },
  press(id,now){
    const refusal=refusals[id]?.();
    if(refusal)return announce(refusal);
    announce(keys[id](now));
    this.refresh();
    this.save();
  },
  clear(now){
    Timer.reset(now);
    Laps.clear();
  },

  // The timer and its laps are saved as one record, so they cannot fall out of step.
  // It only carries them over a page reload. Closing the app ends it, so a
  // forgotten stopwatch cannot run for days.
  key:'tempo82.session.v1',
  save(){
    Store.writeSession(this.key,{...Timer.save(performance.now(),Date.now()),...Laps.save()});
  },
  restore(longest){
    const saved=Store.readSession(this.key),wall=Date.now();
    if(!saved||!Timer.canLoad(saved)||!Laps.canLoad(saved)||wall-saved.stamp>=longest)return;
    Timer.load(saved,performance.now(),wall);
    Laps.load(saved,wall);
  },
  // The live stopwatch is the truth, not the saved copy.
  leave(){
    Timer.leave(performance.now(),Date.now());
    this.save();
    cancelAnimationFrame(frame);
  },
  // Returns how long the app was away.
  comeBack(){
    const wall=Date.now(),gone=Timer.comeBack(performance.now(),wall);
    Laps.comeBack(wall);
    return gone;
  },
  isAwake:()=>frame!==0
};
})();
Laps.onReturn=()=>{
  Stopwatch.refresh();
  Stopwatch.save();
};
Swipe.join(0,{
  wake(){if(!Stopwatch.isAwake())Stopwatch.repaint()},
  prepare(){if(Timer.running)Stopwatch.paint()},
  settle(){if(Swipe.page()===0)Stopwatch.refresh()}
});
Controls.onTap(document.querySelectorAll('#face .keys button'),(id,now)=>Stopwatch.press(id,now));
Controls.onKeyboard({Space:'start',KeyS:'split',KeyL:'split',KeyR:'recall',KeyC:'reset'},
  ()=>!$('receipt').open&&Swipe.page()===0,(id,now)=>Stopwatch.press(id,now));
// Elapsed time keeps advancing without repainting the blurred LCD at 60 Hz.
$('receipt').addEventListener('close',()=>{if(Swipe.page()===0)Stopwatch.refresh()});
