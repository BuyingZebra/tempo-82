'use strict';
// The workout plan: which exercises, sets, weights and rests belong to a day?
// It also turns an exercise into the words that are shown. No screen needed.
const Plan={
  key:'tempo82.plans.v1',
  days:['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'],

  // The owner's edited routine if there is one, else the built-in plan.
  forDay(day){return this.readSaved()[day]||this.builtIn(day)},
  nameOf(day){return plan_schedule(day)[0]},
  builtIn(day){
    const exercises=plan_schedule(day)[1];
    exercises.forEach(ex=>ex.routineVersion=41);
    return exercises;
  },
  // Replaces one exercise for future sessions. Returns the new plan, or nothing
  // when it could not be saved. `current` is used if none was saved before.
  change(day,current,find,update){
    const saved=this.readSaved(),plan=(saved[day]||current).slice();
    const index=find(plan);
    if(!plan[index])return;
    plan[index]=update(plan[index]);
    if(Store.write(this.key,{...saved,[day]:plan}))return plan;
  },
  readSaved(){
    const saved=Store.read(this.key);
    return Object.fromEntries(this.days.map(day=>[day,this.usable(saved[day],this.key)]).filter(([,plan])=>plan));
  },

  // The usable exercises of a saved list, or nothing when there are none.
  // A copy of the original is kept if anything had to be left out.
  usable(list,key){
    if(list===undefined)return;
    const rows=Array.isArray(list)?list.filter(plan_isExercise):[];
    let damaged=!rows.length||rows.length!==list.length;
    for(const row of rows){
      if(row.actual==null||Array.isArray(row.actual)&&row.actual.every(plan_isSet))continue;
      delete row.actual;
      damaged=true;
    }
    if(damaged)Store.rescue(key);
    return rows.length?rows:undefined;
  },

  // Words. Stored details stay intact, only the task's quantities are shown.
  unitLabel({unit},reps='REPS'){return unit==='S'?'SEC':unit||reps},
  prescription(t){
    return t.checkOnly?'':(t.sets>1?t.sets+' X ':'')+(t.display||t.amount)+(t.unit?' '+this.unitLabel(t):'');
  },
  loadText(t){return t.load?t.load+' LB':''},
  // The amount as two digits, a range as its middle.
  amountDigits(ex){
    if(ex.checkOnly)return '';
    if(ex.display==='MAX')return 'MAX';
    const range=/^(\d+)-(\d+)$/.exec(ex.display);
    return pad(range?Math.round((Number(range[1])+Number(range[2]))/2):ex.amount);
  }
};
const plan_isExercise=t=>Store.isRecord(t)&&typeof t.title==='string'&&!!t.title.trim()&&
  Number.isInteger(t.sets)&&t.sets>0&&t.sets<100&&[t.amount,t.rest,t.load??0].every(Number.isFinite)&&
  typeof (t.unit??'')==='string'&&typeof (t.display??'')==='string';
const plan_isSet=s=>s===null||Store.isRecord(s)&&Number.isFinite(s.amount)&&Number.isFinite(s.load);

// The built-in plan. A line reads: title, sets × amount · weight, seconds of rest.
function plan_target([title,dose,rest,display]){
  const [,sets='1',amount,unit='',side='',load='0']=dose.match(/^(?:(\d+) × )?(\d+)(?: (MIN|M|S))?(\/SIDE)?(?: · (\d+) LB)?$/);
  return {title,sets:+sets,amount:+amount,unit,side,load:+load,rest,display};
}
const plan_strength={
  MONDAY:['FULL BODY STRENGTH',[
    ['Back Squat','4 × 5 · 140 LB',150],['Bench Press','4 × 5 · 135 LB',150],
    ['Single-Arm DB Row','3 × 10/SIDE · 40 LB',90],['Kickstand RDL','3 × 8/SIDE · 25 LB',90],
    ['Suitcase Carry','3 × 30 M/SIDE · 55 LB',90],['Pallof Press','3 × 10/SIDE · 30 LB',60]
  ]],
  WEDNESDAY:['HYPERTROPHY + POWER',[
    ['Box or Broad Jump','3 × 3',90],['Rear-Foot Elevated Split Squat','3 × 8/SIDE · 25 LB',90],
    ['Leg Press','3 × 10 · 200 LB',90],['Incline DB Press','3 × 10 · 40 LB',90],
    ['Chest-Supported Row','3 × 10 · 40 LB',90],['Hamstring Curl','3 × 12 · 130 LB',60],
    ['Standing Calf Raise','3 × 15',60],['Dead Hang','3 × 30 S',60],
    ['Reverse Crunch','3 × 12',60]
  ]],
  FRIDAY:['STRENGTH + CALISTHENICS',[
    ['Med Ball Chest Throw','3 × 5 · 15 LB',60],['Deadlift','3 × 4 · 175 LB',180],
    ['Overhead Press','3 × 8 · 70 LB',120],['Lat Pulldown','3 × 10 · 115 LB',90],
    ['Pull-Ups','3 × 3',120],['Half-Kneeling Landmine Press','3 × 8/SIDE · 25 LB',60],
    ['Face Pull','3 × 15 · 70 LB',60],['Side Plank','2 × 45 S/SIDE',60]
  ]]
};
// Work targets and recovery presets are independent. Each row follows the plan.
function plan_intervals(saturday){
  return [
    plan_target(['Warm-Up Run 6.5 MPH','5 MIN',15]),
    plan_target(saturday?['Intervals 9.0-9.5 MPH','8 × 1 MIN',60]:['Intervals 9.5-10 MPH','10 × 30 S',30]),
    plan_target(['Rest','3 MIN',15]),
    plan_target(['Bike or Stair Machine Hard','3 × 1 MIN',15]),
    {...plan_target(['Inverted Rows','3 × 25 S',15]),countReps:true},
    {...plan_target(['Push-Ups','3 × 25 S',15]),countReps:true},
    plan_target(['Front and Back Falls','3 × 3',15]),
    plan_target(['Heavy Carry','3 × 15 M · 50 LB',120]),
    plan_target(['Cooldown Walk','5 MIN',15])
  ];
}
function plan_schedule(day){
  if(plan_strength[day]){
    const [name,rows]=plan_strength[day];
    return [name,[plan_target(['Mace Warm-Up','2 MIN · 10 LB',15]),plan_target(['Stair Machine','6 MIN',60]),
      ...rows.map(plan_target),plan_target(['Run 7.5-8.5 MPH','500 M',180])]];
  }
  if(day==='THURSDAY')return ['RECOVERY',[plan_target(['Easy Jog or Walk','20 MIN',15])]];
  if(day==='SUNDAY')return ['REST',[{...plan_target(['Rest Day','1',15]),checkOnly:true}]];
  return day==='SATURDAY'?['PARE SESSION A',plan_intervals(true)]:['PARE SESSION B',plan_intervals(false)];
}
