'use strict';
// The seven days: which day is shown and which exercise is selected? Each day of the week has one receipt. It stays until that day comes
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

  // A new number for today: sets, amount, load or rest. Next week the plan's own is back.
  change(field,value){
    const exercise=this.exercise();
    exercise[field]=value;
    if(field!=='amount')return this.save(field);
    delete exercise.display;   // MAX, or a range
    return this.save(field,'display');
  },
  // Future sessions only, for the editor to come. Save the receipt in use first, so that it keeps its own.
  changePlan(find,update){
    const workout=this.current(),plan=Plan.change(workout.day,workout.plan,find,update);
    if(plan)workout.plan=plan;
    return !!plan;
  },

  // A second open copy may have saved something since. Its list counts, and only the fields
  // that were changed here are added to it. After a failed save, or if the lists differ, this copy's own list counts.
  // Exercises keep whatever else is stored with them, such as ticks and sets logged in V88
  // and before.
  save(...fields){
    const workout=this.current(),{storage,selected,exercises}=workout;
    const saved=workout.unsaved?null:days_read(storage).exercises;
    if(saved?.length===exercises.length&&saved.every((t,i)=>t.title===exercises[i].title)){
      for(const field of fields)saved[selected][field]=exercises[selected][field];
      workout.exercises=saved;
    }
    workout.unsaved=!Store.write(storage,{selected,exercises:workout.exercises});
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
