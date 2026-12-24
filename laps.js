'use strict';
// The laps: what was marked along the way? Each mark is the stopwatch's total at
// that moment, in hundredths. A lap's length is the difference between two marks,
// so laps always add up to the total. Laps are handed the time and never change it.
const Laps={
  marks:[],
  held:false,       // the latest lap stays on the display
  reviewing:-1,     // an older lap called up with RECALL, or -1
  returnAt:0,       // time of day when that review ends by itself, or 0
  returnTimer:0,
  onReturn(){},     // called when it does

  // Reading.
  count(){return this.marks.length},
  lengthOf(index){return this.marks[index]-(this.marks[index-1]??0)},
  current(total){return Math.max(0,total-(this.marks.at(-1)??0))},
  best(){return this.marks.reduce((low,_,i)=>Math.min(low,this.lengthOf(i)),Infinity)},
  average(){return Math.round(this.marks.at(-1)/this.count())},
  // The lap on the display, or -1 for the one in progress.
  shown(){return this.reviewing>=0?this.reviewing:this.held?this.count()-1:-1},

  // Keys.
  mark(total){
    this.endReview();
    this.held=true;
    return this.marks.push(total)-1;
  },
  release(){
    this.endReview();
    this.held=false;
  },
  clear(){
    this.release();
    this.marks=[];
  },

  // Recall overrides a held lap for a while without changing any mark.
  // Steps back one lap at a time. False once it has passed the first.
  recall(until){
    if(this.reviewing===0){
      this.endReview();
      return false;
    }
    this.review(this.reviewing<0?this.count()-1:this.reviewing-1,until);
    return true;
  },
  review(index,until){
    this.endReview();
    this.reviewing=index;
    this.returnAt=until;
    if(until)this.returnTimer=setTimeout(()=>{
      this.endReview();
      this.onReturn();
    },Math.max(0,until-Date.now()));
  },
  endReview(){
    clearTimeout(this.returnTimer);
    this.reviewing=-1;
    this.returnAt=0;
  },
  // Timers can pause while the phone sleeps, so set the end of a review again.
  comeBack(wall){
    if(this.reviewing<0||!this.returnAt)return;
    if(this.returnAt>wall)this.review(this.reviewing,this.returnAt);
    else this.endReview();
  },

  // Saving. The field names are those of earlier versions.
  save(){return {splits:this.marks,held:this.held,reviewIndex:this.reviewing,returnAt:this.returnAt}},
  canLoad(saved){return Array.isArray(saved.splits)&&saved.splits.every(Number.isFinite)},
  load(saved,wall){
    this.clear();
    this.marks=saved.splits;
    this.held=saved.held===true&&this.count()>0;
    const index=saved.reviewIndex,until=saved.returnAt||0;
    if(Number.isInteger(index)&&index>=0&&index<this.count()&&(!until||until>wall))this.review(index,until);
  }
};
