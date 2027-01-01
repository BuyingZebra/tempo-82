'use strict';
// The rest countdown: how much rest is left? It knows nothing about exercises,
// the screen or storage. Times are in milliseconds, `wall` is Date.now().
const Rest={
  preset:0,     // where RESET returns to
  remaining:0,  // time left while not counting
  deadline:0,   // time of day when the rest ends, or 0 while not counting
  over:false,   // it has run out, and nothing was done since
  shortest:15000,
  longest:5999000,

  // Reading.
  running(){return this.deadline>0},
  left(wall){return this.deadline?Math.max(0,this.deadline-wall):this.remaining},

  // An exercise's rest, ready to start. A new preset alone leaves a rest running.
  prepare(ms){
    this.over=false;
    this.deadline=0;
    this.preset=this.remaining=ms;
  },
  setPreset(ms){this.preset=ms},
  // True once, when the countdown has reached zero.
  finish(wall){
    if(!this.deadline||this.left(wall))return false;
    this.deadline=this.remaining=0;
    this.over=true;
    return true;
  },

  // Keys.
  toggle(wall){
    this.over=false;
    if(this.deadline){
      this.remaining=this.left(wall);
      this.deadline=0;
    }else{
      if(!this.remaining)this.remaining=this.preset;
      this.deadline=wall+this.remaining;
    }
  },
  // Back to the preset. A countdown in progress starts over and keeps running.
  reset(wall){
    this.over=false;
    this.remaining=this.preset;
    if(this.deadline)this.deadline=wall+this.preset;
  },
  // Moves the preset, and the countdown in progress with it.
  adjustable(change,wall){return this.left(wall)||(change>0?this.preset:0)},
  canAdjust(change,wall){return this.adjustable(change,wall)+change>=0},
  adjust(change,wall){
    this.over=false;
    this.remaining=Math.min(this.longest,this.adjustable(change,wall)+change);
    // The shortest preset applies only to future resets, never to time left.
    this.preset=Math.max(this.shortest,Math.min(this.longest,this.preset+change));
    if(this.deadline)this.deadline=wall+this.remaining;
  },

  // Saving. Only a running rest is worth keeping.
  canLoad(saved,wall){
    const left=saved?.deadline-wall;
    return left>0&&left<=this.longest;
  },
  load(saved){this.deadline=saved.deadline}
};
