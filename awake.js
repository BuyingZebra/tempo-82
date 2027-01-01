'use strict';
// Keeps the screen on while it is needed. A phone that goes to sleep stops the page, and then no alarm can be seen or heard.
const Awake={
  wanted:false,
  lock:null,
  asking:false,
  again:false,
  keep(wanted){
    if(wanted===this.wanted)return;
    this.wanted=wanted;
    this.update();
  },
  // The phone lets go of it by itself when the app is left. Called again on return.
  // One question at a time: the answer takes a moment, and a second lock would never be let go.
  async update(){
    if(this.asking){this.again=true;return}
    if(!this.wanted||document.hidden){
      this.lock?.release().catch(()=>{});
      this.lock=null;
    }else if(!this.lock||this.lock.released){
      this.asking=true;
      try{this.lock=await navigator.wakeLock.request('screen')}catch{this.lock=null}
      this.asking=false;
      if(this.again){this.again=false;this.update()}
    }
  }
};
document.addEventListener('visibilitychange',()=>Awake.update());
