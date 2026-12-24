'use strict';
// The stopwatch: how much time has passed? It knows nothing about laps, the
// screen or storage. Times are in milliseconds. `now` is the page's own clock,
// performance.now(). `wall` is the time of day, Date.now().
const Timer={
  running:false,
  base:0,       // time counted before the latest start
  started:0,    // page clock at the latest start
  away:null,    // what the timer showed when the app was left

  // Reading. Sub-hundredth remainders are kept between stop and resume.
  elapsed(now){return this.base+(this.running?Math.max(0,now-this.started):0)},
  hundredths(now){return Math.floor(this.elapsed(now)/10)},
  hasTime(){return this.running||this.base>0},

  // Keys.
  start(now){
    this.started=now;
    this.running=true;
  },
  stop(now){
    this.base=this.elapsed(now);
    this.running=false;
  },
  canReset(){return !this.running},
  reset(now){this.set(0,now)},
  // Stopped, showing this time.
  set(ms,now){
    this.running=false;
    this.base=ms;
    this.started=now;
  },

  // Leaving and returning. The page's clock can pause while the phone sleeps, so
  // time away is measured by the time of day. Returns how long the app was away.
  leave(now,wall){
    this.away??={ms:this.elapsed(now),wall};
  },
  comeBack(now,wall){
    if(!this.away)return 0;
    const {ms,wall:since}=this.away,gone=Math.max(0,wall-since);
    this.away=null;
    if(this.running){
      this.base=Math.max(this.elapsed(now),ms+gone);
      this.started=now;
    }
    return gone;
  },

  // Saving. The caller decides where the record is kept.
  save(now,wall){return {ms:this.elapsed(now),stamp:wall,running:this.running}},
  canLoad(saved){return Number.isFinite(saved.ms)&&saved.ms>=0&&Number.isFinite(saved.stamp)},
  load(saved,now,wall){
    const running=saved.running===true;
    this.set(saved.ms+(running?Math.max(0,wall-saved.stamp):0),now);
    this.running=running;
  }
};
