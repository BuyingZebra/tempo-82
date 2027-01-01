'use strict';
// Keeps the screen on while it is needed. A phone that goes to sleep stops the page, and then no alarm can be seen or heard.
const Awake={
  wanted:false,
  lock:null,
  keep(wanted){
    if(wanted===this.wanted)return;
    this.wanted=wanted;
    this.update();
  },
  // The phone lets go of it by itself when the app is left. Called again on return.
  async update(){
    if(!this.wanted||document.hidden){
      this.lock?.release().catch(()=>{});
      this.lock=null;
    }else if(!this.lock||this.lock.released){
      try{this.lock=await navigator.wakeLock.request('screen')}catch{this.lock=null}
      if(!this.wanted)this.update();
    }
  }
};
document.addEventListener('visibilitychange',()=>Awake.update());
