'use strict';
// The sound when a rest is over: three short pings, once, as from the piezo beeper of a quartz watch.
const Chime={
  loud:.09,              // 0 to 1. High tones are sharp in the ears, so not much
  pitch:4096,            // Hz: the watch's quartz, 32,768 Hz, halved three times
  pings:[0,.2,.4],       // s
  length:.085,
  late:1000,             // ms: a phone that cannot sound at once must not do so much later
  sound:null,
  ringing:null,          // what can still be heard, or is about to be
  idle:20000,            // ms: waking the sound can hold an iPhone up for .1 to .4 s, so it is not put away between two presses
  away:0,

  // A phone only lets a page make a sound after a touch, and counts that when the finger lets go. So the sound is got
  // ready then, while a rest runs, and put away again after the pings.
  ready(){
    clearTimeout(this.away);this.away=0;
    const Sound=window.AudioContext||window.webkitAudioContext;
    if(!Sound)return;
    // Over music, without stopping it.
    try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
    if(!this.sound||this.sound.state==='closed')this.sound=new Sound();
    if(this.sound.state!=='running'){
      const was=this.sound.state,began=performance.now();
      this.sound.resume().catch(()=>{});
      Touches.note(`~ sound woken, was ${was}${controls_took(began)}`);
    }
  },
  // Not under the pings: what is left of them would sound the next time.
  rest(){
    if(this.ringing||this.sound?.state!=='running')return;
    if(document.hidden)this.sound.suspend().catch(()=>{});
    else if(!this.away)this.away=setTimeout(()=>{
      this.away=0;
      if(!this.ringing&&this.sound?.state==='running')this.sound.suspend().catch(()=>{});
    },this.idle);
  },
  play(){
    this.quiet();
    this.ready();
    const {sound}=this,from=performance.now(),ring=this.ringing={};
    if(!sound)return;
    sound.resume().then(()=>{
      if(this.ringing!==ring)return;
      if(performance.now()-from>this.late)return this.quiet();
      const end=chime_ring(sound,sound.currentTime+.02,ring);
      setTimeout(()=>{
        if(this.ringing!==ring)return;
        this.quiet();
        if(!Rest.running())this.rest();
      },(end-sound.currentTime)*1000+100);
    }).catch(()=>{});
  },
  // The next key ends them.
  quiet(){
    this.ringing?.out?.disconnect();
    this.ringing=null;
  }
};
// Square waves, coloured by the metal disc, which rings best near 4,000 Hz. Returns when it is over.
function chime_ring(sound,at,ring){
  const disc=sound.createBiquadFilter(),out=ring.out=sound.createGain();
  disc.type='peaking';disc.frequency.value=4000;disc.Q.value=2;disc.gain.value=8;
  out.gain.value=Chime.loud;
  disc.connect(out).connect(sound.destination);
  for(const start of Chime.pings){
    const wave=sound.createOscillator(),level=sound.createGain(),from=at+start,to=from+Chime.length;
    wave.type='square';wave.frequency.value=Chime.pitch;
    level.gain.setValueAtTime(0,from);level.gain.linearRampToValueAtTime(1,from+.002);
    level.gain.setValueAtTime(1,to);level.gain.exponentialRampToValueAtTime(.001,to+.04);
    wave.connect(level).connect(disc);wave.start(from);wave.stop(to+.05);
  }
  return at+Chime.pings.at(-1)+Chime.length+.05;
}
