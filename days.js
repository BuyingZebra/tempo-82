'use strict';
// The seven days: which day is shown, which exercise is selected and what has been
// logged? Each day of the week has one receipt. It stays until that day comes
// around again, so it is filed under the latest such date, today included.
const Days={
  prefix:'tempo82.log.',
  week:[],
  day:0,
  onChange(fresh){},   // another day (fresh) or another exercise is selected

  // Opens on today. There is no history: replaced receipts and records of early
  // versions are dropped.
  open(){
    this.day=new Date().getDay();
    days_purge();
    this.week=Plan.days.map((_,index)=>days_load(index));
  },
  current(){return this.week[this.day]},
  exercise(){
    const {exercises,selected}=this.current();
    return exercises[selected];
  },
  // Which exercise is `delta` further. After the last comes the first.
  beside(delta){
    const {exercises,selected}=this.current();
    return (selected+delta+exercises.length)%exercises.length;
  },

  // Choosing.
  show(day){
    this.day=day;
    // After midnight, the new day's receipt must be a fresh one.
    if(this.current().storage!==days_key(day))this.week[day]=days_load(day);
    this.onChange(true);
  },
  step(delta){this.show((this.day+delta+7)%7)},
  select(index){
    if(index===this.current().selected)return;
    this.current().selected=index;
    this.onChange(false);
  },
  // The next exercise (1) or the previous one (-1).
  selectBeside(delta){
    this.select(this.beside(delta));
    this.save();
  },

  // Logging. Marking with `advance` moves on to the next open exercise.
  complete(index,done,advance=false,withSets=false){
    const {exercises}=this.current();
    exercises[index].done=done;
    this.save(index,withSets);
    if(advance&&done){
      for(let offset=1;offset<exercises.length;offset++){
        const next=(index+offset)%exercises.length;
        if(!exercises[next].done){this.select(next);break}
      }
    }
    if(advance)this.save();
  },
  logSets(index,sets){
    this.current().exercises[index].actual=sets;
    this.complete(index,true,true,true);
  },
  // Keeps the exercise's new rest, in seconds, for today and for future sessions.
  setRest(rest){
    const workout=this.current(),exercise=this.exercise();
    exercise.rest=rest;
    if(!this.save(workout.selected,false,true))return;
    this.changePlan(plan=>plan.findIndex(t=>t.title===exercise.title),t=>({...t,rest}));
  },
  // Future sessions only. The receipt in use is saved first, so it keeps its own.
  changePlan(find,update){
    const workout=this.current(),plan=Plan.change(workout.day,workout.plan,find,update);
    if(plan)workout.plan=plan;
    return !!plan;
  },

  // A second open copy may have logged other sets since the last render.
  // Selection alone must never replace performed sets or completion flags.
  // After a failed save, or if the lists differ, this copy's own list counts.
  save(index=-1,sets=false,rest=false){
    const workout=this.current(),{storage,selected,exercises}=workout;
    const saved=workout.unsaved?null:days_read(storage).exercises;
    const matches=saved?.length===exercises.length&&saved.every((t,i)=>t.title===exercises[i].title);
    const latest=matches?saved:exercises;
    if(index>=0){
      latest[index].done=exercises[index].done;
      if(sets)latest[index].actual=exercises[index].actual;
      if(rest)latest[index].rest=exercises[index].rest;
    }
    for(const [i,item] of latest.entries()){
      exercises[i].done=item.done;
      exercises[i].actual=item.actual;
    }
    workout.unsaved=!Store.write(storage,{selected,exercises:latest});
    return !workout.unsaved;
  },
  // Takes over what another open copy has saved.
  refresh(){
    const workout=this.current();
    const saved=workout.unsaved?null:days_read(workout.storage).exercises;
    if(!saved)return;
    workout.exercises=saved;
    if(!this.exercise()){workout.selected=0;this.onChange(false)}
  }
};
function days_date(index){
  const date=new Date();
  date.setHours(12,0,0,0);
  date.setDate(date.getDate()-(date.getDay()-index+7)%7);
  return date;
}
function days_key(index){
  const date=days_date(index);
  return Days.prefix+[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
}
function days_read(storage){
  const saved=Store.read(storage);
  return {exercises:Plan.usable(saved.exercises,storage),selected:saved.selected};
}
function days_load(index){
  const day=Plan.days[index],storage=days_key(index),plan=Plan.forDay(day),saved=days_read(storage);
  const exercises=saved.exercises||plan.map(t=>({...t,done:false}));
  const selected=exercises[saved.selected]?saved.selected:0;
  return {day,date:days_date(index),name:Plan.nameOf(day),plan,storage,exercises,selected,unsaved:false};
}
function days_purge(){
  const oldest=days_key((new Date().getDay()+1)%7);
  Store.removeWhere(key=>/^tempo82\.log\.\d{4}-\d\d-\d\d$/.test(key)&&key<oldest||
    /^tempo82\.(training\.v1$|migrated\.v1$|backup\.v40\.)/.test(key));
}
