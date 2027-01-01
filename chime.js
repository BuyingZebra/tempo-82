'use strict';
// The sound when a rest is over: three short pings, once, as from the piezo beeper of a quartz watch.
const Chime={
  loud:.09,              // 0 to 1. High tones are sharp in the ears, so not much
  pitch:4096,            // Hz: the watch's quartz, 32,768 Hz, halved three times
  pings:[0,.2,.4],       // s
  length:.085,
  sound:null,

  // A phone only lets a page make a sound after a touch, and counts that when the finger lets go. So the sound is got
  // ready then, while a rest runs, and put away again after the pings.
  ready(){
    const Sound=window.AudioContext||window.webkitAudioContext;
    if(!Sound)return;
    // Over music, without stopping it.
    try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch{}
    this.sound??=new Sound();
    if(this.sound.state!=='running')this.sound.resume().catch(()=>{});
  },
  rest(){
    if(this.sound?.state==='running')this.sound.suspend().catch(()=>{});
  },
  play(){
    const {sound}=this;
    if(!sound)return;
    sound.resume().then(()=>{
      const end=chime_ring(sound,sound.currentTime+.02);
      setTimeout(()=>{if(!Rest.running())this.rest()},(end-sound.currentTime)*1000+200);
    }).catch(()=>{});
  }
};
// Square waves, coloured by the metal disc, which rings best near 4,000 Hz. Returns when it is over.
function chime_ring(sound,at){
  const disc=sound.createBiquadFilter(),out=sound.createGain();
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
